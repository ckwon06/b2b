import { type FormEvent, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import {
  MIN_PASSWORD_LENGTH,
  problemWith,
  problemWithDjName,
  problemWithFirstName,
  signInErrorFrom,
} from './account'
import { type Account, type AccountResult, useAccount } from './useAccount'
import './Account.css'
import { BlurIn } from '../layout/BlurIn'

type Mode = 'signIn' | 'create'

/** Google's "G", drawn as Google asks for sign-in buttons. */
function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}

/**
 * Asks for whichever name the account is missing: a DJ name after a first Google
 * sign-in, or a first name for accounts made before b2b asked for one.
 */
function MissingNamesForm({ account }: { account: Account }) {
  const { saveNames } = useAccount()
  const needsFirstName = !account.firstName
  const needsDjName = !account.djName
  const [firstName, setFirstName] = useState('')
  const [djName, setDjName] = useState('')
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const found =
      (needsFirstName ? problemWithFirstName(firstName) : null) ??
      (needsDjName ? problemWithDjName(djName) : null)
    if (found) {
      setProblem(found)
      return
    }
    setSending(true)
    setProblem(
      await saveNames({
        ...(needsFirstName && { firstName }),
        ...(needsDjName && { djName }),
      }),
    )
    setSending(false)
  }

  return (
    <form className="account-form" onSubmit={save} noValidate>
      {needsDjName && (
        <label>
          DJ name
          <input
            value={djName}
            onChange={(event) => setDjName(event.target.value)}
            autoComplete="nickname"
            placeholder="What friends know you as"
            autoFocus
          />
          <span className="account-hint">So friends can find you on b2b.</span>
        </label>
      )}
      {needsFirstName && (
        <label>
          First name
          <input
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            autoComplete="given-name"
          />
          <span className="account-hint">So b2b can greet you on the home page.</span>
        </label>
      )}
      {problem && (
        <p className="account-error" role="alert">
          {problem}
        </p>
      )}
      <button type="submit" className="button-primary" disabled={sending}>
        {sending ? 'Saving…' : 'Save'}
      </button>
    </form>
  )
}

/** Signing in to b2b, or creating an account, so friends can share sets with you. */
export function LoginPage() {
  const { status, account, signIn, signInWithGoogle, createAccount, signOut } = useAccount()
  const location = useLocation()
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [djName, setDjName] = useState('')
  const [sending, setSending] = useState(false)
  // A failed Google sign-in comes back here with its error in the address.
  const [result, setResult] = useState<AccountResult>(() => {
    const error = signInErrorFrom(location)
    return error ? { error } : {}
  })
  const [leaving, setLeaving] = useState(false)

  const creating = mode === 'create'

  const switchMode = (next: Mode) => {
    setMode(next)
    setResult({})
  }

  const send = async (event: FormEvent) => {
    event.preventDefault()
    const form = { email, password, firstName, djName }
    const problem = problemWith(form, creating)
    if (problem) {
      setResult({ error: problem })
      return
    }
    setSending(true)
    setResult(await (creating ? createAccount(form) : signIn(form)))
    setSending(false)
  }

  if (status === 'notConfigured') {
    return (
      <div className="account-page">
        <BlurIn as="h1" text="~Sign in" />
        <p className="notice notice-waiting">
          b2b accounts aren’t switched on yet. They need b2b’s user database to be connected.
        </p>
      </div>
    )
  }

  if (status === 'loading') {
    return (
      <div className="account-page">
        <BlurIn as="h1" text="~Sign in" />
        <p className="section-note">Checking whether you’re signed in…</p>
      </div>
    )
  }

  const continueWithGoogle = async () => {
    setLeaving(true)
    setResult({})
    const outcome = await signInWithGoogle()
    // On success the browser is already on its way to Google.
    if (outcome.error) {
      setResult(outcome)
      setLeaving(false)
    }
  }

  if (status === 'signedIn' && account) {
    const complete = Boolean(account.djName && account.firstName)
    if (complete && new URLSearchParams(location.search).get('from') === 'google') {
      return <Navigate to="/home" replace />
    }
    if (!account.djName) {
      return (
        <div className="account-page">
          <BlurIn as="h1" text="~Pick ~your DJ name" />
          <p className="section-note">
            Signed in as {account.email}. Your DJ name is how friends find you and your sets.
          </p>
          <MissingNamesForm account={account} />
        </div>
      )
    }
    return (
      <div className="account-page">
        <BlurIn as="h1" text="~You’re signed in" />
        <p className="notice notice-success">
          Signed in as <strong>{account.djName}</strong> ({account.email}).
        </p>
        {!complete && <MissingNamesForm account={account} />}
        <div className="account-actions">
          <Link to="/home" className="button-primary">
            Go to your playlists
          </Link>
          <button type="button" className="button-secondary" onClick={signOut}>
            Sign out
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="account-page">
      <BlurIn
        key={mode}
        as="h1"
        text={creating ? '~Create ~your b2b account' : '~Sign ~in ~to b2b'}
      />
      <p className="section-note">
        An account lets you share sets and notes with the DJs you play with.
      </p>
      <button
        type="button"
        className="button-secondary google-button"
        onClick={continueWithGoogle}
        disabled={leaving}
      >
        <GoogleLogo />
        {leaving ? 'Opening Google…' : 'Continue with Google'}
      </button>
      <p className="account-divider">
        <span>or {creating ? 'create one' : 'sign in'} with your email</span>
      </p>
      <form className="account-form" onSubmit={send} noValidate>
        {creating && (
          <label>
            First name
            <input
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              autoComplete="given-name"
            />
          </label>
        )}
        {creating && (
          <label>
            DJ name
            <input
              value={djName}
              onChange={(event) => setDjName(event.target.value)}
              autoComplete="nickname"
              placeholder="What friends know you as"
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete={creating ? 'new-password' : 'current-password'}
          />
          {creating && (
            <span className="account-hint">At least {MIN_PASSWORD_LENGTH} characters.</span>
          )}
        </label>
        {result.error && (
          <p className="account-error" role="alert">
            {result.error}
          </p>
        )}
        {result.note && <p className="notice notice-success">{result.note}</p>}
        <button type="submit" className="button-primary" disabled={sending}>
          {sending ? 'One moment…' : creating ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <p className="account-switch">
        {creating ? 'Already have an account? ' : 'New to b2b? '}
        <button
          type="button"
          className="text-button"
          onClick={() => switchMode(creating ? 'signIn' : 'create')}
        >
          {creating ? 'Sign in' : 'Create an account'}
        </button>
      </p>
    </div>
  )
}
