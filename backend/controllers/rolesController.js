const { AuthError } = require('../services/authService');
const rolesService = require('../services/rolesService');

function parseId(rawId) {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AuthError('Invalid role ID.', 400);
  }
  return parsed;
}

async function getAll(_req, res, next) {
  try {
    const data = await rolesService.listRoles();
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const data = await rolesService.getRoleById(id);
    if (!data) {
      return res.status(404).json({ success: false, message: 'Role not found.' });
    }
    return res.status(200).json({ success: true, data });
  } catch (err) {
    if (err instanceof AuthError) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const data = await rolesService.createRole(req.body || {});
    return res.status(201).json({
      success: true,
      message: 'Role created successfully.',
      data,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const data = await rolesService.updateRole(id, req.body || {});
    return res.status(200).json({
      success: true,
      message: 'Role updated successfully.',
      data,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const id = parseId(req.params.id);
    await rolesService.deleteRole(id);
    return res.status(200).json({
      success: true,
      message: 'Role deleted successfully.',
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    return next(err);
  }
}

module.exports = {
  getAll,
  getOne,
  create,
  update,
  remove,
};
