import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'eveyka-super-secret-key-2026';

export default function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No token, authorization denied' });
  }

  const token = authHeader.split(' ')[1];
  
  // Optional mock developer tokens ONLY when explicitly enabled in development
  if (
    process.env.NODE_ENV === 'development' &&
    process.env.ALLOW_MOCK_AUTH === 'true' &&
    token.startsWith('mock-jwt-token-')
  ) {
    req.admin = { username: 'mock-admin', role: 'admin', isAdmin: true };
    req.user = req.admin;
    return next();
  }

  try {
    // Standard local/Cloudflare JWT signature verification
    const verified = jwt.verify(token, JWT_SECRET);
    req.admin = verified;
    req.user = verified;
    next();
  } catch {
    res.status(401).json({ message: 'Token is not valid or expired' });
  }
}

export function optionalAuthMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    req.admin = null;
    return next();
  }

  const token = authHeader.split(' ')[1];
  try {
    const verified = jwt.verify(token, JWT_SECRET);
    req.admin = verified;
    req.user = verified;
  } catch {
    req.admin = null;
    req.user = null;
  }
  next();
}

export function adminMiddleware(req, res, next) {
  authMiddleware(req, res, () => {
    const u = req.user || req.admin;
    const isAdmin =
      u &&
      (u.isAdmin === true ||
        u.role === 'admin' ||
        (u.email && u.email.toLowerCase() === 'heyeveyka@gmail.com'));
    if (!isAdmin) {
      return res.status(403).json({ message: 'Admin access required' });
    }
    next();
  });
}
