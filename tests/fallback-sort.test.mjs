import assert from 'node:assert/strict'
import test from 'node:test'
import { executeTestmailRequest } from '../api/_testmail.ts'

const { Response, URL } = globalThis
const request = {
  action: 'list',
  namespace: 'regression',
  apikey: 'test-only-key',
  limit: 2,
  offset: 0,
  sort_field: 'timestamp',
  sort_order: 'asc',
}
const emails = ['Bravo', 'Charlie', 'Delta', 'Alpha'].map((subject, index) => ({
  id: String(4 - index),
  timestamp: 4 - index,
  subject,
  html: index === 1 ? '' : '<p>match</p>',
}))

function mockFallback(t, rows = emails) {
  const offsets = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('/graphql')) {
      return Response.json({ errors: [{ message: 'Unsupported GraphQL query' }] })
    }
    const params = new URL(url).searchParams
    const offset = Number(params.get('offset'))
    const limit = Math.min(Number(params.get('limit')), 2)
    offsets.push(offset)
    return Response.json({
      result: 'success',
      count: emails.length,
      emails: rows.slice(offset, offset + limit),
    })
  })
  return offsets
}

test('oldest-first fallback sorts across upstream pages before slicing', async (t) => {
  mockFallback(t)
  const first = await executeTestmailRequest(request)
  const last = await executeTestmailRequest({ ...request, offset: first.body.nextOffset })
  assert.deepEqual(
    first.body.emails.map((e) => e.timestamp),
    [1, 2],
  )
  assert.deepEqual(
    last.body.emails.map((e) => e.timestamp),
    [3, 4],
  )
  assert.equal(first.body.hasMore, true)
  assert.equal(last.body.hasMore, false)
  assert.equal(last.body.nextOffset, 4)
})

test('custom fallback sort paginates filtered matches and omits HTML', async (t) => {
  mockFallback(t)
  const query = { ...request, sort_field: 'subject', sort_order: 'desc', body: 'match' }
  const first = await executeTestmailRequest(query)
  const last = await executeTestmailRequest({ ...query, offset: first.body.nextOffset })
  assert.deepEqual(
    first.body.emails.map((e) => e.subject),
    ['Delta', 'Bravo'],
  )
  assert.equal(first.body.emails[0].hasHtml, true)
  assert.equal(first.body.emails[0].html, undefined)
  assert.equal(first.body.count, 3)
  assert.deepEqual(
    last.body.emails.map((e) => e.subject),
    ['Alpha'],
  )
  assert.equal(last.body.nextOffset, 3)
  assert.equal(last.body.hasMore, false)
})

test('default order still advances by scanned rows even when none match', async (t) => {
  const offsets = mockFallback(t)
  const { body } = await executeTestmailRequest({
    ...request,
    sort_order: 'desc',
    subject: 'Alpha',
  })
  assert.deepEqual(offsets, [0])
  assert.deepEqual(body.emails, [])
  assert.equal(body.nextOffset, 2)
  assert.equal(body.hasMore, true)
})

test('an incomplete scan never returns a partially sorted page', async (t) => {
  const offsets = mockFallback(t, emails.slice(0, 2))
  const { body } = await executeTestmailRequest(request)
  assert.deepEqual(offsets, [0, 2])
  assert.equal(body.errorCode, 'UPSTREAM_ERROR')
})

test('a rate limit on a later page propagates instead of returning partial results', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('/graphql')) {
      return Response.json({ errors: [{ message: 'Unsupported GraphQL query' }] })
    }
    if (new URL(url).searchParams.get('offset') === '2') {
      return Response.json({}, { status: 429, headers: { 'Retry-After': '15' } })
    }
    return Response.json({ result: 'success', count: emails.length, emails: emails.slice(0, 2) })
  })
  const result = await executeTestmailRequest(request)
  assert.equal(result.status, 429)
  assert.equal(result.body.errorCode, 'RATE_LIMITED')
  assert.equal(result.body.retryAfterSeconds, 15)
})

test('JSON detail fallback finds the exact HTML email across pages', async (t) => {
  const offsets = mockFallback(t)
  const { body } = await executeTestmailRequest({ ...request, action: 'detail', emailId: '1' })
  assert.deepEqual(offsets, [0, 2])
  assert.equal(body.source, 'json-fallback')
  assert.equal(body.email.id, '1')
  assert.equal(body.email.html, '<p>match</p>')
  const missing = await executeTestmailRequest({ ...request, action: 'detail', emailId: 'missing' })
  assert.equal(missing.body.email, null)
})

test('a rate-limited detail request never calls the fallback', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 429 }))
  const result = await executeTestmailRequest({ ...request, action: 'detail', emailId: '1' })
  assert.equal(result.status, 429)
  assert.equal(fetch.mock.callCount(), 1)
})
