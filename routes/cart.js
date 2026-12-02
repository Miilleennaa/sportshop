const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const r = await db.query(
    `SELECT ci.product_id, ci.quantity, p.name, p.price, p.quantity AS stock
     FROM cart_items ci JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = $1 ORDER BY p.name`,
    [req.session.user.id]
  );
  res.render('cart', { items: r.rows });
});

router.post('/add', requireAuth, async (req, res) => {
  const uid = req.session.user.id;
  const pid = parseInt(req.body.product_id);

  const p = (await db.query('SELECT quantity FROM products WHERE id = $1', [pid])).rows[0];
  if (!p || p.quantity < 1) return res.json({ ok: false, message: 'Товара нет в наличии' });

  const cur = (await db.query(
    'SELECT quantity FROM cart_items WHERE user_id = $1 AND product_id = $2', [uid, pid]
  )).rows[0];
  if (cur && cur.quantity >= p.quantity) {
    return res.json({ ok: false, message: 'В корзине уже максимальное количество' });
  }

  await db.query(
    `INSERT INTO cart_items(user_id, product_id, quantity) VALUES($1, $2, 1)
     ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = cart_items.quantity + 1`,
    [uid, pid]
  );
  res.json({ ok: true, message: 'Товар добавлен в корзину' });
});

router.post('/change', requireAuth, async (req, res) => {
  const uid = req.session.user.id;
  const pid = parseInt(req.body.product_id);
  const delta = parseInt(req.body.delta);

  const r = (await db.query(
    `SELECT ci.quantity, p.quantity AS stock
     FROM cart_items ci JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = $1 AND ci.product_id = $2`,
    [uid, pid]
  )).rows[0];
  if (!r) return res.json({ ok: false, message: 'Товар не найден в корзине' });

  const q = r.quantity + delta;
  if (q > r.stock) return res.json({ ok: false, message: 'Больше нет в наличии' });

  if (q <= 0) {
    await db.query('DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2', [uid, pid]);
  } else {
    await db.query(
      'UPDATE cart_items SET quantity = $1 WHERE user_id = $2 AND product_id = $3', [q, uid, pid]
    );
  }
  res.json({ ok: true });
});

router.post('/remove', requireAuth, async (req, res) => {
  await db.query(
    'DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2',
    [req.session.user.id, parseInt(req.body.product_id)]
  );
  res.json({ ok: true });
});

router.post('/order', requireAuth, async (req, res) => {
  const uid = req.session.user.id;
  const { password } = req.body;
  if (!password) return res.json({ ok: false, errors: { password: 'Введите пароль' } });

  const client = await db.connect();
  try {
    const u = (await client.query('SELECT password FROM users WHERE id = $1', [uid])).rows[0];
    if (!u || !(await bcrypt.compare(password, u.password))) {
      return res.json({ ok: false, errors: { password: 'Неверный пароль' } });
    }

    await client.query('BEGIN');
    const items = (await client.query(
      `SELECT ci.product_id, ci.quantity, p.name, p.price, p.quantity AS stock
       FROM cart_items ci JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = $1 FOR UPDATE OF p`,
      [uid]
    )).rows;

    if (!items.length) {
      await client.query('ROLLBACK');
      return res.json({ ok: false, errors: { common: 'Корзина пуста' } });
    }
    for (const i of items) {
      if (i.quantity > i.stock) {
        await client.query('ROLLBACK');
        return res.json({
          ok: false,
          errors: { common: 'Товара «' + i.name + '» осталось только ' + i.stock + ' шт.' }
        });
      }
    }

    const o = (await client.query(
      'INSERT INTO orders(user_id) VALUES($1) RETURNING id', [uid]
    )).rows[0];

    for (const i of items) {
      await client.query(
        `INSERT INTO order_items(order_id, product_id, product_name, price, quantity)
         VALUES($1, $2, $3, $4, $5)`,
        [o.id, i.product_id, i.name, i.price, i.quantity]
      );
      await client.query(
        'UPDATE products SET quantity = quantity - $1 WHERE id = $2', [i.quantity, i.product_id]
      );
    }
    await client.query('DELETE FROM cart_items WHERE user_id = $1', [uid]);
    await client.query('COMMIT');

    res.json({ ok: true, redirect: '/profile' });
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error(e);
    res.status(500).json({ ok: false, errors: { common: 'Ошибка сервера' } });
  } finally {
    client.release();
  }
});

module.exports = router;