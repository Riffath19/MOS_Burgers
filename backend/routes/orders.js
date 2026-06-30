const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const c = require('../controllers/orderController');
router.get('/', authenticate, c.getAll);
router.get('/:id', authenticate, c.getOne);
router.get('/:id/receipt', authenticate, c.getReceipt);
router.post('/', authenticate, authorize('pos'), c.create);
router.patch('/:id/status', authenticate, c.updateStatus);
module.exports = router;
