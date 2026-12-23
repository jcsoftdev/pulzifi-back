const LOGIN_PATH = '/login'
const CALLBACK_PARAM = 'callbackUrl'
const PARSING_ORIGIN = 'http://callback.invalid'

export function safeCallbackPath(raw: string | null | undefined): string | null {
  if (!raw?.startsWith('/')) return null
  try {
    const url = new URL(raw, PARSING_ORIGIN)
    const isApiEndpoint = `${url.pathname}/`.startsWith('/api/')
    if (url.origin !== PARSING_ORIGIN || isApiEndpoint) return null
    const path = `${url.pathname}${url.search}${url.hash}`
    return path.startsWith('//') ? null : path
  } catch {
    return null
  }
}

export function loginPathReturningTo(location: Pick<Location, 'pathname' | 'search'>): string {
  const destination = safeCallbackPath(`${location.pathname}${location.search}`)
  if (!destination || destination === '/' || location.pathname === LOGIN_PATH) return LOGIN_PATH
  return `${LOGIN_PATH}?${new URLSearchParams({
    [CALLBACK_PARAM]: destination,
  })}`
}
