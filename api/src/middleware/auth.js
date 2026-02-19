const jwt = require('jsonwebtoken');

// Authenticate any user (customer or admin)
function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// Authenticate and require customer role
function authenticateCustomer(req, res, next) {
  authenticate(req, res, () => {
    if (req.user.role === 'customer') return next();
    return res.status(403).json({ error: 'Customer access required' });
  });
}

// Authenticate and require admin role
function authenticateAdmin(req, res, next) {
  authenticate(req, res, () => {
    if (['admin', 'manager', 'staff'].includes(req.user.role)) return next();
    return res.status(403).json({ error: 'Admin access required' });
  });
}

module.exports = { authenticate, authenticateCustomer, authenticateAdmin };
