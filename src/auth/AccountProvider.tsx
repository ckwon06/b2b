import type { Session } from '@supabase/supabase-js'
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { type AccountForm, friendlyAuthError, namesFrom } from './account'
import { googleSignInSwitchedOn, supabase } from './supabase'
import { type Account, AccountContext, type AccountValue } from './useAccount'

function accountFrom(session: Session | null): Account | null {
  if (!session) return null
  const { id, email, user_metadata: details } = session.user
  return { id, email: email ?? '', ...namesFrom(details) }
}

/** Keeps track of who is signed in to b2b, through Supabase. */
export function AccountProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoaded(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, changed) => setSession(changed))
    return () => data.subscription.unsubscribe()
  }, [])

  const signIn = useCallback(async ({ email, password }: AccountForm) => {
    if (!supabase) return { error: 'Accounts aren’t set up yet.' }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    return error ? { error: friendlyAuthError(error.message) } : {}
  }, [])

  const createAccount = useCallback(async ({ email, password, firstName, djName }: AccountForm) => {
    if (!supabase) return { error: 'Accounts aren’t set up yet.' }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { first_name: firstName?.trim(), dj_name: djName?.trim() },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    })
    if (error) return { error: friendlyAuthError(error.message) }
    // Without a session, Supabase is waiting for the user to confirm their email.
    return data.session ? {} : { note: `Check ${email.trim()} for a link to confirm your account.` }
  }, [])

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut()
  }, [])

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return { error: 'Accounts aren’t set up yet.' }
    const switchedOn = await googleSignInSwitchedOn()
    if (switchedOn === null) return { error: friendlyAuthError('Failed to fetch') }
    if (!switchedOn) return { error: friendlyAuthError('provider is not enabled') }
    // Google sends the user back to /login, which asks for a DJ name if the account has none.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/login?from=google` },
    })
    return error ? { error: friendlyAuthError(error.message) } : {}
  }, [])

  const saveNames = useCallback(async (names: { firstName?: string; djName?: string }) => {
    if (!supabase) return 'Accounts aren’t set up yet.'
    const data: Record<string, string> = {}
    if (names.firstName !== undefined) data.first_name = names.firstName.trim()
    if (names.djName !== undefined) data.dj_name = names.djName.trim()
    const { error } = await supabase.auth.updateUser({ data })
    return error ? friendlyAuthError(error.message) : null
  }, [])

  const value = useMemo<AccountValue>(() => {
    const account = accountFrom(session)
    const status = !supabase
      ? 'notConfigured'
      : !loaded
        ? 'loading'
        : account
          ? 'signedIn'
          : 'signedOut'
    return { status, account, signIn, signInWithGoogle, createAccount, signOut, saveNames }
  }, [session, loaded, signIn, signInWithGoogle, createAccount, signOut, saveNames])

  return <AccountContext value={value}>{children}</AccountContext>
}
