const express = require('express');
const { getAll } = require('../database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateToken);

// GET /api/search?q=... — Global search across cases and evidence
router.get('/', (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ cases: [], evidence: [], query: '' });
    const like = `%${q}%`;

    const cases = getAll(
      `SELECT c.id, c.case_number, c.title, c.status, c.priority, c.created_at,
        (SELECT COUNT(*) FROM evidence WHERE case_id = c.id) as evidence_count
       FROM cases c
       WHERE c.case_number LIKE ? OR c.title LIKE ? OR c.description LIKE ?
       ORDER BY c.updated_at DESC LIMIT 8`,
      [like, like, like]
    );

    const evidence = getAll(
      `SELECT e.id, e.case_id, e.original_name, e.file_type, e.file_size, e.sha256_hash, e.is_verified, e.tags,
        c.case_number, c.title as case_title
       FROM evidence e
       LEFT JOIN cases c ON e.case_id = c.id
       WHERE e.original_name LIKE ? OR e.sha256_hash LIKE ? OR e.description LIKE ? OR e.tags LIKE ?
       ORDER BY e.created_at DESC LIMIT 8`,
      [like, like, like, like]
    );

    res.json({ cases, evidence, query: q });
  } catch (err) {
    console.error('Global search error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
