import assert from 'node:assert/strict'
import test from 'node:test'
import { ref } from 'vue'
import { useInbox } from '../src/composables/useInbox.ts'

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
