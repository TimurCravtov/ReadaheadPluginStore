// What TinyASR needs to understand speech. Each is downloaded once, checked against its sum, and kept on the device.
// Its parts are all of one version: https://github.com/dkaraush/tinyasr

const FROM = 'https://raw.githubusercontent.com/dkaraush/tinyasr/82df8aaa266baacd80f54f80459028dd24e55b31/'
/** The program itself, and the one for devices that can add faster; and what tells speech from silence. */
const PLAIN = ['web/tinyasr.wasm', 885977, 'feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7']
const FAST = ['web/tinyasr-relaxed.wasm', 881201, '02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d']
const SPEECH = ['models/silero_vad.onnx.gz', 1936861, '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13']
/** [name, bytes, sum] of every pack of languages. */
const PACKS = [
  ['en-ru-uk', 33400935, '5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53'],
  ['en-es-it-pt', 32201841, '7f2dcfcf16abd076769291aff538afa48ae08697c1ec69b90c7b9896f28b2e20'],
  ['fr-de', 32274593, 'bad824503ae2250abab9004e36e863746e540209e01200a2294314e185a6b226'],
  ['pl-cs-sk', 31813790, '571550b959e5214de3d8426db75cf108eda63bb532795200c32f0838fbb91849'],
  ['nl-sv-no-da-is-af', 38278216, 'f3953e13b986071c11fc333ae6d9ca973fc0a67e9364fb5203e4ac7082e8d234'],
  ['ro-sq', 36809390, '3ded1e7a2330cf38ebabbf1521d90f91ab6f3c32fbf01be009910fc190546d91'],
  ['hu-fi-et', 37774766, '1a9748a89206e1dd0d34111d36e9c26e6ce81118da9258287601adcaaebca353'],
  ['el', 35845004, 'd3f8672c1908d2bcc34c92ee33b32ea89deea0c0e94559b923d5b4a7f3cc2361'],
  ['bg-sr-hr-bs-sl-mk', 36792926, '633afa5ce0d5f8395bf340c40d74135e8c688e9039d7a29b2f3793ceb1fe55a9'],
  ['be', 36771925, '550c75a2e67f7d9a8f9a294a30d174ea3d4e6823035ce7905581f034c406f744'],
  ['lt-lv', 36807639, '908d833e27a77289c20ff114b9567e45836d33eb7b79af037df649906b7d6991'],
  ['hi-mr-ur', 31845599, '5f537351717b1770462a9d5b5c073e02a8f861b7610afcf517f7b7127cff3840'],
  ['bn', 35834382, 'acf676cdf33b97072f83224a5af7af105f1a4d86d7e448b6a4afc5d387cba791'],
  ['gu-bn-pa-si-or-as', 38290793, '5199fb8981ed019731d7baa1b078043607814b9c10ee76f0ef741a4583d9c83d'],
  ['ta-te-kn-ml', 38749394, '650a602c38c3472f0edc7aed79419fa059dc1b8887dc2e49e2333503add04853'],
  ['zh', 37248441, '5c381dab6ed388ac485c957835e3fe0d67edaebf00c98163b0666dabab478eea'],
  ['ja', 38764152, 'a45ae9ceefd835f445129186d305162ee40a2c7603b2c8bd762e4a51cbb303d7'],
  ['yue', 39728127, '8e7cce5aed5c546930259bb7f0eb5073b72194c2a403775b5b30e00c32fec29e'],
  ['ko', 37771646, '90628502ceb88b0d06f7d47a0d01f2a2c5be7ff5df940050c8a58837396a24f0'],
  ['ar', 31288207, '5fe1ead077de58c3ad899b9ca8f25bf64797872ca8f8a380d41a8ed927e8cbb4'],
  ['fa', 35815700, 'aaec798b1752cac92070a21f76ade1eb5773d118990345006f92891978a81514'],
  ['am', 36730123, '51a75b6df8bdc1b1d220015c5a9849499dfe63b8e1c59b7e9d4fa5777f6bb827'],
  ['ku', 36787172, '9036cad19914bbdef6e57e75632c397bfea8a38fa2c247ac07098deb73e4b04a'],
  ['he', 37799563, 'dcda824d137c690816796803af6dfccaab82beb3a1d9387e446803b12aa2d365'],
  ['id-ms', 31307751, '6182c427226c7ac59e92690fb86cde8414eba8ecb41af1d048bfb19d0e552756'],
  ['vi', 36794081, '3181dd5e2382c447fb09e204b90dd43f5cf93d44dab32ee20bb2b162cee139bb'],
  ['th-lo', 36804890, 'eb8454822468b5d6b84846cd51ad92b1714278d435cefb818f8b43de68916e5c'],
  ['my', 35838550, 'd0deec7b8c745e5f66424c3b98e745d300b0c5f881372a040216dfcbdffda7ce'],
  ['en-km', 30127841, '3c967ecf85208ef859f8610084df306b844f01a82f072aeda1413f960774d590'],
  ['tr-az', 31313514, '84120b4649fa4d0d44888ef149d03cac9e4cdfd895d3dd17739f07cc63c85f67'],
  ['uz', 34192850, '525696fb30a35ca5adb5615faec55553f451b9c2aa5401b33fa15bec2ae833b6'],
  ['kk-ky', 37766871, '8cebf29c2f128fbbeed46a93681f47303dc80d0418a723671ba56fe2c2da1f06'],
  ['tg', 36742404, '33eaf337b15c98673606e8865be06aa5847c329aed16fd623ac80cdf46592785'],
  ['tk', 36778359, '17c8a03f92f6a80f3d20536fea81b685b8fe801f7b2226c767cf0f27fb27c967'],
  ['mn', 36715471, '4ad0c074a4996f2e7de27a96504b5967fb53dc218b1c701c7c7b34d87f50f295'],
  ['tt-ba', 37754690, 'ef115fb5378a2dfed47504c39383fb64a57561fdc417044e1732a2959b7feb7c'],
  ['ka-hy', 36813389, '28977ea8f4dae34968e1bc8f717dc8c34773fdbad97e5991c4fa369e22e5d73b'],
]

