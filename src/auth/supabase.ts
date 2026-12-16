import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publicKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** The connection to b2b's user database, or null until it is set up in .env.local. */
export const supabase = url && publicKey ? createClient(url, publicKey) : null

/**
 * Whether Google sign-in is switched on in Supabase, from its public settings, or
 * null if Supabase couldn't be reached. Checked first because Supabase answers a
 * sign-in with a switched-off provider on a bare error page of its own.
 */
export async function googleSignInSwitchedOn(): Promise<boolean | null> {
  if (!url || !publicKey) return false
  try {
    const answer = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: publicKey } })
    if (!answer.ok) return null
    const settings = (await answer.json()) as { external?: Record<string, boolean> }
    return settings.external?.google === true
  } catch {
    return null
  }
}
