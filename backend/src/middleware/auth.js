import jwt from 'jsonwebtoken';
import prisma from '../prisma.js';

// Authentication middleware to verify JWT token
export const authenticateJWT = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Fetch user and include their employee profile details
    const user = await prisma.user.findUnique({
      where: { user_id: decoded.user_id },
      include: { employee: true }
    });

    if (!user) {
      return res.status(401).json({ error: 'User no longer exists.' });
    }

    if (user.employee && user.employee.status === 'Inactive') {
      return res.status(403).json({ error: 'User employee profile is inactive.' });
    }

    // Attach user information to request
    req.user = {
      user_id: user.user_id,
      username: user.username,
      role: user.role, // ADMIN, VETERINARIAN, ZOOKEEPER
      employee_id: user.employee ? user.employee.employee_id : null,
      employee_name: user.employee ? user.employee.name : null
    };

    next();
  } catch (error) {
    console.error('JWT Verification Error:', error);
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired.', expired: true });
    }
    return res.status(403).json({ error: 'Invalid or tampered token.' });
  }
};

// Role authorization middleware
export const requireRole = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    const rolesList = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

    if (!rolesList.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access forbidden. Insufficient permissions.' });
    }

    next();
  };
};
