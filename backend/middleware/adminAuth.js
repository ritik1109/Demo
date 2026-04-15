// middleware/adminAuth.js
// Protects all /api/admin/* routes
// Frontend must send:  Authorization: Bearer <ADMIN_PASSWORD>

module.exports = function adminAuth(req, res, next) {
  const authHeader = req.headers['authorization'] || '';
  const token      = authHeader.replace('Bearer ', '').trim();

  if (!token || token !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }
  next();
};
