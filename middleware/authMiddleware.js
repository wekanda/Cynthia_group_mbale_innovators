const jwt = require('jsonwebtoken');

const authMiddleware = function (req, res, next) {
  // 1. Get token from header
  const token = req.header('x-auth-token');

  // 2. Check if no token
  if (!token) {
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }

  // 3. Verify token
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded.user; // Attach user from payload to request object
    next(); // Move to the next middleware/route handler
  } catch (err) {
    res.status(401).json({ msg: 'Token is not valid' });
  }
};

const optionalAuthMiddleware = function (req, res, next) {
  // 1. Get token from header
  const token = req.header('x-auth-token');

  // 2. If no token, proceed without authentication
  if (!token) {
    req.user = null;
    return next();
  }

  // 3. Verify token
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded.user; // Attach user from payload to request object
    next(); // Move to the next middleware/route handler
  } catch (err) {
    // If token is invalid, proceed without authentication
    req.user = null;
    next();
  }
};

module.exports = authMiddleware;
module.exports.optionalAuth = optionalAuthMiddleware;
