const { AuthError } = require('../services/authService');
const uomService = require('../services/uomService');

function parsePositiveId(rawId) {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AuthError('Invalid UOM ID.', 400);
  }
  return parsed;
}

async function getNextCode(_req, res, next) {
  try {
    const unit_code = await uomService.generateNextCode();
    return res.status(200).json({ success: true, data: { unit_code } });
  } catch (err) {
    return next(err);
  }
}

async function getAll(req, res, next) {
  try {
    const { search, status } = req.query;
    const data = await uomService.listUoms({ search, status });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    const data = await uomService.getUomById(id);
    if (!data) {
      return res
        .status(404)
        .json({ success: false, message: 'Unit of measurement not found.' });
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
    const data = await uomService.createUom(req.body || {});
    return res.status(201).json({
      success: true,
      message: 'Unit of measurement created successfully.',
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
    const data = await uomService.updateUom(id, req.body || {});
    return res.status(200).json({
      success: true,
      message: 'Unit of measurement updated successfully.',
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
    await uomService.deleteUom(id);
    return res.status(200).json({
      success: true,
      message: 'Unit of measurement deleted successfully.',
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
