const express = require('express');
const brandController = require('../controllers/brandController');
const { authenticateToken } = require('../middleware/authMiddleware');
const {
  handleBrandLogoUpload,
} = require('../middleware/brandLogoUploadMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/next-code', brandController.getNextCode);
router.get('/', brandController.getAll);
router.get('/:id', brandController.getOne);
router.post('/', handleBrandLogoUpload, brandController.create);
router.put('/:id', handleBrandLogoUpload, brandController.update);
router.delete('/:id', brandController.remove);

module.exports = router;
