// Feedback on help pages. Anyone with the module may send it; reading it and
// marking it done needs the "feedback" page on core's Access page.
const express = require('express');
const feedback = require('../lib/feedback');

module.exports = function buildRouter(coreApi) {
  const router = express.Router();
  const { pool, authenticateToken } = coreApi;
  const mayRead = coreApi.requirePage('feedback');

  const handle = fn => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      console.error('help feedback:', err.message);
      res.status(500).json({ error: 'Something went wrong. Try again.' });
    }
  };

  router.post('/feedback', authenticateToken, handle(async (req, res) => {
    const result = await feedback.add(coreApi, req.user, req.body);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(201).json({ success: true });
  }));

  router.get('/feedback', authenticateToken, mayRead, handle(async (req, res) => {
    const [rows, users] = await Promise.all([
      pool.query('SELECT id, module_id, page, kind, message, user_id, created_at, handled_at FROM help_feedback ORDER BY created_at DESC, id DESC LIMIT 1000'),
      coreApi.listUsers()
    ]);
    const names = new Map(users.map(u => [u.id, `${u.first_name || ''} ${u.last_name || ''}`.trim() + ` (${u.username})`]));
    res.json(rows.map(({ user_id: userId, ...row }) => ({ ...row, from: names.get(userId) || 'Former user' })));
  }));

  router.put('/feedback/:id', authenticateToken, mayRead, handle(async (req, res) => {
    const handled = req.body.handled === true;
    const result = await pool.query(
      `UPDATE help_feedback SET handled_at = ${handled ? 'CURRENT_TIMESTAMP' : 'NULL'}, handled_by = ? WHERE id = ?`,
      [handled ? req.user.id : null, Number(req.params.id) || 0]
    );
    if (result.affectedRows !== 1) return res.status(404).json({ error: 'This entry is not there any more.' });
    res.json({ success: true });
  }));

  return router;
};
