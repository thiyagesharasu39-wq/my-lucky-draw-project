const express = require('express');
const uomController = require('../controllers/uomController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/next-code', uomController.getNextCode);
router.get('/', uomController.getAll);
router.get('/:id', uomController.getOne);
router.post('/', uomController.create);
router.put('/:id', uomController.update);
router.delete('/:id', uomController.remove);

module.exports = router;
