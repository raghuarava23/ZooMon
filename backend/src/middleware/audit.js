import { userLocalStorage } from '../prisma.js';

// Express middleware to bind user context for audit logging
export const auditLoggerMiddleware = (req, res, next) => {
  // If request has been authenticated, capture the user_id; otherwise record as SYSTEM
  const userId = req.user ? req.user.user_id : 'SYSTEM';

  userLocalStorage.run({ userId }, () => {
    next();
  });
};
