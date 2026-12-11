const express = require('express');
const bcrypt = require('bcryptjs');
const { getOne, getAll, runInsert, runStmt, createAuditLog } = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const router = express.Router();
router.use(authenticateToken);

router.get('/', requireRole('admin'), (req, res) => {
  try {
    const users = getAll('SELECT id, username, email, full_name, role, avatar_url, is_active, created_at, last_login FROM users ORDER BY created_at DESC');
    res.json({ users });
  } catch (err) { console.error('List users error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.get('/list', authenticateToken, (req, res) => {
  try {
    const users = getAll('SELECT id, full_name, role FROM users WHERE is_active = 1 ORDER BY full_name');
    res.json({ users });
  } catch (err) { res.status(500).json({ error: 'Internal server error.' }); }
});

router.post('/', requireRole('admin'), (req, res) => {
  try {
    const { username, email, password, full_name, role } = req.body;
    if (!username || !email || !password || !full_name) return res.status(400).json({ error: 'All fields required.' });
    const validR = ['admin', 'investigator', 'auditor', 'viewer'];
    const r = role || 'investigator';
    if (!validR.includes(r)) return res.status(400).json({ error: 'Invalid role.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password min 6 chars.' });

    const existing = getOne('SELECT id FROM users WHERE username = ? OR email = ?', [username, email]);
    if (existing) return res.status(409).json({ error: 'Username or email already exists.' });

    const hash = bcrypt.hashSync(password, bcrypt.genSaltSync(10));
    const result = runInsert('INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?,?,?,?,?)', [username, email, hash, full_name, r]);
    const user = getOne('SELECT id, username, email, full_name, role, is_active, created_at FROM users WHERE id=?', [result.lastInsertRowid]);
    createAuditLog(req.user.id, 'CREATE', 'user', user.id, `Created user ${username} (${r})`, req.ip, req.headers['user-agent']);
    res.status(201).json({ user });
  } catch (err) { console.error('Create user error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.put('/:id', requireRole('admin'), (req, res) => {
  try {
    const { id } = req.params;
    const { email, full_name, role, is_active } = req.body;
    const user = getOne('SELECT * FROM users WHERE id=?', [id]);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (email && email !== user.email) {
      const exists = getOne('SELECT id FROM users WHERE email=? AND id!=?', [email, id]);
      if (exists) return res.status(409).json({ error: 'Email in use.' });
    }

    // Validate role if provided
    if (role) {
      const validR = ['admin', 'investigator', 'auditor', 'viewer'];
      if (!validR.includes(role)) return res.status(400).json({ error: 'Invalid role.' });
    }

    runStmt('UPDATE users SET email=COALESCE(?,email), full_name=COALESCE(?,full_name), role=COALESCE(?,role), is_active=COALESCE(?,is_active) WHERE id=?',
      [email||null, full_name||null, role||null, is_active!==undefined?is_active:null, id]);
    const updated = getOne('SELECT id, username, email, full_name, role, avatar_url, is_active, created_at, last_login FROM users WHERE id=?', [id]);
    createAuditLog(req.user.id, 'UPDATE', 'user', parseInt(id), `Updated user ${updated.username}`, req.ip, req.headers['user-agent']);
    res.json({ user: updated });
  } catch (err) { console.error('Update user error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.delete('/:id', requireRole('admin'), (req, res) => {
  try {
    const user = getOne('SELECT * FROM users WHERE id=?', [req.params.id]);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    if (parseInt(req.params.id) === req.user.id) return res.status(400).json({ error: 'Cannot deactivate yourself.' });
    runStmt('UPDATE users SET is_active = 0 WHERE id = ?', [req.params.id]);
    createAuditLog(req.user.id, 'DELETE', 'user', parseInt(req.params.id), `Deactivated ${user.username}`, req.ip, req.headers['user-agent']);
    res.json({ message: `User ${user.username} deactivated.` });
  } catch (err) { console.error('Delete user error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

module.exports = router;
