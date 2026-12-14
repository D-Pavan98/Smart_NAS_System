const { query } = require('../database/connection');

const Folder = {
  findById: async (id) => {
    const res = await query('SELECT * FROM folders WHERE id = $1', [id]);
    return res.rows[0];
  },
  findByUserId: async (user_id) => {
    const res = await query('SELECT * FROM folders WHERE user_id = $1', [user_id]);
    return res.rows;
  },
  create: async ({ user_id, name, parent_id }) => {
    const res = await query(
      `INSERT INTO folders (user_id, name, parent_id, created_at, updated_at) 
       VALUES ($1, $2, $3, NOW(), NOW()) RETURNING *`,
      [user_id, name, parent_id || null]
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
    const text = `UPDATE folders SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${idx} RETURNING *`;
    const res = await query(text, values);
    return res.rows[0];
  },
  delete: async (id) => {
    const res = await query('DELETE FROM folders WHERE id = $1 RETURNING *', [id]);
    return res.rows[0];
  }
};

module.exports = Folder;
