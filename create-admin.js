const bcrypt = require('bcryptjs');
const db = require('./db');

(async () => {
  const hash = await bcrypt.hash('admin123', 10);
  await db.query(
    `INSERT INTO users(name, surname, login, email, password, role)
     VALUES('Админ', 'Админов', 'admin', 'admin@sportmax.ru', $1, 'admin')
     ON CONFLICT (login) DO NOTHING`,
    [hash]
  );
  console.log('Администратор создан: admin / admin123');
  process.exit();
})();