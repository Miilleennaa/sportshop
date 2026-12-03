const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const orders = (await db.query(
    'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC, id DESC',
    [req.session.user.id]
  )).rows;

  for (const o of orders) {
    o.items = (await db.query(
      'SELECT * FROM order_items WHERE order_id = $1 ORDER BY id', [o.id]
    )).rows;
  }
  res.render('profile', { orders });
});

router.post('/orders/:id/delete', requireAuth, async (req, res) => {
  const id = parseInt(req.params.id);
  const o = (await db.query(
    `SELECT id FROM orders WHERE id = $1 AND user_id = $2 AND status = 'new'`,
    [id, req.session.user.id]
  )).rows[0];

  if (o) {
    await db.restoreStock(id);
    await db.query('DELETE FROM orders WHERE id = $1', [id]);
  }
  res.redirect('/profile');
});

module.exports = router;