const express = require('express');
const textureAssetController = require('../controllers/textureAssetController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { handleTextureUpload } = require('../middleware/textureUploadMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/next-code', textureAssetController.getNextCode);
router.get('/', textureAssetController.getAll);
router.get('/:id', textureAssetController.getOne);
router.post('/', handleTextureUpload, textureAssetController.create);
router.put('/:id', handleTextureUpload, textureAssetController.update);
router.delete('/:id', textureAssetController.remove);

module.exports = router;
