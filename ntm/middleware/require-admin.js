function requireAdmin(req, res, next) {
  if (!req.session || req.session.adminId !== 1) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  next();
}

module.exports = requireAdmin;
