const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { getCategories, createCategory } = require('../controllers/miscControllers');
router.get('/', authenticate, getCategories);
router.post('/', authenticate, authorize('products'), createCategory);
module.exports = router;
