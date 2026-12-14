const { query } = require('../database/connection');

const Backup = {
  findById: async (id) => {
    const res = await query('SELECT * FROM backups WHERE id = $1', [id]);
    return res.rows[0];
  },
  findByUserId: async (user_id) => {
    const res = await query('SELECT * FROM backups WHERE user_id = $1 ORDER BY created_at DESC', [user_id]);
    return res.rows;
  },
  create: async ({ name, user_id, status, backup_path, type }) => {
    const res = await query(
      'INSERT INTO backups (name, user_id, status, backup_path, type, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, NOW(), NOW()) RETURNING *',
      [name, user_id, status || 'in_progress', backup_path, type || 'manual']
    );
    return res.rows[0];
  },
  update: async (id, data) => {
    const fields = [];
    const values = [];
    let idx = 1;
    for (const [key, value] of Object.entries(data)) {
      fields.push(key + ' = $' + idx);
      values.push(value);
      idx++;
    }
    values.push(id);
    const text = 'UPDATE backups SET ' + fields.join(', ') + ', updated_at = NOW() WHERE id = $' + idx + ' RETURNING *';
    const res = await query(text, values);
    return res.rows[0];
  },
  delete: async (id) => {
    const res = await query('DELETE FROM backups WHERE id = $1 RETURNING *', [id]);
    return res.rows[0];
  }
};

module.exports = Backup;