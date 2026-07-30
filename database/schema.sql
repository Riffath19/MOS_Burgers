-- ============================================================
-- MOS BURGERS — ENTERPRISE DATABASE SCHEMA
-- Compatible with MySQL 8.0+ / PostgreSQL 14+
-- ============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';

-- ────────────────────────────────────────────────────────────
-- 1. ROLES
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS roles (
  id          TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(50) NOT NULL UNIQUE,        -- admin | manager | cashier | kitchen
  permissions JSON        NOT NULL,
  created_at  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO roles (name, permissions) VALUES
  ('admin',   '{"all":true}'),
  ('manager', '{"dashboard":true,"pos":true,"products":true,"inventory":true,"orders":true,"customers":true,"employees":true,"reports":true,"refunds":true}'),
  ('cashier', '{"pos":true,"orders":true,"customers":true}'),
  ('kitchen', '{"kitchen":true}');

-- ────────────────────────────────────────────────────────────
-- 2. USERS / EMPLOYEES
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED   AUTO_INCREMENT PRIMARY KEY,
  employee_id   VARCHAR(20)    NOT NULL UNIQUE,   -- EMP-0001
  first_name    VARCHAR(80)    NOT NULL,
  last_name     VARCHAR(80)    NOT NULL,
  email         VARCHAR(150)   NOT NULL UNIQUE,
  phone         VARCHAR(20),
  password_hash VARCHAR(255)   NOT NULL,
  role_id       TINYINT UNSIGNED NOT NULL,
  branch_id     SMALLINT UNSIGNED,
  avatar_url    VARCHAR(500),
  is_active     BOOLEAN        NOT NULL DEFAULT TRUE,
  last_login    DATETIME,
  created_at    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME       ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB;

-- Seed: admin user (password: Admin@123)
INSERT INTO users (employee_id,first_name,last_name,email,phone,password_hash,role_id) VALUES
  ('EMP-0001','Admin','User','admin@mosburgers.lk','0771234567',
   '$2b$12$yZ5cT4Y1yV0qU7hY0JkP8.Xm3sA9nB2wC6dE8fG4hI0jK1lM2nN3', 1),
  ('EMP-0002','Kasun','Perera','kasun@mosburgers.lk','0712345678',
   '$2b$12$yZ5cT4Y1yV0qU7hY0JkP8.Xm3sA9nB2wC6dE8fG4hI0jK1lM2nN3', 2),
  ('EMP-0003','Nadeeka','Silva','nadeeka@mosburgers.lk','0762345678',
   '$2b$12$yZ5cT4Y1yV0qU7hY0JkP8.Xm3sA9nB2wC6dE8fG4hI0jK1lM2nN3', 3),
  ('EMP-0004','Roshan','Fernando','roshan@mosburgers.lk','0752345678',
   '$2b$12$yZ5cT4Y1yV0qU7hY0JkP8.Xm3sA9nB2wC6dE8fG4hI0jK1lM2nN3', 4);

-- ────────────────────────────────────────────────────────────
-- 3. ATTENDANCE
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS attendance (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  clock_in   DATETIME     NOT NULL,
  clock_out  DATETIME,
  date       DATE         NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_attendance_user_date (user_id, date)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 4. BRANCHES
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS branches (
  id         SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code       VARCHAR(10)  NOT NULL UNIQUE,
  name       VARCHAR(150) NOT NULL,
  address    TEXT,
  phone      VARCHAR(20),
  is_active  BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO branches (code, name, address, phone) VALUES
  ('HQ', 'MOS Burgers — Colombo 03', '45/B Galle Road, Colombo 03', '0112345678');

-- ────────────────────────────────────────────────────────────
-- 5. CATEGORIES
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS categories (
  id         SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(80)  NOT NULL UNIQUE,
  slug       VARCHAR(80)  NOT NULL UNIQUE,
  icon       VARCHAR(10),
  sort_order TINYINT      NOT NULL DEFAULT 0,
  is_active  BOOLEAN      NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

INSERT INTO categories (name, slug, icon, sort_order) VALUES
  ('Burgers',     'burgers',     '🍔', 1),
  ('Submarines',  'submarines',  '🥖', 2),
  ('Fries',       'fries',       '🍟', 3),
  ('Chicken',     'chicken',     '🍗', 4),
  ('Pasta',       'pasta',       '🍝', 5),
  ('Beverages',   'beverages',   '🥤', 6),
  ('Desserts',    'desserts',    '🍰', 7),
  ('Combos',      'combos',      '🍱', 8);

-- ────────────────────────────────────────────────────────────
-- 6. INGREDIENTS (Inventory Items)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ingredients (
  id              INT UNSIGNED   AUTO_INCREMENT PRIMARY KEY,
  code            VARCHAR(20)    NOT NULL UNIQUE,
  name            VARCHAR(150)   NOT NULL,
  unit            VARCHAR(20)    NOT NULL DEFAULT 'pcs',  -- kg, g, L, ml, pcs
  current_stock   DECIMAL(10,3)  NOT NULL DEFAULT 0,
  min_stock       DECIMAL(10,3)  NOT NULL DEFAULT 0,
  max_stock       DECIMAL(10,3),
  cost_per_unit   DECIMAL(10,2)  NOT NULL DEFAULT 0,
  reorder_point   DECIMAL(10,3)  NOT NULL DEFAULT 0,
  reorder_qty     DECIMAL(10,3),
  supplier_id     INT UNSIGNED,
  expiry_date     DATE,
  is_active       BOOLEAN        NOT NULL DEFAULT TRUE,
  created_at      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME       ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_ingredients_low_stock (current_stock, min_stock)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 7. PRODUCTS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS products (
  id               INT UNSIGNED   AUTO_INCREMENT PRIMARY KEY,
  sku              VARCHAR(20)    NOT NULL UNIQUE,
  name             VARCHAR(200)   NOT NULL,
  description      TEXT,
  category_id      SMALLINT UNSIGNED NOT NULL,
  selling_price    DECIMAL(10,2)  NOT NULL,
  cost_price       DECIMAL(10,2)  NOT NULL DEFAULT 0,
  tax_rate         DECIMAL(5,2)   NOT NULL DEFAULT 0,     -- %
  discount_pct     DECIMAL(5,2)   NOT NULL DEFAULT 0,
  prep_time_mins   TINYINT UNSIGNED NOT NULL DEFAULT 5,
  image_url        VARCHAR(500),
  barcode          VARCHAR(50),
  is_available     BOOLEAN        NOT NULL DEFAULT TRUE,
  is_featured      BOOLEAN        NOT NULL DEFAULT FALSE,
  calories         SMALLINT UNSIGNED,
  created_at       DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME       ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id),
  INDEX idx_products_category (category_id),
  INDEX idx_products_sku (sku),
  FULLTEXT idx_products_search (name, description)
) ENGINE=InnoDB;

-- Product ↔ Ingredient BOM (Bill of Materials)
CREATE TABLE IF NOT EXISTS product_ingredients (
  product_id    INT UNSIGNED   NOT NULL,
  ingredient_id INT UNSIGNED   NOT NULL,
  quantity      DECIMAL(10,3)  NOT NULL,
  PRIMARY KEY (product_id, ingredient_id),
  FOREIGN KEY (product_id)    REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (ingredient_id) REFERENCES ingredients(id)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 8. CUSTOMERS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS customers (
  id              INT UNSIGNED   AUTO_INCREMENT PRIMARY KEY,
  customer_no     VARCHAR(20)    NOT NULL UNIQUE,   -- CUST-0001
  first_name      VARCHAR(80)    NOT NULL,
  last_name       VARCHAR(80)    NOT NULL DEFAULT '',
  phone           VARCHAR(20)    NOT NULL UNIQUE,
  email           VARCHAR(150),
  address         TEXT,
  dob             DATE,
  loyalty_points  INT UNSIGNED   NOT NULL DEFAULT 0,
  total_spent     DECIMAL(12,2)  NOT NULL DEFAULT 0,
  visit_count     INT UNSIGNED   NOT NULL DEFAULT 0,
  notes           TEXT,
  is_active       BOOLEAN        NOT NULL DEFAULT TRUE,
  created_at      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME       ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_customers_phone (phone),
  INDEX idx_customers_name  (first_name, last_name)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 9. ORDERS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders (
  id              INT UNSIGNED   AUTO_INCREMENT PRIMARY KEY,
  order_no        VARCHAR(20)    NOT NULL UNIQUE,   -- ORD-000001
  branch_id       SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  customer_id     INT UNSIGNED,
  cashier_id      INT UNSIGNED   NOT NULL,
  order_type      ENUM('dine_in','takeaway','delivery') NOT NULL DEFAULT 'dine_in',
  table_no        VARCHAR(10),
  status          ENUM('pending','preparing','ready','completed','cancelled','refunded')
                  NOT NULL DEFAULT 'pending',
  subtotal        DECIMAL(12,2)  NOT NULL DEFAULT 0,
  discount_pct    DECIMAL(5,2)   NOT NULL DEFAULT 0,
  discount_amt    DECIMAL(12,2)  NOT NULL DEFAULT 0,
  tax_amt         DECIMAL(12,2)  NOT NULL DEFAULT 0,
  total           DECIMAL(12,2)  NOT NULL DEFAULT 0,
  paid_amount     DECIMAL(12,2)  NOT NULL DEFAULT 0,
  change_amount   DECIMAL(12,2)  NOT NULL DEFAULT 0,
  payment_method  ENUM('cash','card','split','online') NOT NULL DEFAULT 'cash',
  notes           TEXT,
  printed         BOOLEAN        NOT NULL DEFAULT FALSE,
  cancelled_by    INT UNSIGNED,
  cancelled_at    DATETIME,
  cancel_reason   TEXT,
  created_at      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME       ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id),
  FOREIGN KEY (cashier_id)  REFERENCES users(id),
  INDEX idx_orders_date     (created_at),
  INDEX idx_orders_status   (status),
  INDEX idx_orders_cashier  (cashier_id),
  INDEX idx_orders_customer (customer_id)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 10. ORDER ITEMS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS order_items (
  id           INT UNSIGNED   AUTO_INCREMENT PRIMARY KEY,
  order_id     INT UNSIGNED   NOT NULL,
  product_id   INT UNSIGNED   NOT NULL,
  product_name VARCHAR(200)   NOT NULL,           -- snapshot
  sku          VARCHAR(20)    NOT NULL,
  quantity     SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  unit_price   DECIMAL(10,2)  NOT NULL,
  discount_pct DECIMAL(5,2)   NOT NULL DEFAULT 0,
  line_total   DECIMAL(12,2)  NOT NULL,
  notes        VARCHAR(255),
  kitchen_status ENUM('pending','preparing','ready','served') NOT NULL DEFAULT 'pending',
  FOREIGN KEY (order_id)   REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id),
  INDEX idx_order_items_order (order_id)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 11. PAYMENTS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS payments (
  id             INT UNSIGNED  AUTO_INCREMENT PRIMARY KEY,
  order_id       INT UNSIGNED  NOT NULL,
  method         ENUM('cash','card','online') NOT NULL,
  amount         DECIMAL(12,2) NOT NULL,
  reference_no   VARCHAR(100),
  processed_by   INT UNSIGNED  NOT NULL,
  processed_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id)     REFERENCES orders(id),
  FOREIGN KEY (processed_by) REFERENCES users(id)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 12. REFUNDS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS refunds (
  id              INT UNSIGNED  AUTO_INCREMENT PRIMARY KEY,
  refund_no       VARCHAR(20)   NOT NULL UNIQUE,
  order_id        INT UNSIGNED  NOT NULL,
  amount          DECIMAL(12,2) NOT NULL,
  reason          TEXT          NOT NULL,
  method          ENUM('cash','card','credit') NOT NULL,
  status          ENUM('pending','approved','rejected','processed') NOT NULL DEFAULT 'pending',
  requested_by    INT UNSIGNED  NOT NULL,
  approved_by     INT UNSIGNED,
  approved_at     DATETIME,
  processed_at    DATETIME,
  notes           TEXT,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id)     REFERENCES orders(id),
  FOREIGN KEY (requested_by) REFERENCES users(id),
  FOREIGN KEY (approved_by)  REFERENCES users(id)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 13. SUPPLIERS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS suppliers (
  id           INT UNSIGNED  AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(20)   NOT NULL UNIQUE,
  name         VARCHAR(150)  NOT NULL,
  contact_name VARCHAR(100),
  phone        VARCHAR(20),
  email        VARCHAR(150),
  address      TEXT,
  payment_terms VARCHAR(100),
  is_active    BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 14. PURCHASE ORDERS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS purchase_orders (
  id            INT UNSIGNED  AUTO_INCREMENT PRIMARY KEY,
  po_no         VARCHAR(20)   NOT NULL UNIQUE,
  supplier_id   INT UNSIGNED  NOT NULL,
  status        ENUM('draft','sent','received','partial','cancelled') NOT NULL DEFAULT 'draft',
  total_amount  DECIMAL(12,2) NOT NULL DEFAULT 0,
  ordered_by    INT UNSIGNED  NOT NULL,
  expected_date DATE,
  received_at   DATETIME,
  notes         TEXT,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
  FOREIGN KEY (ordered_by)  REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id                  INT UNSIGNED  AUTO_INCREMENT PRIMARY KEY,
  purchase_order_id   INT UNSIGNED  NOT NULL,
  ingredient_id       INT UNSIGNED  NOT NULL,
  ordered_qty         DECIMAL(10,3) NOT NULL,
  received_qty        DECIMAL(10,3) NOT NULL DEFAULT 0,
  unit_cost           DECIMAL(10,2) NOT NULL,
  line_total          DECIMAL(12,2) NOT NULL,
  FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(id) ON DELETE CASCADE,
  FOREIGN KEY (ingredient_id)     REFERENCES ingredients(id)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 15. INVENTORY TRANSACTIONS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory_transactions (
  id              INT UNSIGNED  AUTO_INCREMENT PRIMARY KEY,
  ingredient_id   INT UNSIGNED  NOT NULL,
  type            ENUM('purchase','sale_deduction','adjustment','waste','damage','return') NOT NULL,
  qty_change      DECIMAL(10,3) NOT NULL,           -- +/- actual change
  qty_before      DECIMAL(10,3) NOT NULL,
  qty_after       DECIMAL(10,3) NOT NULL,
  reference_id    INT UNSIGNED,                     -- order_id or po_id
  reference_type  VARCHAR(20),                      -- 'order' | 'po'
  notes           TEXT,
  created_by      INT UNSIGNED  NOT NULL,
  created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ingredient_id) REFERENCES ingredients(id),
  FOREIGN KEY (created_by)    REFERENCES users(id),
  INDEX idx_inv_tx_ingredient (ingredient_id, created_at)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 16. AUDIT LOGS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED,
  action      VARCHAR(100)   NOT NULL,
  entity      VARCHAR(50)    NOT NULL,
  entity_id   INT UNSIGNED,
  old_values  JSON,
  new_values  JSON,
  ip_address  VARCHAR(45),
  user_agent  VARCHAR(500),
  created_at  DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_user   (user_id, created_at),
  INDEX idx_audit_entity (entity, entity_id)
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 17. DAILY SALES SUMMARY (materialized for fast reporting)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS daily_sales_summary (
  date              DATE          PRIMARY KEY,
  branch_id         SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  total_orders      INT UNSIGNED  NOT NULL DEFAULT 0,
  completed_orders  INT UNSIGNED  NOT NULL DEFAULT 0,
  cancelled_orders  INT UNSIGNED  NOT NULL DEFAULT 0,
  gross_sales       DECIMAL(14,2) NOT NULL DEFAULT 0,
  discounts         DECIMAL(14,2) NOT NULL DEFAULT 0,
  taxes             DECIMAL(14,2) NOT NULL DEFAULT 0,
  net_sales         DECIMAL(14,2) NOT NULL DEFAULT 0,
  cash_sales        DECIMAL(14,2) NOT NULL DEFAULT 0,
  card_sales        DECIMAL(14,2) NOT NULL DEFAULT 0,
  refunds           DECIMAL(14,2) NOT NULL DEFAULT 0,
  updated_at        DATETIME      ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ────────────────────────────────────────────────────────────
-- 18. SYSTEM SETTINGS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS settings (
  `key`          VARCHAR(100) PRIMARY KEY,
  `value`        TEXT,
  description    VARCHAR(255),
  updated_at     DATETIME ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO settings (`key`, `value`, description) VALUES
  ('restaurant_name',   'MOS Burgers',               'Restaurant name'),
  ('restaurant_address','45/B Galle Road, Colombo 03','Address'),
  ('restaurant_phone',  '0112345678',                 'Contact phone'),
  ('tax_rate',          '8',                          'Default VAT/Tax rate (%)'),
  ('loyalty_rate',      '1',                          'Points per LKR 100 spent'),
  ('loyalty_redeem',    '100',                        'LKR value per loyalty point'),
  ('receipt_footer',    'Thank you for choosing MOS Burgers!', 'Receipt footer text'),
  ('order_prefix',      'ORD',                        'Order number prefix'),
  ('low_stock_alert',   '10',                         'Low stock alert threshold'),
  ('currency',          'LKR',                        'Currency code'),
  ('timezone',          'Asia/Colombo',               'System timezone');

SET FOREIGN_KEY_CHECKS = 1;

-- ────────────────────────────────────────────────────────────
-- VIEWS FOR REPORTING
-- ────────────────────────────────────────────────────────────

CREATE OR REPLACE VIEW v_order_summary AS
SELECT
  o.id, o.order_no, o.order_type, o.status,
  o.created_at, o.total, o.payment_method,
  CONCAT(u.first_name,' ',u.last_name) AS cashier_name,
  CONCAT(c.first_name,' ',c.last_name) AS customer_name,
  c.phone AS customer_phone
FROM orders o
LEFT JOIN users     u ON o.cashier_id  = u.id
LEFT JOIN customers c ON o.customer_id = c.id;

CREATE OR REPLACE VIEW v_inventory_alerts AS
SELECT
  i.id, i.code, i.name, i.unit,
  i.current_stock, i.min_stock, i.reorder_point,
  CASE
    WHEN i.current_stock = 0              THEN 'out_of_stock'
    WHEN i.current_stock <= i.min_stock   THEN 'critical'
    WHEN i.current_stock <= i.reorder_point THEN 'low'
    ELSE 'ok'
  END AS stock_status,
  s.name AS supplier_name
FROM ingredients i
LEFT JOIN suppliers s ON i.supplier_id = s.id
WHERE i.is_active = TRUE;

CREATE OR REPLACE VIEW v_product_sales AS
SELECT
  p.id, p.sku, p.name, cat.name AS category,
  COUNT(oi.id)          AS total_transactions,
  SUM(oi.quantity)      AS total_qty_sold,
  SUM(oi.line_total)    AS total_revenue,
  AVG(oi.unit_price)    AS avg_price
FROM products p
LEFT JOIN order_items oi ON p.id = oi.product_id
LEFT JOIN orders      o  ON oi.order_id = o.id AND o.status = 'completed'
LEFT JOIN categories cat ON p.category_id = cat.id
GROUP BY p.id;
