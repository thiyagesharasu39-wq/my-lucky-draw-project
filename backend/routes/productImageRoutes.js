const express = require('express');
const productImageController = require('../controllers/productImageController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { handleProductImageUpload } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/', productImageController.getAll);
router.post('/upload', handleProductImageUpload, productImageController.upload);
router.put('/reorder', productImageController.reorder);
router.put('/:id', productImageController.update);
router.patch('/:id/primary', productImageController.setPrimary);
router.delete('/:id', productImageController.remove);

module.exports = router;
