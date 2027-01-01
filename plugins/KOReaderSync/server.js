// KOReader's sync server, and the few things it can be asked (api.json of the kosync plugin in KOReader).

import { md5 } from './md5.js'

/** The KOReader project's, which KOReader uses too until it is told of another. */
export const PUBLIC = 'sync.koreader.rocks'

/** What went wrong, as `why`: 'login', 'taken', 'offline' or 'server'. `own`: with the reader's own server. */
export class SyncError extends Error {
  constructor(why, own, message = why) {
    super(message)
    this.why = why
    this.own = own
  }
}

/** The password itself never leaves the device: KOReader signs in with its MD5. */
export const accountOf = (user, password, server) => ({ user, key: md5(password), server })

/** Whether an account is for this server (null: the public one). It is never shown to another. */
export const isFor = (account, server) => !!account && (account.server ?? null) === server

export function server(api) {
  async function ask(method, path, { account, body } = {}) {
    const own = await api.server.address()
    if (account && !isFor(account, own)) throw new SyncError('login', !!own)
    let answer
    try {
      answer = await api.fetch((own ?? `https://${PUBLIC}`).replace(/\/$/, '') + path, {
        method,
        headers: {
          accept: 'application/vnd.koreader.v1+json',
          ...(body && { 'content-type': 'application/json' }),
          ...(account && { 'x-auth-user': account.user, 'x-auth-key': account.key }),
        },
        body: body && JSON.stringify(body),
      })
    } catch (e) {
      throw new SyncError('offline', !!own, String(e?.message ?? e))
    }
    if (answer.status === 401) throw new SyncError('login', !!own)
    if (answer.status === 402) throw new SyncError('taken', !!own)
    if (!answer.ok) throw new SyncError('server', !!own, `The server answered ${answer.status}`)
    try {
      return await answer.json()
    } catch {
      throw new SyncError('server', !!own, 'The server answered something else')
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
