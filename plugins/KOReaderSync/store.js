// What the plugin keeps, on this device only: the account, what this device is called on the server, the places it knows
// of (`seen`) and those still to be sent (`waiting`), both by KOReader's name for the book.

const whole = (kept) => ({ account: null, deviceId: '', hinted: false, ...kept, seen: { ...kept?.seen }, waiting: { ...kept?.waiting } })

export async function openStore(api) {
  let now = whole(await api.data.load())
  api.data.onChange((kept) => (now = whole(kept)))
  const store = {
    get: () => now,
    async change(f) {
      const next = whole(now)
      f(next)
      now = next
      await api.data.save(next)
    },
  }
  // KOReader tells devices apart by this, to pass over what it sent itself.
  if (!now.deviceId) await store.change((s) => (s.deviceId = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()))
  return store
}
