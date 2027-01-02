// The papers: `light` is ink on paper, `dark` the other way around. The quieter words are nearly as dark as the others: an e-ink
// screen makes gray out of dots, and small letters made of dots are hard to read.
const ink = (bg, fg, muted) => ({ bg, fg, muted, accent: fg })
export const PAPERS = {
  white: { light: ink('#ffffff', '#000000', '#333333'), dark: ink('#000000', '#ffffff', '#cfcfcf') },
  soft: { light: ink('#f4f3ef', '#0a0a0a', '#3b3b37'), dark: ink('#0d0d0d', '#f2f1ec', '#c6c5be') },
}
