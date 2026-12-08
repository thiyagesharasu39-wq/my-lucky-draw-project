const express = require('express');
const productCategoryController = require('../controllers/productCategoryController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/next-code', productCategoryController.getNextCode);
router.get('/active', productCategoryController.getActive);
router.get('/', productCategoryController.getAll);
router.get('/:id', productCategoryController.getOne);
router.post('/', productCategoryController.create);
router.put('/:id', productCategoryController.update);
router.delete('/:id', productCategoryController.remove);

module.exports = router;
