// The screens: `dark` is one that glows, `light` a printout of it. `app` has the four colors Readahead itself draws with, `bar`
// is the paler stripe of the paper, and `tint` makes a picture one color.
export const SCHEMES = {
  green: {
    dark: { app: { bg: '#0a0f0b', fg: '#8fe6a2', muted: '#58a86c', accent: '#4dff7c' }, raised: '#101a12', line: '#2c5a38', bar: '#0a0f0b' },
    light: { app: { bg: '#fbfdf8', fg: '#14301c', muted: '#4c6a54', accent: '#16702f' }, raised: '#f1f7ee', line: '#9dbfa3', bar: '#e6f2e4' },
    tint: 'grayscale(1) sepia(1) hue-rotate(75deg) saturate(2.6) brightness(0.9)',
  },
  amber: {
    dark: { app: { bg: '#110c05', fg: '#ffc46b', muted: '#b8843c', accent: '#ffb020' }, raised: '#1c1409', line: '#654619', bar: '#110c05' },
    light: { app: { bg: '#fffdf7', fg: '#3a2609', muted: '#75603d', accent: '#8a5200' }, raised: '#fbf5e6', line: '#cdb78d', bar: '#f8efd9' },
    tint: 'grayscale(1) sepia(1) hue-rotate(-8deg) saturate(3) brightness(0.9)',
  },
  white: {
    dark: { app: { bg: '#0c0d0f', fg: '#d5dade', muted: '#8f979e', accent: '#ffffff' }, raised: '#15171a', line: '#454b52', bar: '#0c0d0f' },
    light: { app: { bg: '#fdfdfd', fg: '#1a1c1f', muted: '#5b6168', accent: '#22262b' }, raised: '#f3f4f6', line: '#b3b8be', bar: '#eaeef3' },
    tint: 'grayscale(1) contrast(1.05)',
  },
}
