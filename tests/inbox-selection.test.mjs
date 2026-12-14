import assert from 'node:assert/strict'
import test from 'node:test'
import { ref } from 'vue'
import { useInbox } from '../src/composables/useInbox.ts'
import { useCredentials } from '../src/composables/useCredentials.ts'

const { Response } = globalThis

globalThis.window = globalThis

const emailA = {
  id: 'a',
  namespace: 'regression',
  from: 'sender@example.com',
  to: 'regression.test@inbox.testmail.app',
  subject: 'A',
  text: 'message A',
  timestamp: 1700000000000,
  _detailLoaded: true,
}
const emailB = { ...emailA, id: 'b', subject: 'B', text: 'message B' }

function createInbox(namespace = ref('regression')) {
  return useInbox({
    namespace,
    apikey: ref('test-only-key'),
    markRead() {},
    isRead() {
      return false
    },
  })
}

function pendingList(t, emails = [emailA, emailB]) {
  let resolve
  const response = new Promise((done) => {
    resolve = done
  })
  t.mock.method(globalThis, 'fetch', () => response)
  return () => resolve(Response.json({ ok: true, emails, count: emails.length, source: 'graphql' }))
}

for (const offset of [0, 30]) {
  test(`offset ${offset} preserves a selection made while the list request is pending`, async (t) => {
    const inbox = createInbox()
    inbox.items.value = [emailA, emailB]
    await inbox.selectEmail(emailA)
    const complete = pendingList(t)
    const refresh = inbox.fetchEmails(offset, { silent: true })

    await inbox.selectEmail(emailB)
    complete()
    assert.equal(await refresh, true)
    assert.equal(inbox.current.value?.id, 'b')
  })
}

test('a first selection made during a pending refresh is reconciled with fresh results', async (t) => {
  const inbox = createInbox()
  const complete = pendingList(t, [emailA, { ...emailB, subject: 'B refreshed' }])
  const refresh = inbox.fetchEmails(0, { silent: true })
  await inbox.selectEmail(emailB)
  complete()
  await refresh
  assert.equal(inbox.current.value?.subject, 'B refreshed')
})

test('a selection cleared during a refresh is not restored', async (t) => {
  const inbox = createInbox()
  await inbox.selectEmail(emailA)
  const complete = pendingList(t)
  const refresh = inbox.fetchEmails(0, { silent: true })
  inbox.current.value = null
  complete()
  await refresh
  assert.equal(inbox.current.value, null)
})

test('refresh still clears a selection excluded from the new result set', async (t) => {
  const inbox = createInbox()
  await inbox.selectEmail(emailB)
  const complete = pendingList(t, [])
  const refresh = inbox.fetchEmails()
  complete()
  await refresh
  assert.equal(inbox.current.value, null)
})

function mockList(t, emails, page = {}) {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ok: true, emails, count: emails.length, source: 'graphql', ...page }),
  )
}

async function loadLaterPage(t, inbox) {
  mockList(t, [emailA], { count: 60, nextOffset: 30, hasMore: true })
  await inbox.fetchEmails()
  mockList(t, [emailB], { count: 60, nextOffset: 60, hasMore: false })
  await inbox.fetchEmails(30)
  await inbox.selectEmail(inbox.items.value.find((email) => email.id === 'b'))
}

test('same-query background refresh retains a selected email from a later page', async (t) => {
  const inbox = createInbox()
  await loadLaterPage(t, inbox)
  mockList(t, [emailA], { count: 61, nextOffset: 30, hasMore: true })

  assert.equal(await inbox.fetchEmails(0, { silent: true }), true)
  assert.equal(inbox.current.value?.id, 'b')
  assert.equal(inbox.current.value?.text, 'message B')
  assert.equal(inbox.nextOffset.value, 30)
  assert.equal(inbox.hasMore.value, true)
})

test('background refresh clears a later-page selection when the server query changes', async (t) => {
  const inbox = createInbox()
  await loadLaterPage(t, inbox)
  inbox.serverFilters.subject = 'different search'
  mockList(t, [emailA], { count: 61, nextOffset: 30, hasMore: true })

  await inbox.fetchEmails(0, { silent: true })
  assert.equal(inbox.current.value, null)
})

test('background refresh clears a selection when the complete inbox no longer contains it', async (t) => {
  const inbox = createInbox()
  await loadLaterPage(t, inbox)
  mockList(t, [emailA], { count: 1, nextOffset: 1, hasMore: false })

  await inbox.fetchEmails(0, { silent: true })
  assert.equal(inbox.current.value, null)
})

