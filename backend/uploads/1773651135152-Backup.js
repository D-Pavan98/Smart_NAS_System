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
  findAll: async () => {
    const res = await query('SELECT * FROM backups ORDER BY created_at DESC');
    return res.rows;
  },
  create: async ({ user_id, backup_name, backup_path, backup_size, status }) => {
    const res = await query(
      `INSERT INTO backups (user_id, backup_name, backup_path, backup_size, status, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW()) RETURNING *`,
      [user_id, backup_name, backup_path, backup_size, status || 'pending']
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
    const text = `UPDATE backups SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`;
    const res = await query(text, values);
    return res.rows[0];
  },
  delete: async (id) => {
    const res = await query('DELETE FROM backups WHERE id = $1 RETURNING *', [id]);
    return res.rows[0];
  }
};

module.exports = Backup;
