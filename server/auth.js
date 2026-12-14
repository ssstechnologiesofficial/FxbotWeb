import jwt from 'jsonwebtoken';

export const BLOCKED_ACCOUNT_MESSAGE = 'Account is blocked. Please contact support.';

// Generate JWT token
export const generateToken = (userId) => {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is not set');
  }
  
  return jwt.sign({ userId }, jwtSecret, {
    expiresIn: '7d', // Token expires in 7 days
  });
};

// Verify JWT token
export const verifyToken = (token) => {
  try {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error('JWT_SECRET environment variable is not set');
    }
    return jwt.verify(token, jwtSecret);
  } catch (error) {
    return null;
  }
};

const defaultGetUserById = async (userId) => {
  const { getStorage } = await import('./storage.js');
  const storage = getStorage();
  return storage.getUserById(userId);
};

// Authentication middleware factory (supports dependency injection for tests)
export const createAuthenticateToken = (getUserById = defaultGetUserById, verify = verifyToken) => {
  return async (req, res, next) => {
    try {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

      if (!token) {
        return res.status(401).json({ error: 'Access token is required' });
      }

      const decoded = verify(token);
      if (!decoded) {
        return res.status(403).json({ error: 'Invalid or expired token' });
      }

      const user = await getUserById(decoded.userId);
      if (!user) {
        return res.status(401).json({ error: 'Account not found' });
      }

      if (user.isActive === false) {
        return res.status(401).json({ error: BLOCKED_ACCOUNT_MESSAGE });
      }

      req.userId = decoded.userId;
      req.user = user;
      next();
    } catch (error) {
      console.error('Authentication middleware error:', error);
      res.status(500).json({ error: 'Authentication check failed' });
    }
  };
};

// Authentication middleware
export const authenticateToken = createAuthenticateToken();

// Admin middleware factory (supports dependency injection for tests)
export const createRequireAdmin = (getUserById = defaultGetUserById) => {
  return async (req, res, next) => {
    try {
      const user = req.user || await getUserById(req.userId);
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
      }

      if (user.isActive === false) {
        return res.status(401).json({ error: BLOCKED_ACCOUNT_MESSAGE });
      }

      req.adminUser = user;
      next();
    } catch (error) {
      console.error('Admin middleware error:', error);
      res.status(500).json({ error: 'Authorization check failed' });
    }
  };
};

// Admin middleware
export const requireAdmin = createRequireAdmin();