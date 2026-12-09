const { AuthError } = require('../services/authService');
const attributeService = require('../services/attributeService');

function parsePositiveId(rawId, label = 'ID') {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AuthError(`Invalid ${label}.`, 400);
  }
  return parsed;
}

async function getNextCode(_req, res, next) {
  try {
    const attribute_code = await attributeService.generateNextCode();
    return res.status(200).json({
      success: true,
      data: { attribute_code },
    });
  } catch (err) {
    return next(err);
  }
}

async function getTypes(_req, res, next) {
  try {
    const data = await attributeService.listAttributeTypes();
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getAll(req, res, next) {
  try {
    const { search, type, status } = req.query;
    const data = await attributeService.listAttributes({ search, type, status });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id, 'attribute ID');
    const data = await attributeService.getAttributeById(id);
    if (!data) {
      return res
        .status(404)
        .json({ success: false, message: 'Attribute not found.' });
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
    const data = await attributeService.createAttribute(req.body || {});
    return res.status(201).json({
      success: true,
      message: 'Attribute created successfully.',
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
    const id = parsePositiveId(req.params.id, 'attribute ID');
    const data = await attributeService.updateAttribute(id, req.body || {});
    return res.status(200).json({
      success: true,
      message: 'Attribute updated successfully.',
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
    const id = parsePositiveId(req.params.id, 'attribute ID');
    await attributeService.deleteAttribute(id);
    return res.status(200).json({
      success: true,
      message: 'Attribute deleted successfully.',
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

async function getValues(req, res, next) {
  try {
    const attributeId = parsePositiveId(req.params.id, 'attribute ID');
    const data = await attributeService.listAttributeValues(attributeId);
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

async function addValue(req, res, next) {
  try {
    const attributeId = parsePositiveId(req.params.id, 'attribute ID');
    const data = await attributeService.addAttributeValue(
      attributeId,
      req.body || {}
    );
    return res.status(201).json({
      success: true,
      message: 'Attribute value added successfully.',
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

async function updateValueStatus(req, res, next) {
  try {
    const attributeId = parsePositiveId(req.params.id, 'attribute ID');
    const valueId = parsePositiveId(req.params.valueId, 'value ID');
    const data = await attributeService.toggleAttributeValueStatus(
      attributeId,
      valueId,
      req.body?.is_active
    );
    return res.status(200).json({
      success: true,
      message: 'Attribute value updated.',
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

async function removeValue(req, res, next) {
  try {
    const attributeId = parsePositiveId(req.params.id, 'attribute ID');
    const valueId = parsePositiveId(req.params.valueId, 'value ID');
    await attributeService.deleteAttributeValue(attributeId, valueId);
    return res.status(200).json({
      success: true,
      message: 'Attribute value deleted.',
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
  getTypes,
  getAll,
  getOne,
  create,
  update,
  remove,
  getValues,
  addValue,
  updateValueStatus,
  removeValue,
};
