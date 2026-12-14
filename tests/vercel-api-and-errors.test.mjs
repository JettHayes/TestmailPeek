import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { executeTestmailRequest, sanitizeSecret } from '../api/_testmail.ts'
import { redactSecret, requestTestmailApi, TestmailApiError } from '../src/services/testmailApi.ts'

const { Response } = globalThis
globalThis.window = globalThis

const basePayload = {
  action: 'list',
  namespace: 'regression',
  apikey: 'super-secret-key-999',
  limit: 20,
  offset: 0,
}

test('compiled api/emails.js loads in Node.js ESM runtime without ERR_MODULE_NOT_FOUND and serves normal responses', async (t) => {
  const outDir = mkdtempSync(path.join(tmpdir(), 'testmailpeek-api-esm-'))
  t.after(() => rmSync(outDir, { recursive: true, force: true }))

  writeFileSync(path.join(outDir, 'package.json'), JSON.stringify({ type: 'module' }))

  const tscBin = path.resolve('node_modules', 'typescript', 'bin', 'tsc')
  execFileSync(
    process.execPath,
    [tscBin, '-p', 'tsconfig.api.json', '--noEmit', 'false', '--outDir', outDir],
    { stdio: 'pipe' },
  )

  const compiledEmailsPath = path.join(outDir, 'emails.js')
  const { default: handler } = await import(pathToFileURL(compiledEmailsPath).href)
  assert.equal(typeof handler, 'function')

  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      data: {
        inbox: {
          result: 'success',
          count: 1,
          emails: [
            {
              id: 'mail-1',
              namespace: 'regression',
              tag: 'auth',
              timestamp: 1734150000000,
              date: 1734150000000,
              from: 'sender@example.com',
              to: 'regression.auth@inbox.testmail.app',
              subject: 'Hello',
              text: 'Your code is 123456',
              html: '<p>Your code is 123456</p>',
            },
          ],
        },
      },
    }),
  )

  const headers = new Map()
  let statusCode = 0
  let responseBody = null
  const mockRes = {
    setHeader(key, value) {
      headers.set(key.toLowerCase(), value)
    },
    status(code) {
      statusCode = code
      return mockRes
    },
    json(body) {
      responseBody = body
      return mockRes
    },
  }

  await handler({ method: 'POST', body: basePayload }, mockRes)

  assert.equal(statusCode, 200)
  assert.equal(responseBody.ok, true)
  assert.equal(responseBody.source, 'graphql')
  assert.equal(responseBody.emails.length, 1)
  assert.equal(responseBody.emails[0].id, 'mail-1')
  assert.equal(responseBody.emails[0].hasHtml, true)
  assert.equal(responseBody.emails[0].date, new Date(1734150000000).toISOString())
})

test('requestTestmailApi handles Vercel FUNCTION_INVOCATION_FAILED object error cleanly', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      {
        error: {
          code: 'FUNCTION_INVOCATION_FAILED',
          message: 'A server error has occurred',
        },
      },
      { status: 500 },
    ),
  )

  await assert.rejects(
    requestTestmailApi(basePayload),
    (err) => {
      assert.ok(err instanceof TestmailApiError)
      assert.equal(err.code, 'UPSTREAM_ERROR')
      assert.equal(err.status, 500)
      assert.match(err.message, /Vercel 代理函数运行失败/)
      assert.match(err.message, /HTTP 500/)
      assert.match(err.message, /FUNCTION_INVOCATION_FAILED/)
      assert.doesNotMatch(err.message, /split is not a function/i)
      return true
    },
  )
})

test('requestTestmailApi safely handles non-string/abnormal error structures and redacts secrets', async (t) => {
  const cases = [
    { body: null, status: 502 },
    { body: ['unexpected', 'array'], status: 502 },
    { body: { error: 12345 }, status: 500 },
    { body: { error: ['nested'] }, status: 500 },
    { body: { error: { code: 'CUSTOM_ERR', message: `Key ${basePayload.apikey} leaked` } }, status: 502 },
    { body: { ok: false, message: 'Namespace invalid' }, status: 401 },
    { body: { result: 'success' }, status: 200 },
  ]

  for (const item of cases) {
    t.mock.method(globalThis, 'fetch', async () =>
      new Response(JSON.stringify(item.body), {
        status: item.status,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await assert.rejects(
      requestTestmailApi(basePayload),
      (err) => {
        assert.ok(err instanceof TestmailApiError)
        assert.equal(err.status, item.status)
        assert.ok(!err.message.includes(basePayload.apikey))
        assert.ok(!err.message.includes('{'))
        return true
      },
    )
  }
})

test('requestTestmailApi succeeds only when response.ok and data.ok === true', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      ok: true,
      result: 'success',
      source: 'graphql',
      count: 1,
      emails: [{ id: 'ok-1', timestamp: 1734150000000, date: '2024-12-14T00:00:00.000Z', from: 'a@b.com', to: 'c@d.com', subject: 'OK' }],
    }),
  )

  const res = await requestTestmailApi(basePayload)
  assert.equal(res.ok, true)
  assert.equal(res.emails?.length, 1)
})

test('redactSecret and sanitizeSecret safely handle non-string inputs and redact apikeys', () => {
  assert.equal(redactSecret(null, 'secret-1234'), '')
  assert.equal(redactSecret({ code: 'ERR' }, 'secret-1234'), '')
  assert.equal(redactSecret(123, 'secret-1234'), '')
  assert.equal(
    redactSecret('Failed with apikey=secret-1234 and Bearer tokenABC', 'secret-1234'),
    'Failed with apikey=[REDACTED] and Bearer [REDACTED]',
  )

  assert.equal(sanitizeSecret(null, 'secret-1234'), '')
  assert.equal(sanitizeSecret({ message: 'x' }, 'secret-1234'), '')
  assert.equal(
    sanitizeSecret('GET ?apikey=secret-1234 failed for secret-1234', 'secret-1234'),
    'GET ?apikey=[REDACTED] failed for [REDACTED]',
  )
})

test('GraphQL list query passes timestamp_from and timestamp_to as typed Float variables', async (t) => {
  let capturedBody = null
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    capturedBody = JSON.parse(init.body)
    return Response.json({ data: { inbox: { result: 'success', count: 0, emails: [] } } })
  })

  const res = await executeTestmailRequest({
    ...basePayload,
    sort_order: 'desc',
    timeout_ms: 7500,
    timestamp_from: 1734100000000,
    timestamp_to: 1734200000000,
  })

  assert.equal(res.status, 200)
  assert.match(capturedBody.query, /\$timestamp_from:\s*Float/)
  assert.match(capturedBody.query, /\$timestamp_to:\s*Float/)
  assert.equal(capturedBody.variables.timestamp_from, 1734100000000)
  assert.equal(capturedBody.variables.timestamp_to, 1734200000000)
})
