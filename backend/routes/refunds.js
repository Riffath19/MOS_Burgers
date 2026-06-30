const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const c = require('../controllers/miscControllers');
router.get('/', authenticate, c.getRefunds);
router.post('/', authenticate, c.requestRefund);
router.patch('/:id', authenticate, authorize('refunds'), c.approveRefund);
module.exports = router;
