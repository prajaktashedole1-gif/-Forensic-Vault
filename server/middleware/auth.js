const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { getOne, createAuditLog } = require('../database');

const JWT_SECRET = process.env.JWT_SECRET || 'forensic-vault-dev-secret-key-2024';
const TOKEN_EXPIRY = '24h';

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (!token) return res.status(401).json({ error: 'Authentication required.' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = getOne('SELECT id, username, email, full_name, role, avatar_url, is_active FROM users WHERE id = ?', [decoded.userId]);
    if (!user) return res.status(401).json({ error: 'User not found.' });
    if (!user.is_active) return res.status(403).json({ error: 'Account has been deactivated.' });

    // Check active session ledger when jti is present
    if (decoded.jti) {
      const session = getOne('SELECT id, revoked FROM user_sessions WHERE jti = ?', [decoded.jti]);
      if (session && session.revoked) {
        return res.status(401).json({ error: 'Session has been revoked. Please sign in again.' });
      }
      req.jti = decoded.jti;
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') return res.status(401).json({ error: 'Token has expired.' });
    return res.status(401).json({ error: 'Invalid token.' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required.' });
    if (!roles.includes(req.user.role)) {
      try {
        createAuditLog(
          req.user.id,
          'UNAUTHORIZED',
          'system',
          null,
          `Unauthorized ${req.method} ${req.originalUrl} attempted by ${req.user.username} (${req.user.role}); required: ${roles.join('/')}`,
          req.ip,
          req.headers['user-agent']
        );
      } catch (e) { /* non-fatal */ }
      return res.status(403).json({ error: `Access denied. Required role(s): ${roles.join(', ')}` });
    }
    next();
  };
}

function generateToken(userId, jti = uuidv4()) {
  return { token: jwt.sign({ userId, jti }, JWT_SECRET, { expiresIn: TOKEN_EXPIRY }), jti };
}

module.exports = { authenticateToken, requireRole, generateToken, JWT_SECRET };
