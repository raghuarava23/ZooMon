import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../prisma.js';
import { authenticateJWT } from '../middleware/auth.js';

const router = express.Router();

// Helper to generate access and refresh tokens
const generateTokens = (user) => {
  const accessToken = jwt.sign(
    { user_id: user.user_id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '8h' } // Expires in 8 hours as requested
  );

  const refreshToken = jwt.sign(
    { user_id: user.user_id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  );

  return { accessToken, refreshToken };
};

// Login Route
router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { username },
      include: { employee: true }
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    if (user.employee && user.employee.status === 'Inactive') {
      return res.status(403).json({ error: 'Your employee profile has been deactivated.' });
    }

    const { accessToken, refreshToken } = generateTokens(user);

    return res.json({
      accessToken,
      refreshToken,
      user: {
        user_id: user.user_id,
        username: user.username,
        role: user.role,
        employee_id: user.employee ? user.employee.employee_id : null,
        name: user.employee ? user.employee.name : null
      }
    });
  } catch (error) {
    console.error('Login Route Error:', error);
    return res.status(500).json({ error: 'Server error during login.' });
  }
});

// Refresh Token Route
router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({ error: 'Refresh token is required.' });
  }

  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    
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

    // Generate new tokens
    const tokens = generateTokens(user);

    return res.json(tokens);
  } catch (error) {
    console.error('Token Refresh Error:', error);
    return res.status(403).json({ error: 'Invalid or expired refresh token.' });
  }
});

// Get Current User Info (Me Route)
router.get('/me', authenticateJWT, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { user_id: req.user.user_id },
      include: { employee: true }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.json({
      user_id: user.user_id,
      username: user.username,
      role: user.role,
      employee: user.employee ? {
        employee_id: user.employee.employee_id,
        name: user.employee.name,
        role: user.employee.role,
        department: user.employee.department,
        email: user.employee.email,
        status: user.employee.status
      } : null
    });
  } catch (error) {
    console.error('Me Route Error:', error);
    return res.status(500).json({ error: 'Server error fetching user profile.' });
  }
});

export default router;
