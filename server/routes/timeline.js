const express = require('express');
const { getAll } = require('../database');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();
router.use(authenticateToken);

// GET /api/timeline/case/:caseId — Investigation timeline for a case
router.get('/case/:caseId', (req, res) => {
  try {
    const caseId = parseInt(req.params.caseId);

    // Get audit logs related to this case
    const auditEvents = getAll(`
      SELECT al.id, al.action, al.entity_type, al.entity_id, al.details, al.created_at,
        u.full_name as user_name, u.role as user_role,
        'audit' as source
      FROM audit_logs al LEFT JOIN users u ON al.user_id=u.id
      WHERE (al.entity_type='case' AND al.entity_id=?) 
         OR (al.entity_type='evidence' AND al.entity_id IN (SELECT id FROM evidence WHERE case_id=?))
      ORDER BY al.created_at ASC
    `, [caseId, caseId]);

    // Get chain of custody events for evidence in this case
    const custodyEvents = getAll(`
      SELECT coc.id, coc.action, coc.details, coc.created_at,
        u.full_name as user_name, u.role as user_role,
        e.original_name as evidence_name, e.id as evidence_id,
        'custody' as source
      FROM chain_of_custody coc
      LEFT JOIN users u ON coc.performed_by=u.id
      LEFT JOIN evidence e ON coc.evidence_id=e.id
      WHERE e.case_id=?
      ORDER BY coc.created_at ASC
    `, [caseId]);

    // Merge and sort all events chronologically
    const timeline = [];

    auditEvents.forEach(e => {
      let eventType = 'activity';
      let icon = 'activity';
      if (e.action === 'CREATE') { eventType = 'created'; icon = 'plus-circle'; }
      else if (e.action === 'UPDATE') { eventType = 'updated'; icon = 'edit'; }
      else if (e.action === 'DELETE') { eventType = 'deleted'; icon = 'trash'; }
      else if (e.action === 'UPLOAD') { eventType = 'upload'; icon = 'upload'; }
      else if (e.action === 'VERIFY') { eventType = 'verify'; icon = 'shield-check'; }
      else if (e.action === 'DOWNLOAD') { eventType = 'download'; icon = 'download'; }
      else if (e.action === 'ANALYZE') { eventType = 'analyze'; icon = 'cpu'; }

      timeline.push({
        id: `audit-${e.id}`,
        type: eventType,
        icon,
        source: 'audit',
        action: e.action,
        details: e.details,
        user_name: e.user_name,
        user_role: e.user_role,
        created_at: e.created_at,
        entity_type: e.entity_type,
        entity_id: e.entity_id,
      });
    });

    custodyEvents.forEach(e => {
      let eventType = 'custody';
      let icon = 'link';
      if (e.action === 'uploaded') { eventType = 'upload'; icon = 'upload'; }
      else if (e.action === 'downloaded') { eventType = 'download'; icon = 'download'; }
      else if (e.action === 'verified') { eventType = 'verify'; icon = 'shield-check'; }
      else if (e.action === 'transferred') { eventType = 'transfer'; icon = 'arrow-right'; }

      timeline.push({
        id: `custody-${e.id}`,
        type: eventType,
        icon,
        source: 'custody',
        action: e.action,
        details: e.details,
        user_name: e.user_name,
        user_role: e.user_role,
        evidence_name: e.evidence_name,
        evidence_id: e.evidence_id,
        created_at: e.created_at,
      });
    });

    // Sort by date, most recent first
    timeline.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    // Deduplicate: remove custody events that have matching audit events (same timestamp and similar details)
    const seen = new Set();
    const deduped = timeline.filter(event => {
      const key = `${event.action}-${event.created_at}`;
      if (event.source === 'custody' && seen.has(key)) return false;
      if (event.source === 'audit') seen.add(key);
      return true;
    });

    res.json({ timeline: deduped, total: deduped.length });
  } catch (err) {
    console.error('Timeline error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
