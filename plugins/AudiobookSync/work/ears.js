// Runs TinyASR, which turns speech into words. It is a program of its own (WebAssembly), and gets memory, text and sound by
// their place in it: https://github.com/dkaraush/tinyasr

const ROOM = 512

const unpack = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())

/** `parts` are as packs.js has them. Gives back hear(sound): the words in it, [{ text, start, end }] in seconds. */
export async function openEars({ program, speech, pack, name }) {
  const { instance } = await WebAssembly.instantiate(program, { env: { now: () => performance.now() / 1000 } })
  const tiny = instance.exports
  const memory = () => new Uint8Array(tiny.memory.buffer)
  const put = (bytes) => {
    const at = tiny.tinyasr_alloc(bytes.length)
    memory().set(bytes, at)
    return at
  }
  const textAt = (at) => {
    const all = memory()
    return new TextDecoder().decode(all.slice(at, all.indexOf(0, at)))
  }
  const error = put(new Uint8Array(ROOM))
  const sure = (made) => {
    if (!made) throw new Error(`TinyASR: ${textAt(error)}`)
    return made
  }
  const words = await unpack(pack)
  const wordsAt = put(words)
  const silence = await unpack(speech)
  const silenceAt = put(silence)
  const model = sure(tiny.tinyasr_load(wordsAt, words.length, silenceAt, silence.length, error, ROOM))
  tiny.tinyasr_dealloc(wordsAt, words.length)
  tiny.tinyasr_dealloc(silenceAt, silence.length)
  const language = put(new TextEncoder().encode(`${name}\0`))

  return (sound) => {
    const file = sure(tiny.tinyasr_file_new(model, language, 1, error, ROOM))
    try {
      const at = tiny.tinyasr_alloc(sound.length * 4)
      new Float32Array(tiny.memory.buffer, at, sound.length).set(sound)
      tiny.tinyasr_file_push(file, at, sound.length)
      tiny.tinyasr_dealloc(at, sound.length * 4)
      tiny.tinyasr_file_finish(file)
      const list = []
      for (let next; (next = tiny.tinyasr_file_next(file)); ) list.push(...JSON.parse(textAt(next)))
      return list
    } finally {
      tiny.tinyasr_file_free(file)
    }
  }
}
