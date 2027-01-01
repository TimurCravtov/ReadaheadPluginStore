// KOReader's sync server, and the few things it can be asked (api.json of the kosync plugin in KOReader).

import { md5 } from './md5.js'

const SERVER = 'https://sync.koreader.rocks'

/** What went wrong, as `why`: 'login', 'taken', 'offline' or 'server'. */
export class SyncError extends Error {
  constructor(why, message = why) {
    super(message)
    this.why = why
  }
}

/** The password itself never leaves the device: KOReader signs in with its MD5. */
export const accountOf = (user, password) => ({ user, key: md5(password) })

export function server(api) {
  async function ask(method, path, { account, body } = {}) {
    let answer
    try {
      answer = await api.fetch(SERVER + path, {
        method,
        headers: {
          accept: 'application/vnd.koreader.v1+json',
          ...(body && { 'content-type': 'application/json' }),
          ...(account && { 'x-auth-user': account.user, 'x-auth-key': account.key }),
        },
        body: body && JSON.stringify(body),
      })
    } catch (e) {
      throw new SyncError('offline', String(e?.message ?? e))
    }
    if (answer.status === 401) throw new SyncError('login')
    if (answer.status === 402) throw new SyncError('taken')
    if (!answer.ok) throw new SyncError('server', `The server answered ${answer.status}`)
    try {
      return await answer.json()
    } catch {
      throw new SyncError('server', 'The server answered something else')
    }
  }

  return {
    signIn: (account) => ask('GET', '/users/auth', { account }),
    signUp: (account) => ask('POST', '/users/create', { body: { username: account.user, password: account.key } }),
    /** The last place any device sent for a book: { progress, percentage, device, device_id, timestamp }, or null. */
    async place(account, document) {
      const got = await ask('GET', `/syncs/progress/${document}`, { account })
      return got && typeof got.percentage === 'number' ? got : null
    },
    send: (account, place) => ask('PUT', '/syncs/progress', { account, body: place }),
  }
}
