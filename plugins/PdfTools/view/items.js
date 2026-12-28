// How the things put on a page look before they are a part of it. Lengths are in points; `by` is pixels in one.

import { qrOf } from '../work/qr.js'

const svg = (tag, attributes, ...children) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attributes)) if (v !== undefined) node.setAttribute(k, v)
  node.append(...children)
  return node
}
const picture = (w, h, ...children) => svg('svg', { viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'none', class: 'fills' }, ...children)
const strokesOf = (strokes) => strokes.map((s) => (s.length === 1 ? `M${s[0]}l0.01 0` : `M${s[0]}${s.slice(1, -1).map(([x, y], i) => `Q${x} ${y} ${(x + s[i + 2][0]) / 2} ${(y + s[i + 2][1]) / 2}`).join('')}L${s.at(-1)}`)).join('')

export const familyOf = (font) => `pdf-${font}`
/** The files of a font, for words that are bold or italic too. Of the others, the browser and the PDF make their own. */
export const facesOf = (font) =>
  ({
    sans: [['sans', {}], ['bold', { weight: '700' }], ['sans-italic', { style: 'italic' }], ['bold-italic', { weight: '700', style: 'italic' }]],
    serif: [['serif', {}], ['serif-bold', { weight: '700' }], ['serif-italic', { style: 'italic' }], ['serif-bold-italic', { weight: '700', style: 'italic' }]],
  })[font] ?? [[font, {}]]

/** What is drawn in the box of an item: `kind` is how it was put there. */
export function lookOf({ el }, kind, i, { by, urlOf }) {
  const [w, h] = [i.x1 - i.x0, i.y1 - i.y0]
  if (kind === 'picture' || (kind === 'sign' && i.url)) return el('img', { src: i.url ?? urlOf?.(i), alt: '', draggable: 'false', class: 'fills', style: { opacity: (i.alpha ?? 100) / 100 } })
  if (kind === 'sign') {
    if (!i.strokes) return el('span', { class: 'signed', style: { fontFamily: familyOf(i.font), color: i.color, fontSize: `${(h / 1.25) * by}px` } }, i.text)
    return svg('svg', { viewBox: `0 0 ${i.box.w} ${i.box.h}`, class: 'fills', preserveAspectRatio: 'xMinYMin' }, svg('path', { d: strokesOf(i.strokes), fill: 'none', stroke: i.color, 'stroke-width': i.box.wide, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }))
  }
  if (kind === 'qr') {
    let cells = []
    try {
      cells = qrOf(i.code || ' ')
    } catch {
      return el('span', { class: 'said' }, 'This is too long for a QR code')
    }
    const n = cells.length + 4
    return picture(n, n, svg('path', { d: `M0 0h${n}v${n}H0z`, fill: '#fff' }), svg('path', { d: cells.flatMap((row, y) => row.flatMap((dark, x) => (dark ? [`M${x + 2} ${y + 2}h1.02v1.02h-1.02z`] : []))).join(''), fill: i.color }))
  }
  if (kind === 'stamp')
    return el('span', { class: 'stamp', style: { color: i.color, rotate: `${-i.slope}deg`, borderWidth: `${Math.max(1.2, h * 0.05) * by}px`, borderRadius: `${h * 0.12 * by}px` } }, fitted((i.words || 'Approved').toUpperCase(), w * 0.86 * by, h * (i.under ? 0.44 : 0.62) * by), i.under ? el('small', { style: { fontSize: `${h * 0.19 * by}px` } }, i.under) : null)
  if (kind === 'note') return picture(20, 20, svg('path', { d: 'M1 1h18v18H1z', fill: i.color, stroke: '#444', 'stroke-width': 0.8 }), svg('path', { d: 'M5 6.5h10M5 10h10M5 13.5h6', stroke: '#444', 'stroke-width': 0.8 }))
  if (kind === 'shapes') {
    const stroke = { stroke: i.wide ? i.color : 'none', 'stroke-width': i.wide, fill: i.fill ? i.fillColor : 'none' }
    const half = i.wide / 2
    const out = (node) => svg('svg', { viewBox: `0 0 ${w} ${h}`, class: 'fills over', style: `opacity:${i.alpha / 100}` }, ...[node].flat())
    if (i.shape === 'box') return out(svg('rect', { x: 0, y: 0, width: w, height: h, ...stroke }))
    if (i.shape === 'circle') return out(svg('ellipse', { cx: w / 2, cy: h / 2, rx: Math.max(0.1, w / 2 - half * 0), ry: h / 2, ...stroke }))
    const [ax, ay, bx, by2] = [i.fromRight ? w : 0, i.fromBottom ? h : 0, i.fromRight ? 0 : w, i.fromBottom ? 0 : h]
    const wide = Math.max(0.5, i.wide)
    const angle = Math.atan2(by2 - ay, bx - ax)
    const head = i.shape === 'arrow' ? 5 + wide * 3 : 0
    const at = (turn) => `${bx - Math.cos(angle + turn) * head} ${by2 - Math.sin(angle + turn) * head}`
    return out([
      svg('line', { x1: ax, y1: ay, x2: bx - Math.cos(angle) * head * 0.7, y2: by2 - Math.sin(angle) * head * 0.7, stroke: i.color, 'stroke-width': wide, 'stroke-linecap': head ? 'butt' : 'round' }),
      ...(head ? [svg('path', { d: `M${bx} ${by2}L${at(0.42)}L${at(-0.42)}z`, fill: i.color })] : []),
    ])
  }
  if (kind === 'link') return el('span', { class: 'said' }, i.to || 'Where to?')
  if (kind === 'addFields') return el('span', { class: 'said' }, i.name || { text: 'Text', many: 'Notes', check: '✓', list: 'Choice' }[i.field])
  if (kind === 'ink') return svg('svg', { viewBox: `0 0 ${w} ${h}`, class: 'fills over' }, inkOf(i))
  return ''
}
export const inkOf = (i) => svg('path', { d: strokesOf(i.strokes.map((s) => s.map(([x, y]) => [x - i.x0, y - i.y0]))), fill: 'none', stroke: i.color, 'stroke-width': i.wide, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })

let ruler = null
/** Words as large as a box lets them be. */
function fitted(text, wide, high) {
  ruler ??= document.createElement('canvas').getContext('2d')
  ruler.font = `100px "${familyOf('bold')}", sans-serif`
  const node = document.createElement('b')
  node.textContent = text
  node.style.fontSize = `${Math.min(high, (wide / Math.max(1, ruler.measureText(text).width)) * 100)}px`
  return node
}
