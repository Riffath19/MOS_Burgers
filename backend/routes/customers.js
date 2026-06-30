const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const c = require('../controllers/miscControllers');
router.get('/', authenticate, c.getAll);
router.get('/:id', authenticate, c.getOne);
router.post('/', authenticate, c.create);
router.put('/:id', authenticate, c.update);
router.post('/:id/redeem', authenticate, c.redeemPoints);
module.exports = router;
