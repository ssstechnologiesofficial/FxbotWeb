import mongoose from 'mongoose';
import { BLOCKED_ACCOUNT_MESSAGE } from './auth.js';

export function createLoginHandler({ storage, generateToken }) {
  return async (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const isValidPassword = await storage.verifyPassword(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      if (user.isActive === false) {
        return res.status(401).json({ error: BLOCKED_ACCOUNT_MESSAGE });
      }

      const token = generateToken(user._id);
      const rawUser = typeof user.toObject === 'function' ? user.toObject() : user;
      const { password: _, ...userWithoutPassword } = rawUser;
      const userResponse = {
        ...userWithoutPassword,
        isAdmin: user.role === 'admin'
      };

      res.json({
        success: true,
        token,
        user: userResponse,
        message: 'Login successful'
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Login failed' });
    }
  };
}

export function createUpdateUserStatusHandler({
  storage,
  isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id)
}) {
  return async (req, res) => {
    try {
      const targetUserId = req.params.id;
      const { isActive } = req.body || {};

      if (!targetUserId || !isValidObjectId(targetUserId)) {
        return res.status(400).json({ error: 'Valid user ID is required' });
      }

      if (typeof isActive !== 'boolean') {
        return res.status(400).json({ error: 'isActive boolean value is required' });
      }

      const targetUser = await storage.getUserById(targetUserId);
      if (!targetUser) {
        return res.status(404).json({ error: 'User not found' });
      }

      if (targetUser.role === 'admin' || String(targetUser._id) === String(req.userId)) {
        return res.status(403).json({ error: 'Administrator accounts cannot be blocked or modified' });
      }

      const updatedUser = await storage.updateUser(targetUserId, { isActive });
      if (!updatedUser) {
        return res.status(404).json({ error: 'User not found' });
      }

      const { password: _, ...safeUser } = updatedUser;
      res.json({
        success: true,
        message: isActive ? 'User unblocked successfully' : 'User blocked successfully',
        user: safeUser
      });
    } catch (error) {
      console.error('Admin update user status error:', error);
      res.status(500).json({ error: 'Failed to update user status' });
    }
  };
}
