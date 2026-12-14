const { query } = require('../database/connection');

const RefreshToken = {
  create: async ({ token, userId, expiresAt }) => {
    const res = await query(
      `INSERT INTO refresh_tokens (token, user_id, expires_at) VALUES ($1, $2, $3) RETURNING *`,
      [token, userId, expiresAt]
    );
    return res.rows[0];
  },
  findByToken: async (token) => {
    const res = await query('SELECT * FROM refresh_tokens WHERE token = $1', [token]);
    return res.rows[0];
  },
  delete: async (id) => {
    await query('DELETE FROM refresh_tokens WHERE id = $1', [id]);
  },
  deleteByToken: async (token) => {
    await query('DELETE FROM refresh_tokens WHERE token = $1', [token]);
  }
};

module.exports = RefreshToken;