const router = require('express').Router();
const c = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
router.post('/login', c.login);
router.post('/refresh', c.refresh);
router.get('/me', authenticate, c.me);
router.put('/change-password', authenticate, c.changePassword);
module.exports = router;
