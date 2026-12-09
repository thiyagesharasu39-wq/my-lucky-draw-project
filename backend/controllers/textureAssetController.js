const { AuthError } = require('../services/authService');
const textureAssetService = require('../services/textureAssetService');

function parsePositiveId(rawId) {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AuthError('Invalid texture asset ID.', 400);
  }
  return parsed;
}

async function getNextCode(_req, res, next) {
  try {
    const texture_code = await textureAssetService.generateNextCode();
    return res.status(200).json({ success: true, data: { texture_code } });
  } catch (err) {
    return next(err);
  }
}

async function getAll(req, res, next) {
  try {
    const { search, type, status } = req.query;
    const data = await textureAssetService.listTextureAssets({
      search,
      type,
      status,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    const data = await textureAssetService.getTextureAssetById(id);
    if (!data) {
      return res
        .status(404)
        .json({ success: false, message: 'Texture asset not found.' });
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
    const data = await textureAssetService.createTextureAsset({
      ...(req.body || {}),
      file: req.file,
    });
    return res.status(201).json({
      success: true,
      message: 'Texture asset created successfully.',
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
    const data = await textureAssetService.updateTextureAsset(id, {
      ...(req.body || {}),
      file: req.file,
    });
    return res.status(200).json({
      success: true,
      message: 'Texture asset updated successfully.',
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
    await textureAssetService.deleteTextureAsset(id);
    return res.status(200).json({
      success: true,
      message: 'Texture asset deleted successfully.',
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
