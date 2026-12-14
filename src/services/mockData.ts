import type { EmailItem } from '@/types/email'

export function createDemoEmails(): EmailItem[] {
  const now = Date.now()
  const mins = (m: number): number => now - m * 60 * 1000
  const iso = (ts: number): string => new Date(ts).toISOString()

  const ts1 = mins(3)
  const ts2 = mins(18)
  const ts3 = mins(54)
  const ts4 = mins(125)
  const ts5 = mins(240)
  const ts6 = mins(510)
  const ts7 = mins(1440)

  return [
    {
      id: 'demo-mail-otp-847291',
      namespace: 'demo',
      tag: 'auth-otp',
      timestamp: ts1,
      date: iso(ts1),
      from: '"TestmailPeek Cloud" <no-reply@cloud.testmailpeek.dev>',
      from_parsed: [{ name: 'TestmailPeek Cloud', address: 'no-reply@cloud.testmailpeek.dev' }],
      to: 'demo.auth-otp@inbox.testmail.app',
      to_parsed: [{ name: '', address: 'demo.auth-otp@inbox.testmail.app' }],
      envelope_from: 'bounces+otp@cloud.testmailpeek.dev',
      envelope_to: 'demo.auth-otp@inbox.testmail.app',
      subject: '【TestmailPeek Cloud】您的登录验证码：847291',
      messageId: '<otp-847291@cloud.testmailpeek.dev>',
      text: [
        '您好，',
        '',
        '您正在登录 TestmailPeek Cloud 控制台，本次动态验证码为：847291',
        '该验证码将在 10 分钟后失效，请勿向任何人泄露。',
        '',
        '安全核验入口：https://cloud.testmailpeek.dev/verify?session=demo-847291',
        '如非本人操作，请立即忽略此邮件。',
      ].join('\n'),
      html: `
        <div style="max-width:560px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
          <div style="padding:24px;border:1px solid #e5e7eb;border-radius:12px;background:#ffffff;">
            <p style="margin:0 0 12px;font-size:13px;color:#635bff;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;">TestmailPeek Cloud Security</p>
            <h2 style="margin:0 0 12px;font-size:20px;color:#0a2540;">登录安全验证码</h2>
            <p style="margin:0 0 20px;font-size:14px;color:#425466;">您正在执行控制台登录验证，请在 10 分钟内输入以下 6 位验证码：</p>
            <div style="text-align:center;padding:18px 24px;background:#f6f9fc;border:1px solid #e3e8ee;border-radius:10px;margin-bottom:20px;">
              <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#0a2540;">847291</span>
            </div>
            <p style="margin:0 0 16px;font-size:13px;color:#697386;">
              或者直接点击安全链接完成验证：
              <a href="https://cloud.testmailpeek.dev/verify?session=demo-847291">一键验证登录会话</a>
            </p>
            <hr style="border:none;border-top:1px solid #e3e8ee;margin:16px 0;" />
            <p style="margin:0;font-size:12px;color:#8792a2;">请求来源 IP：203.0.113.18 · 若非本人操作，请勿泄露此验证码。</p>
          </div>
        </div>
      `,
      headers: [
        { key: 'return-path', line: 'Return-Path: <bounces+otp@cloud.testmailpeek.dev>' },
        { key: 'from', line: 'From: "TestmailPeek Cloud" <no-reply@cloud.testmailpeek.dev>' },
        { key: 'to', line: 'To: demo.auth-otp@inbox.testmail.app' },
        { key: 'subject', line: 'Subject: 【TestmailPeek Cloud】您的登录验证码：847291' },
        { key: 'message-id', line: 'Message-ID: <otp-847291@cloud.testmailpeek.dev>' },
        { key: 'dkim-signature', line: 'DKIM-Signature: v=1; a=rsa-sha256; d=cloud.testmailpeek.dev; s=s1;' },
      ],
      attachments: [],
      spam_score: 0.2,
      spam_report: '0.2 pts total (SPF_PASS=-0.1, DKIM_VALID=-0.1, HTML_MESSAGE=0.4)',
      SPF: 'pass',
      dkim: 'pass',
      sender_ip: '203.0.113.18',
      downloadUrl: null,
      _detailLoaded: true,
    },
    {
      id: 'demo-mail-order-external-img',
      namespace: 'demo',
      tag: 'orders',
      timestamp: ts2,
      date: iso(ts2),
      from: '"Stripe Dev Summit" <events@stripe-summit.example>',
      from_parsed: [{ name: 'Stripe Dev Summit', address: 'events@stripe-summit.example' }],
      to: 'demo.orders@inbox.testmail.app',
      to_parsed: [{ name: 'QA Runner', address: 'demo.orders@inbox.testmail.app' }],
      envelope_from: 'events@stripe-summit.example',
      envelope_to: 'demo.orders@inbox.testmail.app',
      subject: 'Order #98421 Confirmed — Stripe Dev Summit 2026 Pass',
      messageId: '<order-98421@stripe-summit.example>',
      text: [
        'Hi QA Runner,',
        '',
        'Your ticket order #98421 has been confirmed.',
        'Total charged: $299.00 USD on 2026-12-13.',
        'Manage your ticket: https://summit.example.com/orders/98421',
        'Download badge QR: https://summit.example.com/badge/98421',
      ].join('\n'),
      html: `
        <div style="max-width:600px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1f2937;">
          <div style="border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;background:#ffffff;">
            <div style="padding:20px 24px;background-color:#0a2540;background-image:url(https://cdn.example.com/summit-hero-bg.png);color:#ffffff;">
              <h2 style="margin:0 0 6px;font-size:20px;">Order #98421 Confirmed</h2>
              <p style="margin:0;font-size:13px;opacity:0.85;">Stripe Dev Summit 2026 · San Francisco &amp; Online</p>
            </div>
            <div style="padding:20px 24px;">
              <img
                src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&auto=format&fit=crop"
                alt="Summit Banner"
                style="width:100%;max-height:200px;object-fit:cover;border-radius:8px;margin-bottom:16px;"
              />
              <p style="margin:0 0 12px;font-size:14px;">Hi QA Runner, thanks for registering! Below is your receipt summary:</p>
              <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:13px;">
                <tr style="border-bottom:1px solid #e5e7eb;">
                  <td style="padding:8px 0;color:#6b7280;">Order Reference</td>
                  <td style="padding:8px 0;text-align:right;font-weight:600;">#98421</td>
                </tr>
                <tr style="border-bottom:1px solid #e5e7eb;">
                  <td style="padding:8px 0;color:#6b7280;">Date</td>
                  <td style="padding:8px 0;text-align:right;">2026-12-13</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#6b7280;">Total Paid</td>
                  <td style="padding:8px 0;text-align:right;font-weight:700;color:#0a2540;">$299.00 USD</td>
                </tr>
              </table>
              <p style="margin:0 0 12px;">
                <a href="https://summit.example.com/orders/98421" style="display:inline-block;padding:10px 16px;background:#635bff;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;">View Order Receipt</a>
                <a href="https://summit.example.com/badge/98421" style="margin-left:12px;color:#635bff;">Download Badge QR</a>
              </p>
              <img src="https://analytics.example.com/open-pixel.gif?order=98421" width="1" height="1" alt="" />
            </div>
          </div>
        </div>
      `,
      headers: [
        { key: 'from', line: 'From: "Stripe Dev Summit" <events@stripe-summit.example>' },
        { key: 'to', line: 'To: QA Runner <demo.orders@inbox.testmail.app>' },
        { key: 'subject', line: 'Subject: Order #98421 Confirmed — Stripe Dev Summit 2026 Pass' },
        { key: 'x-mailer', line: 'X-Mailer: SummitDispatch 3.2' },
      ],
      attachments: [],
      spam_score: 0.6,
      spam_report: '0.6 pts total (SPF_PASS=-0.1, HTML_IMAGE_RATIO=0.7)',
      SPF: 'pass',
      dkim: 'pass',
      sender_ip: '198.51.100.12',
      downloadUrl: null,
      _detailLoaded: true,
    },
    {
      id: 'demo-mail-billing-attachments',
      namespace: 'demo',
      tag: 'billing',
      timestamp: ts3,
      date: iso(ts3),
      from: '"Acme SaaS Billing" <billing@acme-saas.example>',
      from_parsed: [{ name: 'Acme SaaS Billing', address: 'billing@acme-saas.example' }],
      to: 'demo.billing@inbox.testmail.app',
      to_parsed: [{ name: 'Finance Ops', address: 'demo.billing@inbox.testmail.app' }],
      cc: '"Alex Chen" <alex.chen@acme-corp.example>, audit@acme-corp.example',
      cc_parsed: [
        { name: 'Alex Chen', address: 'alex.chen@acme-corp.example' },
        { name: '', address: 'audit@acme-corp.example' },
      ],
      envelope_from: 'billing@acme-saas.example',
      envelope_to: 'demo.billing@inbox.testmail.app',
      subject: 'Monthly Invoice #INV-2026-12 — Acme SaaS Workspace',
      messageId: '<inv-2026-12@acme-saas.example>',
      text: [
        'Hello Finance Ops,',
        '',
        'Your monthly invoice for December 2026 is attached as PDF and CSV usage breakdown.',
        'Amount due: $1,240.00 USD (Auto-pay scheduled on 2026-12-20).',
        '',
        'Billing portal: https://billing.acme-saas.example/invoices/INV-2026-12',
      ].join('\n'),
      html: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:580px;margin:0 auto;color:#1f2937;">
          <h3 style="margin:0 0 10px;color:#0a2540;">Monthly Invoice #INV-2026-12</h3>
          <p style="margin:0 0 12px;">Hello Finance Ops, your December 2026 workspace invoice is ready and attached to this email.</p>
          <div style="padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:16px;">
            <div><strong>Workspace:</strong> Acme Engineering Prod</div>
            <div><strong>Amount Due:</strong> $1,240.00 USD</div>
            <div><strong>Payment Method:</strong> Visa •••• 4242</div>
          </div>
          <p style="margin:0;">Manage billing settings at <a href="https://billing.acme-saas.example/invoices/INV-2026-12">Acme Billing Portal</a>.</p>
        </div>
      `,
      headers: [
        { key: 'from', line: 'From: "Acme SaaS Billing" <billing@acme-saas.example>' },
        { key: 'to', line: 'To: Finance Ops <demo.billing@inbox.testmail.app>' },
        {
          key: 'cc',
          line: 'Cc: "Alex Chen" <alex.chen@acme-corp.example>, audit@acme-corp.example',
        },
        { key: 'content-type', line: 'Content-Type: multipart/mixed; boundary="acme-inv-202612"' },
      ],
      attachments: [
        {
          filename: 'Invoice-2026-12.pdf',
          contentType: 'application/pdf',
          checksum: 'd41d8cd98f00b204e9800998ecf8427e',
          size: 248320,
          downloadUrl: 'https://example.com/demo/attachments/Invoice-2026-12.pdf',
        },
        {
          filename: 'usage-summary-2026-12.csv',
          contentType: 'text/csv',
          checksum: '9e107d9d372bb6826bd81d3542a419d6',
          size: 18432,
          downloadUrl: 'https://example.com/demo/attachments/usage-summary-2026-12.csv',
        },
      ],
      spam_score: 0.1,
      spam_report: '0.1 pts total (SPF_PASS=-0.1, DKIM_VALID=-0.1, HAS_ATTACHMENT=0.3)',
      SPF: 'pass',
      dkim: 'pass',
      sender_ip: '192.0.2.88',
      downloadUrl: 'https://example.com/demo/raw/demo-mail-billing-attachments.eml',
      _detailLoaded: true,
    },
    {
      id: 'demo-mail-github-2fa',
      namespace: 'demo',
      tag: 'security',
      timestamp: ts4,
      date: iso(ts4),
      from: '"GitHub" <noreply@github.example>',
      from_parsed: [{ name: 'GitHub', address: 'noreply@github.example' }],
      to: 'demo.security@inbox.testmail.app',
      to_parsed: [{ name: '', address: 'demo.security@inbox.testmail.app' }],
      subject: '[GitHub] Please verify your device',
      messageId: '<device-verify-k7m9p2@github.example>',
      text: [
        'Hey developer,',
        '',
        'A sign in attempt requires further verification because we did not recognize your device.',
        'Verification code: K7M9P2',
        '',
        'Device: Chrome on Windows 11',
        'Location: Singapore',
        'Review security log: https://github.example/settings/security-log',
      ].join('\n'),
      html: `
        <div style="max-width:540px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#24292f;">
          <h3 style="margin:0 0 12px;">Please verify your device</h3>
          <p style="margin:0 0 14px;">A sign-in attempt requires further verification because we did not recognize your browser.</p>
          <p style="margin:0 0 14px;font-size:15px;">Verification code: <strong style="font-family:monospace;font-size:18px;background:#f3f4f6;padding:4px 8px;border-radius:6px;">K7M9P2</strong></p>
          <p style="margin:0;font-size:13px;color:#57606a;">If you did not attempt to sign in, inspect your <a href="https://github.example/settings/security-log">security log</a> immediately.</p>
        </div>
      `,
      headers: [
        { key: 'from', line: 'From: "GitHub" <noreply@github.example>' },
        { key: 'to', line: 'To: demo.security@inbox.testmail.app' },
        { key: 'subject', line: 'Subject: [GitHub] Please verify your device' },
      ],
      attachments: [],
      spam_score: 0.1,
      spam_report: '0.1 pts total (SPF_PASS=-0.1, DKIM_VALID=-0.1)',
      SPF: 'pass',
      dkim: 'pass',
      sender_ip: '192.0.2.44',
      downloadUrl: null,
      _detailLoaded: true,
    },
    {
      id: 'demo-mail-high-spam',
      namespace: 'demo',
      tag: 'promo',
      timestamp: ts5,
      date: iso(ts5),
      from: '"Cloud Credits Promo" <deals@promo-blast.example>',
      from_parsed: [{ name: 'Cloud Credits Promo', address: 'deals@promo-blast.example' }],
      to: 'demo.promo@inbox.testmail.app',
      to_parsed: [{ name: '', address: 'demo.promo@inbox.testmail.app' }],
      subject: 'URGENT: Claim $5000 Free Cloud Credits Before Midnight!',
      messageId: '<blast-991@promo-blast.example>',
      text: [
        'ACT NOW! Claim $5000 USD free GPU credits today!',
        'Offer expires in 2 hours. Click here: https://promo-blast.example/claim-now',
        'Call hotline 400-800-1234 for VIP onboarding.',
      ].join('\n'),
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:16px;border:2px solid #f59e0b;border-radius:8px;">
          <h2 style="color:#b45309;margin-top:0;">LIMITED TIME OFFER — $5000 FREE CREDITS</h2>
          <img src="https://promo-blast.example/assets/flash-banner.jpg" alt="Promo Banner" style="width:100%;border-radius:6px;margin-bottom:12px;" />
          <p>Act before midnight to unlock exclusive compute credits for your cluster!</p>
          <p><a href="https://promo-blast.example/claim-now">Claim Credits Immediately</a></p>
        </div>
      `,
      headers: [
        { key: 'from', line: 'From: "Cloud Credits Promo" <deals@promo-blast.example>' },
        { key: 'to', line: 'To: demo.promo@inbox.testmail.app' },
        { key: 'x-spam-status', line: 'X-Spam-Status: Yes, score=5.4 required=5.0' },
      ],
      attachments: [],
      spam_score: 5.4,
      spam_report:
        '5.4 pts total (SPF_SOFTFAIL=1.2, DKIM_INVALID=1.4, URGENT_SUBJECT=1.5, LOTS_OF_MONEY=1.3)',
      SPF: 'softfail',
      dkim: 'fail',
      sender_ip: '198.51.100.42',
      downloadUrl: null,
      _detailLoaded: true,
    },
    {
      id: 'demo-mail-plaintext-alert',
      namespace: 'demo',
      tag: 'alerts',
      timestamp: ts6,
      date: iso(ts6),
      from: 'ops-monitor@infra.example',
      from_parsed: [{ name: '', address: 'ops-monitor@infra.example' }],
      to: 'demo.alerts@inbox.testmail.app',
      to_parsed: [{ name: '', address: 'demo.alerts@inbox.testmail.app' }],
      subject: '[Alert] Production Worker P99 Latency > 500ms (us-east-1)',
      messageId: '<alert-worker-us-east-1@infra.example>',
      text: [
        'SEVERITY: WARNING',
        'SERVICE: edge-worker-gateway',
        'REGION: us-east-1',
        'NODE_IP: 10.24.18.92',
        'OBSERVED_AT: 2026-12-13 07:04:11 UTC',
        'METRIC: p99_latency_ms = 612ms (threshold: 500ms)',
        '',
        'Runbook: https://runbooks.infra.example/edge-worker-latency',
        'Grafana: https://metrics.infra.example/d/edge-p99?from=now-1h',
      ].join('\n'),
      html: null,
      headers: [
        { key: 'from', line: 'From: ops-monitor@infra.example' },
        { key: 'to', line: 'To: demo.alerts@inbox.testmail.app' },
        { key: 'content-type', line: 'Content-Type: text/plain; charset=utf-8' },
        { key: 'x-priority', line: 'X-Priority: 2 (High)' },
      ],
      attachments: [],
      spam_score: 0.0,
      spam_report: '0.0 pts total (SPF_PASS=-0.1, PLAIN_TEXT=0.1)',
      SPF: 'pass',
      dkim: 'pass',
      sender_ip: '198.51.100.77',
      downloadUrl: null,
      _detailLoaded: true,
    },
    {
      id: 'demo-mail-qa-welcome',
      namespace: 'demo',
      tag: 'qa-signup',
      timestamp: ts7,
      date: iso(ts7),
      from: '"Acme Workspace" <welcome@acme.example>',
      from_parsed: [{ name: 'Acme Workspace', address: 'welcome@acme.example' }],
      to: 'demo.qa-signup@inbox.testmail.app',
      to_parsed: [{ name: 'New Tester', address: 'demo.qa-signup@inbox.testmail.app' }],
      subject: 'Welcome to Acme Workspace — Confirm your email address',
      messageId: '<welcome-qa-signup@acme.example>',
      text: [
        'Welcome to Acme Workspace!',
        '',
        'Please confirm your email address to activate your sandbox environment:',
        'https://app.acme.example/confirm-email?token=eyJ0ZXN0IjoidHJ1ZSJ9',
        '',
        'Docs: https://docs.acme.example/getting-started',
      ].join('\n'),
      html: `
        <div style="max-width:560px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
          <h2 style="margin:0 0 10px;color:#0a2540;">Welcome to Acme Workspace</h2>
          <p style="margin:0 0 16px;color:#425466;">Confirm your email address below to activate automated webhook deliveries and sandbox API keys.</p>
          <p style="margin:0 0 18px;">
            <a href="https://app.acme.example/confirm-email?token=eyJ0ZXN0IjoidHJ1ZSJ9" style="display:inline-block;padding:10px 18px;background:#635bff;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">Confirm Email Address</a>
          </p>
          <p style="margin:0;font-size:13px;color:#697386;">Need help? Read the <a href="https://docs.acme.example/getting-started">Getting Started Guide</a>.</p>
        </div>
      `,
      headers: [
        { key: 'from', line: 'From: "Acme Workspace" <welcome@acme.example>' },
        { key: 'to', line: 'To: New Tester <demo.qa-signup@inbox.testmail.app>' },
        { key: 'subject', line: 'Subject: Welcome to Acme Workspace — Confirm your email address' },
      ],
      attachments: [],
      spam_score: 0.3,
      spam_report: '0.3 pts total (SPF_PASS=-0.1, DKIM_VALID=-0.1, HTML_MESSAGE=0.5)',
      SPF: 'pass',
      dkim: 'pass',
      sender_ip: '203.0.113.55',
      downloadUrl: null,
      _detailLoaded: true,
    },
  ]
}

