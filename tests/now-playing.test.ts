import type { VercelRequest, VercelResponse } from '@vercel/node'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { isNowPlayingResponse } from '../shared/now-playing'

const LISTENBRAINZ_ORIGIN = 'https://api.listenbrainz.org'
const USER_PATH = '/1/user/test-user/'

const metadata = {
  artist_name: ' Kanye West ',
  track_name: '  Runaway  ',
  release_name: 'My Beautiful Dark Twisted Fantasy',
  additional_info: {},
}
const playedAtSeconds = 1_762_400_000
const playingListen = { track_metadata: metadata }
const playedListen = { track_metadata: metadata, listened_at: playedAtSeconds }

const expectedTrack = {
  title: 'Runaway',
  artist: 'Kanye West',
  spotifyUrl: 'https://open.spotify.com/search/Runaway%20Kanye%20West',
  album: 'My Beautiful Dark Twisted Fantasy',
}
const expectedPlayedTrack = { ...expectedTrack, playedAt: playedAtSeconds * 1_000 }

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })
}

function playingNow(listens: unknown[]) {
  return jsonResponse({ payload: { count: listens.length, listens, playing_now: true, user_id: 'test-user' } })
}

function listens(items: unknown[]) {
  return jsonResponse({ payload: { count: items.length, listens: items, user_id: 'test-user', latest_listen_ts: 0 } })
}

function makeResponse() {
  const headers = new Map<string, string>()
  const response = {
    statusCode: 200,
    body: undefined as unknown,
    setHeader(name: string, value: string) {
      headers.set(name.toLowerCase(), value)
      return this
    },
    status(code: number) {
      this.statusCode = code
      return this
    },
    json(body: unknown) {
      this.body = body
      return this
    },
  }

  return { ...response, headers } as typeof response & { headers: Map<string, string> }
}

async function invoke(
  method = 'GET',
  query: Record<string, string> = {},
  options: { resetModules?: boolean } = {},
) {
  if (options.resetModules !== false) vi.resetModules()
  const { default: handler } = await import('../api/now-playing')
  const request = { method, query } as unknown as VercelRequest
  const response = makeResponse()

  await handler(request, response as unknown as VercelResponse)
  return response
}

