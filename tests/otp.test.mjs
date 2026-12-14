import assert from 'node:assert/strict'
import test from 'node:test'
import { extractOtpCode } from '../src/utils/otpExtractor.ts'

test('a sentence-ending period does not hide a verification code', () => {
  const extract = (text) => extractOtpCode({ subject: 'Verification code', text })
  assert.equal(extract('Your verification code is 123456.'), '123456')
  assert.equal(extract('Please enter 123456.'), '123456')
  assert.equal(extract('Your verification code is 123456.00'), null)
  assert.equal(extract('Value: 0.123456'), null)
})
