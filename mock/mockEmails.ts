import type { EmailItem } from '../src/types/email'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

function buildEmailTimestamp(offsetMs: number, baseTime: number): { timestamp: number; date: string } {
  const timestamp = baseTime - offsetMs
  return {
    timestamp,
    date: new Date(timestamp).toISOString(),
  }
}

export function createInitialMockEmails(baseTime = Date.now()): EmailItem[] {
  const t1 = buildEmailTimestamp(2 * MINUTE, baseTime)
  const t2 = buildEmailTimestamp(18 * MINUTE, baseTime)
  const t3 = buildEmailTimestamp(2 * HOUR, baseTime)
  const t4 = buildEmailTimestamp(5 * HOUR, baseTime)
  const t5 = buildEmailTimestamp(12 * HOUR, baseTime)
  const t6 = buildEmailTimestamp(1 * DAY + 3 * HOUR, baseTime)
  const t7 = buildEmailTimestamp(2 * DAY + 1 * HOUR, baseTime)
  const t8 = buildEmailTimestamp(3 * DAY + 6 * HOUR, baseTime)
  const t9 = buildEmailTimestamp(5 * DAY + 2 * HOUR, baseTime)

  return [
    {
      id: 'mock-email-otp-001',
      namespace: 'demo',
      tag: 'auth.otp',
      timestamp: t1.timestamp,
      date: t1.date,
      envelope_from: 'bounces+otp@acme-cloud.io',
      envelope_to: 'demo.auth.otp@inbox.testmail.app',
      from: 'Acme Security <no-reply@acme-cloud.io>',
      from_parsed: [{ address: 'no-reply@acme-cloud.io', name: 'Acme Security' }],
      to: 'demo.auth.otp@inbox.testmail.app',
      to_parsed: [{ address: 'demo.auth.otp@inbox.testmail.app', name: 'QA Runner' }],
      subject: 'Your Acme verification code is 847291',
      messageId: '<otp-847291-001@mail.acme-cloud.io>',
      text: [
        'Hi there,',
        '',
        'Use the following one-time verification code to finish signing in to Acme Cloud:',
        '',
        'Verification Code: 847291',
        '',
        'This code expires in 10 minutes. If you did not request this sign-in, you can safely ignore this email.',
        '',
        'Need help? Visit https://acme-cloud.io/support',
        '',
        '— Acme Security Team',
      ].join('\n'),
      html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:32px;">
      <p style="margin:0 0 12px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;font-weight:600;">Acme Cloud Identity</p>
      <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0f172a;">Verify your sign-in</h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#334155;">
        Enter this 6-digit verification code in your browser to complete sign-in. The code expires in <strong>10 minutes</strong>.
      </p>
      <div style="margin:24px 0;padding:18px 24px;background:#f1f5f9;border-radius:10px;text-align:center;border:1px dashed #cbd5e1;">
        <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:0.25em;color:#0f172a;">847291</span>
      </div>
      <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#475569;">
        Requested from Chrome on Windows · IP 203.0.113.42
      </p>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;" />
      <p style="margin:0;font-size:12px;color:#64748b;">
        Didn't request this? <a href="https://acme-cloud.io/security/report" style="color:#2563eb;text-decoration:none;">Lock your account</a> or visit <a href="https://acme-cloud.io/support" style="color:#2563eb;text-decoration:none;">Acme Support</a>.
      </p>
    </div>
  </body>
</html>`,
      headers: [
        { key: 'return-path', line: 'Return-Path: <bounces+otp@acme-cloud.io>' },
        { key: 'received', line: 'Received: from mail-us-east-1.acme-cloud.io (203.0.113.10) by inbox.testmail.app with ESMTPS' },
        { key: 'authentication-results', line: 'Authentication-Results: inbox.testmail.app; spf=pass smtp.mailfrom=acme-cloud.io; dkim=pass header.d=acme-cloud.io' },
        { key: 'from', line: 'From: Acme Security <no-reply@acme-cloud.io>' },
        { key: 'to', line: 'To: demo.auth.otp@inbox.testmail.app' },
        { key: 'subject', line: 'Subject: Your Acme verification code is 847291' },
        { key: 'message-id', line: 'Message-ID: <otp-847291-001@mail.acme-cloud.io>' },
        { key: 'mime-version', line: 'MIME-Version: 1.0' },
        { key: 'content-type', line: 'Content-Type: multipart/alternative; boundary="----=_Part_OTP_001"' },
      ],
      attachments: [],
      SPF: 'pass',
      dkim: 'pass',
      spam_score: 0.2,
      spam_report:
        'Spam detection software running on testmail.app:\n 0.0 SPF_PASS               SPF: sender matches SPF record\n-0.1 DKIM_VALID_AU          Message has a valid DKIM signature from author domain\n 0.3 HTML_MESSAGE           HTML included in message\nTotal score: 0.2 / 5.0',
      sender_ip: '203.0.113.10',
      downloadUrl: 'https://mock.testmail.local/eml/mock-email-otp-001.eml',
    },
    {
      id: 'mock-email-launch-002',
      namespace: 'demo',
      tag: 'marketing.launch',
      timestamp: t2.timestamp,
      date: t2.date,
      envelope_from: 'newsletter@acme-cloud.io',
      envelope_to: 'demo.marketing.launch@inbox.testmail.app',
      from: 'Acme Product Updates <updates@acme-cloud.io>',
      from_parsed: [{ address: 'updates@acme-cloud.io', name: 'Acme Product Updates' }],
      to: 'demo.marketing.launch@inbox.testmail.app',
      to_parsed: [{ address: 'demo.marketing.launch@inbox.testmail.app' }],
      subject: 'Spring Release 2026: Real-time Edge Logs & Dark Workspace',
      messageId: '<launch-spring-2026-002@mail.acme-cloud.io>',
      text: [
        'Spring Release 2026 is live!',
        '',
        'Highlights:',
        '- Sub-second Edge Logs streaming across 35 global PoPs',
        '- Redesigned high-contrast dark mode workspace',
        '- Instant GraphQL livequery webhooks for E2E test suites',
        '',
        'Read the full changelog: https://acme-cloud.io/changelog/2026-spring',
        'Explore the docs: https://acme-cloud.io/docs/edge-logs',
      ].join('\n'),
      html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
      <img
        src="https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=960&q=80"
        alt="Spring Release 2026 Hero Banner"
        style="display:block;width:100%;height:220px;object-fit:cover;"
      />
      <div style="padding:28px 32px;">
        <span style="display:inline-block;padding:4px 10px;background:#dbeafe;color:#1d4ed8;border-radius:999px;font-size:12px;font-weight:600;">RELEASE NOTES</span>
        <h1 style="margin:14px 0 12px;font-size:24px;line-height:1.25;">Spring Release 2026 is here</h1>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#334155;">
          Inspect live traffic, trace email flows, and debug distributed tests without leaving your browser.
        </p>
        <img
          src="https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=640&q=80"
          alt="Edge Infrastructure Preview"
          style="display:block;width:100%;height:160px;object-fit:cover;border-radius:10px;margin-bottom:20px;"
        />
        <ul style="margin:0 0 22px;padding-left:20px;font-size:14px;line-height:1.7;color:#334155;">
          <li><strong>Edge Logs:</strong> Tail real-time logs with sub-second latency.</li>
          <li><strong>GraphQL Livequery:</strong> Stream verification emails directly into CI.</li>
          <li><strong>Zero-leak Proxy:</strong> Credentials stay off query strings and browser history.</li>
        </ul>
        <p style="margin:0;">
          <a href="https://acme-cloud.io/changelog/2026-spring" style="display:inline-block;padding:10px 18px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">Read Changelog</a>
          <a href="https://acme-cloud.io/docs/edge-logs" style="display:inline-block;margin-left:12px;color:#2563eb;text-decoration:none;font-size:14px;font-weight:500;">View Documentation →</a>
        </p>
      </div>
      <img src="https://track.example.com/pixel.gif?uid=demo-9821&campaign=spring-2026" alt="" width="1" height="1" style="display:block;width:1px;height:1px;opacity:0;" />
    </div>
  </body>
</html>`,
      headers: [
        { key: 'return-path', line: 'Return-Path: <newsletter@acme-cloud.io>' },
        { key: 'authentication-results', line: 'Authentication-Results: inbox.testmail.app; spf=pass; dkim=pass header.d=acme-cloud.io' },
        { key: 'from', line: 'From: Acme Product Updates <updates@acme-cloud.io>' },
        { key: 'to', line: 'To: demo.marketing.launch@inbox.testmail.app' },
        { key: 'subject', line: 'Subject: Spring Release 2026: Real-time Edge Logs & Dark Workspace' },
        { key: 'list-unsubscribe', line: 'List-Unsubscribe: <https://acme-cloud.io/unsubscribe?id=demo-9821>' },
        { key: 'message-id', line: 'Message-ID: <launch-spring-2026-002@mail.acme-cloud.io>' },
      ],
      attachments: [],
      SPF: 'pass',
      dkim: 'pass',
      spam_score: 0.9,
      spam_report:
        'Spam detection software running on testmail.app:\n 0.0 SPF_PASS               SPF: sender matches SPF record\n-0.1 DKIM_VALID             Message has at least one valid DKIM signature\n 0.6 HTML_IMAGE_RATIO_06    HTML has a moderate image-to-text ratio\n 0.4 TRACKER_PIXEL          Remote 1x1 tracking pixel detected\nTotal score: 0.9 / 5.0',
      sender_ip: '203.0.113.24',
      downloadUrl: 'https://mock.testmail.local/eml/mock-email-launch-002.eml',
    },
    {
      id: 'mock-email-invoice-003',
      namespace: 'demo',
      tag: 'billing.invoice',
      timestamp: t3.timestamp,
      date: t3.date,
      envelope_from: 'billing@acme-cloud.io',
      envelope_to: 'demo.billing.invoice@inbox.testmail.app',
      from: 'Acme Billing <billing@acme-cloud.io>',
      from_parsed: [{ address: 'billing@acme-cloud.io', name: 'Acme Billing' }],
      to: 'demo.billing.invoice@inbox.testmail.app',
      to_parsed: [{ address: 'demo.billing.invoice@inbox.testmail.app', name: 'Accounts Payable' }],
      cc: 'Finance Team <finance@demo-corp.dev>',
      cc_parsed: [{ address: 'finance@demo-corp.dev', name: 'Finance Team' }],
      subject: 'Invoice #INV-2026-0419 — Acme Cloud Pro Plan ($49.00)',
      messageId: '<inv-2026-0419-003@billing.acme-cloud.io>',
      text: [
        'Acme Cloud — Monthly Billing Receipt',
        '',
        'Invoice Number: INV-2026-0419',
        'Billing Period: Apr 1, 2026 – Apr 30, 2026',
        'Plan: Pro Workspace (100,000 test emails/mo)',
        'Amount Paid: $49.00 USD (Visa ending in 4242)',
        '',
        'Your PDF receipt and CSV usage breakdown are attached to this message.',
        'Manage billing: https://billing.acme-cloud.io/invoices/INV-2026-0419',
      ].join('\n'),
      html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
        <h2 style="margin:0;font-size:20px;">Invoice #INV-2026-0419</h2>
        <span style="padding:4px 10px;background:#dcfce7;color:#166534;border-radius:999px;font-size:12px;font-weight:600;">PAID</span>
      </div>
      <p style="margin:0 0 18px;font-size:14px;color:#475569;">Thank you for subscribing to <strong>Acme Cloud Pro</strong>. Below is a summary of your payment.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px;">
        <thead>
          <tr style="border-bottom:1px solid #e2e8f0;text-align:left;color:#64748b;">
            <th style="padding:8px 0;">Description</th>
            <th style="padding:8px 0;text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr style="border-bottom:1px solid #f1f5f9;">
            <td style="padding:10px 0;">Acme Cloud Pro Plan (Apr 2026)</td>
            <td style="padding:10px 0;text-align:right;">$49.00</td>
          </tr>
          <tr style="border-bottom:1px solid #f1f5f9;">
            <td style="padding:10px 0;">Tax (0%)</td>
            <td style="padding:10px 0;text-align:right;">$0.00</td>
          </tr>
          <tr>
            <td style="padding:12px 0;font-weight:700;">Total Paid</td>
            <td style="padding:12px 0;text-align:right;font-weight:700;">$49.00 USD</td>
          </tr>
        </tbody>
      </table>
      <p style="margin:0;font-size:13px;color:#64748b;">
        Attachments included: <code>INV-2026-0419.pdf</code> and <code>usage-breakdown-2026-04.csv</code>.
        <a href="https://billing.acme-cloud.io/invoices/INV-2026-0419" style="color:#2563eb;text-decoration:none;">View online invoice</a>
      </p>
    </div>
  </body>
</html>`,
      headers: [
        { key: 'return-path', line: 'Return-Path: <billing@acme-cloud.io>' },
        { key: 'authentication-results', line: 'Authentication-Results: inbox.testmail.app; spf=pass; dkim=pass header.d=acme-cloud.io' },
        { key: 'from', line: 'From: Acme Billing <billing@acme-cloud.io>' },
        { key: 'to', line: 'To: demo.billing.invoice@inbox.testmail.app' },
        { key: 'cc', line: 'Cc: Finance Team <finance@demo-corp.dev>' },
        { key: 'subject', line: 'Subject: Invoice #INV-2026-0419 — Acme Cloud Pro Plan ($49.00)' },
        { key: 'message-id', line: 'Message-ID: <inv-2026-0419-003@billing.acme-cloud.io>' },
        { key: 'content-type', line: 'Content-Type: multipart/mixed; boundary="----=_Part_INV_003"' },
      ],
      attachments: [
        {
          filename: 'INV-2026-0419.pdf',
          contentType: 'application/pdf',
          checksum: 'd41d8cd98f00b204e9800998ecf8427e',
          size: 148290,
          downloadUrl: 'https://mock.testmail.local/attachments/INV-2026-0419.pdf',
          related: false,
        },
        {
          filename: 'usage-breakdown-2026-04.csv',
          contentType: 'text/csv',
          checksum: '9e107d9d372bb6826bd81d3542a419d6',
          size: 12480,
          downloadUrl: 'https://mock.testmail.local/attachments/usage-breakdown-2026-04.csv',
          related: false,
        },
      ],
      SPF: 'pass',
      dkim: 'pass',
      spam_score: 0.1,
      spam_report:
        'Spam detection software running on testmail.app:\n 0.0 SPF_PASS               SPF: sender matches SPF record\n-0.1 DKIM_VALID_AU          Message has a valid DKIM signature\n 0.2 MIME_QP_LONG_LINE      Quoted-printable line longer than 76 chars\nTotal score: 0.1 / 5.0',
      sender_ip: '203.0.113.31',
      downloadUrl: 'https://mock.testmail.local/eml/mock-email-invoice-003.eml',
    },
    {
      id: 'mock-email-security-004',
      namespace: 'demo',
      tag: 'security.alert',
      timestamp: t4.timestamp,
      date: t4.date,
      envelope_from: 'alerts@unverified-relay.example',
      envelope_to: 'demo.security.alert@inbox.testmail.app',
      from: 'Security Notice <security@acme-cloud-verify.example>',
      from_parsed: [{ address: 'security@acme-cloud-verify.example', name: 'Security Notice' }],
      to: 'demo.security.alert@inbox.testmail.app',
      to_parsed: [{ address: 'demo.security.alert@inbox.testmail.app' }],
      subject: '[Action Required] Unusual sign-in attempt detected from Frankfurt, DE',
      messageId: '<sec-alert-004@unverified-relay.example>',
      text: [
        'SECURITY ALERT',
        '',
        'We detected an unrecognized sign-in attempt on your staging account:',
        '- Location: Frankfurt, Germany',
        '- IP Address: 198.51.100.88',
        '- Device: HeadlessChrome / Linux',
        '',
        'Review recent activity immediately: https://security.acme-cloud-verify.example/review',
        '',
        'Note: This mock email intentionally simulates a softfail SPF and elevated spam score (5.4).',
      ].join('\n'),
      html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#fef2f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1e293b;">
    <div style="max-width:540px;margin:0 auto;background:#ffffff;border:1px solid #fecaca;border-radius:12px;padding:28px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#dc2626;letter-spacing:0.06em;">URGENT SECURITY NOTICE</p>
      <h1 style="margin:0 0 14px;font-size:20px;color:#0f172a;">Unusual sign-in attempt blocked</h1>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">
        A login attempt from <strong>Frankfurt, DE (198.51.100.88)</strong> did not match your trusted devices.
      </p>
      <div style="padding:14px 16px;background:#fff7ed;border-left:4px solid #f97316;border-radius:6px;margin-bottom:20px;font-size:13px;color:#7c2d12;">
        SPF returned <strong>softfail</strong> and DKIM signature failed verification — check spam headers carefully.
      </div>
      <a href="https://security.acme-cloud-verify.example/review" style="display:inline-block;padding:10px 18px;background:#dc2626;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">Review Activity</a>
    </div>
  </body>
</html>`,
      headers: [
        { key: 'return-path', line: 'Return-Path: <alerts@unverified-relay.example>' },
        { key: 'received', line: 'Received: from relay-99.unverified-relay.example (198.51.100.88) by inbox.testmail.app' },
        { key: 'authentication-results', line: 'Authentication-Results: inbox.testmail.app; spf=softfail smtp.mailfrom=unverified-relay.example; dkim=fail reason="signature verification failed"' },
        { key: 'from', line: 'From: Security Notice <security@acme-cloud-verify.example>' },
        { key: 'to', line: 'To: demo.security.alert@inbox.testmail.app' },
        { key: 'subject', line: 'Subject: [Action Required] Unusual sign-in attempt detected from Frankfurt, DE' },
        { key: 'x-spam-status', line: 'X-Spam-Status: Yes, score=5.4 required=5.0' },
        { key: 'message-id', line: 'Message-ID: <sec-alert-004@unverified-relay.example>' },
      ],
      attachments: [],
      SPF: 'softfail',
      dkim: 'fail',
      spam_score: 5.4,
      spam_report:
        'Spam detection software running on testmail.app:\n 1.8 SPF_SOFTFAIL           SPF: sender does not match SPF record (softfail)\n 1.5 DKIM_INVALID           DKIM or DK signature exists, but is not valid\n 1.3 URIBL_GREY             Contains an URL listed in the URIBL greylist\n 0.8 SUBJ_URGENT_ACTION     Subject contains urgent action phrasing\nTotal score: 5.4 / 5.0 (SPAM THRESHOLD EXCEEDED)',
      sender_ip: '198.51.100.88',
      downloadUrl: 'https://mock.testmail.local/eml/mock-email-security-004.eml',
    },
    {
      id: 'mock-email-welcome-005',
      namespace: 'demo',
      tag: 'welcome',
      timestamp: t5.timestamp,
      date: t5.date,
      envelope_from: 'onboarding@testmailpeek.dev',
      envelope_to: 'demo.welcome@inbox.testmail.app',
      from: 'TestmailPeek Onboarding <hello@testmailpeek.dev>',
      from_parsed: [{ address: 'hello@testmailpeek.dev', name: 'TestmailPeek Onboarding' }],
      to: 'demo.welcome@inbox.testmail.app',
      to_parsed: [{ address: 'demo.welcome@inbox.testmail.app' }],
      subject: 'Welcome to TestmailPeek — Your sandbox inbox is ready',
      messageId: '<welcome-plain-005@testmailpeek.dev>',
      text: [
        'Welcome to TestmailPeek!',
        '',
        'This is a pure plain-text email (no HTML part) so you can verify text-only rendering and link extraction.',
        '',
        'Quick start checklist:',
        '1. Send any test message to demo.<tag>@inbox.testmail.app',
        '2. Use the Tag filter or "Wait for new email" livequery mode during E2E runs',
        '3. Inspect raw headers, SPF/DKIM status, and SpamAssassin reports in the Diagnostics tab',
        '',
        'Documentation: https://docs.testmail.app/',
        'Project Repository: https://github.com/example/TestmailPeek',
        '',
        'Happy testing,',
        'The TestmailPeek Team',
      ].join('\n'),
      html: null,
      headers: [
        { key: 'return-path', line: 'Return-Path: <onboarding@testmailpeek.dev>' },
        { key: 'authentication-results', line: 'Authentication-Results: inbox.testmail.app; spf=pass; dkim=pass header.d=testmailpeek.dev' },
        { key: 'from', line: 'From: TestmailPeek Onboarding <hello@testmailpeek.dev>' },
        { key: 'to', line: 'To: demo.welcome@inbox.testmail.app' },
        { key: 'subject', line: 'Subject: Welcome to TestmailPeek — Your sandbox inbox is ready' },
        { key: 'content-type', line: 'Content-Type: text/plain; charset="utf-8"' },
        { key: 'message-id', line: 'Message-ID: <welcome-plain-005@testmailpeek.dev>' },
      ],
      attachments: [],
      SPF: 'pass',
      dkim: 'pass',
      spam_score: 0.0,
      spam_report:
        'Spam detection software running on testmail.app:\n 0.0 SPF_PASS               SPF: sender matches SPF record\n 0.0 DKIM_VALID_AU          Message has a valid DKIM signature\nTotal score: 0.0 / 5.0',
      sender_ip: '203.0.113.55',
      downloadUrl: 'https://mock.testmail.local/eml/mock-email-welcome-005.eml',
    },
    {
      id: 'mock-email-reset-006',
      namespace: 'demo',
      tag: 'auth.reset',
      timestamp: t6.timestamp,
      date: t6.date,
      envelope_from: 'auth@acme-cloud.io',
      envelope_to: 'demo.auth.reset@inbox.testmail.app',
      from: 'Acme Account Recovery <recovery@acme-cloud.io>',
      from_parsed: [{ address: 'recovery@acme-cloud.io', name: 'Acme Account Recovery' }],
      to: 'demo.auth.reset@inbox.testmail.app',
      to_parsed: [{ address: 'demo.auth.reset@inbox.testmail.app' }],
      subject: 'Reset your Acme Cloud password',
      messageId: '<reset-pwd-006@mail.acme-cloud.io>',
      text: [
        'We received a request to reset your password.',
        '',
        'Reset link (valid for 30 minutes):',
        'https://app.acme-cloud.io/reset-password?token=rst_9f8a7b6c5d4e3f2a',
        '',
        'Or enter backup confirmation code: 319405',
      ].join('\n'),
      html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
      <h1 style="margin:0 0 12px;font-size:20px;">Password Reset Request</h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#334155;">
        Click the button below to choose a new password. This link expires in 30 minutes.
      </p>
      <p style="margin:0 0 20px;">
        <a href="https://app.acme-cloud.io/reset-password?token=rst_9f8a7b6c5d4e3f2a" style="display:inline-block;padding:11px 20px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">Reset Password</a>
      </p>
      <p style="margin:0;font-size:13px;color:#64748b;">Backup code: <strong>319405</strong></p>
    </div>
  </body>
</html>`,
      headers: [
        { key: 'return-path', line: 'Return-Path: <auth@acme-cloud.io>' },
        { key: 'authentication-results', line: 'Authentication-Results: inbox.testmail.app; spf=pass; dkim=pass header.d=acme-cloud.io' },
        { key: 'from', line: 'From: Acme Account Recovery <recovery@acme-cloud.io>' },
        { key: 'to', line: 'To: demo.auth.reset@inbox.testmail.app' },
        { key: 'subject', line: 'Subject: Reset your Acme Cloud password' },
        { key: 'message-id', line: 'Message-ID: <reset-pwd-006@mail.acme-cloud.io>' },
      ],
      attachments: [],
      SPF: 'pass',
      dkim: 'pass',
      spam_score: 0.4,
      spam_report:
        'Spam detection software running on testmail.app:\n 0.0 SPF_PASS               SPF: sender matches SPF record\n 0.4 HTML_MESSAGE           HTML included in message\nTotal score: 0.4 / 5.0',
      sender_ip: '203.0.113.11',
      downloadUrl: 'https://mock.testmail.local/eml/mock-email-reset-006.eml',
    },
    {
      id: 'mock-email-deploy-007',
      namespace: 'demo',
      tag: 'devops.deploy',
      timestamp: t7.timestamp,
      date: t7.date,
      envelope_from: 'ci-bot@deploy.demo-corp.dev',
      envelope_to: 'demo.devops.deploy@inbox.testmail.app',
      from: 'Deploy Bot <ci-bot@deploy.demo-corp.dev>',
      from_parsed: [{ address: 'ci-bot@deploy.demo-corp.dev', name: 'Deploy Bot' }],
      to: 'demo.devops.deploy@inbox.testmail.app',
      to_parsed: [{ address: 'demo.devops.deploy@inbox.testmail.app' }],
      cc: 'Engineering Alerts <eng-alerts@demo-corp.dev>',
      cc_parsed: [{ address: 'eng-alerts@demo-corp.dev', name: 'Engineering Alerts' }],
      subject: '[Deploy Succeeded] testmail-peek@v2.0.0 -> production',
      messageId: '<deploy-v200-007@deploy.demo-corp.dev>',
      text: [
        'Deployment Succeeded',
        'Project: testmail-peek',
        'Version: v2.0.0 (commit 7a4c91e)',
        'Environment: production (Vercel Edge)',
        'Duration: 42s',
        '',
        'Inspect build logs: https://vercel.com/demo/testmail-peek/deployments/dpl_7a4c91e',
      ].join('\n'),
      html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;">
      <span style="display:inline-block;padding:4px 10px;background:#dcfce7;color:#15803d;border-radius:999px;font-size:12px;font-weight:700;">PRODUCTION LIVE</span>
      <h2 style="margin:12px 0 8px;font-size:19px;">testmail-peek@v2.0.0 deployed</h2>
      <p style="margin:0 0 16px;font-size:14px;color:#475569;">Commit <code>7a4c91e</code> passed all checks and rolled out in 42 seconds.</p>
      <a href="https://vercel.com/demo/testmail-peek/deployments/dpl_7a4c91e" style="color:#2563eb;text-decoration:none;font-size:14px;font-weight:600;">Open Deployment Details →</a>
    </div>
  </body>
</html>`,
      headers: [
        { key: 'return-path', line: 'Return-Path: <ci-bot@deploy.demo-corp.dev>' },
        { key: 'authentication-results', line: 'Authentication-Results: inbox.testmail.app; spf=pass; dkim=pass header.d=deploy.demo-corp.dev' },
        { key: 'from', line: 'From: Deploy Bot <ci-bot@deploy.demo-corp.dev>' },
        { key: 'to', line: 'To: demo.devops.deploy@inbox.testmail.app' },
        { key: 'cc', line: 'Cc: Engineering Alerts <eng-alerts@demo-corp.dev>' },
        { key: 'subject', line: 'Subject: [Deploy Succeeded] testmail-peek@v2.0.0 -> production' },
        { key: 'message-id', line: 'Message-ID: <deploy-v200-007@deploy.demo-corp.dev>' },
      ],
      attachments: [
        {
          filename: 'deploy-manifest.json',
          contentType: 'application/json',
          checksum: '5d41402abc4b2a76b9719d911017c592',
          size: 3840,
          downloadUrl: 'https://mock.testmail.local/attachments/deploy-manifest.json',
          related: false,
        },
      ],
      SPF: 'pass',
      dkim: 'pass',
      spam_score: 0.3,
      spam_report:
        'Spam detection software running on testmail.app:\n 0.0 SPF_PASS               SPF: sender matches SPF record\n 0.3 HTML_MESSAGE           HTML included in message\nTotal score: 0.3 / 5.0',
      sender_ip: '203.0.113.70',
      downloadUrl: 'https://mock.testmail.local/eml/mock-email-deploy-007.eml',
    },
    {
      id: 'mock-email-cn-otp-008',
      namespace: 'demo',
      tag: 'auth.cn',
      timestamp: t8.timestamp,
      date: t8.date,
      envelope_from: 'noreply@nebula-dev.cn',
      envelope_to: 'demo.auth.cn@inbox.testmail.app',
      from: '星云开发者平台 <noreply@nebula-dev.cn>',
      from_parsed: [{ address: 'noreply@nebula-dev.cn', name: '星云开发者平台' }],
      to: 'demo.auth.cn@inbox.testmail.app',
      to_parsed: [{ address: 'demo.auth.cn@inbox.testmail.app' }],
      subject: '【星云开发者平台】邮箱验证码 604812（10分钟内有效）',
      messageId: '<cn-otp-604812-008@nebula-dev.cn>',
      text: [
        '您好，',
        '',
        '您正在绑定星云开发者平台测试邮箱，本次验证码为：604812',
        '',
        '验证码 10 分钟内有效，请勿泄露给他人。',
        '控制台地址：https://console.nebula-dev.cn/settings/security',
      ].join('\n'),
      html: `<!doctype html>
<html lang="zh-CN">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:'PingFang SC','Microsoft YaHei',sans-serif;color:#0f172a;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
      <h1 style="margin:0 0 12px;font-size:20px;">星云开发者平台 · 邮箱验证</h1>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.7;color:#334155;">您正在进行账号安全验证，请在页面输入以下 6 位数字验证码：</p>
      <div style="padding:16px;background:#eff6ff;border-radius:10px;text-align:center;font-size:28px;font-weight:700;letter-spacing:0.2em;color:#1d4ed8;">604812</div>
      <p style="margin:18px 0 0;font-size:12px;color:#64748b;">如非本人操作，请忽略此邮件或前往 <a href="https://console.nebula-dev.cn/settings/security" style="color:#2563eb;">安全中心</a> 查看。</p>
    </div>
  </body>
</html>`,
      headers: [
        { key: 'return-path', line: 'Return-Path: <noreply@nebula-dev.cn>' },
        { key: 'authentication-results', line: 'Authentication-Results: inbox.testmail.app; spf=pass; dkim=pass header.d=nebula-dev.cn' },
        { key: 'from', line: 'From: =?UTF-8?B?5pif5LqR5byA5Y+R6ICF5bmz5Y+w?= <noreply@nebula-dev.cn>' },
        { key: 'to', line: 'To: demo.auth.cn@inbox.testmail.app' },
        { key: 'subject', line: 'Subject: 【星云开发者平台】邮箱验证码 604812（10分钟内有效）' },
        { key: 'message-id', line: 'Message-ID: <cn-otp-604812-008@nebula-dev.cn>' },
      ],
      attachments: [],
      SPF: 'pass',
      dkim: 'pass',
      spam_score: 0.5,
      spam_report:
        'Spam detection software running on testmail.app:\n 0.0 SPF_PASS               SPF: sender matches SPF record\n 0.5 HTML_MESSAGE           HTML included in message\nTotal score: 0.5 / 5.0',
      sender_ip: '203.0.113.91',
      downloadUrl: 'https://mock.testmail.local/eml/mock-email-cn-otp-008.eml',
    },
    {
      id: 'mock-email-digest-009',
      namespace: 'demo',
      tag: 'digest.weekly',
      timestamp: t9.timestamp,
      date: t9.date,
      envelope_from: 'digest@acme-cloud.io',
      envelope_to: 'demo.digest.weekly@inbox.testmail.app',
      from: 'Acme Analytics <digest@acme-cloud.io>',
      from_parsed: [{ address: 'digest@acme-cloud.io', name: 'Acme Analytics' }],
      to: 'demo.digest.weekly@inbox.testmail.app',
      to_parsed: [{ address: 'demo.digest.weekly@inbox.testmail.app' }],
      subject: 'Weekly QA Digest: 1,284 test emails processed (99.98% delivered)',
      messageId: '<digest-weekly-009@mail.acme-cloud.io>',
      text: [
        'Weekly QA Email Delivery Report',
        '',
        '- Emails Processed: 1,284',
        '- Delivery Rate: 99.98%',
        '- Median Ingestion Latency: 410ms',
        '- Blocked Spam Samples: 3',
        '',
        'Full dashboard: https://app.acme-cloud.io/analytics/email',
      ].join('\n'),
      html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
      <h2 style="margin:0 0 12px;font-size:20px;">Weekly QA Delivery Digest</h2>
      <p style="margin:0 0 18px;font-size:14px;color:#475569;">Summary of your automated email verification runs over the last 7 days.</p>
      <img
        src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80"
        alt="Weekly QA Metrics Chart"
        style="display:block;width:100%;height:170px;object-fit:cover;border-radius:8px;margin-bottom:18px;"
      />
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:8px 0;color:#64748b;">Emails Processed</td>
          <td style="padding:8px 0;text-align:right;font-weight:600;">1,284</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:8px 0;color:#64748b;">Delivery Rate</td>
          <td style="padding:8px 0;text-align:right;font-weight:600;color:#15803d;">99.98%</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#64748b;">Median Latency</td>
          <td style="padding:8px 0;text-align:right;font-weight:600;">410 ms</td>
        </tr>
      </table>
    </div>
  </body>
</html>`,
      headers: [
        { key: 'return-path', line: 'Return-Path: <digest@acme-cloud.io>' },
        { key: 'authentication-results', line: 'Authentication-Results: inbox.testmail.app; spf=pass; dkim=pass header.d=acme-cloud.io' },
        { key: 'from', line: 'From: Acme Analytics <digest@acme-cloud.io>' },
        { key: 'to', line: 'To: demo.digest.weekly@inbox.testmail.app' },
        { key: 'subject', line: 'Subject: Weekly QA Digest: 1,284 test emails processed (99.98% delivered)' },
        { key: 'message-id', line: 'Message-ID: <digest-weekly-009@mail.acme-cloud.io>' },
      ],
      attachments: [],
      SPF: 'pass',
      dkim: 'pass',
      spam_score: 1.1,
      spam_report:
        'Spam detection software running on testmail.app:\n 0.0 SPF_PASS               SPF: sender matches SPF record\n 0.6 HTML_IMAGE_RATIO_06    HTML has a moderate image-to-text ratio\n 0.5 HTML_MESSAGE           HTML included in message\nTotal score: 1.1 / 5.0',
      sender_ip: '203.0.113.44',
      downloadUrl: 'https://mock.testmail.local/eml/mock-email-digest-009.eml',
    },
  ]
}

export const MOCK_EMAILS: EmailItem[] = createInitialMockEmails()

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

let liveCounter = 100

export function createLiveMockEmail(
  namespace: string,
  tag?: string,
  minTimestamp?: number,
): EmailItem {
  liveCounter += 1
  const resolvedTag = tag && tag.trim().length > 0 ? tag.trim() : 'auth.otp'
  const now = Date.now()
  const timestamp = minTimestamp !== undefined && minTimestamp > now ? minTimestamp + 100 : now
  const date = new Date(timestamp).toISOString()
  const otp = String(Math.floor(100000 + Math.random() * 900000))
  const id = `mock-email-live-${timestamp}-${liveCounter}`
  const toAddress = `${namespace}.${resolvedTag}@inbox.testmail.app`
  const safeTag = escapeHtml(resolvedTag)
  const safeToAddress = escapeHtml(toAddress)

  return {
    id,
    namespace,
    tag: resolvedTag,
    timestamp,
    date,
    envelope_from: 'live-otp@acme-cloud.io',
    envelope_to: toAddress,
    from: 'Acme Live Auth <no-reply@acme-cloud.io>',
    from_parsed: [{ address: 'no-reply@acme-cloud.io', name: 'Acme Live Auth' }],
    to: toAddress,
    to_parsed: [{ address: toAddress }],
    subject: `[Live] Your fresh verification code is ${otp}`,
    messageId: `<live-otp-${otp}-${liveCounter}@mail.acme-cloud.io>`,
    text: [
      'Real-time LiveQuery Email Arrived!',
      '',
      `Tag: ${resolvedTag}`,
      `Verification Code: ${otp}`,
      '',
      'This message was generated live by the TestmailPeek mock server.',
    ].join('\n'),
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #bfdbfe;border-radius:12px;padding:28px;">
      <span style="display:inline-block;padding:4px 10px;background:#dbeafe;color:#1d4ed8;border-radius:999px;font-size:12px;font-weight:600;">LIVE ARRIVAL</span>
      <h1 style="margin:14px 0 10px;font-size:21px;">Fresh OTP for <code>${safeTag}</code></h1>
      <p style="margin:0 0 18px;font-size:14px;color:#334155;">Use this one-time code to continue your verification flow:</p>
      <div style="margin:20px 0;padding:18px;background:#eff6ff;border-radius:10px;text-align:center;border:1px dashed #93c5fd;">
        <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:0.25em;color:#1e3a8a;">${otp}</span>
      </div>
      <p style="margin:0;font-size:12px;color:#64748b;">Delivered to ${safeToAddress}</p>
    </div>
  </body>
</html>`,
    headers: [
      { key: 'return-path', line: 'Return-Path: <live-otp@acme-cloud.io>' },
      { key: 'authentication-results', line: 'Authentication-Results: inbox.testmail.app; spf=pass; dkim=pass header.d=acme-cloud.io' },
      { key: 'from', line: 'From: Acme Live Auth <no-reply@acme-cloud.io>' },
      { key: 'to', line: `To: ${toAddress}` },
      { key: 'subject', line: `Subject: [Live] Your fresh verification code is ${otp}` },
      { key: 'message-id', line: `Message-ID: <live-otp-${otp}-${liveCounter}@mail.acme-cloud.io>` },
    ],
    attachments: [],
    SPF: 'pass',
    dkim: 'pass',
    spam_score: 0.1,
    spam_report:
      'Spam detection software running on testmail.app:\n 0.0 SPF_PASS               SPF: sender matches SPF record\n-0.1 DKIM_VALID_AU          Message has a valid DKIM signature\n 0.2 HTML_MESSAGE           HTML included in message\nTotal score: 0.1 / 5.0',
    sender_ip: '203.0.113.10',
    downloadUrl: `https://mock.testmail.local/eml/${id}.eml`,
  }
}
