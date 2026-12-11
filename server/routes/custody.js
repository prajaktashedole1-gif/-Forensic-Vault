const express = require('express');
const { getOne, getAll, computeCustodyHash, appendCustodyEntry, createAuditLog, createNotification } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const router = express.Router();
router.use(authenticateToken);

// GET /api/custody/evidence/:evidenceId — List hash-linked chain of custody entries
router.get('/evidence/:evidenceId', (req, res) => {
  try {
    const evidenceId = parseInt(req.params.evidenceId, 10);
    if (!Number.isInteger(evidenceId) || evidenceId <= 0) return res.status(400).json({ error: 'Invalid evidence ID.' });
    const evidence = getOne('SELECT id, original_name FROM evidence WHERE id = ?', [evidenceId]);
    if (!evidence) return res.status(404).json({ error: 'Evidence not found.' });
    const custody = getAll(
      `SELECT coc.*, u.full_name as performed_by_name, u.role as performed_by_role
       FROM chain_of_custody coc LEFT JOIN users u ON coc.performed_by=u.id
       WHERE coc.evidence_id=? ORDER BY coc.id ASC`,
      [evidenceId]
    );
    res.json({
      evidence_id: evidenceId,
      evidence_name: evidence.original_name,
      custody_chain: custody,
      total_entries: custody.length,
    });
  } catch (err) { console.error('Get custody chain error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

// GET /api/custody/evidence/:evidenceId/verify-chain — Verify cryptographic hash linkage, missing & reordered records
router.get('/evidence/:evidenceId/verify-chain', (req, res) => {
  try {
    const evidenceId = parseInt(req.params.evidenceId, 10);
    if (!Number.isInteger(evidenceId) || evidenceId <= 0) return res.status(400).json({ error: 'Invalid evidence ID.' });
    const evidence = getOne('SELECT id, original_name FROM evidence WHERE id = ?', [evidenceId]);
    if (!evidence) return res.status(404).json({ error: 'Evidence not found.' });

    const entries = getAll(
      `SELECT coc.*, u.full_name as performed_by_name
       FROM chain_of_custody coc LEFT JOIN users u ON coc.performed_by=u.id
       WHERE coc.evidence_id=? ORDER BY coc.id ASC`,
      [evidenceId]
    );

    if (entries.length === 0) {
      return res.json({
        evidence_id: evidenceId,
        evidence_name: evidence.original_name,
        valid: false,
        total_entries: 0,
        broken_at_id: null,
        tamper_summary: { modified_count: 0, deleted_or_broken_count: 1, reordered_count: 0 },
        message: 'TAMPER ALERT: Evidence exists without any Chain of Custody records (initial upload record missing).',
        entries: [],
      });
    }

    let expectedPrev = 'GENESIS';
    let prevTime = 0;
    let valid = true;
    let brokenAtId = null;
    let modifiedCount = 0;
    let deletedOrBrokenCount = 0;
    let reorderedCount = 0;

    const verifiedEntries = entries.map(entry => {
      const linkValid = (entry.prev_hash || '') === expectedPrev;
      const expectedHash = computeCustodyHash({
        evidence_id: entry.evidence_id,
        action: entry.action,
        performed_by: entry.performed_by,
        details: entry.details,
        ip_address: entry.ip_address,
        prev_hash: entry.prev_hash,
        created_at: entry.created_at,
      });
      const hashValid = Boolean(entry.entry_hash) && entry.entry_hash === expectedHash;
      const entryTime = new Date(entry.created_at).getTime();
      const orderValid = !Number.isFinite(entryTime) || !Number.isFinite(prevTime) || entryTime >= prevTime;

      if (!hashValid) modifiedCount++;
      if (!linkValid) deletedOrBrokenCount++;
      if (!orderValid) reorderedCount++;

      const entryValid = linkValid && hashValid && orderValid;
      if (!entryValid && valid) {
        valid = false;
        brokenAtId = entry.id;
      }
      expectedPrev = entry.entry_hash || expectedHash;
      if (Number.isFinite(entryTime)) prevTime = entryTime;

      return {
        id: entry.id,
        action: entry.action,
        created_at: entry.created_at,
        prev_hash: entry.prev_hash,
        entry_hash: entry.entry_hash,
        link_valid: linkValid,
        hash_valid: hashValid,
        order_valid: orderValid,
        valid: entryValid,
      };
    });

    res.json({
      evidence_id: evidenceId,
      evidence_name: evidence.original_name,
      valid,
      total_entries: entries.length,
      broken_at_id: brokenAtId,
      tamper_summary: {
        modified_count: modifiedCount,
        deleted_or_broken_count: deletedOrBrokenCount,
        reordered_count: reorderedCount,
      },
      message: valid
        ? `All ${entries.length} hash-linked custody record(s) verified intact.`
        : `TAMPER ALERT: Custody ledger integrity compromised at entry #${brokenAtId} (modified: ${modifiedCount}, broken/missing links: ${deletedOrBrokenCount}, reordered: ${reorderedCount}).`,
      entries: verifiedEntries,
    });
  } catch (err) { console.error('Verify custody chain error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

// POST /api/custody — Add a new hash-linked custody event
router.post('/', requireRole('admin', 'investigator'), (req, res) => {
  try {
    const { evidence_id, action, details } = req.body;
    if (!evidence_id || !action) return res.status(400).json({ error: 'Evidence ID and action required.' });
    const validActions = ['uploaded', 'accessed', 'downloaded', 'transferred', 'verified', 'modified', 'sealed', 'analyzed'];
    if (!validActions.includes(action)) return res.status(400).json({ error: 'Invalid action.' });

    const evidence = getOne('SELECT id, original_name, case_id FROM evidence WHERE id = ?', [evidence_id]);
    if (!evidence) return res.status(404).json({ error: 'Evidence not found.' });

    const entry = appendCustodyEntry({
      evidenceId: evidence.id,
      action,
      performedBy: req.user.id,
      details: details || `${action} recorded by ${req.user.full_name}`,
      ipAddress: req.ip,
    });

    createAuditLog(req.user.id, 'CREATE', 'custody', entry.id, `Added hash-linked custody entry "${action}" for "${evidence.original_name}"`, req.ip, req.headers['user-agent']);

    if (action === 'transferred' || action === 'modified') {
      createNotification({
        type: 'custody_alert',
        severity: action === 'modified' ? 'high' : 'medium',
        title: `Custody ${action.toUpperCase()}`,
        message: `${req.user.full_name} logged "${action}" for "${evidence.original_name}".`,
        link: `/evidence/${evidence.id}`,
      });
    }

    res.status(201).json({ custody_entry: entry });
  } catch (err) { console.error('Create custody entry error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

module.exports = router;