/** The packs a language is in, and what it is called there where that is not its code. */
const LANGUAGES = {
  'en-ru-uk': 'en ru uk', 'en-es-it-pt': 'es it pt', 'fr-de': 'fr de', 'pl-cs-sk': 'pl cs sk', 'nl-sv-no-da-is-af': 'nl sv nb=no-Bokmål nn=no-Nynorsk da is af', 'ro-sq': 'ro sq', 'hu-fi-et': 'hu fi et', el: 'el',
  'bg-sr-hr-bs-sl-mk': 'bg sr sr-Latn hr bs sl mk', be: 'be', 'lt-lv': 'lt lv', 'hi-mr-ur': 'hi mr ur', bn: 'bn', 'gu-bn-pa-si-or-as': 'gu pa si or as', 'ta-te-kn-ml': 'ta te kn ml', zh: 'zh-Hans zh-Hant', ja: 'ja', yue: 'yue', ko: 'ko',
  ar: 'ar', fa: 'fa', am: 'am', ku: 'ku=ku-Kurmanji ckb=ku-Sorani', he: 'he', 'id-ms': 'id ms', vi: 'vi', 'th-lo': 'th lo', my: 'my', 'en-km': 'km', 'tr-az': 'tr az', uz: 'uz=uz-Latn uz-Cyrl', 'kk-ky': 'kk ky', tg: 'tg', tk: 'tk', mn: 'mn', 'tt-ba': 'tt ba', 'ka-hy': 'ka hy',
  // Not known to it, and near enough to one that is for words to be recognized.
  like: 'ca=es gl=pt oc=es eo=it la=it lb=de fy=nl fo=is',
}
const NEAR = { es: 'en-es-it-pt', pt: 'en-es-it-pt', it: 'en-es-it-pt', de: 'fr-de', nl: 'nl-sv-no-da-is-af', is: 'nl-sv-no-da-is-af' }

/** Every language there is: a Map of [code, { pack, name, isNear }], where `name` is what TinyASR calls it. */
export const languages = new Map(
  Object.entries(LANGUAGES).flatMap(([pack, list]) =>
    list.split(' ').map((one) => {
      const [code, name = code] = one.split('=')
      return [code, { pack: pack === 'like' ? NEAR[name] : pack, name, isNear: pack === 'like' }]
    }),
  ),
)

const SAME = { no: 'nb', iw: 'he', in: 'id', cmn: 'zh', mo: 'ro', sh: 'hr', cnr: 'sr-Latn', tl: 'id' }
/** Characters that are only in one of the two ways of writing Chinese. */
const OLD = /[這們個來說時國會學對開見聽長門問馬]/g
const NEW = /[这们个来说时国会学对开见听长门问马]/g

/** The language of a book by its own word for it and its text, or '' if it is not one of them. */
export function languageOf(given, text) {
  const parts = String(given ?? '').toLowerCase().split(/[-_]/)
  const code = SAME[parts[0]] ?? parts[0]
  const count = (what) => text.match(what)?.length ?? 0
  if (code === 'zh') return parts.includes('hk') ? 'yue' : count(OLD) > count(NEW) ? 'zh-Hant' : 'zh-Hans'
  if (code === 'sr' && count(/[a-z]/gi) > count(/[а-яђјљњћџ]/gi)) return 'sr-Latn'
  if (code === 'uz' && count(/[а-я]/gi) > count(/[a-z]/gi)) return 'uz-Cyrl'
  return languages.has(code) ? code : ''
}

const needed = (pack) => [FAST, SPEECH, ...PACKS.filter(([name]) => name === pack).map(([name, size, sum]) => [`models/${name}.tzf.gz`, size, sum])]
const keyOf = (path) => path.slice(path.lastIndexOf('/') + 1)

/** How many bytes are still to be downloaded for a language. */
export async function missingFor(api, language) {
  const have = new Map((await api.cache.list()).map(({ key, size }) => [key, size]))
  return needed(languages.get(language).pack).reduce((sum, [path, size]) => sum + (have.get(keyOf(path)) === size ? 0 : size), 0)
}

/** Everything for a language, as it is given to ears.js: { program, plain, speech, pack, name }. Downloads what is missing. */
export async function partsFor(api, language, check) {
  const { pack, name } = languages.get(language)
  const have = new Map((await api.cache.list()).map(({ key, size }) => [key, size]))
  const get = async ([path, size, sha256]) => {
    check()
    const key = keyOf(path)
    if (have.get(key) !== size) await api.cache.fetch(key, FROM + path, { sha256 })
    check()
    const bytes = await api.cache.get(key)
    if (!bytes) throw new Error(`${key} is gone`)
    return bytes
  }
  const [fast, speech, words] = needed(pack)
  let program = await get(fast)
  if (!WebAssembly.validate(program)) program = await get(PLAIN)
  return { program, speech: await get(speech), pack: await get(words), name }
}
