import { describe, expect, it } from 'vitest'
import {
  friendlyAuthError,
  namesFrom,
  problemWith,
  problemWithDjName,
  problemWithFirstName,
  signInErrorFrom,
} from './account'

const good = {
  email: 'dj@example.com',
  password: 'longenough',
  firstName: 'Alex',
  djName: 'DJ Alex',
}

describe('problemWith', () => {
  it('lets a complete form through', () => {
    expect(problemWith(good, true)).toBeNull()
    expect(problemWith({ email: good.email, password: good.password }, false)).toBeNull()
  })

  it('asks for a real email address', () => {
    expect(problemWith({ ...good, email: 'alex' }, false)).toMatch(/email address/)
    expect(problemWith({ ...good, email: '  ' }, false)).toMatch(/email address/)
  })

  it('turns away short passwords', () => {
    expect(problemWith({ ...good, password: 'short' }, false)).toMatch(/at least 8/)
  })

  it('needs a DJ name only when creating an account', () => {
    expect(problemWith({ ...good, djName: '   ' }, true)).toMatch(/DJ name/)
    expect(problemWith({ ...good, djName: '' }, false)).toBeNull()
    expect(problemWith({ ...good, djName: 'x'.repeat(41) }, true)).toMatch(/at most 40/)
  })
})

describe('first names', () => {
  it('are needed when creating an account, and only then', () => {
    expect(problemWith({ ...good, firstName: ' ' }, true)).toMatch(/first name/)
    expect(problemWith({ ...good, firstName: '' }, false)).toBeNull()
    expect(problemWithFirstName('x'.repeat(41))).toMatch(/at most 40/)
    expect(problemWithFirstName(' Alex ')).toBeNull()
  })
})

describe('friendlyAuthError', () => {
  it('rewords the errors people hit most', () => {
    expect(friendlyAuthError('Invalid login credentials')).toBe(
      'That email and password don’t match.',
    )
    expect(friendlyAuthError('Email not confirmed')).toMatch(/Confirm your email/)
    expect(friendlyAuthError('User already registered')).toMatch(/Sign in/)
  })

  it('passes on anything else unchanged', () => {
    expect(friendlyAuthError('Something new')).toBe('Something new')
  })
})

describe('namesFrom', () => {
  it('reads the names saved by b2b’s own form', () => {
    expect(namesFrom({ first_name: 'Alex', dj_name: 'DJ Alex' })).toEqual({
      firstName: 'Alex',
      djName: 'DJ Alex',
    })
  })

  it('takes the first name from a Google account, with no DJ name yet', () => {
    expect(namesFrom({ full_name: 'Alex Lee', email: 'dj@example.com' })).toEqual({
      firstName: 'Alex',
      djName: null,
    })
  })

  it('keeps a first name the user typed over the Google one', () => {
    expect(namesFrom({ first_name: 'CJ', full_name: 'Alex Lee' }).firstName).toBe('CJ')
  })

  it('gives nulls when nothing is saved', () => {
    expect(namesFrom(undefined)).toEqual({ firstName: null, djName: null })
  })
})

describe('problemWithDjName', () => {
  it('asks for a DJ name that isn’t blank or too long', () => {
    expect(problemWithDjName('  ')).toMatch(/Pick a DJ name/)
    expect(problemWithDjName('x'.repeat(41))).toMatch(/at most 40/)
    expect(problemWithDjName('DJ Alex')).toBeNull()
  })
})

describe('signInErrorFrom', () => {
  it('finds the error Supabase puts in the address after a failed Google sign-in', () => {
    expect(
      signInErrorFrom({
        search:
          '?error=validation_failed&error_description=Unsupported+provider%3A+provider+is+not+enabled',
        hash: '',
      }),
    ).toMatch(/Google sign-in isn’t switched on/)
    expect(signInErrorFrom({ search: '', hash: '#error=access_denied' })).toMatch(/cancelled/)
  })

  it('finds nothing in an ordinary address', () => {
    expect(signInErrorFrom({ search: '?from=google', hash: '' })).toBeNull()
  })
})
