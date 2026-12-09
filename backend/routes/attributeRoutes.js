const express = require('express');
const attributeController = require('../controllers/attributeController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/next-code', attributeController.getNextCode);
router.get('/types', attributeController.getTypes);
router.get('/', attributeController.getAll);
router.get('/:id', attributeController.getOne);
router.post('/', attributeController.create);
router.put('/:id', attributeController.update);
router.delete('/:id', attributeController.remove);

router.get('/:id/values', attributeController.getValues);
router.post('/:id/values', attributeController.addValue);
router.patch('/:id/values/:valueId', attributeController.updateValueStatus);
router.delete('/:id/values/:valueId', attributeController.removeValue);

module.exports = router;
