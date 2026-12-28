// A signature: drawn, written, or a photo of one. Those made before are kept on this device, if wanted.

import { icon } from '../icons.js'
import { familyOf } from './items.js'

const INKS = ['#1f3a93', '#111111', '#a4202a']

/** Gives back what `sign` puts on a page: { strokes, box, color, ratio }, { text, font, color, ratio } or { bytes, name }. */
export function askSignature(api, { withFont, isInitials = false, name = '' }) {
  const { el } = api
  return new Promise((done) => {
    let given = null
    api.openDialog({
      title: isInitials ? 'Your initials' : 'Your signature', width: 560,
      async open(element, close) {
        let color = INKS[0]
        let way = 'draw'
        let strokes = []
        const end = (what, isKept) => {
          given = { ...what, isKept }
          close()
        }

        // ---- Drawn
        const canvas = el('canvas', { class: 'pad', width: 1040, height: 380, 'aria-label': 'Draw here' })
        const context = canvas.getContext('2d')
        function draw() {
          context.clearRect(0, 0, 1040, 380)
          Object.assign(context, { strokeStyle: color, lineWidth: 6, lineCap: 'round', lineJoin: 'round' })
          for (const s of strokes) {
            context.beginPath()
            context.moveTo(...s[0])
            for (let i = 1; i < s.length - 1; i++) context.quadraticCurveTo(...s[i], (s[i][0] + s[i + 1][0]) / 2, (s[i][1] + s[i + 1][1]) / 2)
            context.lineTo(s.at(-1)[0] + 0.01, s.at(-1)[1])
            context.stroke()
          }
        }
        const at = (e) => {
          const r = canvas.getBoundingClientRect()
          return [((e.clientX - r.left) / r.width) * 1040, ((e.clientY - r.top) / r.height) * 380]
        }
        canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault()
          try {
            canvas.setPointerCapture(e.pointerId)
          } catch {
            // It is drawn all the same.
          }
          strokes.push([at(e)])
          const move = (m) => {
            for (const c of m.getCoalescedEvents?.().length ? m.getCoalescedEvents() : [m]) {
              const [p, last] = [at(c), strokes.at(-1).at(-1)]
              if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 4) strokes.at(-1).push(p)
            }
            draw()
          }
          const up = () => canvas.removeEventListener('pointermove', move)
          canvas.addEventListener('pointermove', move)
          canvas.addEventListener('pointerup', up, { once: true })
          canvas.addEventListener('pointercancel', up, { once: true })
          draw()
          seen()
        })
        const drawn = () => {
          const all = strokes.flat()
          const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])]
          const [x0, y0] = [Math.min(...xs) - 5, Math.min(...ys) - 5]
          const box = { w: Math.max(30, Math.max(...xs) + 5 - x0), h: Math.max(30, Math.max(...ys) + 5 - y0), wide: 6 }
          return { strokes: strokes.map((s) => s.map(([x, y]) => [Math.round(x - x0), Math.round(y - y0)])), box, color, ratio: box.w / box.h }
        }

        // ---- Written
        const words = el('input', { type: 'text', placeholder: isInitials ? 'T. K.' : 'Your name', value: name, 'aria-label': 'Your name', oninput: () => (show(), seen()) })
        let font = 'hand'
        const samples = ['hand', 'script'].map((f) => el('button', { type: 'button', class: 'sample', 'data-font': f, onclick() {
          font = f
          show()
        } }))
        function show() {
          for (const s of samples) {
            Object.assign(s.style, { fontFamily: `"${familyOf(s.dataset.font)}"`, color })
            s.textContent = words.value || words.placeholder
            s.setAttribute('aria-pressed', String(s.dataset.font === font))
          }
        }
        const written = () => {
          context.save()
          context.font = `100px "${familyOf(font)}"`
          const wide = context.measureText(words.value.trim()).width / 100
          context.restore()
          return { text: words.value.trim(), font, color, ratio: Math.max(0.3, wide / 1.25) }
        }

        // ---- A photo
        const file = el('input', { type: 'file', accept: '.png,.jpg,.jpeg,.webp', hidden: true, async onchange() {
          const [f] = file.files
          if (f) end({ bytes: new Uint8Array(await f.arrayBuffer()), name: f.name })
        } })

        const keep = el('input', { type: 'checkbox', role: 'switch', checked: true })
        const use = el('button', { class: 'ra-main', onclick: () => end(way === 'draw' ? drawn() : written(), keep.checked) }, 'Use it')
        const clear = el('button', { class: 'ghost', onclick() {
          strokes = []
          draw()
          seen()
        } }, icon('undo', 16), 'Again')
        const seen = () => {
          use.disabled = way === 'draw' ? !strokes.length : !words.value.trim()
          clear.hidden = way !== 'draw' || !strokes.length
        }
        const parts = { draw: el('div', { class: 'pad-box' }, canvas, el('span', { class: 'base' })), write: el('div', { class: 'written' }, words, samples) }
        const tabs = [['draw', 'Draw'], ['write', 'Write'], ['photo', 'Photo']].map(([id, n]) => el('button', { type: 'button', role: 'radio', onclick() {
          if (id === 'photo') return file.click()
          way = id
          pick()
        }, 'data-value': id }, n))
        function pick() {
          for (const t of tabs) t.setAttribute('aria-checked', String(t.dataset.value === way))
          parts.draw.hidden = way !== 'draw'
          parts.write.hidden = way !== 'write'
          if (way === 'write') words.focus()
          show()
          seen()
        }
        const inks = el('span', { class: 'colors' }, INKS.map((c) => el('button', { type: 'button', class: 'dot', 'aria-label': c, style: { background: c }, onclick() {
          color = c
          mark()
        } })))
        const mark = () => {
          ;[...inks.children].forEach((b, i) => b.setAttribute('aria-pressed', String(INKS[i] === color)))
          draw()
          show()
        }
        element.append(el('div', { class: 'choices', role: 'radiogroup' }, tabs), parts.draw, parts.write, el('div', { class: 'pad-foot' }, inks, clear), el('label', { class: 'switch' }, el('span', {}, 'Keep it on this device for the next time'), keep), el('div', { class: 'ra-buttons' }, el('button', { onclick: close }, 'Cancel'), use), file)
        mark()
        pick()
        await Promise.all([withFont('hand'), withFont('script')])
        show()
      },
      close: () => done(given),
    })
  })
}
