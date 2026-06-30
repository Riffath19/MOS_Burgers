const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  logger.error(`${err.message} — ${req.method} ${req.originalUrl}`, { stack: err.stack });

  if (err.code === 'ER_DUP_ENTRY')
    return res.status(409).json({ success: false, message: 'Duplicate entry — record already exists.' });
  if (err.code === 'ER_NO_REFERENCED_ROW_2')
    return res.status(400).json({ success: false, message: 'Referenced record not found.' });

  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    success: false,
    message: err.message || 'Internal server error.',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = errorHandler;
