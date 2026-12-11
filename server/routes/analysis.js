const express = require('express');
const fs = require('fs');
const path = require('path');
const { getOne, getAll, runInsert, appendCustodyEntry, createAuditLog, createNotification } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { dispatchEmailAlert } = require('../services/emailService');
const router = express.Router();
router.use(authenticateToken);

const SUSPICIOUS_URL_REGEX = /https?:\/\/[^\s<>"{}|\\^`\[\]]+/gi;
const IP_REGEX = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi;
const BASE64_REGEX = /[A-Za-z0-9+/]{40,}={0,2}/g;

const PHISHING_KEYWORDS = [
  'urgent', 'immediately', 'verify your account', 'suspended', 'click here',
  'confirm your identity', 'password expired', 'unauthorized access', 'security alert',
  'act now', 'limited time', 'your account will be', 'update your payment',
  'verify your identity', 'unusual activity', 'suspicious activity', 'reset your password',
  'wire transfer', 'bitcoin', 'cryptocurrency', 'send money', 'gift card',
  'congratulations', 'you have won', 'lottery', 'inheritance', 'beneficiary',
  'invoice attached', 'payment overdue', 'final notice', 'legal action',
  'confidential', 'do not share', 'private and confidential',
  'nigerian prince', 'dear friend', 'dear beneficiary', 'dear customer',
];

const SHORTENER_DOMAINS = [
  'bit.ly', 'tinyurl.com', 'goo.gl', 't.co', 'is.gd', 'buff.ly',
  'ow.ly', 'rebrand.ly', 'bl.ink', 'tiny.cc',
];

const LOOKALIKE_TARGETS = ['paypal', 'microsoft', 'google', 'apple', 'amazon', 'bank', 'chase', 'netflix', 'office365', 'login', 'secure', 'verify'];

const MALWARE_INDICATORS = [
  'powershell', 'cmd.exe', 'base64', 'eval(', 'exec(', 'system(',
  'wget ', 'curl ', '/bin/sh', '/bin/bash', 'chmod +x',
  'CreateObject', 'WScript.Shell', 'ActiveXObject',
  'fromCharCode', 'document.write', 'unescape(',
];

function inspectUrl(rawUrl) {
  const reasons = [];
  const lower = rawUrl.toLowerCase();
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    if (SHORTENER_DOMAINS.some(d => host === d || host.endsWith('.' + d))) {
      reasons.push('Shortened redirect URL hides final destination');
    }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
      reasons.push('Direct IP-address host instead of domain');
    }
    if (rawUrl.includes('@')) {
      reasons.push('Contains credential/userinfo "@" obfuscation');
    }
    if (host.startsWith('xn--') || host.includes('.xn--')) {
      reasons.push('Punycode / IDN homograph domain');
    }
    if (u.protocol === 'http:') {
      reasons.push('Unencrypted HTTP link');
    }
    if (host.split('.').length >= 4) {
      reasons.push('Deeply nested subdomain structure');
    }
    // Lookalike or brand-impersonation check (e.g., paypa1, g00gle, secure-bank-login.xyz)
    if (/[01l]/.test(host) && /(paypa|g00g|micr0|app1e|amaz0n|b4nk)/i.test(host)) {
      reasons.push('Typosquatted brand homograph pattern');
    }
    if (LOOKALIKE_TARGETS.some(t => host.includes(t)) && /\.(xyz|top|tk|ml|ga|cf|ru|click|zip|info)$/.test(host)) {
      reasons.push('Brand keyword paired with high-risk TLD');
    }
    if (rawUrl.length > 100) {
      reasons.push('Excessively long URL (>100 chars)');
    }
  } catch {
    if (lower.length > 100 || lower.includes('@')) reasons.push('Malformed or obfuscated URL');
  }
  return {
    url: rawUrl,
    suspicious: reasons.length > 0,
    reasons,
    reason: reasons.length ? reasons.join('; ') : 'Standard URL',
  };
}

