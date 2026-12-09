const express = require('express');
const tileSizeController = require('../controllers/tileSizeController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/next-code', tileSizeController.getNextCode);
router.get('/', tileSizeController.getAll);
router.get('/:id', tileSizeController.getOne);
router.post('/', tileSizeController.create);
router.put('/:id', tileSizeController.update);
router.delete('/:id', tileSizeController.remove);

module.exports = router;
