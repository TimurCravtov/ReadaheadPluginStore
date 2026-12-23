// A recording as text and back: what a plugin keeps is JSON, which has no bytes.

/** All that the plugin keeps may take this much, counted as the app does: each item's key and JSON, and a little more. */
const MOST = 5 * 1024 * 1024
const EACH = 50
/** Left free for what is kept beside the sound: the words, the book and so on. */
const ASIDE = 4000

const sizeOf = (text) => new TextEncoder().encode(text).length

export const usedBy = (items) => Object.entries(items).reduce((sum, [key, value]) => sum + sizeOf(key) + sizeOf(JSON.stringify(value)) + EACH, 0)
/** How many bytes of sound still fit: as text they take a third more. */
export const roomIn = (items) => Math.max(0, Math.floor(((MOST - usedBy(items) - ASIDE) * 3) / 4))
export const mostKept = MOST

export function toText(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}
export const toBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

/** What a file of it is called, such as "Moby Dick 2026-12-23 18.50.webm". */
export function fileName({ book, at, type }) {
  const [, kind] = /^audio\/(\w+)/.exec(type) ?? []
  const day = new Date(at)
  const two = (n) => String(n).padStart(2, '0')
  const when = `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())} ${two(day.getHours())}.${two(day.getMinutes())}`
  return `${[...book.title].slice(0, 40).join('').trim()} ${when}.${kind === 'mp4' ? 'm4a' : kind}`
}

/** 75 as 1:15. */
export function clock(seconds) {
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