// Routes ListenBrainz requests by endpoint: `playing-now` or `listens`.
function mockListenBrainzFetch(route: (endpoint: string, url: URL) => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input))

    if (url.origin === LISTENBRAINZ_ORIGIN && url.pathname.startsWith(USER_PATH)) {
      const endpoint = url.pathname.slice(USER_PATH.length)
      return route(endpoint, url)
    }

    throw new Error(`Unexpected fetch URL: ${url}`)
  })

  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('GET /api/now-playing', () => {
  beforeEach(() => {
    vi.stubEnv('LISTENBRAINZ_USERNAME', 'test-user')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('maps a playing-now listen into the public response shape', async () => {
    const fetchMock = mockListenBrainzFetch(() => playingNow([playingListen]))

    const response = await invoke()

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({ status: 'playing', track: expectedTrack })
    expect(response.headers.get('cache-control')).toContain('s-maxage=30')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${LISTENBRAINZ_ORIGIN}${USER_PATH}playing-now`)
  })

  it('returns the latest listen with its play time when nothing is playing', async () => {
    mockListenBrainzFetch((endpoint) =>
      endpoint === 'playing-now' ? playingNow([]) : listens([playedListen]),
    )

    const response = await invoke()

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({ status: 'recent', track: expectedPlayedTrack })
  })

  it('requests a small bounded number of recent listens', async () => {
    const fetchMock = mockListenBrainzFetch((endpoint, url) =>
      endpoint === 'playing-now' ? playingNow([]) : listens([playedListen]),
    )

    await invoke()

    const recentCall = fetchMock.mock.calls.map((call) => new URL(String(call[0])))
      .find((url) => url.pathname.endsWith('/listens'))
    expect(recentCall?.searchParams.get('count')).toBe('5')
  })

  it('omits an empty album', async () => {
    mockListenBrainzFetch((endpoint) =>
      endpoint === 'playing-now'
        ? playingNow([])
        : listens([{ listened_at: playedAtSeconds, track_metadata: { ...metadata, release_name: '   ' } }]),
    )

    const response = await invoke()

    expect(response.body).toEqual({
      status: 'recent',
      track: {
        title: 'Runaway',
        artist: 'Kanye West',
        spotifyUrl: 'https://open.spotify.com/search/Runaway%20Kanye%20West',
        playedAt: playedAtSeconds * 1_000,
      },
    })
  })

  it('skips unmappable listens to serve the most recent playable track', async () => {
    mockListenBrainzFetch((endpoint) =>
      endpoint === 'playing-now'
        ? playingNow([])
        : listens([
            { track_metadata: { ...metadata, track_name: '   ' }, listened_at: playedAtSeconds },
            { track_metadata: metadata, listened_at: 'not-a-timestamp' },
            playedListen,
          ]),
    )

    const response = await invoke()

    expect(response.body).toEqual({ status: 'recent', track: expectedPlayedTrack })
  })

  it('returns idle when there is no listening history', async () => {
    mockListenBrainzFetch((endpoint) => (endpoint === 'playing-now' ? playingNow([]) : listens([])))

    const response = await invoke()

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({ status: 'idle', track: null })
  })

  it('keeps serving the last played track when the history comes back empty', async () => {
    let currentTime = Date.now()
    vi.spyOn(Date, 'now').mockImplementation(() => currentTime)

    let recent: unknown[] = [playedListen]
    mockListenBrainzFetch((endpoint) => (endpoint === 'playing-now' ? playingNow([]) : listens(recent)))

    const first = await invoke()
    expect(first.body).toEqual({ status: 'recent', track: expectedPlayedTrack })

    currentTime += 2 * 60 * 1000 + 1
    recent = []

    const second = await invoke('GET', {}, { resetModules: false })
    expect(second.statusCode).toBe(200)
    expect(second.body).toEqual({ status: 'recent', track: expectedPlayedTrack })
  })

  it('serves the last track and backs off when ListenBrainz is rate limited', async () => {
    let currentTime = Date.now()
    vi.spyOn(Date, 'now').mockImplementation(() => currentTime)

    let rateLimited = false
    const fetchMock = mockListenBrainzFetch(() =>
      rateLimited
        ? jsonResponse({ code: 429, error: 'Rate limit exceeded' }, 429, { 'Retry-After': '30' })
        : playingNow([playingListen]),
    )

    const first = await invoke()
    expect(first.statusCode).toBe(200)
    expect(first.body).toEqual({ status: 'playing', track: expectedTrack })

    // Expire the shared playback snapshot so the next refresh reaches ListenBrainz.
    currentTime += 2 * 60 * 1000 + 1
    rateLimited = true
    const second = await invoke('GET', {}, { resetModules: false })
    expect(second.statusCode).toBe(200)
    expect(second.body).toEqual({ status: 'recent', track: expectedTrack })
    expect(second.headers.get('retry-after')).toBe('30')
    expect(second.headers.get('cache-control')).toBe('no-store')

    // While the rate limit window is active, the cached track is served
    // without contacting ListenBrainz again.
    const callsAfterSecond = fetchMock.mock.calls.length
    const third = await invoke('GET', {}, { resetModules: false })
    expect(third.statusCode).toBe(200)
    expect(third.body).toEqual({ status: 'recent', track: expectedTrack })
    expect(fetchMock.mock.calls.length).toBe(callsAfterSecond)
  })

  it('reports an unknown user as unavailable configuration', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockListenBrainzFetch(() => jsonResponse({ code: 404, error: 'Not found' }, 404))

    const response = await invoke()

    expect(response.statusCode).toBe(503)
    expect(response.headers.get('retry-after')).toBe('60')
    expect(errorLog).toHaveBeenCalledWith(
      '[spotify] now-playing request failed',
      expect.objectContaining({ kind: 'configuration' }),
    )
  })

  it('reports a missing username as unavailable without contacting ListenBrainz', async () => {
    vi.stubEnv('LISTENBRAINZ_USERNAME', '')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const response = await invoke()

    expect(response.statusCode).toBe(503)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('coalesces concurrent requests into a single upstream fetch', async () => {
    const pending: Array<(response: Response) => void> = []
    const fetchMock = mockListenBrainzFetch(() => {
      const deferred = Promise.withResolvers<Response>()
      pending.push(deferred.resolve)
      return deferred.promise
    })

    vi.resetModules()
    const { default: handler } = await import('../api/now-playing')

    const runHandler = async () => {
      const request = { method: 'GET', query: {} } as unknown as VercelRequest
      const response = makeResponse()
      await handler(request, response as unknown as VercelResponse)
      return response
    }

    const first = runHandler()
    await vi.waitFor(() => expect(pending).toHaveLength(1))

    // The second request joins the in-flight refresh instead of starting its
    // own upstream call.
    const second = runHandler()
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(pending).toHaveLength(1)

    pending[0](playingNow([playingListen]))
    const [firstResponse, secondResponse] = await Promise.all([first, second])

    expect(firstResponse.statusCode).toBe(200)
    expect(firstResponse.body).toEqual({ status: 'playing', track: expectedTrack })
    expect(firstResponse.headers.get('cache-control')).toContain('s-maxage=30')
    expect(secondResponse.statusCode).toBe(200)
    expect(secondResponse.body).toEqual({ status: 'recent', track: expectedTrack })
    expect(secondResponse.headers.get('cache-control')).toBe('no-store')

    // The shared snapshot answers later requests until its two-minute cache expires.
    const third = await runHandler()

    expect(third.statusCode).toBe(200)
    expect(third.body).toEqual({ status: 'playing', track: expectedTrack })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('rejects unsupported methods and unexpected query parameters without contacting ListenBrainz', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const methodResponse = await invoke('POST')
    const queryResponse = await invoke('GET', { extra: 'value' })

    expect(methodResponse.statusCode).toBe(405)
    expect(methodResponse.headers.get('allow')).toBe('GET')
    expect(queryResponse.statusCode).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('isNowPlayingResponse', () => {
  const track = { title: 'Runaway', artist: 'Kanye West', spotifyUrl: expectedTrack.spotifyUrl }

  it('accepts Spotify track and search links', () => {
    expect(isNowPlayingResponse({ status: 'recent', track })).toBe(true)
    expect(
      isNowPlayingResponse({
        status: 'recent',
        track: { ...track, spotifyUrl: 'https://open.spotify.com/track/3DK6m7It6Pw857FcQftMds' },
      }),
    ).toBe(true)
  })

  it('accepts Spotify album art', () => {
    expect(
      isNowPlayingResponse({
        status: 'recent',
        track: { ...track, imageUrl: 'https://i.scdn.co/image/ab67616d00001e02ff9ca10b55ce82ae553c8228' },
      }),
    ).toBe(true)
  })

  it('rejects covers from other hosts and invalid play times', () => {
    expect(
      isNowPlayingResponse({ status: 'recent', track: { ...track, imageUrl: 'https://example.com/cover.jpg' } }),
    ).toBe(false)
    expect(
      isNowPlayingResponse({
        status: 'recent',
        track: { ...track, imageUrl: 'https://lastfm.freetls.fastly.net/i/u/300x300/96b9e27b681c7bcc96d4bfdd2bd1c3c5.png' },
      }),
    ).toBe(false)
    expect(isNowPlayingResponse({ status: 'recent', track: { ...track, playedAt: -1 } })).toBe(false)
    expect(isNowPlayingResponse({ status: 'recent', track: { ...track, album: '' } })).toBe(false)
  })
})
