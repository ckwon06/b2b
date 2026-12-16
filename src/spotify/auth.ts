/**
 * Spotify sign-in with the Authorization Code flow and PKCE, which needs no
 * server or client secret: the browser proves it started the sign-in by
 * sending a random "code verifier" whose SHA-256 hash it sent first.
 * https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow
 *
 * Spotify only accepts loopback redirects by IP address, so locally b2b must
 * be opened at http://127.0.0.1:5173, not localhost.
 */

export const SPOTIFY_CLIENT_ID: string | undefined = import.meta.env.VITE_SPOTIFY_CLIENT_ID
export const CALLBACK_PATH = '/callback'
const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize'
const TOKEN_URL = 'https://accounts.spotify.com/api/token'
const SCOPES = [
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-library-read',
  'user-top-read',
  'user-read-recently-played',
]

const TOKENS_KEY = 'b2b.spotify.tokens'
const PENDING_KEY = 'b2b.spotify.pendingSignIn'
// Refresh a little before the token runs out, so a request never uses a stale one.
const EXPIRY_MARGIN_MS = 60_000

export interface SpotifyTokens {
  accessToken: string
  refreshToken: string
  expiresAt: number // milliseconds since 1970
}

export class SpotifyAuthError extends Error {}

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

export function randomVerifier(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(64)))
}

export async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64Url(new Uint8Array(digest))
}

export function redirectUri(origin = location.origin): string {
  return origin + CALLBACK_PATH
}

/** Sends the browser to Spotify's sign-in page. */
export async function startSignIn(clientId: string) {
  const verifier = randomVerifier()
  const state = randomVerifier()
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ verifier, state }))
  const query = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: await codeChallenge(verifier),
    scope: SCOPES.join(' '),
    state,
  })
  location.assign(`${AUTHORIZE_URL}?${query}`)
}

interface TokenResponse {
  access_token: string
  refresh_token?: string
  expires_in: number
}

export function tokensFromResponse(
  response: TokenResponse,
  previousRefreshToken = '',
  now = Date.now(),
): SpotifyTokens {
  return {
    accessToken: response.access_token,
    // A refresh may not return a new refresh token; then the old one stays valid.
    refreshToken: response.refresh_token ?? previousRefreshToken,
    expiresAt: now + response.expires_in * 1000 - EXPIRY_MARGIN_MS,
  }
}

async function requestTokens(body: Record<string, string>): Promise<TokenResponse> {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
  })
  if (!response.ok) {
    throw new SpotifyAuthError(`Spotify refused the sign-in (${response.status}).`)
  }
  return response.json()
}

/** Finishes sign-in on the callback page, from the URL Spotify sent the browser back to. */
export async function finishSignIn(clientId: string, url: URL): Promise<SpotifyTokens> {
  const error = url.searchParams.get('error')
  if (error === 'access_denied') throw new SpotifyAuthError('You cancelled the Spotify sign-in.')
  if (error) throw new SpotifyAuthError(`Spotify sign-in failed (${error}).`)

  const pending = sessionStorage.getItem(PENDING_KEY)
  sessionStorage.removeItem(PENDING_KEY)
  const code = url.searchParams.get('code')
  if (!pending || !code) throw new SpotifyAuthError('This sign-in link is out of date.')
  const { verifier, state } = JSON.parse(pending) as { verifier: string; state: string }
  if (url.searchParams.get('state') !== state) {
    throw new SpotifyAuthError('This sign-in did not start from b2b, so it was ignored.')
  }

  const tokens = tokensFromResponse(
    await requestTokens({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(url.origin),
      client_id: clientId,
      code_verifier: verifier,
    }),
  )
  saveTokens(tokens)
  return tokens
}

export async function refreshTokens(clientId: string, tokens: SpotifyTokens) {
  const refreshed = tokensFromResponse(
    await requestTokens({
      grant_type: 'refresh_token',
      refresh_token: tokens.refreshToken,
      client_id: clientId,
    }),
    tokens.refreshToken,
  )
  saveTokens(refreshed)
  return refreshed
}

export function loadTokens(): SpotifyTokens | null {
  try {
    const saved = localStorage.getItem(TOKENS_KEY)
    return saved ? (JSON.parse(saved) as SpotifyTokens) : null
  } catch {
    return null
  }
}

function saveTokens(tokens: SpotifyTokens) {
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens))
}

export function forgetTokens() {
  localStorage.removeItem(TOKENS_KEY)
}
