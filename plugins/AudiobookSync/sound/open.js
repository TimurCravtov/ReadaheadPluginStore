// The recordings the reader picked, whatever they are of.
import { RATE } from '../match/features.js'
import { openMp3 } from './mp3.js'
import { openMp4 } from './mp4.js'

/** What can be picked. */
export const ACCEPTED = '.mp3,.m4a,.m4b,.mp4,audio/mpeg,audio/mp4,audio/x-m4a,audio/x-m4b'

/** As in mp3.js and mp4.js. Rejected with a `reason`: 'protected', or 'kind' if it is something else. */
export async function openSound(file) {
  const sound = (await openMp4(file)) ?? (await openMp3(file))
  if (!sound) throw Object.assign(new Error(`${file.name} is not an MP3 or M4A`), { reason: 'kind' })
  return sound
}

/** The sound itself, from one second to another: samples, so many a second, with all channels in one. */
export async function samplesOf(sound, from, to, rate = RATE) {
  const { bytes, skip } = await sound.piece(from, Math.min(to, sound.seconds))
  const decoded = await new OfflineAudioContext(1, 1, rate).decodeAudioData(bytes)
  const start = Math.round(skip * rate)
  const length = Math.max(0, Math.min(decoded.length - start, Math.round((to - from) * rate)))
  const out = new Float32Array(length)
  for (let c = 0; c < decoded.numberOfChannels; c++) {
    const own = decoded.getChannelData(c)
    for (let i = 0; i < length; i++) out[i] += own[start + i] / decoded.numberOfChannels
  }
  return out
}