function analyzeContent(content, fileName = 'pasted-input.txt') {
  const findings = [];
  const contentLower = content.toLowerCase();

  // 1. URL inspection
  const urls = [...new Set(content.match(SUSPICIOUS_URL_REGEX) || [])];
  const suspiciousUrls = urls.map(inspectUrl);
  suspiciousUrls.forEach(u => {
    if (u.suspicious) {
      findings.push({ type: 'suspicious_url', severity: 'high', detail: `Suspicious URL: ${u.url} (${u.reason})` });
    }
  });

  // 2. Phishing keywords
  const foundKeywords = [];
  PHISHING_KEYWORDS.forEach(kw => {
    if (contentLower.includes(kw.toLowerCase())) {
      foundKeywords.push(kw);
      findings.push({ type: 'phishing_keyword', severity: 'medium', detail: `Phishing indicator phrase: "${kw}"` });
    }
  });

  // 3. Email addresses
  const emails = content.match(EMAIL_REGEX) || [];
  const uniqueEmails = [...new Set(emails)];
  if (uniqueEmails.length > 3) {
    findings.push({ type: 'multiple_emails', severity: 'low', detail: `Multiple email addresses found (${uniqueEmails.length})` });
  }

  // 4. IP addresses
  const ips = content.match(IP_REGEX) || [];
  const uniqueIps = [...new Set(ips)];
  uniqueIps.forEach(ip => {
    findings.push({ type: 'ip_address', severity: 'medium', detail: `IPv4 address detected: ${ip}` });
  });

  // 5. Base64 payloads
  const base64Matches = content.match(BASE64_REGEX) || [];
  if (base64Matches.length > 0) {
    findings.push({ type: 'encoded_content', severity: 'high', detail: `Potential Base64 encoded payload detected (${base64Matches.length} segment(s))` });
  }

  // 6. Malware / script indicators
  const malwareFound = [];
  MALWARE_INDICATORS.forEach(indicator => {
    if (contentLower.includes(indicator.toLowerCase())) {
      malwareFound.push(indicator);
      findings.push({ type: 'malware_indicator', severity: 'critical', detail: `Malware/script indicator: "${indicator}"` });
    }
  });

  // 7. Email header spoofing & auth checks
  const isEmailLike = fileName.endsWith('.eml') || fileName.endsWith('.msg') || (contentLower.includes('from:') && (contentLower.includes('subject:') || contentLower.includes('reply-to:') || contentLower.includes('received-spf:')));
  if (isEmailLike) {
    const fromMatch = content.match(/From:\s*(.+)/i);
    const replyToMatch = content.match(/Reply-To:\s*(.+)/i);
    const returnPathMatch = content.match(/Return-Path:\s*(.+)/i);

    if (fromMatch && replyToMatch) {
      const fromEmail = fromMatch[1].match(EMAIL_REGEX);
      const replyEmail = replyToMatch[1].match(EMAIL_REGEX);
      if (fromEmail && replyEmail && fromEmail[0].toLowerCase() !== replyEmail[0].toLowerCase()) {
        findings.push({ type: 'email_mismatch', severity: 'high', detail: `Header spoofing indicator: From (${fromEmail[0]}) != Reply-To (${replyEmail[0]})` });
      }
    }
    if (fromMatch && returnPathMatch) {
      const fromEmail = fromMatch[1].match(EMAIL_REGEX);
      const returnEmail = returnPathMatch[1].match(EMAIL_REGEX);
      if (fromEmail && returnEmail && fromEmail[0].toLowerCase() !== returnEmail[0].toLowerCase()) {
        findings.push({ type: 'email_mismatch', severity: 'high', detail: `Bounce spoofing indicator: From (${fromEmail[0]}) != Return-Path (${returnEmail[0]})` });
      }
    }
    if (/spf=(fail|softfail)|dkim=fail|dmarc=fail/i.test(content)) {
      findings.push({ type: 'email_auth_failure', severity: 'critical', detail: 'Email authentication failure detected (SPF/DKIM/DMARC fail).' });
    }
    const subjectMatch = content.match(/Subject:\s*(.+)/i);
    if (subjectMatch && /(urgent|action required|immediate|suspended|expire|invoice)/i.test(subjectMatch[1])) {
      findings.push({ type: 'urgent_subject', severity: 'medium', detail: `High-urgency email subject: "${subjectMatch[1].trim()}"` });
    }
  }

  let riskScore = 0;
  findings.forEach(f => {
    if (f.severity === 'critical') riskScore += 4;
    else if (f.severity === 'high') riskScore += 3;
    else if (f.severity === 'medium') riskScore += 2;
    else riskScore += 1;
  });

  let riskLevel = 'low';
  if (riskScore >= 15) riskLevel = 'critical';
  else if (riskScore >= 8) riskLevel = 'high';
  else if (riskScore >= 4) riskLevel = 'medium';

  let summary = '';
  if (findings.length === 0) {
    summary = 'No suspicious indicators were detected in this sample. Content appears clean.';
  } else {
    const critCount = findings.filter(f => f.severity === 'critical').length;
    const highCount = findings.filter(f => f.severity === 'high').length;
    const medCount = findings.filter(f => f.severity === 'medium').length;
    const lowCount = findings.filter(f => f.severity === 'low').length;

    const parts = [];
    if (critCount) parts.push(`${critCount} critical`);
    if (highCount) parts.push(`${highCount} high`);
    if (medCount) parts.push(`${medCount} medium`);
    if (lowCount) parts.push(`${lowCount} low`);
    summary = `Analysis detected ${findings.length} indicator(s) (${parts.join(', ')}). `;

    if (suspiciousUrls.filter(u => u.suspicious).length > 0) summary += 'Deceptive or suspicious URLs were flagged. ';
    if (foundKeywords.length > 0) summary += `Phishing phrases found (${foundKeywords.slice(0, 4).join(', ')}). `;
    if (malwareFound.length > 0) summary += 'Active script/malware execution patterns detected — isolate & inspect in sandbox. ';
    if (uniqueIps.length > 0) summary += `${uniqueIps.length} IP indicator(s) extracted.`;
  }

  const recommendations = [];
  if (suspiciousUrls.some(u => u.suspicious)) recommendations.push('Block flagged URLs/domains at proxy/DNS and check proxy logs for user clicks.');
  if (findings.some(f => f.type === 'email_mismatch' || f.type === 'email_auth_failure')) recommendations.push('Quarantine matching inbound messages and inspect full Received headers for originating MTA IP.');
  if (malwareFound.length > 0) recommendations.push('Detonate sample inside an isolated sandbox and verify endpoint EDR logs.');
  if (uniqueIps.length > 0) recommendations.push('Cross-reference extracted IP addresses against firewall/VPN authentication logs.');
  if (recommendations.length === 0) recommendations.push('Archive evidence with verified SHA-256 checksum; no immediate containment required.');

  return {
    risk_level: riskLevel,
    risk_score: riskScore,
    engine_info: {
      mode: 'rule_based_only',
      label: 'Deterministic Rule-Based Forensic Engine',
      disclosure: 'All indicators below are generated by deterministic forensic rules and regex heuristics (no external generative AI model was invoked for this scan).',
      ai_generated_summary: null,
    },
    findings: findings.map((f, idx) => ({
      ...f,
      rule_id: `FV-${String(f.type || 'RULE').toUpperCase()}-${String(idx + 1).padStart(2, '0')}`,
      detection_method: 'rule_based_heuristic',
      weight: f.severity === 'critical' ? 4 : f.severity === 'high' ? 3 : f.severity === 'medium' ? 2 : 1,
    })),
    summary: summary.trim(),
    recommendations,
    stats: {
      total_findings: findings.length,
      urls_found: urls.length,
      suspicious_urls: suspiciousUrls.filter(u => u.suspicious).length,
      emails_found: uniqueEmails.length,
      ips_found: uniqueIps.length,
      phishing_keywords: foundKeywords.length,
      malware_indicators: malwareFound.length,
    },
    urls: suspiciousUrls,
    emails: uniqueEmails,
    ips: uniqueIps,
    keywords: foundKeywords,
  };
}

