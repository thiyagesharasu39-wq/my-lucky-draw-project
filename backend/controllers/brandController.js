const { AuthError } = require('../services/authService');
const brandService = require('../services/brandService');

function parsePositiveId(rawId) {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AuthError('Invalid brand ID.', 400);
  }
  return parsed;
}

async function getNextCode(_req, res, next) {
  try {
    const brand_code = await brandService.generateNextCode();
    return res.status(200).json({ success: true, data: { brand_code } });
  } catch (err) {
    return next(err);
  }
}

async function getAll(req, res, next) {
  try {
    const { search, status } = req.query;
    const data = await brandService.listBrands({ search, status });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    const data = await brandService.getBrandById(id);
    if (!data) {
      return res
        .status(404)
        .json({ success: false, message: 'Brand not found.' });
    }
    return res.status(200).json({ success: true, data });
  } catch (err) {
    if (err instanceof AuthError) {
      return res
        .status(err.statusCode)
        .json({ success: false, message: err.message });
    }
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const data = await brandService.createBrand({
      ...(req.body || {}),
      file: req.file,
    });
    return res.status(201).json({
      success: true,
      message: 'Brand created successfully.',
      data,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return res
        .status(err.statusCode)
        .json({ success: false, message: err.message });
    }
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    const data = await brandService.updateBrand(id, {
      ...(req.body || {}),
      file: req.file,
    });
    return res.status(200).json({
      success: true,
      message: 'Brand updated successfully.',
      data,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return res
        .status(err.statusCode)
        .json({ success: false, message: err.message });
    }
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    await brandService.deleteBrand(id);
    return res.status(200).json({
      success: true,
      message: 'Brand deleted successfully.',
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return res
        .status(err.statusCode)
        .json({ success: false, message: err.message });
    }
    return next(err);
  }
}

module.exports = {
  getNextCode,
  getAll,
  getOne,
  create,
  update,
  remove,
};
