// The two dialogs: the account, and which place to read on from.

import { accountOf, isFor, PUBLIC } from './server.js'

/** What went wrong, in words. Undefined for what is not the server's doing. */
export const troubleOf = (t, { why, own }) => (own && t.own[why]) || t.trouble[why]

/** The app has a look for text fields, but not for those with dots. */
const LOOK = `
  form { display: flex; flex-direction: column; gap: 0.8rem; }
  form p { margin: 0; }
  form p:empty { display: none; }
  .server { display: flex; align-items: center; gap: 0.75rem; }
  .server span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  input[type='password'] {
    width: 100%; padding: 0.5rem 0.65rem; border: 1px solid transparent; border-radius: 10px; outline: none;
    font: inherit; color: var(--fg); background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  input[type='password']:focus { border-color: var(--accent); }
`

export function accountDialog(api, t, { store, server, onSignedIn }) {
  const { el } = api
  api.openDialog({
    title: t.account,
    width: 400,
    open: async function draw(place, close) {
      const own = await api.server.address()
      const { account } = store.get()
      // The app asks for the address itself. An account is good for one server only.
      const change = async () => {
        if ((await api.server.choose()) === own) return
        await draw(place, close)
      }
      const where = el('div', { class: 'server' },
        el('span', { class: 'ra-quiet' }, t.server(own ? own.replace(/\/$/, '') : PUBLIC)),
        api.app.servers && el('button', { type: 'button', onclick: change }, t.change))
      place.replaceChildren(el('style', null, LOOK))
      if (isFor(account, own)) {
        place.append(
          el('p', null, t.signedInAs(account.user)),
          where,
          el('p', { class: 'ra-quiet' }, t.signOutNote),
          el('div', { class: 'ra-buttons' },
            el('button', {
              async onclick() {
                await store.change((s) => Object.assign(s, { account: null, seen: {}, waiting: {} }))
                close()
                api.notice(t.signedOut)
              },
            }, t.signOut),
            el('button', { class: 'ra-main', onclick: close }, t.done)),
        )
        return
      }

      const user = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', maxlength: '200', autofocus: true })
      const password = el('input', { type: 'password', autocomplete: 'off', maxlength: '500' })
      const trouble = el('p', { class: 'ra-quiet', role: 'alert' })
      const buttons = [el('button', { type: 'button', onclick: () => go(true) }, t.signUp), el('button', { type: 'submit', class: 'ra-main' }, t.signIn)]

      async function go(isNew) {
        const name = user.value.trim()
        trouble.textContent = ''
        if (!name || !password.value) return void (trouble.textContent = t.fillIn)
        // The server keeps names with one in a way that it cannot find again.
        if (name.includes(':')) return void (trouble.textContent = t.noColon)
        for (const b of buttons) b.disabled = true
        try {
          const next = accountOf(name, password.value, own)
          await (isNew ? server.signUp(next) : server.signIn(next))
          await store.change((s) => Object.assign(s, { account: next, seen: {}, waiting: {} }))
          close()
          api.notice(t.signedInAs(name))
          onSignedIn()
        } catch (e) {
          trouble.textContent = troubleOf(t, e) ?? t.trouble.server
        } finally {
          for (const b of buttons) b.disabled = false
        }
      }

      place.append(
        el('form', { onsubmit: (e) => (e.preventDefault(), go(false)) },
          el('p', { class: 'ra-quiet' }, t.accountNote),
          el('label', { class: 'ra-field' }, el('span', { class: 'ra-field-label' }, t.user), user),
          el('label', { class: 'ra-field' }, el('span', { class: 'ra-field-label' }, t.password), password),
          where,
          trouble,
          el('div', { class: 'ra-buttons' }, ...buttons)),
      )
    },
  })
}

/** Gives 'go', 'stay', or null if the dialog was closed by something else. */
export function chooseDialog(api, t, theirs, here) {
  const { el } = api
  let close = () => {}
  const answer = new Promise((done) => {
    let choice = 'stay'
    const dialog = api.openDialog({
      title: t.otherPlace,
      width: 400,
      open(place, shut) {
        const pick = (what) => () => {
          choice = what
          shut()
        }
        const part = (x) => new Intl.NumberFormat(t.language, { style: 'percent', maximumFractionDigits: 0 }).format(x)
        const when = theirs.timestamp && new Intl.DateTimeFormat(t.language, { dateStyle: 'medium', timeStyle: 'short' }).format(theirs.timestamp * 1000)
        place.append(
          el('p', null, t.theyAreAt(theirs.device || 'KOReader', part(theirs.percentage)), when && el('span', { class: 'ra-quiet' }, ` · ${when}`)),
          el('p', null, t.youAreAt(part(here.progress))),
          el('p', { class: 'ra-quiet' }, t.percentNote),
          el('div', { class: 'ra-buttons' }, el('button', { onclick: pick('stay') }, t.stay), el('button', { class: 'ra-main', onclick: pick('go') }, t.goThere)),
        )
      },
      close: () => done(choice),
    })
    close = () => {
      choice = null
      dialog.close()
    }
  })
  return { answer, close: () => close() }
}
