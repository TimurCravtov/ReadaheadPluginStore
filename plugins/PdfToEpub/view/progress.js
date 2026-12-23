// How far the reading of scans has got, in words and as a part of 1: for the desk, and for the dialog that waits for it.

export function scansSoFar(t, app, session) {
  const minutes = (ms) => (ms < 50_000 ? t.lessThanMinute : ms < 5_400_000 ? t.minutes(Math.max(1, Math.round(ms / 60_000))) : t.hours((ms / 3_600_000).toLocaleString(app.language, { maximumFractionDigits: 1 })))
  const read = session.scansRead()
  const all = session.scansLeft() + read
  const time = session.timeLeft()
  const reading = session.pages.find((p) => p.state === 'reading')
  return { line: `${t.readingScans(Math.min(all, read + 1), all)}${time && !session.paused ? ` · ${minutes(time)}` : ''}`, part: (read + (reading?.part ?? 0)) / all }
}
