const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const c = require('../controllers/miscControllers');
router.get('/', authenticate, authorize('employees'), c.getAllEmployees);
router.get('/sales', authenticate, c.getEmployeeSales);
router.post('/', authenticate, authorize('employees'), c.createEmployee);
router.put('/:id', authenticate, authorize('employees'), c.updateEmployee);
module.exports = router;
