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

function createInbox() {
  return useInbox({
    namespace: ref('regression'),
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
