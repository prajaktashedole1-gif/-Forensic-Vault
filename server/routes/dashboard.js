const express = require('express');
const { getOne, getAll } = require('../database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

router.get('/stats', (req, res) => {
  try {
    const days = Math.min(365, Math.max(7, parseInt(req.query.days || '180', 10) || 180));

    const totalCases = getOne('SELECT COUNT(*) as count FROM cases').count;
    const openCases = getOne("SELECT COUNT(*) as count FROM cases WHERE status IN ('open','in_progress')").count;
    const totalEvidence = getOne('SELECT COUNT(*) as count FROM evidence').count;
    const totalUsers = getOne('SELECT COUNT(*) as count FROM users WHERE is_active = 1').count;

    const verifiedCount = getOne('SELECT COUNT(*) as count FROM evidence WHERE is_verified = 1').count;
    const tamperedCount = getOne('SELECT COUNT(*) as count FROM evidence WHERE is_verified = 0').count;
    const storageRow = getOne('SELECT COALESCE(SUM(file_size), 0) as total FROM evidence');
    const totalStorageBytes = storageRow ? storageRow.total : 0;

    const duplicateGroups = getOne('SELECT COUNT(*) as count FROM (SELECT LOWER(sha256_hash) FROM evidence GROUP BY LOWER(sha256_hash) HAVING COUNT(*) > 1)');
    const duplicateCount = duplicateGroups ? duplicateGroups.count : 0;

    const relationshipsCount = getOne('SELECT COUNT(*) as count FROM case_relationships').count;

    // Security & case progress analytics
    const closedCases = getOne("SELECT COUNT(*) as count FROM cases WHERE status IN ('closed','archived')").count;
    const failedLogins24h = getOne("SELECT COUNT(*) as count FROM audit_logs WHERE action = 'FAILED_LOGIN' AND created_at >= datetime('now', '-1 day')").count;
    const unauthorized24h = getOne("SELECT COUNT(*) as count FROM audit_logs WHERE action = 'UNAUTHORIZED' AND created_at >= datetime('now', '-1 day')").count;
    const recentSecurityEvents = getAll(`
      SELECT al.*, u.username, u.full_name as user_full_name
      FROM audit_logs al LEFT JOIN users u ON al.user_id = u.id
      WHERE al.action IN ('FAILED_LOGIN', 'UNAUTHORIZED', 'VERIFY', 'DELETE')
      ORDER BY al.id DESC LIMIT 6
    `);

    const recentActivity = getAll(`
      SELECT al.*, u.username, u.full_name as user_full_name
      FROM audit_logs al LEFT JOIN users u ON al.user_id = u.id
      ORDER BY al.created_at DESC LIMIT 10
    `);

    const casesByStatus = getAll('SELECT status, COUNT(*) as count FROM cases GROUP BY status ORDER BY count DESC');
    const casesByPriority = getAll(`SELECT priority, COUNT(*) as count FROM cases GROUP BY priority
      ORDER BY CASE priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 WHEN 'low' THEN 4 END`);

    let evidenceByMonth = getAll(
      `SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as count
       FROM evidence WHERE created_at >= date('now', ?)
       GROUP BY strftime('%Y-%m', created_at) ORDER BY month ASC`,
      [`-${days} days`]
    );

    if (evidenceByMonth.length === 0) {
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        evidenceByMonth.push({ month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, count: 0 });
      }
    }

    // Activity trend for last 14 days
    const rawDaily = getAll(`
      SELECT date(created_at) as day, COUNT(*) as count
      FROM audit_logs
      WHERE created_at >= date('now', '-14 days')
      GROUP BY date(created_at)
      ORDER BY day ASC
    `);
    const dailyMap = new Map(rawDaily.map(r => [r.day, r.count]));
    const activityByDay = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      activityByDay.push({ day: key.slice(5), count: dailyMap.get(key) || 0 });
    }

    // Evidence categories breakdown
    const evidenceByType = getAll(`
      SELECT
        CASE
          WHEN file_type LIKE 'image/%' THEN 'Images'
          WHEN file_type LIKE '%pdf%' OR LOWER(original_name) LIKE '%.pdf' THEN 'PDFs'
          WHEN file_type LIKE 'text/%' OR LOWER(original_name) LIKE '%.eml' OR LOWER(original_name) LIKE '%.log' THEN 'Text & Emails'
          ELSE 'Other Files'
        END as category,
        COUNT(*) as count
      FROM evidence
      GROUP BY category
      ORDER BY count DESC
    `);

    // AI Risk Distribution
    const analysisByRisk = getAll(`
      SELECT risk_level, COUNT(*) as count
      FROM evidence_analysis
      GROUP BY risk_level
      ORDER BY CASE risk_level WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 WHEN 'low' THEN 4 END
    `);

    // Investigator workload
    const topInvestigators = getAll(`
      SELECT u.id, u.full_name, u.role,
        (SELECT COUNT(*) FROM cases WHERE assigned_to = u.id) as assigned_cases,
        (SELECT COUNT(*) FROM evidence WHERE uploaded_by = u.id) as uploaded_evidence
      FROM users u
      WHERE u.is_active = 1 AND u.role IN ('admin', 'investigator')
      ORDER BY assigned_cases DESC, uploaded_evidence DESC
      LIMIT 5
    `);

    res.json({
      totalCases,
      openCases,
      closedCases,
      totalEvidence,
      totalUsers,
      verifiedCount,
      tamperedCount,
      totalStorageBytes,
      duplicateCount,
      relationshipsCount,
      securitySummary: {
        failedLogins24h,
        unauthorized24h,
        recentSecurityEvents,
      },
      recentActivity,
      casesByStatus,
      casesByPriority,
      evidenceByMonth,
      activityByDay,
      evidenceByType,
      analysisByRisk,
      topInvestigators,
    });
  } catch (err) { console.error('Dashboard stats error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

module.exports = router;
