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
export const toBlob = (text, type) => new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type })

/** 75 as 1:15. */
export function clock(seconds) {
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
