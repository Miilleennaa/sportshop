const express = require('express');
const path = require('path');
const multer = require('multer');
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, '../public/img/products'),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
  })
});

router.use(requireAdmin);

router.get('/', (req, res) => res.redirect('/admin/orders'));


function validateProduct(b) {
  const nowYear = new Date().getFullYear();
  const year = Number(b.year);
  const price = Number(b.price);
  const qty = Number(b.quantity);

  if (!b.name || !b.name.trim()) return 'Введите название товара';
  if (!b.category_id) return 'Выберите категорию';
  if (b.price === '' || !(price >= 0)) return 'Цена должна быть числом не меньше 0';
  if (b.year === '' || !Number.isInteger(year) || year < 1900) return 'Введите корректный год выпуска';
  if (year > nowYear) return 'Год выпуска не может быть больше ' + nowYear;
  if (!b.country || !b.country.trim()) return 'Введите страну-производителя';
  if (!b.model || !b.model.trim()) return 'Введите модель';
  if (b.quantity === '' || !Number.isInteger(qty) || qty < 0) return 'Количество должно быть целым числом не меньше 0';
  return '';
}


router.get('/orders', async (req, res) => {
  const status = ['new', 'confirmed', 'cancelled'].includes(req.query.status) ? req.query.status : '';
  const params = [];
  let where = '';
  if (status) {
    params.push(status);
    where = 'WHERE o.status = $1';
  }

  const r = await db.query(
    `SELECT o.id, o.status, o.reject_reason, o.created_at,
            u.surname, u.name, u.patronymic,
            COALESCE(SUM(oi.quantity), 0) AS total_qty
     FROM orders o
     JOIN users u ON u.id = o.user_id
     LEFT JOIN order_items oi ON oi.order_id = o.id
     ${where}
     GROUP BY o.id, u.id
     ORDER BY o.created_at DESC, o.id DESC`,
    params
  );
  res.render('admin/orders', {
    orders: r.rows,
    status,
    error: req.query.error || '',
    errorOrder: req.query.order || ''
  });
});

router.post('/orders/:id/confirm', async (req, res) => {
  const id = parseInt(req.params.id);
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const o = (await client.query(
      `SELECT id FROM orders WHERE id = $1 AND status = 'new' FOR UPDATE`, [id]
    )).rows[0];
    if (!o) {
      await client.query('ROLLBACK');
      return res.redirect('/admin/orders');
    }

    const items = (await client.query(
      'SELECT product_id, quantity FROM order_items WHERE order_id = $1', [id]
    )).rows;

    for (const i of items) {
      const p = i.product_id
        ? (await client.query('SELECT quantity FROM products WHERE id = $1 FOR UPDATE', [i.product_id])).rows[0]
        : null;
      if (!p || p.quantity < i.quantity) {
        await client.query('ROLLBACK');
        return res.redirect('/admin/orders?error=stock&order=' + id);
      }
    }

    for (const i of items) {
      await client.query(
        'UPDATE products SET quantity = quantity - $1 WHERE id = $2', [i.quantity, i.product_id]
      );
    }
    await client.query(`UPDATE orders SET status = 'confirmed' WHERE id = $1`, [id]);
    await client.query('COMMIT');
    res.redirect('/admin/orders');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error(e);
    res.status(500).send('Ошибка сервера');
  } finally {
    client.release();
  }
});

router.post('/orders/:id/cancel', async (req, res) => {
  const reason = (req.body.reason || '').trim();
  if (!reason) return res.json({ ok: false, errors: { reason: 'Укажите причину отказа' } });

  await db.query(
    `UPDATE orders SET status = 'cancelled', reject_reason = $2
     WHERE id = $1 AND status = 'new'`,
    [parseInt(req.params.id), reason]
  );
  res.json({ ok: true, redirect: '/admin/orders' });
});


router.get('/products', async (req, res) => {
  const r = await db.query(
    `SELECT p.*, c.name AS category
     FROM products p LEFT JOIN categories c ON c.id = p.category_id
     ORDER BY p.id DESC`
  );
  res.render('admin/products', { products: r.rows });
});

router.get('/products/new', async (req, res) => {
  const categories = (await db.query('SELECT * FROM categories ORDER BY name')).rows;
  res.render('admin/product-form', { product: null, categories, error: '', editId: null });
});

router.post('/products', upload.single('image'), async (req, res) => {
  const error = validateProduct(req.body);
  if (error) {
    const categories = (await db.query('SELECT * FROM categories ORDER BY name')).rows;
    return res.render('admin/product-form', { product: req.body, categories, error, editId: null });
  }

  const { name, category_id, price, year, country, model, quantity } = req.body;
  await db.query(
    `INSERT INTO products(name, category_id, price, year, country, model, quantity, image)
     VALUES($1, $2, $3, $4, $5, $6, $7, $8)`,
    [name.trim(), category_id, price, year, country.trim(), model.trim(), quantity,
     req.file ? req.file.filename : 'default.jpg']
  );
  res.redirect('/admin/products');
});

router.get('/products/:id/edit', async (req, res) => {
  const product = (await db.query('SELECT * FROM products WHERE id = $1', [parseInt(req.params.id)])).rows[0];
  if (!product) return res.status(404).send('Товар не найден');
  const categories = (await db.query('SELECT * FROM categories ORDER BY name')).rows;
  res.render('admin/product-form', { product, categories, error: '', editId: product.id });
});

router.post('/products/:id', upload.single('image'), async (req, res) => {
  const id = parseInt(req.params.id);
  const error = validateProduct(req.body);
  if (error) {
    const categories = (await db.query('SELECT * FROM categories ORDER BY name')).rows;
    return res.render('admin/product-form', { product: req.body, categories, error, editId: id });
  }

  const { name, category_id, price, year, country, model, quantity } = req.body;
  await db.query(
    `UPDATE products
     SET name = $1, category_id = $2, price = $3, year = $4, country = $5,
         model = $6, quantity = $7, image = COALESCE($8, image)
     WHERE id = $9`,
    [name.trim(), category_id, price, year, country.trim(), model.trim(), quantity,
     req.file ? req.file.filename : null, id]
  );
  res.redirect('/admin/products');
});

router.post('/products/:id/delete', async (req, res) => {
  await db.query('DELETE FROM products WHERE id = $1', [parseInt(req.params.id)]);
  res.redirect('/admin/products');
});


router.get('/categories', async (req, res) => {
  const categories = (await db.query('SELECT * FROM categories ORDER BY name')).rows;
  res.render('admin/categories', { categories, error: req.query.error || '' });
});

router.post('/categories', async (req, res) => {
  const name = (req.body.name || '').trim();
  if (!name) return res.redirect('/admin/categories?error=empty');
  try {
    await db.query('INSERT INTO categories(name) VALUES($1)', [name]);
    res.redirect('/admin/categories');
  } catch (e) {
    res.redirect('/admin/categories?error=duplicate');
  }
});

router.post('/categories/:id/delete', async (req, res) => {
  try {
    await db.query('DELETE FROM categories WHERE id = $1', [parseInt(req.params.id)]);
    res.redirect('/admin/categories');
  } catch (e) {
    res.redirect('/admin/categories?error=used');
  }
});

module.exports = router;