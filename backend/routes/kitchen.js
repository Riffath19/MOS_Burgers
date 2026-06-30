const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const c = require('../controllers/miscControllers');
router.get('/', authenticate, c.getKitchenOrders);
router.patch('/:id/status', authenticate, c.updateKitchenStatus);
module.exports = router;
