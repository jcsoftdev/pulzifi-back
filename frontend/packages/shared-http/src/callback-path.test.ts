import { describe, expect, test } from 'bun:test'
import { loginPathReturningTo, safeCallbackPath } from './callback-path'

const CHANGE_PATH = '/workspaces/w1/pages/p1/changes?checkId=c1'

describe('safeCallbackPath', () => {
  test('keeps an in-app path with its query', () => {
    expect(safeCallbackPath(CHANGE_PATH)).toBe(CHANGE_PATH)
  })

  const rejected = [
    null,
    '',
    'workspaces',
    'https://evil.com',
    '//evil.com',
    '/\\evil.com',
    '/\t/evil.com',
    '/.//evil.com',
    'javascript:alert(1)',
    '/api/auth/logout?redirectTo=https://evil.com',
    '/x/%2e%2e/api/auth/logout',
  ]
  for (const raw of rejected) {
    test(`rejects ${JSON.stringify(raw)}`, () => {
      expect(safeCallbackPath(raw)).toBeNull()
    })
  }
})

describe('loginPathReturningTo', () => {
  test('round-trips the page the visitor asked for', () => {
    const [pathname = '', query] = CHANGE_PATH.split('?')
    const loginPath = loginPathReturningTo({
      pathname,
      search: `?${query}`,
    })
    const params = new URL(loginPath, 'https://pulzifi.com').searchParams
    expect(safeCallbackPath(params.get('callbackUrl'))).toBe(CHANGE_PATH)
  })

  test('adds nothing for the root or the login page itself', () => {
    expect(
      loginPathReturningTo({
        pathname: '/',
        search: '',
      })
    ).toBe('/login')
    expect(
      loginPathReturningTo({
        pathname: '/login',
        search: '?error=x',
      })
    ).toBe('/login')
  })
})
