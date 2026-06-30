const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const c = require('../controllers/miscControllers');
router.get('/', authenticate, c.getSettings);
router.put('/', authenticate, authorize('settings'), c.updateSettings);
module.exports = router;