export function createIncomingMockEmail(namespace: string, tag: string): EmailItem {
  const cleanNs = (namespace || 'demo').trim() || 'demo'
  const cleanTag = (tag || 'live').trim() || 'live'
  const now = Date.now()
  const otp = String(Math.floor(100000 + Math.random() * 900000))
  const toAddress = `${cleanNs}.${cleanTag}@inbox.testmail.app`
  const id = `demo-live-${now}-${Math.random().toString(36).slice(2, 7)}`

  return {
    id,
    namespace: cleanNs,
    tag: cleanTag,
    timestamp: now,
    date: new Date(now).toISOString(),
    from: '"LiveQuery Bot" <live-notify@testmailpeek.dev>',
    from_parsed: [{ name: 'LiveQuery Bot', address: 'live-notify@testmailpeek.dev' }],
    to: toAddress,
    to_parsed: [{ name: '', address: toAddress }],
    envelope_from: 'live-notify@testmailpeek.dev',
    envelope_to: toAddress,
    subject: `[实时到达] 标签 ${cleanTag} 新邮件 · 验证码 ${otp}`,
    messageId: `<${id}@testmailpeek.dev>`,
    text: [
      `这封邮件是通过 LiveQuery 实时等待测试到达 ${toAddress} 的模拟邮件。`,
      '',
      `您的实时验证码为：${otp}`,
      `验证链接：https://testmailpeek.dev/live-check?tag=${encodeURIComponent(cleanTag)}&code=${otp}`,
    ].join('\n'),
    html: `
      <div style="max-width:540px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
        <div style="padding:20px 24px;border:1px solid #e5e7eb;border-radius:12px;background:#ffffff;">
          <p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#059669;text-transform:uppercase;">LiveQuery Arrived</p>
          <h3 style="margin:0 0 12px;color:#0a2540;">实时收信测试成功</h3>
          <p style="margin:0 0 16px;font-size:14px;color:#425466;">收件地址 <code>${toAddress}</code> 刚收到一封新邮件，验证码为：</p>
          <div style="text-align:center;padding:14px 20px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;margin-bottom:16px;">
            <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:28px;font-weight:700;letter-spacing:6px;color:#065f46;">${otp}</span>
          </div>
          <p style="margin:0;font-size:13px;color:#697386;">
            快捷链接：<a href="https://testmailpeek.dev/live-check?tag=${encodeURIComponent(cleanTag)}&code=${otp}">打开实时校验页</a>
          </p>
        </div>
      </div>
    `,
    headers: [
      { key: 'from', line: 'From: "LiveQuery Bot" <live-notify@testmailpeek.dev>' },
      { key: 'to', line: `To: ${toAddress}` },
      { key: 'subject', line: `Subject: [实时到达] 标签 ${cleanTag} 新邮件 · 验证码 ${otp}` },
      { key: 'x-livequery-demo', line: 'X-LiveQuery-Demo: true' },
    ],
    attachments: [],
    spam_score: 0.1,
    spam_report: '0.1 pts total (SPF_PASS=-0.1, DKIM_VALID=-0.1)',
    SPF: 'pass',
    dkim: 'pass',
    sender_ip: '203.0.113.99',
    downloadUrl: null,
    _detailLoaded: true,
  }
}
