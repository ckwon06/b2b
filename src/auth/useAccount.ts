import { createContext, useContext } from 'react'
import type { AccountForm } from './account'

export type AccountStatus = 'notConfigured' | 'loading' | 'signedOut' | 'signedIn'

export interface Account {
  id: string
  email: string
  djName: string | null // a Google sign-in has none until the user picks one
  firstName: string | null // accounts made before b2b asked for it don't have one
}

/** What happened after a form was sent: an error to show, or a note such as "check your email". */
export interface AccountResult {
  error?: string
  note?: string
}

export interface AccountValue {
  status: AccountStatus
  account: Account | null
  signIn: (form: AccountForm) => Promise<AccountResult>
  /** Leaves for Google's sign-in page; resolves only if it couldn't. */
  signInWithGoogle: () => Promise<AccountResult>
  createAccount: (form: AccountForm) => Promise<AccountResult>
  signOut: () => Promise<void>
  /** Saves the signed-in user's first name or DJ name; resolves to an error message, or null. */
  saveNames: (names: { firstName?: string; djName?: string }) => Promise<string | null>
}

export const AccountContext = createContext<AccountValue | null>(null)

export function useAccount(): AccountValue {
  const value = useContext(AccountContext)
  if (!value) throw new Error('useAccount must be used inside AccountProvider')
  return value
}
