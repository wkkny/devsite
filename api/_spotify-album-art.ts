import process from "node:process"

import {
  isAlbumImageUrl,
  type NowPlayingResponse,
  type NowPlayingTrack,
} from "../shared/now-playing.js"

const TOKEN_URL = "https://accounts.spotify.com/api/token"
const SEARCH_URL = "https://api.spotify.com/v1/search"
const REQUEST_TIMEOUT_MS = 3_000
const SEARCH_LIMIT = 5
const TARGET_IMAGE_WIDTH = 300
// Refresh the token a minute early so a request never starts with an expiring one.
const TOKEN_REFRESH_MARGIN_MS = 60_000

type SpotifyImage = { url?: unknown; width?: unknown }
type SpotifyTrackItem = {
  album?: { name?: unknown; images?: unknown }
}

let cachedToken: { value: string; expiresAt: number } | null = null

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function timeoutSignal() {
  return AbortSignal.timeout(REQUEST_TIMEOUT_MS)
}

async function getAccessToken(clientId: string, clientSecret: string): Promise<string> {
  const now = Date.now()
  if (cachedToken && cachedToken.expiresAt - TOKEN_REFRESH_MARGIN_MS > now) {
    return cachedToken.value
  }

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
    signal: timeoutSignal(),
  })

  if (!response.ok) throw new Error(`Spotify token request failed: ${response.status}`)

  const data: unknown = await response.json()
  if (
    !isRecord(data) ||
    typeof data.access_token !== "string" ||
    typeof data.expires_in !== "number"
  ) {
    throw new Error("Invalid Spotify token response")
  }

  cachedToken = {
    value: data.access_token,
    expiresAt: now + data.expires_in * 1_000,
  }
  return cachedToken.value
}

// Search quotes break the query syntax, so drop them from the names.
function searchTerm(value: string) {
  return value.replaceAll('"', "").trim()
}

// Picks the image closest to 300px wide, falling back to the first one listed.
function pickImageUrl(images: unknown): string | undefined {
  if (!Array.isArray(images)) return undefined

  let best: { url: string; distance: number } | undefined
  for (const image of images as SpotifyImage[]) {
    if (!isRecord(image) || typeof image.url !== "string") continue

    const width = typeof image.width === "number" ? image.width : TARGET_IMAGE_WIDTH
    const distance = Math.abs(width - TARGET_IMAGE_WIDTH)
    if (!best || distance < best.distance) best = { url: image.url, distance }
  }

  return best?.url
}

function findAlbumArt(items: SpotifyTrackItem[], album: string | undefined) {
  const wanted = album?.toLocaleLowerCase()
  const albumMatches = (item: SpotifyTrackItem) =>
    wanted !== undefined &&
    typeof item.album?.name === "string" &&
    item.album.name.toLocaleLowerCase() === wanted

  // Prefer the result from the same album so reissues and compilations don't win.
  const ordered = [...items.filter(albumMatches), ...items.filter((item) => !albumMatches(item))]

  for (const item of ordered) {
    const url = pickImageUrl(item.album?.images)
    if (url && isAlbumImageUrl(url)) return url
  }

  return undefined
}

async function lookupAlbumArt(track: NowPlayingTrack): Promise<string | undefined> {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim()
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim()
  // Without credentials, the widget just shows no artwork.
  if (!clientId || !clientSecret) return undefined

  const token = await getAccessToken(clientId, clientSecret)
  const params = new URLSearchParams({
    q: `track:"${searchTerm(track.title)}" artist:"${searchTerm(track.artist)}"`,
    type: "track",
    limit: String(SEARCH_LIMIT),
  })

  const response = await fetch(`${SEARCH_URL}?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: timeoutSignal(),
  })

  if (!response.ok) throw new Error(`Spotify search failed: ${response.status}`)

  const data: unknown = await response.json()
  const items = isRecord(data) && isRecord(data.tracks) && Array.isArray(data.tracks.items)
    ? (data.tracks.items as SpotifyTrackItem[])
    : []

  return findAlbumArt(items, track.album)
}

// Adds Spotify album art to a playback response. Any failure leaves the track
// as it was, so a Spotify outage never hides what's playing.
export async function withAlbumArt(playback: NowPlayingResponse): Promise<NowPlayingResponse> {
  const track = playback.track
  if (!track || track.imageUrl) return playback

  try {
    const imageUrl = await lookupAlbumArt(track)
    return imageUrl ? { ...playback, track: { ...track, imageUrl } } : playback
  } catch (error) {
    console.error("[spotify] album art lookup failed", {
      kind: error instanceof Error ? error.name : "unknown",
    })
    return playback
  }
}
