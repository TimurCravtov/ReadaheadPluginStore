// The part of the dialog that records: a button, then a clock, a meter and what to do with the recording.
import { icon } from './icons.js'
import { clock } from './sound.js'

const BITRATES = { low: 16_000, standard: 32_000, high: 64_000 }
const BARS = 36
/** Shorter than this, the button was pressed by mistake. */
const LEAST = 0.6
const EVERY = 80

/** `room`: how many bytes still fit. `save`: keep a recording. */
export function recorderFor(api, t, { room, save }) {
  const { el, settings } = api
  const box = el('div', { class: 'recorder' })
  /** The recording that is going on. */
  let now = null
  let closed = false

  const show = (...children) => {
    box.replaceChildren(...children)
    box.querySelector('[autofocus]')?.focus()
  }

  function idle(message) {
    show(
      el('button', { class: 'ra-main record', autofocus: true, onclick: start }, icon('mic', 20), t.record),
      ...(message ? [el('p', { class: 'ra-quiet', role: 'alert' }, message)] : []),
    )
  }

  async function start() {
    const space = room()
    if (space < 20_000) return idle(t.full)
    show(el('p', { class: 'ra-quiet' }, t.asking))
    const most = settings.get('most') * 60
    try {
      now = await api.microphone.record({
        format: settings.get('format'),
        bitrate: BITRATES[settings.get('quality')],
        noiseReduction: settings.get('noise'),
        most,
      })
    } catch (e) {
      return closed ? undefined : idle(t[e.reason] ?? e.message)
    }
    follow(now, most, space)
  }

  /** Show how it is going until it ends. */
  async function follow(recording, most, space) {
    let paused = false
    const time = el('span', { class: 'time' }, clock(0))
    const bars = Array.from({ length: BARS }, () => el('i'))
    const levels = new Array(BARS).fill(0)
    const pause = el('button', {
      async onclick() {
        paused = !paused
        pause.textContent = paused ? t.goOn : t.pause
        await (paused ? recording.pause() : recording.resume())
      },
    }, t.pause)
    show(
      el('div', { class: 'going' }, time, el('div', { class: 'meter', 'aria-hidden': 'true' }, bars), el('span', { class: 'time ra-quiet' }, clock(most))),
      el(
        'div',
        { class: 'ra-buttons' },
        el('button', { class: 'ghost away', onclick: discard }, t.discard),
        pause,
        el('button', { class: 'ra-main', autofocus: true, onclick: () => end() }, t.save),
      ),
    )
    while (now === recording) {
      const { seconds, size, level, over } = await recording.now().catch(() => ({ over: true }))
      if (now !== recording) return
      // It ended by itself, or half a second more might not fit.
      if (over || size > space - 10_000) return end()
      time.textContent = clock(seconds)
      if (!paused) {
        levels.push(level)
        levels.shift()
        bars.forEach((bar, i) => (bar.style.height = `${Math.max(8, levels[i] * 100)}%`))
      }
      await new Promise((done) => setTimeout(done, EVERY))
    }
  }

  async function discard() {
    const was = now
    now = null
    idle()
    await was?.cancel()
  }

  async function end() {
    const was = now
    now = null
    if (!was) return
    const got = await was.stop()
    if (got.seconds < LEAST || !got.bytes.length) return idle(t.tooShort)
    await keep(got)
  }

  async function keep(got) {
    try {
      await save(got)
      idle()
    } catch (e) {
      // What was said is not lost with it: there may be room after a note is deleted.
      console.warn(e)
      if (closed) return void api.notice(t.notSaved)
      show(
        el('p', { role: 'alert' }, t.notSaved),
        el('div', { class: 'ra-buttons' }, el('button', { class: 'ghost away', onclick: () => idle() }, t.discard), el('button', { class: 'ra-main', autofocus: true, onclick: () => keep(got) }, t.again)),
      )
    }
  }

  idle()
  return {
    box,
    start,
    /** The dialog closed: what was said until then is kept. */
    close() {
      closed = true
      return end()
    },
  }
}
