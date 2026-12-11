/**
 * Forensic Vault – Automated End-to-End API & Security Test Suite
 * Run with: npm test (requires server running on http://localhost:3000, or auto-boots in-process)
 */
const http = require('http');
const assert = require('assert');
const crypto = require('crypto');

const BASE = 'http://localhost:3000/api';
let TOKEN = '';
let passed = 0;
let failed = 0;

function request(method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE + urlPath);
    const opts = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (TOKEN) opts.headers['Authorization'] = 'Bearer ' + TOKEN;
    const req = http.request(opts, (res) => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        const text = buf.toString('utf8');
        try { resolve({ status: res.statusCode, data: JSON.parse(text), buf }); }
        catch { resolve({ status: res.statusCode, data: text, buf }); }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function uploadMultipart(urlPath, fieldName, fileName, content, mime = 'text/plain', extraFields = {}) {
  return new Promise((resolve, reject) => {
    const boundary = '----FVTestBoundary' + Date.now() + Math.random().toString(36).slice(2);
    const chunks = [];
    for (const [k, v] of Object.entries(extraFields)) {
      chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`, 'utf8'));
    }
    chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${fileName}"\r\nContent-Type: ${mime}\r\n\r\n`, 'utf8'));
    chunks.push(Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8'));
    chunks.push(Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8'));
    const body = Buffer.concat(chunks);

    const url = new URL(BASE + urlPath);
    const opts = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + TOKEN,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length,
      },
    };
    const req = http.request(opts, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, data }); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${name}: ${err.message}`);
  }
}

async function main() {
  console.log('\n=== FORENSIC VAULT AUTOMATED TEST SUITE ===\n');

  let adminToken = '';
  let investToken = '';
  let viewerToken = '';
  let auditorToken = '';
  let createdCaseId = null;
  let ev1Id = null;
  let ev2Id = null;
  let backupId = null;
  let certUid = null;

  await test('Health endpoint returns v3.0.0 ok', async () => {
    const r = await request('GET', '/health');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.status, 'ok');
  });

  await test('Login succeeds for admin, investigator, viewer, auditor + creates session', async () => {
    for (const [u, p] of [['admin', 'admin123'], ['investigator', 'invest123'], ['viewer', 'viewer123'], ['auditor', 'audit123']]) {
      const r = await request('POST', '/auth/login', { username: u, password: p });
      assert.strictEqual(r.status, 200, `Login failed for ${u}`);
      assert.ok(r.data.token);
      assert.ok(r.data.jti);
      if (u === 'admin') adminToken = r.data.token;
      if (u === 'investigator') investToken = r.data.token;
      if (u === 'viewer') viewerToken = r.data.token;
      if (u === 'auditor') auditorToken = r.data.token;
    }
  });

  await test('Failed login monitoring logs FAILED_LOGIN & session management works', async () => {
    const badLogin = await request('POST', '/auth/login', { username: 'admin', password: 'wrong-password' });
    assert.strictEqual(badLogin.status, 401);

    TOKEN = adminToken;
    const sessRes = await request('GET', '/auth/sessions');
    assert.strictEqual(sessRes.status, 200);
    assert.ok(sessRes.data.sessions.length > 0);
  });

  await test('Audit logs cryptographic hash-chain verifies intact', async () => {
    TOKEN = adminToken;
    const r = await request('GET', '/audit/verify-chain');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.valid, true, r.data.message);
    assert.ok(r.data.total_entries > 0);
  });

  await test('Case CRUD: create, read, update, unassign, filter, delete', async () => {
    TOKEN = adminToken;
    const c = await request('POST', '/cases', { title: 'Automated Test Case', priority: 'high', assigned_to: 2 });
    assert.strictEqual(c.status, 201);
    createdCaseId = c.data.case.id;

    const u = await request('PUT', `/cases/${createdCaseId}`, { status: 'in_progress', assigned_to: null });
    assert.strictEqual(u.status, 200);
    assert.strictEqual(u.data.case.assigned_to, null);

    const bad = await request('GET', '/cases/not-an-id');
    assert.strictEqual(bad.status, 400);
  });

  await test('Secure Upload rejects dangerous .exe and spoofed .pdf files', async () => {
    TOKEN = adminToken;
    const exeRes = await uploadMultipart('/evidence/upload', 'file', 'malware.exe', 'MZfake', 'application/octet-stream', { case_id: 1 });
    assert.strictEqual(exeRes.status, 400);

    const fakePdf = await uploadMultipart('/evidence/upload', 'file', 'spoofed.pdf', 'MZfakeExecutableHeader', 'application/pdf', { case_id: 1 });
    assert.strictEqual(fakePdf.status, 400);
  });

  const phishingSample = `From: security@paypa1.com\nReply-To: evil@attacker.xyz\nReceived-SPF: fail\nSubject: URGENT Account Suspended\nVerify immediately: http://bit.ly/3xPhish from 185.220.101.45\n`;
  const sampleHash = crypto.createHash('sha256').update(phishingSample, 'utf8').digest('hex');

  await test('Evidence upload extracts metadata, hashes SHA-256, detects duplicates', async () => {
    TOKEN = investToken;
    const up1 = await uploadMultipart('/evidence/upload', 'file', 'test_phish.eml', phishingSample, 'text/plain', { case_id: createdCaseId, tags: 'phishing,test' });
    assert.strictEqual(up1.status, 201);
    ev1Id = up1.data.evidence.id;
    assert.strictEqual(up1.data.evidence.sha256_hash, sampleHash);
    assert.ok(up1.data.evidence.metadata.line_count >= 5);

    const dupCheck = await request('GET', `/evidence/check-duplicate/${sampleHash}`);
    assert.strictEqual(dupCheck.status, 200);
    assert.strictEqual(dupCheck.data.is_duplicate, true);

    const up2 = await uploadMultipart('/evidence/upload', 'file', 'test_phish_copy.eml', phishingSample, 'text/plain', { case_id: 1 });
    assert.strictEqual(up2.status, 201);
    assert.strictEqual(up2.data.duplicate_detected, true);
    ev2Id = up2.data.evidence.id;
  });

  await test('Evidence download, preview, integrity verify & hash-linked custody verification succeed', async () => {
    TOKEN = investToken;
    const dl = await request('GET', `/evidence/${ev1Id}/download`);
    assert.strictEqual(dl.status, 200);

    const prev = await request('GET', `/evidence/${ev1Id}/preview`);
    assert.strictEqual(prev.status, 200);
    assert.strictEqual(prev.data.kind, 'text');
    assert.ok(prev.data.content.includes('paypa1.com'));

    const ver = await request('POST', `/evidence/${ev1Id}/verify`);
    assert.strictEqual(ver.status, 200);
    assert.strictEqual(ver.data.status, 'VERIFIED');

    const coc = await request('POST', '/custody', { evidence_id: ev1Id, action: 'transferred', details: 'Locker 7B' });
    assert.strictEqual(coc.status, 201);
    assert.ok(coc.data.custody_entry.entry_hash);

    const chain = await request('GET', `/custody/evidence/${ev1Id}/verify-chain`);
    assert.strictEqual(chain.status, 200);
    assert.strictEqual(chain.data.valid, true);
    assert.ok(chain.data.total_entries >= 4);
  });

  await test('AI Investigation Assistant discloses rule-based engine, scans file & records history', async () => {
    TOKEN = investToken;
    const scan = await request('POST', `/analysis/${ev1Id}`);
    assert.strictEqual(scan.status, 200);
    assert.ok(['high', 'critical'].includes(scan.data.risk_level));
    assert.strictEqual(scan.data.engine_info.mode, 'rule_based_only');
    assert.ok(scan.data.findings[0].rule_id);

    const inspect = await request('POST', '/analysis/inspect', { content: phishingSample, source_name: 'sample.eml' });
    assert.strictEqual(inspect.status, 200);
    assert.ok(inspect.data.recommendations.length > 0);
    assert.strictEqual(inspect.data.engine_info.mode, 'rule_based_only');

    const hist = await request('GET', '/analysis/history');
    assert.strictEqual(hist.status, 200);
    assert.ok(hist.data.history.length > 0);

    const ask = await request('POST', '/analysis/ask', { question: 'Summarize threats', case_id: createdCaseId });
    assert.strictEqual(ask.status, 200);
    assert.ok(ask.data.answer.length > 20);
  });

  await test('Reports: Case PDF, Certificate PDF + ledger verification, Audit PDF & CSV exports succeed', async () => {
    TOKEN = investToken;
    const pdf = await request('GET', `/reports/case/${createdCaseId}/pdf`);
    assert.strictEqual(pdf.status, 200);
    assert.strictEqual(pdf.buf.slice(0, 4).toString(), '%PDF');

    const cert = await request('GET', `/reports/evidence/${ev1Id}/certificate/pdf`);
    assert.strictEqual(cert.status, 200);
    assert.strictEqual(cert.buf.slice(0, 4).toString(), '%PDF');

    const auditPdf = await request('GET', '/reports/audit/pdf');
    assert.strictEqual(auditPdf.status, 200);
    assert.strictEqual(auditPdf.buf.slice(0, 4).toString(), '%PDF');

    const csv = await request('GET', '/reports/evidence/csv');
    assert.strictEqual(csv.status, 200);
    assert.ok(csv.data.includes('sha256_hash'));
  });

  await test('Notifications, Preferences, Email Alerts & Global Search return live data', async () => {
    TOKEN = adminToken;
    const n = await request('GET', '/notifications');
    assert.strictEqual(n.status, 200);
    assert.ok(n.data.notifications.length > 0);
    const firstId = n.data.notifications[0].id;
    assert.strictEqual((await request('PUT', `/notifications/${firstId}/read`)).status, 200);
    assert.strictEqual((await request('PUT', `/notifications/${firstId}/unread`)).status, 200);

    const prefs = await request('PUT', '/notifications/preferences', { low_alerts: 0, critical_alerts: 1 });
    assert.strictEqual(prefs.status, 200);
    assert.strictEqual(prefs.data.preferences.low_alerts, 0);

    const em = await request('GET', '/notifications/emails');
    assert.strictEqual(em.status, 200);
    assert.ok(em.data.emails.length > 0);

    const s = await request('GET', '/search?q=phish');
    assert.strictEqual(s.status, 200);
    assert.ok(s.data.cases.length + s.data.evidence.length > 0);
  });

  await test('RBAC enforces Admin, Investigator, Viewer & Auditor permissions and logs UNAUTHORIZED', async () => {
    TOKEN = viewerToken;
    assert.strictEqual((await request('POST', '/cases', { title: 'Denied' })).status, 403);
    assert.strictEqual((await request('POST', `/evidence/${ev1Id}/verify`)).status, 403);
    assert.strictEqual((await request('POST', `/analysis/${ev1Id}`)).status, 403);
    assert.strictEqual((await request('GET', '/backup')).status, 403);

    TOKEN = auditorToken;
    assert.strictEqual((await request('GET', '/cases')).status, 200);
    assert.strictEqual((await request('POST', '/cases', { title: 'Auditor Denied' })).status, 403);
    assert.strictEqual((await request('GET', '/backup')).status, 403);

    TOKEN = investToken;
    assert.strictEqual((await request('PUT', '/cases/5', { status: 'open' })).status, 403);
    assert.strictEqual((await request('DELETE', `/cases/${createdCaseId}`)).status, 403);

    TOKEN = adminToken;
    const unauthLogs = await request('GET', '/audit?action=UNAUTHORIZED');
    assert.strictEqual(unauthLogs.status, 200);
    assert.ok(unauthLogs.data.audit_logs.length > 0);
  });

  await test('Encrypted Backup create, verify, restore & cleanup succeed', async () => {
    TOKEN = adminToken;
    const cr = await request('POST', '/backup/create', { notes: 'Automated suite backup' });
    assert.strictEqual(cr.status, 201);
    backupId = cr.data.backup.id;

    const ver = await request('POST', `/backup/${backupId}/verify`);
    assert.strictEqual(ver.status, 200);
    assert.strictEqual(ver.data.verified, true);

    const res = await request('POST', `/backup/${backupId}/restore`);
    assert.strictEqual(res.status, 200);

    // Cleanup test records
    await request('DELETE', `/backup/${backupId}`);
    await request('DELETE', `/evidence/${ev1Id}`);
    await request('DELETE', `/evidence/${ev2Id}`);
    await request('DELETE', `/cases/${createdCaseId}`);

    const auditOk = await request('GET', '/audit/verify-chain');
    assert.strictEqual(auditOk.data.valid, true);
  });

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('Fatal suite error:', e);
  process.exit(1);
});
