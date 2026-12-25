// Makes the paper white all over, and leaves what is on it in its own colours: a photo has shadows, and the yellow of a
// lamp. What is paper is found from tile to tile, as its light changes slowly; at the edge of a picture it jumps.

const TILE = 32
/** More than this from one tile to the next is not a shadow. */
const JUMP = 0.14

/**
 * What each share of the light of the paper becomes. The other side of the sheet shines through a little, so what is nearly
 * paper is paper; and ink that is a little out of focus is pale, so it is made darker.
 */
const TONE = Uint8Array.from({ length: 256 }, (_, i) => Math.min(255, 255 * (i / 255 / 0.93) ** 1.7))

/** The light of the paper in each tile, for red, green and blue: { columns, rows, light: [r, g, b, r, …] }. */
function paperIn({ width, height, data }) {
  const [columns, rows] = [Math.max(1, Math.round(width / TILE)), Math.max(1, Math.round(height / TILE))]
  const light = new Float32Array(columns * rows * 3)
  const counts = new Uint32Array(256)
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++) {
      const [x0, x1] = [Math.floor((c * width) / columns), Math.floor(((c + 1) * width) / columns)]
      const [y0, y1] = [Math.floor((r * height) / rows), Math.floor(((r + 1) * height) / rows)]
      for (let k = 0; k < 3; k++) {
        counts.fill(0)
        let all = 0
        for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) counts[data[(y * width + x) * 4 + k]]++, all++
        let left = all * 0.2
        let v = 255
        while (v > 1 && (left -= counts[v]) > 0) v--
        light[(r * columns + c) * 3 + k] = v
      }
    }
  /** The tiles around each. */
  const around = Array.from({ length: columns * rows }, (_, i) => {
    const c = i % columns
    return [c > 0 ? i - 1 : -1, c < columns - 1 ? i + 1 : -1, i - columns, i + columns < columns * rows ? i + columns : -1].filter((j) => j >= 0)
  })
    const isNear = (i, j, most) => [0, 1, 2].every((k) => Math.abs(light[i * 3 + k] - light[j * 3 + k]) < most * Math.max(light[i * 3 + k], light[j * 3 + k]))

  // The tiles that hang together. The paper is most of a page.
  const part = new Int32Array(columns * rows)
  const parts = [[]]
  for (let i = 0; i < part.length; i++) {
    if (part[i]) continue
    const own = [i]
    part[i] = parts.length
    for (let n = 0; n < own.length; n++)
      for (const j of around[own[n]])
        if (!part[j] && isNear(own[n], j, JUMP)) {
          part[j] = parts.length
          own.push(j)
        }
    parts.push(own)
  }
  const bright = (list) => list.reduce((sum, i) => sum + light[i * 3 + 1], 0) / list.length
  const paper = parts.reduce((a, b) => (b.length * bright(b) > (a.length ? a.length * bright(a) : 0) ? b : a))
  const known = new Uint8Array(part.length)
  for (const i of paper) known[i] = 1
  // Paper on the other side of a picture hangs together with nothing, but looks the same.
  const usual = [0, 1, 2].map((k) => paper.map((i) => light[i * 3 + k]).sort((a, b) => a - b)[paper.length >> 1])
  for (const own of parts) if (own.length && own !== paper && [0, 1, 2].every((k) => Math.abs(own.reduce((sum, i) => sum + light[i * 3 + k], 0) / own.length - usual[k]) < usual[k] * JUMP)) for (const i of own) known[i] = 1

  // Under a picture the paper is as light as around it.
  let open = [...known.keys()].filter((i) => !known[i])
  while (open.length) {
    const next = open.map((i) => [i, around[i].filter((j) => known[j])]).filter(([, near]) => near.length)
    for (const [i, near] of next) for (let k = 0; k < 3; k++) light[i * 3 + k] = near.reduce((sum, j) => sum + light[j * 3 + k], 0) / near.length
    for (const [i] of next) known[i] = 1
    open = open.filter((i) => !known[i])
  }
  const smooth = new Float32Array(light.length)
  for (let i = 0; i < part.length; i++) {
    const near = [i, i, ...around[i]]
    for (let k = 0; k < 3; k++) smooth[i * 3 + k] = near.reduce((sum, j) => sum + light[j * 3 + k], 0) / near.length
  }
  return { columns, rows, light: smooth }
}

/** `pixels` are those of a canvas (ImageData), and are changed. */
export function whiten(pixels) {
  const { width, height, data } = pixels
  const { columns, rows, light } = paperIn(pixels)
  const place = (at, size, count) => {
    const f = Math.max(0, Math.min(count - 1, ((at + 0.5) / size) * count - 0.5))
    const i = Math.min(Math.max(0, count - 2), Math.floor(f))
    return [i, Math.min(count - 1, i + 1), f - i]
  }
  const across = Array.from({ length: width }, (_, x) => place(x, width, columns))
  const row = new Float32Array(columns * 3)
  for (let y = 0, i = 0; y < height; y++) {
    const [r0, r1, fy] = place(y, height, rows)
    for (let c = 0; c < row.length; c++) row[c] = light[r0 * columns * 3 + c] * (1 - fy) + light[r1 * columns * 3 + c] * fy
    for (let x = 0; x < width; x++, i += 4) {
      const [c0, c1, fx] = across[x]
      for (let k = 0; k < 3; k++) {
        const v = (data[i + k] / (row[c0 * 3 + k] * (1 - fx) + row[c1 * 3 + k] * fx)) * 255
        data[i + k] = TONE[v > 255 ? 255 : v | 0]
      }
    }
  }
}
