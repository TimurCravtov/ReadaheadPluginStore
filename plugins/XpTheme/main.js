// The app as a computer of 2001. All there is to do is to give it the look; the app keeps it and shows it.
import { themeFor } from './look.js'
import { SCHEMES } from './schemes.js'
import { wordsIn } from './words.js'

export default {
  async onload(api) {
    const { settings } = api
    const words = wordsIn(api.app.language)
    const dress = () => api.setTheme(themeFor({ scheme: settings.get('scheme'), hills: settings.get('hills'), font: settings.get('font') }))

    settings.onChange(dress)
    api.addCommand({
      id: 'scheme',
      name: words.next,
      icon: 'palette',
      run() {
        const names = Object.keys(SCHEMES)
        const next = names[(names.indexOf(settings.get('scheme')) + 1) % names.length]
        api.notice(words[next])
        return settings.set('scheme', next)
      },
    })
    await dress()
  },
}