for (const body of [
  { html: '<p>Unique searchable invoice content</p>' },
  { text: 'Unique searchable invoice content' },
]) {
  test(`${body.html ? 'HTML' : 'text'} detail replaces empty derived text for local body search`, async (t) => {
    const inbox = createInbox()
    const leanEmail = { ...emailA, text: '', _detailLoaded: false }
    mockList(t, [leanEmail])
    await inbox.fetchEmails()
    inbox.quickSearch.value = 'searchable invoice'
    assert.equal(inbox.filteredItems.value.length, 0)

    t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ ok: true, email: { ...leanEmail, ...body }, source: 'graphql' }),
    )
    await inbox.selectEmail(inbox.items.value[0])
    assert.equal(inbox.current.value?._derivedText, 'Unique searchable invoice content')
    assert.deepEqual(
      inbox.filteredItems.value.map((email) => email.id),
      ['a'],
    )

    mockList(t, [leanEmail])
    await inbox.fetchEmails()
    assert.equal(inbox.current.value?._derivedText, 'Unique searchable invoice content')
    assert.deepEqual(
      inbox.filteredItems.value.map((email) => email.id),
      ['a'],
    )
  })
}

test('background refresh clears a later-page selection when namespace changes', async (t) => {
  const namespace = ref('regression')
  const inbox = createInbox(namespace)
  await loadLaterPage(t, inbox)
  namespace.value = 'another-inbox'
  mockList(t, [emailA], { count: 61, nextOffset: 30, hasMore: true })

  await inbox.fetchEmails(0, { silent: true })
  assert.equal(inbox.current.value, null)
})

test('background refresh clears a later-page selection when the inbox becomes empty', async (t) => {
  const inbox = createInbox()
  await loadLaterPage(t, inbox)
  mockList(t, [], { count: 0, nextOffset: 0, hasMore: false })

  await inbox.fetchEmails(0, { silent: true })
  assert.equal(inbox.current.value, null)
})

test('switching inboxes invalidates pending waits and the old cursor even if fetching fails', async (t) => {
  const namespace = ref('old')
  const inbox = createInbox(namespace)
  await loadLaterPage(t, inbox)
  let finish
  t.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise((resolve) => {
        finish = () => resolve(Response.json({ ok: true, emails: [{ ...emailA, id: 'late' }] }))
      }),
  )
  const waiting = inbox.startWaitingForMail('test', 'exact')
  namespace.value = 'new'
  finish()
  assert.equal(await waiting, null)
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: false }, { status: 401 }))
  assert.equal(await inbox.fetchEmails(), false)
  assert.equal(inbox.current.value, null)
  assert.deepEqual(inbox.items.value, [])
  assert.equal(inbox.nextOffset.value, 0)
  assert.equal(inbox.hasMore.value, false)
})

test('changing tag resets the requested offset before loading more', async (t) => {
  const inbox = createInbox()
  await loadLaterPage(t, inbox)
  inbox.serverFilters.tag = 'another'
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ ok: true, emails: [] }),
  )
  await inbox.fetchEmails(inbox.nextOffset.value)
  assert.equal(JSON.parse(fetch.mock.calls[0].arguments[1].body).offset, 0)
  assert.deepEqual(inbox.items.value, [])
})

test('opening a cached email invalidates errors from a previous detail request', async (t) => {
  const inbox = createInbox()
  const a = { ...emailA, _detailLoaded: false }
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: true, email: emailA }))
  await inbox.selectEmail(a)
  let finish
  t.mock.method(
    globalThis,
    'fetch',
    () =>
      new Promise((resolve) => {
        finish = () => resolve(Response.json({ ok: false }, { status: 429 }))
      }),
  )
  const old = inbox.selectEmail({ ...emailB, _detailLoaded: false })
  await inbox.selectEmail(a)
  finish()
  await old
  assert.equal(inbox.errorState.value, null)
  assert.equal(inbox.current.value.id, 'a')
})

test('a detail rate limit stops automatic refresh', async (t) => {
  const inbox = createInbox()
  t.after(() => inbox.resetInbox())
  inbox.setAutoRefresh(15)
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: false }, { status: 429 }))
  await inbox.selectEmail({ ...emailA, _detailLoaded: false })
  assert.equal(inbox.autoRefreshSeconds.value, 0)
})

test('a wait ignores a response arriving past its deadline', async (t) => {
  const inbox = createInbox()
  let now = 10000
  t.mock.method(Date, 'now', () => now)
  t.mock.method(globalThis, 'fetch', async () => {
    now += 5100
    return Response.json({ ok: true, emails: [emailA] })
  })
  assert.equal(await inbox.startWaitingForMail('', 'exact', 5), null)
  assert.equal(inbox.current.value, null)
  assert.equal(inbox.waitingForMail.value, false)
})

test('clearing credentials invalidates a pending verification', async (t) => {
  const creds = useCredentials()
  creds.namespace.value = 'test'
  creds.apikey.value = 'mock'
  let finish
  t.mock.method(globalThis, 'fetch', () =>
    new Promise((resolve) => {
      finish = () => resolve(Response.json({ ok: true }))
    }),
  )
  const pending = creds.verifyConnection()
  creds.clearCredentials()
  finish()
  assert.equal(await pending, false)
  assert.equal(creds.connectionStatus.value, 'idle')
})

test('an arrival outside the active tag filter does not enter the filtered list', async (t) => {
  const inbox = createInbox()
  inbox.serverFilters.tag = 'first'
  mockList(t, [{ ...emailB, tag: 'second' }])
  const arrived = await inbox.startWaitingForMail('second', 'exact', 5)
  assert.equal(arrived.id, 'b')
  assert.deepEqual(inbox.items.value, [])
})
