const express = require('express');
const { getOne, getAll, runInsert, runStmt, createAuditLog, createNotification } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { dispatchEmailAlert } = require('../services/emailService');

const router = express.Router();
router.use(authenticateToken);

function generateCaseNumber() {
  const year = new Date().getFullYear();
  const prefix = `FV-${year}-`;
  const last = getOne("SELECT case_number FROM cases WHERE case_number LIKE ? ORDER BY case_number DESC LIMIT 1", [`${prefix}%`]);
  if (!last) return `${prefix}0001`;
  const lastNum = parseInt(last.case_number.split('-').pop(), 10);
  return `${prefix}${String(lastNum + 1).padStart(4, '0')}`;
}

router.get('/', (req, res) => {
  try {
    const {
      page = 1, limit = 10, search = '', status = '', priority = '',
      assigned_to = '', date_from = '', date_to = '', has_evidence = '',
      sort = 'created_at', order = 'DESC',
    } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const where = [];
    const params = [];
    if (search) {
      where.push('(c.title LIKE ? OR c.case_number LIKE ? OR c.description LIKE ?)');
      const s = `%${search}%`;
      params.push(s, s, s);
    }
    if (status) { where.push('c.status = ?'); params.push(status); }
    if (priority) { where.push('c.priority = ?'); params.push(priority); }
    if (assigned_to === 'unassigned') {
      where.push('c.assigned_to IS NULL');
    } else if (assigned_to) {
      where.push('c.assigned_to = ?');
      params.push(parseInt(assigned_to, 10));
    }
    if (date_from) { where.push('date(c.created_at) >= date(?)'); params.push(date_from); }
    if (date_to) { where.push('date(c.created_at) <= date(?)'); params.push(date_to); }
    if (has_evidence === 'yes') {
      where.push('(SELECT COUNT(*) FROM evidence WHERE case_id = c.id) > 0');
    } else if (has_evidence === 'no') {
      where.push('(SELECT COUNT(*) FROM evidence WHERE case_id = c.id) = 0');
    }

    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';
    const validSorts = ['created_at', 'updated_at', 'title', 'case_number', 'status', 'priority'];
    const sortCol = validSorts.includes(sort) ? sort : 'created_at';
    const sortOrder = String(order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const total = getOne(`SELECT COUNT(*) as total FROM cases c ${whereClause}`, params).total;

    const cases = getAll(`
      SELECT c.*, u1.full_name as assigned_to_name, u2.full_name as created_by_name,
        (SELECT COUNT(*) FROM evidence WHERE case_id = c.id) as evidence_count
      FROM cases c LEFT JOIN users u1 ON c.assigned_to = u1.id LEFT JOIN users u2 ON c.created_by = u2.id
      ${whereClause} ORDER BY c.${sortCol} ${sortOrder} LIMIT ? OFFSET ?
    `, [...params, limitNum, offset]);

    res.json({ cases, pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) } });
  } catch (err) { console.error('List cases error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.get('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid case ID.' });

    const caseItem = getOne(`
      SELECT c.*, u1.full_name as assigned_to_name, u2.full_name as created_by_name,
        (SELECT COUNT(*) FROM evidence WHERE case_id = c.id) as evidence_count
      FROM cases c LEFT JOIN users u1 ON c.assigned_to = u1.id LEFT JOIN users u2 ON c.created_by = u2.id
      WHERE c.id = ?
    `, [id]);
    if (!caseItem) return res.status(404).json({ error: 'Case not found.' });

    const evidence = getAll(`SELECT e.*, u.full_name as uploaded_by_name FROM evidence e LEFT JOIN users u ON e.uploaded_by = u.id WHERE e.case_id = ? ORDER BY e.created_at DESC`, [id]);
    res.json({ case: caseItem, evidence });
  } catch (err) { console.error('Get case error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.post('/', requireRole('admin', 'investigator'), (req, res) => {
  try {
    const { title, description, priority, assigned_to } = req.body;
    if (!title || !String(title).trim()) return res.status(400).json({ error: 'Case title is required.' });

    const validPriorities = ['low', 'medium', 'high', 'critical'];
    const p = priority || 'medium';
    if (!validPriorities.includes(p)) return res.status(400).json({ error: 'Invalid priority.' });

    let assigneeId = null;
    if (assigned_to !== undefined && assigned_to !== null && assigned_to !== '') {
      assigneeId = parseInt(assigned_to, 10);
      const assignee = getOne('SELECT id, is_active FROM users WHERE id = ?', [assigneeId]);
      if (!assignee || !assignee.is_active) return res.status(400).json({ error: 'Assigned user not found or inactive.' });
    }

    const caseNumber = generateCaseNumber();
    const result = runInsert(`INSERT INTO cases (case_number, title, description, priority, assigned_to, created_by) VALUES (?, ?, ?, ?, ?, ?)`,
      [caseNumber, String(title).trim(), description || null, p, assigneeId, req.user.id]);

    const newCase = getOne(`SELECT c.*, u1.full_name as assigned_to_name, u2.full_name as created_by_name
      FROM cases c LEFT JOIN users u1 ON c.assigned_to = u1.id LEFT JOIN users u2 ON c.created_by = u2.id WHERE c.id = ?`, [result.lastInsertRowid]);

    createAuditLog(req.user.id, 'CREATE', 'case', newCase.id, `Created case ${caseNumber}: ${newCase.title}`, req.ip, req.headers['user-agent']);

    createNotification({
      type: 'case_update',
      severity: p === 'critical' ? 'critical' : p === 'high' ? 'warning' : 'info',
      title: `New Case ${caseNumber}`,
      message: `${req.user.full_name} opened "${newCase.title}" (${p.toUpperCase()} priority).`,
      link: `/cases/${newCase.id}`,
    });

    if (p === 'critical' || p === 'high') {
      dispatchEmailAlert({
        eventType: 'case_created',
        subject: `[Forensic Vault] ${p.toUpperCase()} Case Opened: ${caseNumber}`,
        body: `Case ${caseNumber} ("${newCase.title}") was opened by ${req.user.full_name} with ${p.toUpperCase()} priority.\nAssigned To: ${newCase.assigned_to_name || 'Unassigned'}`,
      });
    }

    res.status(201).json({ case: newCase });
  } catch (err) { console.error('Create case error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.put('/:id', requireRole('admin', 'investigator'), (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid case ID.' });

    const { title, description, status, priority, assigned_to } = req.body;
    const existing = getOne('SELECT * FROM cases WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ error: 'Case not found.' });

    if (req.user.role === 'investigator' && existing.assigned_to !== req.user.id && existing.created_by !== req.user.id) {
      return res.status(403).json({ error: 'Investigators can only manage assigned or created cases.' });
    }

    const validS = ['open', 'in_progress', 'closed', 'archived'];
    if (status && !validS.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
    const validP = ['low', 'medium', 'high', 'critical'];
    if (priority && !validP.includes(priority)) return res.status(400).json({ error: 'Invalid priority.' });

    let nextAssignee = existing.assigned_to;
    if (assigned_to !== undefined) {
      if (assigned_to === null || assigned_to === '') {
        nextAssignee = null;
      } else {
        const parsedAssignee = parseInt(assigned_to, 10);
        const assignee = getOne('SELECT id, is_active FROM users WHERE id = ?', [parsedAssignee]);
        if (!assignee || !assignee.is_active) return res.status(400).json({ error: 'Assigned user not found or inactive.' });
        nextAssignee = parsedAssignee;
      }
    }

    const closedAt = status === 'closed' ? new Date().toISOString() : (status && status !== 'closed' && status !== 'archived' ? null : existing.closed_at);

    runStmt(`UPDATE cases SET title=COALESCE(?,title), description=COALESCE(?,description), status=COALESCE(?,status), priority=COALESCE(?,priority), assigned_to=?, updated_at=CURRENT_TIMESTAMP, closed_at=? WHERE id=?`,
      [title ? String(title).trim() : null, description !== undefined ? description : null, status || null, priority || null, nextAssignee, closedAt, id]);

    const updated = getOne(`SELECT c.*, u1.full_name as assigned_to_name, u2.full_name as created_by_name,
      (SELECT COUNT(*) FROM evidence WHERE case_id=c.id) as evidence_count
      FROM cases c LEFT JOIN users u1 ON c.assigned_to=u1.id LEFT JOIN users u2 ON c.created_by=u2.id WHERE c.id=?`, [id]);

    const changes = [];
    if (status && status !== existing.status) changes.push(`status: ${existing.status} -> ${status}`);
    if (priority && priority !== existing.priority) changes.push(`priority: ${existing.priority} -> ${priority}`);
    if (title && String(title).trim() !== existing.title) changes.push(`title updated`);
    if (nextAssignee !== existing.assigned_to) changes.push(`reassigned`);
    const changeSummary = changes.length ? ` (${changes.join(', ')})` : '';

    createAuditLog(req.user.id, 'UPDATE', 'case', id, `Updated case ${existing.case_number}${changeSummary}`, req.ip, req.headers['user-agent']);

    if (changes.length > 0) {
      createNotification({
        type: 'case_update',
        severity: updated.status === 'closed' ? 'success' : 'info',
        title: `Case ${existing.case_number} Updated`,
        message: `${req.user.full_name} updated ${existing.case_number}${changeSummary}.`,
        link: `/cases/${id}`,
      });
      if (status === 'closed' || (priority === 'critical' && existing.priority !== 'critical')) {
        dispatchEmailAlert({
          eventType: 'case_update',
          subject: `[Forensic Vault] Case ${existing.case_number} Updated`,
          body: `Case ${existing.case_number} ("${updated.title}") was updated by ${req.user.full_name}${changeSummary}.`,
        });
      }
    }

    res.json({ case: updated });
  } catch (err) { console.error('Update case error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.delete('/:id', requireRole('admin'), (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid case ID.' });
    const existing = getOne('SELECT * FROM cases WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ error: 'Case not found.' });

    runStmt('DELETE FROM cases WHERE id = ?', [req.params.id]);
    createAuditLog(req.user.id, 'DELETE', 'case', parseInt(req.params.id, 10), `Deleted case ${existing.case_number}`, req.ip, req.headers['user-agent']);

    createNotification({
      type: 'case_update',
      severity: 'warning',
      title: `Case ${existing.case_number} Deleted`,
      message: `${req.user.full_name} removed case ${existing.case_number}.`,
      link: '/cases',
    });

    res.json({ message: `Case ${existing.case_number} deleted.` });
  } catch (err) { console.error('Delete case error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

module.exports = router;
