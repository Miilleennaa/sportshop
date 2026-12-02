function requireAuth(req, res, next) {
  if (req.session.user) return next();
  if (req.method !== 'GET') return res.status(401).json({ ok: false, redirect: '/login' });
  res.redirect('/login');
}

function requireAdmin(req, res, next) {
  if (req.session.user && req.session.user.role === 'admin') return next();
  res.status(403).send('Доступ запрещён');
}

module.exports = { requireAuth, requireAdmin };