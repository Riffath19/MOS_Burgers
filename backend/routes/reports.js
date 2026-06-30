const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const c = require('../controllers/miscControllers');
router.get('/sales', authenticate, authorize('reports'), c.getSalesReport);
router.get('/profit', authenticate, authorize('reports'), c.getProfitReport);
module.exports = router;
