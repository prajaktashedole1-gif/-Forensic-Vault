const express = require('express');
const { getOne, getAll, runInsert, runStmt, createAuditLog } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const router = express.Router();
router.use(authenticateToken);

// GET /api/relationships/case/:caseId — Get all related cases
router.get('/case/:caseId', (req, res) => {
  try {
    const caseId = parseInt(req.params.caseId, 10);
    if (!Number.isInteger(caseId) || caseId <= 0) return res.status(400).json({ error: 'Invalid case ID.' });
    const caseItem = getOne('SELECT id, case_number, title FROM cases WHERE id=?', [caseId]);
    if (!caseItem) return res.status(404).json({ error: 'Case not found.' });

    const relationships = getAll(`
      SELECT cr.id, cr.relationship_type, cr.created_at,
        u.full_name as created_by_name,
        CASE WHEN cr.case_id_1=? THEN cr.case_id_2 ELSE cr.case_id_1 END as related_case_id,
        CASE WHEN cr.case_id_1=? THEN c2.case_number ELSE c1.case_number END as related_case_number,
        CASE WHEN cr.case_id_1=? THEN c2.title ELSE c1.title END as related_case_title,
        CASE WHEN cr.case_id_1=? THEN c2.status ELSE c1.status END as related_case_status,
        CASE WHEN cr.case_id_1=? THEN c2.priority ELSE c1.priority END as related_case_priority,
        CASE WHEN cr.case_id_1=? THEN (SELECT COUNT(*) FROM evidence WHERE case_id=c2.id) ELSE (SELECT COUNT(*) FROM evidence WHERE case_id=c1.id) END as related_evidence_count
      FROM case_relationships cr
      LEFT JOIN cases c1 ON cr.case_id_1=c1.id
      LEFT JOIN cases c2 ON cr.case_id_2=c2.id
      LEFT JOIN users u ON cr.created_by=u.id
      WHERE cr.case_id_1=? OR cr.case_id_2=?
      ORDER BY cr.created_at DESC
    `, [caseId, caseId, caseId, caseId, caseId, caseId, caseId, caseId]);

    // Build graph data for visualization
    const nodes = new Map();
    nodes.set(caseId, { id: caseId, case_number: caseItem.case_number, title: caseItem.title, is_current: true });

    const edges = [];
    relationships.forEach(r => {
      if (!nodes.has(r.related_case_id)) {
        nodes.set(r.related_case_id, {
          id: r.related_case_id,
          case_number: r.related_case_number,
          title: r.related_case_title,
          status: r.related_case_status,
          is_current: false,
        });
      }
      edges.push({
        from: caseId,
        to: r.related_case_id,
        type: r.relationship_type,
        id: r.id,
      });
    });

    res.json({
      relationships,
      graph: { nodes: Array.from(nodes.values()), edges },
      total: relationships.length,
    });
  } catch (err) {
    console.error('Get relationships error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// POST /api/relationships — Link two cases
router.post('/', requireRole('admin', 'investigator'), (req, res) => {
  try {
    const { case_id_1, case_id_2, relationship_type } = req.body;
    if (!case_id_1 || !case_id_2) return res.status(400).json({ error: 'Both case IDs are required.' });
    if (parseInt(case_id_1) === parseInt(case_id_2)) return res.status(400).json({ error: 'Cannot link a case to itself.' });

    const validTypes = ['related', 'linked_investigation', 'parent_child', 'duplicate', 'follow_up'];
    const type = relationship_type || 'related';
    if (!validTypes.includes(type)) return res.status(400).json({ error: 'Invalid relationship type.' });

    const c1 = getOne('SELECT id, case_number FROM cases WHERE id=?', [case_id_1]);
    const c2 = getOne('SELECT id, case_number FROM cases WHERE id=?', [case_id_2]);
    if (!c1 || !c2) return res.status(404).json({ error: 'One or both cases not found.' });

    // Check if relationship already exists (in either direction)
    const existing = getOne('SELECT id FROM case_relationships WHERE (case_id_1=? AND case_id_2=?) OR (case_id_1=? AND case_id_2=?)',
      [case_id_1, case_id_2, case_id_2, case_id_1]);
    if (existing) return res.status(409).json({ error: 'Relationship already exists between these cases.' });

    // Always store with smaller ID first for consistency
    const id1 = Math.min(parseInt(case_id_1), parseInt(case_id_2));
    const id2 = Math.max(parseInt(case_id_1), parseInt(case_id_2));

    const result = runInsert('INSERT INTO case_relationships (case_id_1, case_id_2, relationship_type, created_by) VALUES (?,?,?,?)',
      [id1, id2, type, req.user.id]);

    createAuditLog(req.user.id, 'CREATE', 'relationship', result.lastInsertRowid,
      `Linked case ${c1.case_number} with ${c2.case_number} (${type})`, req.ip, req.headers['user-agent']);

    const relationship = getOne(`SELECT cr.*, u.full_name as created_by_name FROM case_relationships cr LEFT JOIN users u ON cr.created_by=u.id WHERE cr.id=?`, [result.lastInsertRowid]);
    res.status(201).json({ relationship });
  } catch (err) {
    console.error('Create relationship error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// DELETE /api/relationships/:id — Remove a case relationship
router.delete('/:id', requireRole('admin', 'investigator'), (req, res) => {
  try {
    const rel = getOne('SELECT cr.*, c1.case_number as cn1, c2.case_number as cn2 FROM case_relationships cr LEFT JOIN cases c1 ON cr.case_id_1=c1.id LEFT JOIN cases c2 ON cr.case_id_2=c2.id WHERE cr.id=?', [req.params.id]);
    if (!rel) return res.status(404).json({ error: 'Relationship not found.' });

    runStmt('DELETE FROM case_relationships WHERE id=?', [req.params.id]);
    createAuditLog(req.user.id, 'DELETE', 'relationship', parseInt(req.params.id),
      `Unlinked case ${rel.cn1} from ${rel.cn2}`, req.ip, req.headers['user-agent']);
    res.json({ message: 'Relationship removed.' });
  } catch (err) {
    console.error('Delete relationship error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// GET /api/relationships/all — Get all relationships for graph visualization
router.get('/all', (req, res) => {
  try {
    const relationships = getAll(`
      SELECT cr.id, cr.relationship_type, cr.case_id_1, cr.case_id_2,
        c1.case_number as case_number_1, c1.title as title_1, c1.status as status_1,
        c2.case_number as case_number_2, c2.title as title_2, c2.status as status_2
      FROM case_relationships cr
      LEFT JOIN cases c1 ON cr.case_id_1=c1.id
      LEFT JOIN cases c2 ON cr.case_id_2=c2.id
      ORDER BY cr.created_at DESC
    `);

    // Build full graph
    const nodesMap = new Map();
    const edges = [];

    relationships.forEach(r => {
      if (!nodesMap.has(r.case_id_1)) {
        nodesMap.set(r.case_id_1, { id: r.case_id_1, case_number: r.case_number_1, title: r.title_1, status: r.status_1 });
      }
      if (!nodesMap.has(r.case_id_2)) {
        nodesMap.set(r.case_id_2, { id: r.case_id_2, case_number: r.case_number_2, title: r.title_2, status: r.status_2 });
      }
      edges.push({ id: r.id, from: r.case_id_1, to: r.case_id_2, type: r.relationship_type });
    });

    res.json({ graph: { nodes: Array.from(nodesMap.values()), edges }, total: relationships.length });
  } catch (err) {
    console.error('Get all relationships error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
