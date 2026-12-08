const { AuthError } = require('../services/authService');
const usersService = require('../services/usersService');

function parseId(rawId) {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AuthError('Invalid user ID.', 400);
  }
  return parsed;
}

async function getAll(_req, res, next) {
  try {
    const data = await usersService.listUsers();
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const data = await usersService.getUserById(id);
    if (!data) {
      return res.status(404).json({ success: false, message: 'User not found.' });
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
    const data = await usersService.createUser(req.body || {});
    return res.status(201).json({
      success: true,
      message: 'User created successfully.',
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
    const data = await usersService.updateUser(id, req.body || {});
    return res.status(200).json({
      success: true,
      message: 'User updated successfully.',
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
    await usersService.deleteUser(id, req.user?.sub);
    return res.status(200).json({
      success: true,
      message: 'User deleted successfully.',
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
