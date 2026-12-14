const { query } = require('../database/connection');

const User = {
  findById: async (id) => {
    const res = await query('SELECT * FROM users WHERE id = $1', [id]);
    return res.rows[0];
  },
  findByUsername: async (username) => {
    const res = await query('SELECT * FROM users WHERE username = $1', [username]);
    return res.rows[0];
  },
  findByEmail: async (email) => {
    const res = await query('SELECT * FROM users WHERE email = $1', [email]);
    return res.rows[0];
  },
  create: async ({ username, email, password, role, storage_quota }) => {
    const res = await query(
      `INSERT INTO users (username, email, password, role, storage_quota)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [username, email, password, role || 'user', storage_quota || 10737418240]
    );
    return res.rows[0];
  },
  update: async (id, data) => {
    const fields = [];
    const values = [];
    let idx = 1;
    for (const [key, value] of Object.entries(data)) {
      fields.push(`${key} = $${idx}`);
      values.push(value);
      idx++;
    }
    values.push(id);
    const text = `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`;
    const res = await query(text, values);
    return res.rows[0];
  },
  delete: async (id) => {
    const res = await query('DELETE FROM users WHERE id = $1 RETURNING *', [id]);
    return res.rows[0];
  },
  findAll: async () => {
    const res = await query('SELECT * FROM users');
    return res.rows;
  },
  updateLastLogin: async (id) => {
    await query('UPDATE users SET last_login = NOW() WHERE id = $1', [id]);
  },
  setPasswordResetToken: async (id, token, expiresAt) => {
    await query('UPDATE users SET password_reset_token = $1, password_reset_expires = $2 WHERE id = $3', [token, expiresAt, id]);
  },
  findByPasswordResetToken: async (token) => {
    const res = await query('SELECT * FROM users WHERE password_reset_token = $1', [token]);
    return res.rows[0];
  },
  updatePassword: async (id, password) => {
    await query('UPDATE users SET password = $1 WHERE id = $2', [password, id]);
  },
  clearPasswordResetToken: async (id) => {
    await query('UPDATE users SET password_reset_token = NULL, password_reset_expires = NULL WHERE id = $1', [id]);
  }
};

module.exports = User;