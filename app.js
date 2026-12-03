const express = require('express');
const session = require('express-session');
const path = require('path');

const app = express();

app.set('view engine', 'ejs');
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(session({
  secret: 'sportshop-secret',
  resave: false,
  saveUninitialized: false
}));

app.locals.statusText = {
  new: 'Новый',
  confirmed: 'Подтверждён',
  cancelled: 'Отменён'
};

app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

app.get('/', (req, res) => res.render('index'));
app.get('/contacts', (req, res) => res.render('contacts'));

app.use('/', require('./routes/auth'));
app.use('/catalog', require('./routes/catalog'));
app.use('/cart', require('./routes/cart'));
app.use('/profile', require('./routes/profile'));
app.use('/admin', require('./routes/admin'));

app.listen(3000, () => console.log('Сайт: http://localhost:3000'));