const { query } = require('../database/connection');

const Activity = {
  findById: async (id) => {
    const res = await query('SELECT * FROM activities WHERE id = $1', [id]);
    return res.rows[0];
  },
  findByUserId: async (user_id) => {
    const res = await query('SELECT * FROM activities WHERE user_id = $1 ORDER BY created_at DESC', [user_id]);
    return res.rows;
  },
  create: async ({ user_id, action, resource_type, resource_id, metadata }) => {
    const res = await query(
      `INSERT INTO activities (user_id, action, resource_type, resource_id, metadata, created_at) 
       VALUES ($1, $2, $3, $4, $5, NOW()) RETURNING *`,
      [user_id, action, resource_type, resource_id, metadata || {}]
    );
    return res.rows[0];
  },
  findAll: async () => {
    const res = await query('SELECT * FROM activities ORDER BY created_at DESC');
    return res.rows;
  }
};

module.exports = Activity;
