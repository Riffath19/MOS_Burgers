const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const db     = require('../config/database');

const signAccess  = (id) => jwt.sign({ id }, process.env.JWT_SECRET,         { expiresIn: process.env.JWT_EXPIRES_IN  || '8h'  });
const signRefresh = (id) => jwt.sign({ id }, process.env.JWT_REFRESH_SECRET, { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' });

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ success: false, message: 'Email and password required.' });

    const [rows] = await db.query(
      `SELECT u.*, r.name AS role_name, r.permissions
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.email = ? AND u.is_active = 1`, [email.toLowerCase()]
    );
    if (!rows.length)
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid)
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });

    await db.query('UPDATE users SET last_login=NOW() WHERE id=?', [user.id]);

    const accessToken  = signAccess(user.id);
    const refreshToken = signRefresh(user.id);

    res.json({
      success: true,
      accessToken,
      refreshToken,
      user: {
        id:          user.id,
        employeeId:  user.employee_id,
        firstName:   user.first_name,
        lastName:    user.last_name,
        email:       user.email,
        role:        user.role_name,
        permissions: typeof user.permissions === 'string' ? JSON.parse(user.permissions) : user.permissions,
        avatarUrl:   user.avatar_url,
      },
    });
  } catch (err) { next(err); }
};

exports.refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ success: false, message: 'Refresh token required.' });
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const accessToken = signAccess(decoded.id);
    res.json({ success: true, accessToken });
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired refresh token.' });
  }
};

exports.me = async (req, res) => {
  const u = req.user;
  res.json({
    success: true,
    user: {
      id:          u.id,
      employeeId:  u.employee_id,
      firstName:   u.first_name,
      lastName:    u.last_name,
      email:       u.email,
      phone:       u.phone,
      role:        u.role_name,
      permissions: typeof u.permissions === 'string' ? JSON.parse(u.permissions) : u.permissions,
      avatarUrl:   u.avatar_url,
      lastLogin:   u.last_login,
    },
  });
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 8)
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters.' });

    const [rows] = await db.query('SELECT password_hash FROM users WHERE id=?', [req.user.id]);
    const valid = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!valid) return res.status(401).json({ success: false, message: 'Current password incorrect.' });

    const hash = await bcrypt.hash(newPassword, 12);
    await db.query('UPDATE users SET password_hash=? WHERE id=?', [hash, req.user.id]);
    res.json({ success: true, message: 'Password changed successfully.' });
  } catch (err) { next(err); }
};
