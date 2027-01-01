// What the sound is like, fifty times a second: 13 numbers for its colour (MFCC), and how each of them is changing.

export const RATE = 16000
const HOP = 320
const SIZE = 512
const WINDOW = 400
const BANDS = 26
const KEPT = 13
/** Numbers in a frame, and frames in a second. */
export const WIDE = KEPT * 2
export const FPS = RATE / HOP

const mel = (hz) => 1127 * Math.log(1 + hz / 700)
const tables = (() => {
  const hamming = Float32Array.from({ length: WINDOW }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (WINDOW - 1)))
  const cos = Float32Array.from({ length: SIZE / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE))
  const sin = Float32Array.from({ length: SIZE / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / SIZE))
  const bits = Math.log2(SIZE)
  const order = Uint16Array.from({ length: SIZE }, (_, i) => {
    let r = 0
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b)
    return r
  })
  // The bands, each a triangle over its neighbours' middles.
  const [low, high] = [mel(80), mel(7000)]
  const middles = Array.from({ length: BANDS + 2 }, (_, i) => low + ((high - low) * i) / (BANDS + 1))
  const bands = Array.from({ length: BANDS }, (_, b) => {
    const weights = []
    let from = -1
    for (let k = 1; k < SIZE / 2; k++) {
      const m = mel((k * RATE) / SIZE)
      const w = Math.min((m - middles[b]) / (middles[b + 1] - middles[b]), (middles[b + 2] - m) / (middles[b + 2] - middles[b + 1]))
      if (w > 0) {
        if (from < 0) from = k
        weights.push(w)
      }
    }
    return { from: Math.max(from, 0), weights: Float32Array.from(weights) }
  })
  const dct = Array.from({ length: KEPT }, (_, c) => Float32Array.from({ length: BANDS }, (_, b) => Math.sqrt(2 / BANDS) * Math.cos((Math.PI * c * (b + 0.5)) / BANDS) * (1 + 11 * Math.sin((Math.PI * c) / 22)) * (c ? 1 : 0.5)))
  return { hamming, cos, sin, order, bands, dct }
})()

/**
 * Takes the sound a piece at a time, at RATE, and gives the frames of all of it in the end: a Float32Array of WIDE
 * numbers for each, made even over the whole, so that one microphone is like another.
 */
export function listener() {
  const { hamming, cos, sin, order, bands, dct } = tables
  const pieces = []
  let rest = new Float32Array(0)
  const re = new Float32Array(SIZE)
  const im = new Float32Array(SIZE)
  const energies = new Float32Array(BANDS)
  return {
    add(samples) {
      const all = new Float32Array(rest.length + samples.length)
      all.set(rest)
      all.set(samples, rest.length)
      const count = Math.max(0, Math.floor((all.length - WINDOW) / HOP) + 1)
      const out = new Float32Array(count * KEPT)
      for (let f = 0; f < count; f++) {
        const at = f * HOP
        re.fill(0)
        im.fill(0)
        for (let i = 0; i < WINDOW; i++) re[order[i]] = (all[at + i] - 0.97 * (at + i ? all[at + i - 1] : 0)) * hamming[i]
        for (let half = 1; half < SIZE; half <<= 1) {
          const step = SIZE / 2 / half
          for (let i = 0; i < SIZE; i += half << 1)
            for (let k = 0, t = 0; k < half; k++, t += step) {
              const a = i + k
              const b = a + half
              const x = re[b] * cos[t] - im[b] * sin[t]
              const y = re[b] * sin[t] + im[b] * cos[t]
              re[b] = re[a] - x
              im[b] = im[a] - y
              re[a] += x
              im[a] += y
            }
        }
        for (let b = 0; b < BANDS; b++) {
          const { from, weights } = bands[b]
          let sum = 1e-7
          for (let i = 0; i < weights.length; i++) sum += weights[i] * (re[from + i] ** 2 + im[from + i] ** 2)
          energies[b] = Math.log(sum)
        }
        for (let c = 0; c < KEPT; c++) {
          let sum = 0
          for (let b = 0; b < BANDS; b++) sum += dct[c][b] * energies[b]
          out[f * KEPT + c] = sum
        }
      }
      pieces.push(out)
      rest = all.slice(count * HOP)
    },
    end() {
      const n = pieces.reduce((sum, p) => sum + p.length, 0) / KEPT
      const frames = new Float32Array(n * WIDE)
      let row = 0
      for (const piece of pieces) for (let i = 0; i < piece.length; i += KEPT, row++) for (let c = 0; c < KEPT; c++) frames[row * WIDE + c] = piece[i + c]
      const reach = 2
      for (let t = 0; t < n; t++)
        for (let c = 0; c < KEPT; c++) {
          let sum = 0
          for (let r = 1; r <= reach; r++) sum += r * (frames[Math.min(n - 1, t + r) * WIDE + c] - frames[Math.max(0, t - r) * WIDE + c])
          frames[t * WIDE + KEPT + c] = sum / 10
        }
      for (let c = 0; c < WIDE; c++) {
        let [sum, squares] = [0, 0]
        for (let i = c; i < frames.length; i += WIDE) {
          sum += frames[i]
          squares += frames[i] ** 2
        }
        const middle = sum / n
        const spread = Math.sqrt(Math.max(1e-6, squares / n - middle * middle))
        for (let i = c; i < frames.length; i += WIDE) frames[i] = (frames[i] - middle) / spread
      }
      return frames
    },
  }
}
