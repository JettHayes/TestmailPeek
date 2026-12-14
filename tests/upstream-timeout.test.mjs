import assert from 'node:assert/strict'
import { setTimeout as schedule, clearTimeout as cancel } from 'node:timers'
import test from 'node:test'
import { executeTestmailRequest } from '../api/_testmail.ts'
import { requestTestmailApi } from '../src/services/testmailApi.ts'

const { Response, ReadableStream, DOMException, TextEncoder, AbortController } = globalThis
globalThis.window = globalThis

const request = {
  action: 'list',
  namespace: 'regression',
  apikey: 'test-only-key',
  limit: 30,
  offset: 0,
  sort_order: 'desc',
  timeout_ms: 50,
}
const inbox = { result: 'success', count: 0, emails: [] }

// Emulate fetch resolving headers immediately while the response body is still in flight.
function delayedBody(signal, payload) {
  return new Response(
    new ReadableStream({
      start(controller) {
        const onAbort = () => {
          cancel(timer)
          controller.error(new DOMException('Aborted', 'AbortError'))
        }
        const timer = schedule(() => {
          signal.removeEventListener('abort', onAbort)
          controller.enqueue(new TextEncoder().encode(JSON.stringify(payload)))
          controller.close()
        }, 120)
        signal.addEventListener('abort', onAbort, { once: true })
      },
    }),
  )
}

for (const action of ['list', 'detail', 'verify', 'wait']) {
  test(`GraphQL ${action} keeps its timeout active while reading the body`, async (t) => {
    t.mock.method(globalThis, 'setTimeout', (callback, ms, ...args) =>
      schedule(callback, Math.min(ms, 30), ...args),
    )
    t.mock.method(globalThis, 'fetch', async (_url, options) =>
      delayedBody(options.signal, { data: { inbox } }),
    )

    const result = await executeTestmailRequest({ ...request, action, emailId: 'a' })
    if (action === 'wait') {
      assert.equal(result.status, 200)
      assert.equal(result.body.result, 'timeout')
      assert.equal(result.body.livequeryTimeout, true)
    } else {
      assert.equal(result.status, 504)
      assert.equal(result.body.errorCode, 'TIMEOUT')
    }
  })
}

test('JSON fallback reports TIMEOUT when its response body stalls', async (t) => {
  t.mock.method(globalThis, 'setTimeout', (callback, ms, ...args) =>
    schedule(callback, Math.min(ms, 30), ...args),
  )
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).includes('/graphql')) {
      return Response.json({ errors: [{ message: 'Unsupported GraphQL query' }] })
    }
    return delayedBody(options.signal, inbox)
  })

  const result = await executeTestmailRequest(request)
  assert.equal(result.status, 504)
  assert.equal(result.body.errorCode, 'TIMEOUT')
})

test('completed GraphQL and JSON responses still succeed', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data: { inbox } }))
  const graphql = await executeTestmailRequest(request)
  assert.equal(graphql.status, 200)
  assert.equal(graphql.body.source, 'graphql')

  t.mock.method(globalThis, 'fetch', async (url) =>
    Response.json(
      String(url).includes('/graphql')
        ? { errors: [{ message: 'Unsupported GraphQL query' }] }
        : inbox,
    ),
  )
  const fallback = await executeTestmailRequest(request)
  assert.equal(fallback.status, 200)
  assert.equal(fallback.body.source, 'json-fallback')
})

test('client timeout while reading JSON stays retryable for wait requests', async (t) => {
  t.mock.method(globalThis, 'fetch', async (_url, options) =>
    delayedBody(options.signal, { ok: true }),
  )
  await assert.rejects(requestTestmailApi({ ...request, action: 'wait' }, { timeoutMs: 30 }), {
    name: 'TestmailApiError',
    code: 'TIMEOUT',
  })
})

test('external cancellation while reading JSON remains an AbortError', async (t) => {
  const controller = new AbortController()
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const response = delayedBody(options.signal, { ok: true })
    schedule(() => controller.abort(), 5)
    return response
  })
  await assert.rejects(requestTestmailApi(request, { signal: controller.signal }), {
    name: 'AbortError',
  })
})

test('malformed JSON still uses the HTTP status and retry header', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('not JSON', { status: 429, headers: { 'Retry-After': '10' } }),
  )
  await assert.rejects(requestTestmailApi(request), { code: 'RATE_LIMITED', retryAfterSeconds: 10 })
})
