const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../database/connection');
const logger  = require('../utils/logger');

// ── Helpers ──────────────────────────────────────────────────────────

function signAccess(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '15m' });
}

async function createRefreshToken(userId) {
  const token     = uuidv4();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  await query(
    `INSERT INTO refresh_tokens (token, user_id, expires_at)
     VALUES ($1, $2, $3)`,
    [token, userId, expiresAt]
  );
  return token;
}

// ── Controller ────────────────────────────────────────────────────────

class AuthController {

  // POST /api/auth/register
  async register(req, res, next) {
    try {
      const { username, email, password } = req.body;

      if (!username || !email || !password) {
        return res.status(400).json({
          success: false,
          message: 'username, email and password are required'
        });
      }

      // Check duplicates
      const dupEmail = await query('SELECT id FROM users WHERE email = $1', [email]);
      if (dupEmail.rows.length) {
        return res.status(409).json({ success: false, message: 'Email already in use' });
      }

      const dupUser = await query('SELECT id FROM users WHERE username = $1', [username]);
      if (dupUser.rows.length) {
        return res.status(409).json({ success: false, message: 'Username already taken' });
      }

      // Hash & insert
      const hashedPassword = await bcrypt.hash(password, 12);
      const result = await query(
        `INSERT INTO users (username, email, password, role, storage_quota, created_at, updated_at)
         VALUES ($1, $2, $3, 'user', 10737418240, NOW(), NOW())
         RETURNING id, username, email, role`,
        [username, email, hashedPassword]
      );
      const user = result.rows[0];

      const accessToken  = signAccess(user.id);
      const refreshToken = await createRefreshToken(user.id);

      logger.info(`User registered: ${user.email}`);
      return res.status(201).json({
        success: true,
        accessToken,
        refreshToken,
        user: { id: user.id, username: user.username, email: user.email, role: user.role }
      });
    } catch (error) {
      logger.error('Registration error:', error);
      next(error);
    }
  }

  // POST /api/auth/login
  async login(req, res, next) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ success: false, message: 'email and password are required' });
      }

      const result = await query(
        'SELECT id, username, email, password, role FROM users WHERE email = $1',
        [email]
      );
      const user = result.rows[0];

      if (!user) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }

      const valid = await bcrypt.compare(password, user.password);
      if (!valid) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }

      // Update last_login
      await query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

      const accessToken  = signAccess(user.id);
      const refreshToken = await createRefreshToken(user.id);

      logger.info(`User logged in: ${user.email}`);
      return res.json({
        success: true,
        accessToken,
        refreshToken,
        user: { id: user.id, username: user.username, email: user.email, role: user.role }
      });
    } catch (error) {
      logger.error('Login error:', error);
      next(error);
    }
  }

  // POST /api/auth/refresh-token
  async refreshToken(req, res, next) {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) {
        return res.status(400).json({ success: false, message: 'refreshToken required' });
      }

      const result = await query(
        'SELECT * FROM refresh_tokens WHERE token = $1 AND expires_at > NOW()',
        [refreshToken]
      );
      const tokenRow = result.rows[0];
      if (!tokenRow) {
        return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
      }

      // Rotate: delete old, issue new
      await query('DELETE FROM refresh_tokens WHERE id = $1', [tokenRow.id]);
      const newAccessToken  = signAccess(tokenRow.user_id);
      const newRefreshToken = await createRefreshToken(tokenRow.user_id);

      return res.json({
        success: true,
        accessToken: newAccessToken,
        refreshToken: newRefreshToken
      });
    } catch (error) {
      logger.error('Token refresh error:', error);
      next(error);
    }
  }

  // POST /api/auth/logout
  async logout(req, res, next) {
    try {
      const { refreshToken } = req.body;
      if (refreshToken) {
        await query('DELETE FROM refresh_tokens WHERE token = $1', [refreshToken]);
      }
      return res.json({ success: true, message: 'Logged out successfully' });
    } catch (error) {
      logger.error('Logout error:', error);
      next(error);
    }
  }
}

module.exports = new AuthController();
