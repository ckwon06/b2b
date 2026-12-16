import { describe, expect, it } from 'vitest'
import { codeChallenge, randomVerifier, tokensFromResponse } from './auth'

describe('PKCE', () => {
  it('hashes the verifier the way RFC 7636 says', async () => {
    // The worked example in RFC 7636, appendix B.
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'
    expect(await codeChallenge(verifier)).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
  })

  it('makes verifiers of allowed characters and length', () => {
    const verifier = randomVerifier()
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43,128}$/)
    expect(randomVerifier()).not.toBe(verifier)
  })
})

describe('tokens', () => {
  it('expires a minute early', () => {
    const tokens = tokensFromResponse(
      { access_token: 'a', refresh_token: 'r', expires_in: 3600 },
      '',
      0,
    )
    expect(tokens).toEqual({ accessToken: 'a', refreshToken: 'r', expiresAt: 3_540_000 })
  })

  it('keeps the old refresh token when Spotify sends none', () => {
    const tokens = tokensFromResponse({ access_token: 'b', expires_in: 3600 }, 'old', 0)
    expect(tokens.refreshToken).toBe('old')
  })
})
