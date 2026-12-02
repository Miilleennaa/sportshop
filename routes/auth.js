const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');

const router = express.Router();

const RU = /^[А-Яа-яЁё\s-]+$/;
const LAT = /^[A-Za-z0-9-]+$/;
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.get('/register', (req, res) => res.render('register'));
router.get('/login', (req, res) => res.render('login'));

router.post('/register', async (req, res) => {
  const { name, surname, patronymic, login, email, password, password_repeat, rules } = req.body;
  const errors = {};

  if (!name) errors.name = 'Введите имя';
  else if (!RU.test(name)) errors.name = 'Только кириллица, пробел и тире';

  if (!surname) errors.surname = 'Введите фамилию';
  else if (!RU.test(surname)) errors.surname = 'Только кириллица, пробел и тире';

  if (patronymic && !RU.test(patronymic)) errors.patronymic = 'Только кириллица, пробел и тире';

  if (!login) errors.login = 'Введите логин';
  else if (!LAT.test(login)) errors.login = 'Только латиница, цифры и тире';

  if (!email) errors.email = 'Введите email';
  else if (!MAIL.test(email)) errors.email = 'Некорректный email';

  if (!password) errors.password = 'Введите пароль';
  else if (password.length < 6) errors.password = 'Пароль не менее 6 символов';

  if (!password_repeat) errors.password_repeat = 'Повторите пароль';
  else if (password !== password_repeat) errors.password_repeat = 'Пароли не совпадают';

  if (!rules) errors.rules = 'Необходимо согласиться с правилами регистрации';

  if (Object.keys(errors).length) return res.json({ ok: false, errors });

  try {
    const dupLogin = await db.query('SELECT 1 FROM users WHERE login = $1', [login]);
    if (dupLogin.rowCount) errors.login = 'Такой логин уже занят';
    const dupEmail = await db.query('SELECT 1 FROM users WHERE email = $1', [email]);
    if (dupEmail.rowCount) errors.email = 'Такой email уже зарегистрирован';
    if (Object.keys(errors).length) return res.json({ ok: false, errors });

    const hash = await bcrypt.hash(password, 10);
    const r = await db.query(
      `INSERT INTO users(name, surname, patronymic, login, email, password)
       VALUES($1, $2, $3, $4, $5, $6) RETURNING id, name, surname, login, role`,
      [name, surname, patronymic || null, login, email, hash]
    );
    req.session.user = r.rows[0];
    res.json({ ok: true, redirect: '/' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, errors: { common: 'Ошибка сервера' } });
  }
});

router.post('/login', async (req, res) => {
  const { login, password } = req.body;
  const errors = {};
  if (!login) errors.login = 'Введите логин';
  if (!password) errors.password = 'Введите пароль';
  if (Object.keys(errors).length) return res.json({ ok: false, errors });

  try {
    const r = await db.query(
      'SELECT id, name, surname, login, role, password FROM users WHERE login = $1', [login]
    );
    const u = r.rows[0];
    if (!u || !(await bcrypt.compare(password, u.password))) {
      return res.json({ ok: false, errors: { common: 'Неверный логин или пароль' } });
    }
    req.session.user = { id: u.id, name: u.name, surname: u.surname, login: u.login, role: u.role };
    res.json({ ok: true, redirect: u.role === 'admin' ? '/admin/orders' : '/' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, errors: { common: 'Ошибка сервера' } });
  }
});

router.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

module.exports = router;