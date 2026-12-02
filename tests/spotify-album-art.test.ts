import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { withAlbumArt } from '../api/_spotify-album-art'
import type { NowPlayingResponse } from '../shared/now-playing'

const TOKEN_URL = 'https://accounts.spotify.com/api/token'
const SEARCH_ORIGIN = 'https://api.spotify.com/v1/search'
const cover300 = 'https://i.scdn.co/image/ab67616d00001e02ff9ca10b55ce82ae553c8228'
const coverSmall = 'https://i.scdn.co/image/ab67616d00004851ff9ca10b55ce82ae553c8228'
const coverLarge = 'https://i.scdn.co/image/ab67616d0000b273ff9ca10b55ce82ae553c8228'

const playback: NowPlayingResponse = {
  status: 'recent',
  track: {
    title: 'Runaway',
    artist: 'Kanye West',
    spotifyUrl: 'https://open.spotify.com/search/Runaway%20Kanye%20West',
    album: 'My Beautiful Dark Twisted Fantasy',
    playedAt: 1_762_400_000_000,
  },
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function spotifyTrack(albumName: string, images: Array<{ url: string; width: number }>) {
  return { album: { name: albumName, images } }
}

const images = [
  { url: coverLarge, width: 640 },
  { url: cover300, width: 300 },
  { url: coverSmall, width: 64 },
]

// Each test gets fresh module state so the cached token doesn't leak between them.
async function load() {
  vi.resetModules()
  return (await import('../api/_spotify-album-art')).withAlbumArt
}

function mockSpotify(search: () => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url === TOKEN_URL) return jsonResponse({ access_token: 'token-1', token_type: 'bearer', expires_in: 3600 })
    if (url.startsWith(`${SEARCH_ORIGIN}?`)) return search()
    throw new Error(`Unexpected fetch URL: ${url}`)
  })

  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('withAlbumArt', () => {
  beforeEach(() => {
    vi.stubEnv('SPOTIFY_CLIENT_ID', 'client-id')
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', 'client-secret')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('attaches the ~300px image from the matching album', async () => {
    const withAlbumArt = await load()
    const fetchMock = mockSpotify(() =>
      jsonResponse({
        tracks: {
          items: [
            spotifyTrack('Greatest Hits', images),
            spotifyTrack('My Beautiful Dark Twisted Fantasy', images),
          ],
        },
      }),
    )

    const result = await withAlbumArt(playback)

    expect(result.track?.imageUrl).toBe(cover300)
    expect(result.track?.album).toBe('My Beautiful Dark Twisted Fantasy')

    const searchUrl = new URL(String(fetchMock.mock.calls[1][0]))
    expect(searchUrl.searchParams.get('q')).toBe('track:"Runaway" artist:"Kanye West"')
    expect(searchUrl.searchParams.get('type')).toBe('track')
    expect(fetchMock.mock.calls[1][1]?.headers).toEqual({ Authorization: 'Bearer token-1' })
  })

  it('falls back to the first result when no album matches', async () => {
    const withAlbumArt = await load()
    mockSpotify(() => jsonResponse({ tracks: { items: [spotifyTrack('Other', images)] } }))

    const result = await withAlbumArt(playback)

    expect(result.track?.imageUrl).toBe(cover300)
  })

  it('reuses the access token across lookups', async () => {
    const withAlbumArt = await load()
    const fetchMock = mockSpotify(() => jsonResponse({ tracks: { items: [spotifyTrack('X', images)] } }))

    await withAlbumArt(playback)
    await withAlbumArt(playback)

    const tokenCalls = fetchMock.mock.calls.filter(([input]) => String(input) === TOKEN_URL)
    expect(tokenCalls).toHaveLength(1)
  })

  it('leaves the playback unchanged when Spotify has no matching art', async () => {
    const withAlbumArt = await load()
    mockSpotify(() => jsonResponse({ tracks: { items: [] } }))

    expect(await withAlbumArt(playback)).toEqual(playback)
  })

  it('leaves the playback unchanged when Spotify fails', async () => {
    const withAlbumArt = await load()
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    mockSpotify(() => jsonResponse({ error: { status: 429 } }, 429))

    expect(await withAlbumArt(playback)).toEqual(playback)
    expect(errorLog).toHaveBeenCalledWith('[spotify] album art lookup failed', expect.any(Object))
  })

  it('skips Spotify entirely without credentials', async () => {
    vi.stubEnv('SPOTIFY_CLIENT_ID', '')
    const withAlbumArt = await load()
    const fetchMock = mockSpotify(() => jsonResponse({}))

    expect(await withAlbumArt(playback)).toEqual(playback)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not look up art for idle or already-illustrated playback', async () => {
    const withAlbumArt = await load()
    const fetchMock = mockSpotify(() => jsonResponse({}))

    const idle: NowPlayingResponse = { status: 'idle', track: null }
    const illustrated: NowPlayingResponse = {
      status: 'recent',
      track: { ...playback.track!, imageUrl: cover300 },
    }

    expect(await withAlbumArt(idle)).toEqual(idle)
    expect(await withAlbumArt(illustrated)).toEqual(illustrated)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('strips quotes from the search terms', async () => {
    const withAlbumArt = await load()
    const fetchMock = mockSpotify(() => jsonResponse({ tracks: { items: [] } }))

    await withAlbumArt({
      status: 'playing',
      track: { title: 'Say "Hi"', artist: 'Band', spotifyUrl: 'https://open.spotify.com/search/x' },
    })

    const searchUrl = new URL(String(fetchMock.mock.calls[1][0]))
    expect(searchUrl.searchParams.get('q')).toBe('track:"Say Hi" artist:"Band"')
  })
})