// GET /api/analysis/history — Retrieve saved AI/heuristic analysis history across evidence
router.get('/history', (req, res) => {
  try {
    const history = getAll(
      `SELECT ea.id, ea.evidence_id, ea.risk_level, ea.summary, ea.created_at,
        u.full_name as analyzed_by_name,
        e.original_name as evidence_name, e.case_id,
        c.case_number, c.title as case_title
       FROM evidence_analysis ea
       LEFT JOIN users u ON ea.analyzed_by = u.id
       LEFT JOIN evidence e ON ea.evidence_id = e.id
       LEFT JOIN cases c ON e.case_id = c.id
       ORDER BY ea.created_at DESC
       LIMIT 50`
    );
    res.json({ history, total: history.length });
  } catch (err) {
    console.error('Analysis history error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/analysis/inspect — Direct AI Investigation Assistant inspection of pasted email/URL/text
router.post('/inspect', (req, res) => {
  try {
    const { content, source_name } = req.body;
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ error: 'Content text, email sample, or URL is required.' });
    }
    if (content.length > 500000) {
      return res.status(400).json({ error: 'Input text exceeds 500KB limit.' });
    }

    const result = analyzeContent(content, source_name || 'interactive-sample.eml');
    createAuditLog(req.user.id, 'ANALYZE', 'system', null,
      `AI Assistant inspected sample (${result.risk_level.toUpperCase()}, ${result.findings.length} findings)`,
      req.ip, req.headers['user-agent']);

    res.json({
      source_name: source_name || 'Interactive Sample',
      ...result,
      analyzed_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Inspect error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/analysis/ask — AI Investigation Assistant grounded in real case & evidence DB records
router.post('/ask', (req, res) => {
  try {
    const { question, case_id } = req.body;
    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'Please enter a question for the Investigation Assistant.' });
    }

    const q = question.toLowerCase();
    let caseItem = null;
    if (case_id) {
      caseItem = getOne(
        `SELECT c.*, u1.full_name as assigned_to_name, u2.full_name as created_by_name
         FROM cases c LEFT JOIN users u1 ON c.assigned_to=u1.id LEFT JOIN users u2 ON c.created_by=u2.id
         WHERE c.id=?`,
        [parseInt(case_id, 10)]
      );
      if (!caseItem) return res.status(404).json({ error: 'Selected case not found.' });
    }

    const evList = caseItem
      ? getAll('SELECT * FROM evidence WHERE case_id=? ORDER BY created_at DESC', [caseItem.id])
      : getAll('SELECT e.*, c.case_number FROM evidence e LEFT JOIN cases c ON e.case_id=c.id ORDER BY e.created_at DESC LIMIT 50');

    const analyses = caseItem
      ? getAll(`SELECT ea.*, e.original_name FROM evidence_analysis ea LEFT JOIN evidence e ON ea.evidence_id=e.id WHERE e.case_id=? ORDER BY ea.created_at DESC`, [caseItem.id])
      : getAll(`SELECT ea.*, e.original_name, c.case_number FROM evidence_analysis ea LEFT JOIN evidence e ON ea.evidence_id=e.id LEFT JOIN cases c ON e.case_id=c.id ORDER BY ea.created_at DESC LIMIT 20`);

    const tampered = evList.filter(e => !e.is_verified);
    const duplicates = getAll(`SELECT LOWER(sha256_hash) as sha256_hash, COUNT(*) as cnt FROM evidence GROUP BY LOWER(sha256_hash) HAVING COUNT(*) > 1`);
    const relatedCases = caseItem
      ? getAll(`SELECT CASE WHEN cr.case_id_1=? THEN c2.case_number ELSE c1.case_number END as cn,
                CASE WHEN cr.case_id_1=? THEN c2.title ELSE c1.title END as title, cr.relationship_type
                FROM case_relationships cr LEFT JOIN cases c1 ON cr.case_id_1=c1.id LEFT JOIN cases c2 ON cr.case_id_2=c2.id
                WHERE cr.case_id_1=? OR cr.case_id_2=?`, [caseItem.id, caseItem.id, caseItem.id, caseItem.id])
      : [];

    const insights = [];
    const citations = [];

    if (caseItem) {
      insights.push(`**Case Overview (${caseItem.case_number}):** "${caseItem.title}" is currently **${caseItem.status.replace('_', ' ').toUpperCase()}** with **${caseItem.priority.toUpperCase()}** priority (Assigned to: ${caseItem.assigned_to_name || 'Unassigned'}).`);
      insights.push(`**Evidence Inventory:** ${evList.length} evidence item(s) attached. ${tampered.length === 0 ? 'All attached files currently pass SHA-256 verification.' : `${tampered.length} item(s) show INTEGRITY MISMATCH!`}`);
      citations.push({ label: `${caseItem.case_number}`, link: `/cases/${caseItem.id}` });
    } else {
      const openCount = getOne("SELECT COUNT(*) as c FROM cases WHERE status IN ('open','in_progress')").c;
      const criticalCases = getAll("SELECT id, case_number, title FROM cases WHERE priority='critical' AND status NOT IN ('closed','archived')");
      insights.push(`**Vault Posture:** ${openCount} active case(s) across the vault. ${criticalCases.length} open/in-progress case(s) marked CRITICAL.`);
      criticalCases.forEach(cc => citations.push({ label: cc.case_number, link: `/cases/${cc.id}` }));
    }

    if (q.includes('tamper') || q.includes('integrit') || q.includes('hash') || q.includes('verify') || tampered.length > 0) {
      if (tampered.length > 0) {
        insights.push(`**Integrity Alerts:** ${tampered.map(t => `"${t.original_name}" (${t.case_number || caseItem?.case_number})`).join(', ')} failed SHA-256 verification. Immediate quarantine and ledger inspection recommended.`);
        tampered.slice(0, 4).forEach(t => citations.push({ label: t.original_name, link: `/evidence/${t.id}` }));
      } else {
        insights.push(`**Integrity Check:** Zero integrity mismatches found among the inspected evidence items.`);
      }
    }

    if (q.includes('duplic') || duplicates.length > 0) {
      insights.push(duplicates.length > 0
        ? `**Duplicate Evidence:** ${duplicates.length} SHA-256 hash group(s) appear in multiple evidence records — consider cross-linking related investigations.`
        : `**Duplicate Evidence:** No duplicate SHA-256 hashes detected across the vault.`);
    }

    if (q.includes('phish') || q.includes('threat') || q.includes('risk') || q.includes('url') || q.includes('email') || q.includes('summar') || analyses.length > 0) {
      if (analyses.length > 0) {
        const highRisk = analyses.filter(a => a.risk_level === 'high' || a.risk_level === 'critical');
        insights.push(`**AI Threat Findings:** ${analyses.length} analyzed artifact(s), with **${highRisk.length} high/critical** risk detection(s). Latest: "${analyses[0].original_name}" [${analyses[0].risk_level.toUpperCase()}] — ${analyses[0].summary}`);
        analyses.slice(0, 3).forEach(a => citations.push({ label: `${a.original_name} (${a.risk_level})`, link: `/evidence/${a.evidence_id}` }));
      } else {
        insights.push(`**AI Threat Analysis:** No saved AI scans yet for this scope. Upload a \`.txt\`/\`.eml\` sample or paste email/URL text in the Threat Inspector tab.`);
      }
    }

    if (relatedCases.length > 0) {
      insights.push(`**Linked Investigations:** Connected to ${relatedCases.map(rc => `${rc.cn} (${rc.relationship_type.replace('_', ' ')})`).join(', ')}.`);
    }

    // Also inspect URL/text inline if the user pasted a URL directly into their question
    const inlineUrls = question.match(SUSPICIOUS_URL_REGEX) || [];
    if (inlineUrls.length > 0) {
      const checked = inlineUrls.map(inspectUrl);
      insights.push(`**Inline URL Check:** ${checked.map(u => `\`${u.url}\` → **${u.suspicious ? 'SUSPICIOUS' : 'Normal'}** (${u.reason})`).join(' | ')}`);
    }

    const answer = insights.join('\n\n');
    res.json({ answer, citations, analyzed_at: new Date().toISOString() });
  } catch (err) {
    console.error('Assistant ask error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/analysis/:evidenceId — Analyze uploaded evidence file
router.post('/:evidenceId', requireRole('admin', 'investigator'), (req, res) => {
  try {
    const evidence = getOne('SELECT * FROM evidence WHERE id=?', [req.params.evidenceId]);
    if (!evidence) return res.status(404).json({ error: 'Evidence not found.' });

    const textTypes = ['text/', 'application/json', 'application/xml', 'application/javascript', 'message/rfc822'];
    const textExts = ['.txt', '.log', '.csv', '.json', '.xml', '.html', '.htm', '.eml', '.msg', '.js', '.py', '.md', '.yaml', '.yml'];
    const ext = path.extname(evidence.original_name).toLowerCase();
    const isText = textTypes.some(t => (evidence.file_type || '').startsWith(t)) || textExts.includes(ext);

    if (!isText) return res.status(400).json({ error: 'AI analysis is only supported for text-based files (TXT, LOG, CSV, EML, JSON, XML, HTML, etc.).' });
    if (!fs.existsSync(evidence.storage_path)) return res.status(404).json({ error: 'File not found on disk.' });

    const content = fs.readFileSync(evidence.storage_path, 'utf8');
    const result = analyzeContent(content, evidence.original_name);

    const dbResult = runInsert(
      'INSERT INTO evidence_analysis (evidence_id, risk_level, findings, summary, analyzed_by) VALUES (?,?,?,?,?)',
      [evidence.id, result.risk_level, JSON.stringify(result), result.summary, req.user.id]
    );

    appendCustodyEntry({
      evidenceId: evidence.id,
      action: 'analyzed',
      performedBy: req.user.id,
      details: `AI Threat Analysis completed — Risk: ${result.risk_level.toUpperCase()} (${result.findings.length} findings)`,
      ipAddress: req.ip,
    });

    createAuditLog(req.user.id, 'ANALYZE', 'evidence', evidence.id,
      `AI analysis completed for "${evidence.original_name}" — Risk: ${result.risk_level.toUpperCase()}`,
      req.ip, req.headers['user-agent']);

    if (result.risk_level === 'high' || result.risk_level === 'critical') {
      createNotification({
        type: 'ai_alert',
        severity: result.risk_level === 'critical' ? 'critical' : 'warning',
        title: `${result.risk_level.toUpperCase()} Threat Detected`,
        message: `AI Assistant flagged "${evidence.original_name}" with ${result.findings.length} phishing/threat indicator(s).`,
        link: `/evidence/${evidence.id}`,
      });
      dispatchEmailAlert({
        eventType: 'ai_threat_alert',
        subject: `[Forensic Vault] ${result.risk_level.toUpperCase()} AI Threat Alert: ${evidence.original_name}`,
        body: `AI threat analysis flagged "${evidence.original_name}" (Evidence #${evidence.id}) as ${result.risk_level.toUpperCase()} risk (score: ${result.risk_score}).\nSummary: ${result.summary}`,
      });
    }

    res.json({
      analysis_id: dbResult.lastInsertRowid,
      evidence_id: evidence.id,
      evidence_name: evidence.original_name,
      ...result,
      analyzed_at: new Date().toISOString(),
      analyzed_by: req.user.full_name,
    });
  } catch (err) {
    console.error('Analysis error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/analysis/:evidenceId — Get previous analysis results
router.get('/:evidenceId', (req, res) => {
  try {
    const analyses = getAll(
      `SELECT ea.*, u.full_name as analyzed_by_name FROM evidence_analysis ea LEFT JOIN users u ON ea.analyzed_by=u.id WHERE ea.evidence_id=? ORDER BY ea.created_at DESC`,
      [req.params.evidenceId]
    );

    analyses.forEach(a => {
      if (a.findings) {
        try { a.findings = JSON.parse(a.findings); } catch (e) { /* keep */ }
      }
    });

    res.json({ analyses, total: analyses.length });
  } catch (err) {
    console.error('Get analyses error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
