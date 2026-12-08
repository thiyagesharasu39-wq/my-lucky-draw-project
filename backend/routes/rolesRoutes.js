const express = require('express');
const rolesController = require('../controllers/rolesController');
const { authenticateToken, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, requireRole('admin'));

router.get('/', rolesController.getAll);
router.get('/:id', rolesController.getOne);
router.post('/', rolesController.create);
router.put('/:id', rolesController.update);
router.delete('/:id', rolesController.remove);

module.exports = router;
