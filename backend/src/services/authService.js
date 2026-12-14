const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const logger = require('../utils/logger');
const { sendEmail } = require('../utils/email');

class AuthService {
  async register(username, email, password) {
    try {
      // Check if user already exists
      const existingUser = await User.findByEmail(email);
      if (existingUser) {
        throw new Error('User with this email already exists');
      }

      const existingUsername = await User.findByUsername(username);
      if (existingUsername) {
        throw new Error('Username already taken');
      }

      // Hash password
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(password, saltRounds);

      // Create user
      const user = await User.create({
        username,
        email,
        password: hashedPassword
      });

      // Generate tokens
      const tokens = await this.generateTokens(user.id);

      return {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          createdAt: user.createdAt
        },
        ...tokens
      };
    } catch (error) {
      logger.error('Registration service error:', error);
      throw error;
    }
  }

  async login(email, password) {
    try {
      // Find user
      const user = await User.findByEmail(email);
      if (!user) {
        throw new Error('Invalid credentials');
      }

      // Check password
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        throw new Error('Invalid credentials');
      }

      // Update last login
      await User.updateLastLogin(user.id);

      // Generate tokens
      const tokens = await this.generateTokens(user.id);

      return {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          lastLogin: user.lastLogin
        },
        ...tokens
      };
    } catch (error) {
      logger.error('Login service error:', error);
      throw error;
    }
  }

  async generateTokens(userId) {
    try {
      const accessToken = jwt.sign(
        { userId },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
      );

      const refreshToken = uuidv4();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      // Save refresh token
      await RefreshToken.create({
        token: refreshToken,
        userId,
        expiresAt
      });

      return {
        accessToken,
        refreshToken,
        expiresIn: 15 * 60 // 15 minutes in seconds
      };
    } catch (error) {
      logger.error('Token generation error:', error);
      throw error;
    }
  }

  async refreshToken(refreshToken) {
    try {
      // Find refresh token
      const token = await RefreshToken.findByToken(refreshToken);
      if (!token || token.expiresAt < new Date()) {
        throw new Error('Invalid or expired refresh token');
      }

      // Generate new tokens
      const tokens = await this.generateTokens(token.userId);

      // Delete old refresh token
      await RefreshToken.delete(token.id);

      return tokens;
    } catch (error) {
      logger.error('Token refresh service error:', error);
      throw error;
    }
  }

  async logout(refreshToken) {
    try {
      await RefreshToken.deleteByToken(refreshToken);
    } catch (error) {
      logger.error('Logout service error:', error);
      throw error;
    }
  }

  async forgotPassword(email) {
    try {
      const user = await User.findByEmail(email);
      if (!user) {
        // Don't reveal if user exists
        return;
      }

      const resetToken = uuidv4();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await User.setPasswordResetToken(user.id, resetToken, expiresAt);

      // Send email
      await sendEmail({
        to: email,
        subject: 'Password Reset Request',
        template: 'password-reset',
        data: {
          resetToken,
          expiresIn: '1 hour'
        }
      });
    } catch (error) {
      logger.error('Forgot password service error:', error);
      throw error;
    }
  }

  async resetPassword(token, newPassword) {
    try {
      const user = await User.findByPasswordResetToken(token);
      if (!user || user.passwordResetExpires < new Date()) {
        throw new Error('Invalid or expired reset token');
      }

      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

      await User.updatePassword(user.id, hashedPassword);
      await User.clearPasswordResetToken(user.id);
    } catch (error) {
      logger.error('Reset password service error:', error);
      throw error;
    }
  }

  async verifyToken(token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      return decoded.userId;
    } catch (error) {
      throw new Error('Invalid token');
    }
  }
}

module.exports = new AuthService();
