/** Checks for the sign-in and create-account forms, kept apart from React so they can be tested. */

export interface AccountForm {
  email: string
  password: string
  firstName?: string // these two are only asked for when creating an account
  djName?: string
}

export const MIN_PASSWORD_LENGTH = 8
const MAX_DJ_NAME_LENGTH = 40
const MAX_FIRST_NAME_LENGTH = 40
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** What is wrong with the form, in words for the user, or null if it can be sent. */
export function problemWith(form: AccountForm, creating: boolean): string | null {
  if (!EMAIL_SHAPE.test(form.email.trim())) return 'Enter an email address like name@example.com.'
  if (form.password.length < MIN_PASSWORD_LENGTH) {
    return `Passwords are at least ${MIN_PASSWORD_LENGTH} characters.`
  }
  if (creating) {
    const firstNameProblem = problemWithFirstName(form.firstName ?? '')
    if (firstNameProblem) return firstNameProblem
    const djNameProblem = problemWithDjName(form.djName ?? '')
    if (djNameProblem) return djNameProblem
  }
  return null
}

/** What is wrong with a DJ name, or null if it's fine. */
export function problemWithDjName(raw: string): string | null {
  const djName = raw.trim()
  if (djName.length === 0) return 'Pick a DJ name, so friends can find you.'
  if (djName.length > MAX_DJ_NAME_LENGTH) {
    return `DJ names are at most ${MAX_DJ_NAME_LENGTH} characters.`
  }
  return null
}

/** What is wrong with a first name, or null if it's fine. */
export function problemWithFirstName(raw: string): string | null {
  const firstName = raw.trim()
  if (firstName.length === 0) return 'Add your first name, so b2b can greet you.'
  if (firstName.length > MAX_FIRST_NAME_LENGTH) {
    return `First names are at most ${MAX_FIRST_NAME_LENGTH} characters.`
  }
  return null
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/**
 * The first name and DJ name saved with an account. Accounts made with b2b's own
 * form carry both; a Google sign-in brings the name on the Google account, but no
 * DJ name until the user picks one.
 */
export function namesFrom(details: Record<string, unknown> | undefined): {
  firstName: string | null
  djName: string | null
} {
  const fullName = text(details?.full_name) ?? text(details?.name)
  return {
    firstName:
      text(details?.first_name) ?? text(details?.given_name) ?? fullName?.split(' ')[0] ?? null,
    djName: text(details?.dj_name),
  }
}

/** The error Supabase put in the address after a Google sign-in went wrong, if any. */
export function signInErrorFrom(location: { search: string; hash: string }): string | null {
  for (const part of [location.search, location.hash.replace(/^#/, '?')]) {
    const params = new URLSearchParams(part)
    const description = params.get('error_description') ?? params.get('error')
    if (description) return friendlyAuthError(description)
  }
  return null
}

/** Supabase's error messages, said the way b2b says things. */
export function friendlyAuthError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('invalid login credentials')) return 'That email and password don’t match.'
  if (lower.includes('email not confirmed')) {
    return 'Confirm your email first: open the link Supabase sent you, then sign in.'
  }
  if (lower.includes('already registered')) return 'That email already has an account. Sign in.'
  if (lower.includes('rate limit')) return 'Too many tries. Wait a minute and try again.'
  if (lower.includes('provider is not enabled')) {
    return 'Google sign-in isn’t switched on yet. Use your email and password for now.'
  }
  if (lower.includes('access_denied') || lower.includes('access denied')) {
    return 'Google sign-in was cancelled. Try again, or use your email and password.'
  }
  if (lower.includes('failed to fetch'))
    return 'Couldn’t reach b2b’s accounts. Check your connection.'
  return message
}
