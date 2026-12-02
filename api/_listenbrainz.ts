import process from "node:process"

import {
  spotifySearchUrl,
  type NowPlayingResponse,
  type NowPlayingTrack,
} from "../shared/now-playing.js"

const USER_ENDPOINT = "https://api.listenbrainz.org/1/user"
const REQUEST_TIMEOUT_MS = 4_000
const RECENT_LISTEN_COUNT = 5
const USER_AGENT = "portfolio-now-playing"

export class ListenBrainzRequestError extends Error {
  readonly status: number
  readonly retryAfterSeconds: number | null

  constructor(status: number, retryAfterSeconds: number | null = null) {
    super("ListenBrainz request failed")
    this.name = "ListenBrainzRequestError"
    this.status = status
    this.retryAfterSeconds = retryAfterSeconds
  }
}

export class ListenBrainzConfigurationError extends Error {
  constructor() {
    super("ListenBrainz is not configured")
    this.name = "ListenBrainzConfigurationError"
  }
}

export class ListenBrainzTimeoutError extends Error {
  constructor() {
    super("ListenBrainz request timed out")
    this.name = "ListenBrainzTimeoutError"
  }
}

function getUsername() {
  const value = process.env.LISTENBRAINZ_USERNAME?.trim()

  if (!value) {
    throw new ListenBrainzConfigurationError()
  }

  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}

function getRetryAfterSeconds(response: Response) {
  const header = response.headers.get("retry-after")
  if (header === null) return null

  const seconds = Number(header)

  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds)

  const retryAt = Date.parse(header)

  return Number.isNaN(retryAt)
    ? null
    : Math.max(Math.ceil((retryAt - Date.now()) / 1_000), 0)
}

async function fetchUserEndpoint(path: string) {
  const url = `${USER_ENDPOINT}/${encodeURIComponent(getUsername())}/${path}`

  try {
    return await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new ListenBrainzTimeoutError()
    }

    throw error
  }
}

// Returns the `payload` object, or throws a typed error for HTTP failures.
async function readPayload(response: Response): Promise<Record<string, unknown>> {
  if (response.status === 404) throw new ListenBrainzConfigurationError()
  if (response.status === 429) {
    throw new ListenBrainzRequestError(429, getRetryAfterSeconds(response))
  }
  if (!response.ok) throw new ListenBrainzRequestError(response.status)

  let data: unknown
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (!isRecord(data) || !isRecord(data.payload)) {
    throw new Error("Invalid ListenBrainz response")
  }

  return data.payload
}

function listensOf(payload: Record<string, unknown>): unknown[] {
  return Array.isArray(payload.listens) ? payload.listens : []
}

// `listened_at` is in seconds; playing-now listens have no timestamp.
function mapListen(value: unknown, nowPlaying: boolean): NowPlayingTrack | null {
  if (!isRecord(value) || !isRecord(value.track_metadata)) return null

  const metadata = value.track_metadata
  const title = text(metadata.track_name)
  const artist = text(metadata.artist_name)
  if (!title || !artist) return null

  const album = text(metadata.release_name)
  const listenedAt = typeof value.listened_at === "number" ? value.listened_at : Number.NaN
  if (!nowPlaying && !(Number.isFinite(listenedAt) && listenedAt > 0)) return null

  return {
    title,
    artist,
    spotifyUrl: spotifySearchUrl(title, artist),
    ...(album ? { album } : {}),
    ...(nowPlaying ? {} : { playedAt: listenedAt * 1_000 }),
  }
}

export async function getListenBrainzPlayback(): Promise<NowPlayingResponse> {
  const nowPlaying = await readPayload(await fetchUserEndpoint("playing-now"))

  for (const item of listensOf(nowPlaying)) {
    const track = mapListen(item, true)
    if (track) return { status: "playing", track }
  }

  const recent = await readPayload(
    await fetchUserEndpoint(`listens?count=${RECENT_LISTEN_COUNT}`),
  )

  // Listens come newest first; skip any that can't be shown.
  for (const item of listensOf(recent)) {
    const track = mapListen(item, false)
    if (track) return { status: "recent", track }
  }

  return { status: "idle", track: null }
}
