const { query } = require('../database/connection');

const File = {
  findById: async (id) => {
    const res = await query('SELECT * FROM files WHERE id = $1', [id]);
    return res.rows[0];
  },
  findByUserId: async (user_id) => {
    const res = await query('SELECT * FROM files WHERE user_id = $1', [user_id]);
    return res.rows;
  },
  create: async ({ user_id, filename, original_name, file_path, file_size, mime_type, folder_id, is_shared, importance_score }) => {
    const res = await query(
      `INSERT INTO files (user_id, filename, original_name, file_path, file_size, mime_type, folder_id, is_shared, importance_score, created_at, updated_at) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW()) RETURNING *`,
      [user_id, filename, original_name, file_path, file_size, mime_type, folder_id || null, is_shared || false, importance_score || 0]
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
    const text = `UPDATE files SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${idx} RETURNING *`;
    const res = await query(text, values);
    return res.rows[0];
  },
  delete: async (id) => {
    const res = await query('DELETE FROM files WHERE id = $1 RETURNING *', [id]);
    return res.rows[0];
  },
  findAll: async () => {
    const res = await query('SELECT * FROM files');
    return res.rows;
  }
};

module.exports = File;
