CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  surname VARCHAR(100) NOT NULL,
  patronymic VARCHAR(100),
  login VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(10) NOT NULL DEFAULT 'user',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL
);

CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  year INT NOT NULL,
  country VARCHAR(100) NOT NULL,
  model VARCHAR(100) NOT NULL,
  quantity INT NOT NULL DEFAULT 0,
  image VARCHAR(255) DEFAULT 'default.jpg',
  category_id INT REFERENCES categories(id),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE cart_items (
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  product_id INT REFERENCES products(id) ON DELETE CASCADE,
  quantity INT NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'new',
  reject_reason TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE order_items (
  id SERIAL PRIMARY KEY,
  order_id INT REFERENCES orders(id) ON DELETE CASCADE,
  product_id INT REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(150) NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  quantity INT NOT NULL
);

INSERT INTO categories(name) VALUES ('Мячи'), ('Тренажёры'), ('Одежда');

INSERT INTO products(name, price, year, country, model, quantity, image, category_id) VALUES
('Футбольный мяч Adidas', 2990, 2024, 'Пакистан', 'Tango 24', 15, 'ball1.jpg', 1),
('Баскетбольный мяч Spalding', 3490, 2023, 'Китай', 'TF-1000', 10, 'ball2.jpg', 1),
('Беговая дорожка Torneo', 45990, 2024, 'Китай', 'Vita T-205', 3, 'treadmill.jpg', 2),
('Гантели наборные 20 кг', 5490, 2022, 'Россия', 'HM-20', 8, 'dumbbell.jpg', 2),
('Футболка Nike Dri-FIT', 2790, 2025, 'Вьетнам', 'DF-Run', 25, 'tshirt.jpg', 3),
('Кроссовки Asics Gel', 8990, 2025, 'Индонезия', 'Gel-Pulse 15', 0, 'shoes.jpg', 3);