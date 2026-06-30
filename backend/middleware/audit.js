const db = require('../config/database');

const audit = (action, entity) => async (req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = function (body) {
    if (body && body.success !== false) {
      db.query(
        `INSERT INTO audit_logs (user_id, action, entity, entity_id, new_values, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          req.user?.id || null,
          action,
          entity,
          body.data?.id || req.params.id || null,
          JSON.stringify(req.body),
          req.ip,
          req.headers['user-agent']?.substring(0, 500),
        ]
      ).catch(() => {});
    }
    return originalJson(body);
  };
  next();
};

module.exports = audit;
