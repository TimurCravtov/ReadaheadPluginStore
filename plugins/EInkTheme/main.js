// The app for an e-ink screen. All there is to do is to give it the look; the app keeps it and shows it.
import { themeFor } from './look.js'
import { PAPERS } from './papers.js'
import { wordsIn } from './words.js'

export default {
  async onload(api) {
    const { settings } = api
    const words = wordsIn(api.app.language)
    const dress = () => api.setTheme(themeFor({ paper: settings.get('paper'), gray: settings.get('gray'), thick: settings.get('thick') }))

    settings.onChange(dress)
    api.addCommand({
      id: 'scheme',
      name: words.next,
      icon: 'palette',
      run() {
        const names = Object.keys(PAPERS)
        const next = names[(names.indexOf(settings.get('paper')) + 1) % names.length]
        api.notice(words[next])
        return settings.set('paper', next)
      },
    })
    await dress()
  },
}
