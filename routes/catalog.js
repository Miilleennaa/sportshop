const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', async (req, res) => {
  const { category, sort } = req.query;

  const sorts = {
    new: 'p.created_at DESC, p.id DESC',
    year: 'p.year DESC',
    name: 'p.name ASC',
    price: 'p.price ASC'
  };
  const order = sorts[sort] || sorts.new;

  const params = [];
  let where = 'WHERE p.quantity > 0';
  if (category && /^\d+$/.test(category)) {
    params.push(category);
    where += ' AND p.category_id = $' + params.length;
  }

  const products = await db.query(
    `SELECT p.* FROM products p ${where} ORDER BY ${order}`, params
  );
  const categories = await db.query('SELECT * FROM categories ORDER BY name');

  res.render('catalog', {
    products: products.rows,
    categories: categories.rows,
    category: category || '',
    sort: sort || 'new'
  });
});

router.get('/:id', async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(404).send('Товар не найден');

  const r = await db.query(
    `SELECT p.*, c.name AS category
     FROM products p LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.id = $1 AND p.quantity > 0`,
    [req.params.id]
  );
  if (!r.rowCount) return res.status(404).send('Товар не найден или отсутствует в наличии');

  res.render('product', { p: r.rows[0] });
});

module.exports = router;