const express = require('express');
const bcrypt = require('bcryptjs');
const { getOne, getAll, runInsert, runStmt, createAuditLog, createNotification } = require('../database');
const { authenticateToken, generateToken } = require('../middleware/auth');
const { dispatchEmailAlert } = require('../services/emailService');

const router = express.Router();

function checkSuspiciousLogins(username, ip) {
  try {
    const recentFails = getOne(
      `SELECT COUNT(*) as count FROM audit_logs
       WHERE action = 'FAILED_LOGIN'
         AND created_at >= datetime('now', '-15 minutes')
         AND (details LIKE ? OR ip_address = ?)`,
      [`%${username}%`, ip || '']
    );
    if (recentFails && recentFails.count >= 3) {
      createNotification({
        targetRole: 'admin',
        type: 'security_alert',
        severity: 'critical',
        title: 'Suspicious Login Activity Detected',
        message: `${recentFails.count} failed login attempts for "${username}" from ${ip || 'unknown IP'} in the last 15 minutes.`,
        link: '/audit',
      });
      dispatchEmailAlert({
        eventType: 'suspicious_login',
        subject: `[SECURITY ALERT] Repeated Failed Logins for "${username}"`,
        body: `Detected ${recentFails.count} failed authentication attempts targeting "${username}" from IP ${ip || 'unknown'} within 15 minutes.`,
      });
    }
  } catch (e) { /* ignore */ }
}

router.post('/login', (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password are required.' });

    const cleanUser = String(username).trim();
    const user = getOne('SELECT * FROM users WHERE username = ?', [cleanUser]);
    if (!user) {
      createAuditLog(null, 'FAILED_LOGIN', 'user', null, `Failed login for unknown username "${cleanUser}"`, req.ip, req.headers['user-agent']);
      checkSuspiciousLogins(cleanUser, req.ip);
      return res.status(401).json({ error: 'Invalid username or password.' });
    }
    if (!user.is_active) {
      createAuditLog(user.id, 'FAILED_LOGIN', 'user', user.id, `Blocked login for deactivated user "${user.username}"`, req.ip, req.headers['user-agent']);
      return res.status(403).json({ error: 'Account has been deactivated.' });
    }

    if (!bcrypt.compareSync(password, user.password_hash)) {
      createAuditLog(user.id, 'FAILED_LOGIN', 'user', user.id, `Invalid password attempt for "${user.username}"`, req.ip, req.headers['user-agent']);
      checkSuspiciousLogins(user.username, req.ip);
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    runStmt('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);
    const { token, jti } = generateToken(user.id);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    runInsert(
      `INSERT INTO user_sessions (jti, user_id, ip_address, user_agent, revoked, expires_at) VALUES (?,?,?,?,0,?)`,
      [jti, user.id, req.ip || null, req.headers['user-agent'] || null, expiresAt]
    );

    createAuditLog(user.id, 'LOGIN', 'user', user.id, `User ${user.username} logged in`, req.ip, req.headers['user-agent']);

    res.json({
      token,
      jti,
      user: { id: user.id, username: user.username, email: user.email, full_name: user.full_name, role: user.role, avatar_url: user.avatar_url },
    });
  } catch (err) { console.error('Login error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.get('/me', authenticateToken, (req, res) => {
  try {
    const user = getOne('SELECT id, username, email, full_name, role, avatar_url, is_active, created_at, last_login FROM users WHERE id = ?', [req.user.id]);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ user, current_jti: req.jti || null });
  } catch (err) { console.error('Get me error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.post('/change-password', authenticateToken, (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Current and new password required.' });
    if (newPassword.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters.' });

    const user = getOne('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!bcrypt.compareSync(currentPassword, user.password_hash)) return res.status(401).json({ error: 'Current password is incorrect.' });

    const newHash = bcrypt.hashSync(newPassword, bcrypt.genSaltSync(10));
    runStmt('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);
    createAuditLog(req.user.id, 'UPDATE', 'user', req.user.id, 'Password changed', req.ip, req.headers['user-agent']);

    res.json({ message: 'Password changed successfully.' });
  } catch (err) { console.error('Change password error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

router.post('/logout', authenticateToken, (req, res) => {
  try {
    if (req.jti) {
      runStmt('UPDATE user_sessions SET revoked = 1 WHERE jti = ?', [req.jti]);
    }
    createAuditLog(req.user.id, 'LOGOUT', 'user', req.user.id, `User ${req.user.username} logged out`, req.ip, req.headers['user-agent']);
    res.json({ message: 'Logged out successfully.' });
  } catch (err) { console.error('Logout error:', err); res.status(500).json({ error: 'Internal server error.' }); }
});

// GET /api/auth/sessions — List active/recent sessions for current user (or all for admin ?all=true)
router.get('/sessions', authenticateToken, (req, res) => {
  try {
    const showAll = req.query.all === 'true' && req.user.role === 'admin';
    const sessions = showAll
      ? getAll(`SELECT s.*, u.username, u.full_name, u.role FROM user_sessions s LEFT JOIN users u ON s.user_id=u.id ORDER BY s.created_at DESC LIMIT 50`)
      : getAll(`SELECT * FROM user_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`, [req.user.id]);
    res.json({ sessions, current_jti: req.jti || null });
  } catch (err) {
    console.error('List sessions error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// DELETE /api/auth/sessions/:jti — Revoke a specific session (owner or admin)
router.delete('/sessions/:jti', authenticateToken, (req, res) => {
  try {
    const session = getOne('SELECT * FROM user_sessions WHERE jti = ?', [req.params.jti]);
    if (!session) return res.status(404).json({ error: 'Session not found.' });
    if (session.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Cannot revoke another user session.' });
    }
    runStmt('UPDATE user_sessions SET revoked = 1 WHERE jti = ?', [session.jti]);
    createAuditLog(req.user.id, 'UPDATE', 'user', session.user_id, `Revoked session ${session.jti.slice(0, 8)}...`, req.ip, req.headers['user-agent']);
    res.json({ message: 'Session revoked successfully.' });
  } catch (err) {
    console.error('Revoke session error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
