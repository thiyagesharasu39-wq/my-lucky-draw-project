const showroomService = require('../services/showroomService');

async function getHome(_req, res, next) {
  try {
    const data = await showroomService.getShowroomHome();
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getProducts(req, res, next) {
  try {
    const { search, categoryId, brand, sort } = req.query;
    const data = await showroomService.listShowroomProducts({
      search,
      categoryId,
      brand,
      sort,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getProductDetail(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res
        .status(400)
        .json({ success: false, message: 'Invalid product ID.' });
    }
    const data = await showroomService.getShowroomProductById(id);
    if (!data) {
      return res
        .status(404)
        .json({ success: false, message: 'Product not found.' });
    }
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getHome,
  getProducts,
  getProductDetail,
};
