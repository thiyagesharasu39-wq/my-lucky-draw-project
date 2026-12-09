const { AuthError } = require('../services/authService');
const tileSizeService = require('../services/tileSizeService');

function parsePositiveId(rawId) {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AuthError('Invalid tile size ID.', 400);
  }
  return parsed;
}

async function getNextCode(_req, res, next) {
  try {
    const size_code = await tileSizeService.generateNextCode();
    return res.status(200).json({ success: true, data: { size_code } });
  } catch (err) {
    return next(err);
  }
}

async function getAll(req, res, next) {
  try {
    const { search, status, unit } = req.query;
    const data = await tileSizeService.listTileSizes({ search, status, unit });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    const data = await tileSizeService.getTileSizeById(id);
    if (!data) {
      return res
        .status(404)
        .json({ success: false, message: 'Tile size not found.' });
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
    const data = await tileSizeService.createTileSize(req.body || {});
    return res.status(201).json({
      success: true,
      message: 'Tile size created successfully.',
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
    const data = await tileSizeService.updateTileSize(id, req.body || {});
    return res.status(200).json({
      success: true,
      message: 'Tile size updated successfully.',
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
    await tileSizeService.deleteTileSize(id);
    return res.status(200).json({
      success: true,
      message: 'Tile size deleted successfully.',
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
