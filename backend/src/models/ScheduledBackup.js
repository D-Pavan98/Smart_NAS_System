const { query } = require('../database/connection');

const ScheduledBackup = {
  findById: async (id) => {
    const res = await query('SELECT * FROM scheduled_backups WHERE id = $1', [id]);
    return res.rows[0];
  },
  findByUserId: async (user_id) => {
    const res = await query('SELECT * FROM scheduled_backups WHERE user_id = $1', [user_id]);
    return res.rows;
  },
  create: async ({ user_id, schedule_cron, backup_path, is_active, next_run }) => {
    const res = await query(
      `INSERT INTO scheduled_backups (user_id, schedule_cron, backup_path, is_active, next_run, created_at) 
       VALUES ($1, $2, $3, $4, $5, NOW()) RETURNING *`,
      [user_id, schedule_cron, backup_path, is_active !== undefined ? is_active : true, next_run]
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
    const text = `UPDATE scheduled_backups SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`;
    const res = await query(text, values);
    return res.rows[0];
  },
  delete: async (id) => {
    const res = await query('DELETE FROM scheduled_backups WHERE id = $1 RETURNING *', [id]);
    return res.rows[0];
  }
};

module.exports = ScheduledBackup;
