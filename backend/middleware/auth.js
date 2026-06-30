const jwt    = require('jsonwebtoken');
const db     = require('../config/database');

const authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer '))
      return res.status(401).json({ success: false, message: 'No token provided.' });

    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const [rows] = await db.query(
      'SELECT u.*, r.name AS role_name, r.permissions FROM users u JOIN roles r ON u.role_id=r.id WHERE u.id=? AND u.is_active=1',
      [decoded.id]
    );
    if (!rows.length) return res.status(401).json({ success: false, message: 'User not found or inactive.' });
    req.user = rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError')
      return res.status(401).json({ success: false, message: 'Token expired.' });
    return res.status(401).json({ success: false, message: 'Invalid token.' });
  }
};

const authorize = (...roles) => (req, res, next) => {
  const perms = typeof req.user.permissions === 'string'
    ? JSON.parse(req.user.permissions) : req.user.permissions;
  if (perms.all) return next();
  const allowed = roles.some(r => perms[r]);
  if (!allowed) return res.status(403).json({ success: false, message: 'Access denied.' });
  next();
};

module.exports = { authenticate, authorize };
