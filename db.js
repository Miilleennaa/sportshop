const { Pool } = require('pg');

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'sportshop',
  password: '12345',
  port: 5432
});

// возврат товаров на склад при отмене или удалении заказа
pool.restoreStock = (orderId) => pool.query(
  `UPDATE products p SET quantity = p.quantity + oi.quantity
   FROM order_items oi
   WHERE oi.order_id = $1 AND oi.product_id = p.id`,
  [orderId]
);

module.exports = pool;