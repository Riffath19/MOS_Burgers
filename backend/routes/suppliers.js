const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const c = require('../controllers/miscControllers');
router.get('/', authenticate, c.getSuppliers);
router.post('/', authenticate, authorize('inventory'), c.createSupplier);
router.put('/:id', authenticate, authorize('inventory'), c.updateSupplier);
module.exports = router;
