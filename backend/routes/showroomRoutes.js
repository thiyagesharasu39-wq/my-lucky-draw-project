const express = require('express');
const showroomController = require('../controllers/showroomController');

const router = express.Router();

// Public read-only endpoints for the physical showroom touchscreen display
router.get('/home', showroomController.getHome);
router.get('/products', showroomController.getProducts);
router.get('/products/:id', showroomController.getProductDetail);

module.exports = router;
