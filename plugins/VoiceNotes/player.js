// Playing the notes, one at a time.
import { icon } from './icons.js'
import { clock, toBytes } from './sound.js'

export function players(api, t) {
  const { el } = api
  let playing = null
  const links = []

  /** A button, a slider and a clock for one note. */
  function player(note) {
    let audio = null
    const button = el('button', { class: 'play', onclick: () => (audio && !audio.paused ? audio.pause() : play()) })
    const slider = el('input', { type: 'range', min: 0, max: note.seconds, step: 0.1, value: 0, 'aria-label': t.position, oninput: () => (sound().currentTime = slider.valueAsNumber) })
    const time = el('span', { class: 'time' })

    const draw = () => {
      const on = !!audio && !audio.paused
      button.replaceChildren(icon(on ? 'pause' : 'play'))
      button.title = on ? t.pause : t.play
      button.setAttribute('aria-label', button.title)
      const at = audio?.currentTime ?? 0
      slider.value = at
      slider.style.setProperty('--at', `${(at / note.seconds) * 100}%`)
      time.textContent = clock(at || on ? at : note.seconds)
    }
    const failed = () => api.notice(t.cannotPlay)

    /** The sound is only unpacked when it is wanted. */
    function sound() {
      if (audio) return audio
      const link = URL.createObjectURL(new Blob([toBytes(note.audio)], { type: note.type }))
      links.push(link)
      audio = new Audio(link)
      for (const event of ['play', 'pause', 'timeupdate', 'seeked']) audio.addEventListener(event, draw)
      audio.addEventListener('ended', () => ((audio.currentTime = 0), draw()))
      audio.addEventListener('error', failed)
      return audio
    }
    function play() {
      if (playing !== audio) playing?.pause()
      playing = sound()
      // Paused before it began is no failure; what cannot be played is told by 'error'.
      playing.play().catch(() => {})
    }
    draw()
    return el('div', { class: 'player' }, button, slider, time)
  }

  return {
    player,
    pause: () => playing?.pause(),
    /** The notes are no longer on show. */
    close() {
      playing?.pause()
      playing = null
      for (const link of links.splice(0)) URL.revokeObjectURL(link)
    },
  }
}
