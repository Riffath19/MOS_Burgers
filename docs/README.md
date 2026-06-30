# 🍔 MOS Burgers — Enterprise POS & Management System v2.0

A fully commercial-grade, production-ready Restaurant POS and Management System built with React, Node.js, Express, and MySQL.

---

## 📋 Table of Contents
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Quick Setup](#quick-setup)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [User Roles & Permissions](#user-roles--permissions)
- [Database Schema](#database-schema)
- [Deployment Guide](#deployment-guide)

---

## ✨ Features

| Module | Description |
|--------|-------------|
| 🔐 Authentication | JWT login, role-based access, bcrypt password hashing |
| 📊 Dashboard | Real-time KPIs, hourly/weekly charts, top products, alerts |
| 🛒 POS System | Fast cashier workflow, cart, discounts, tax, receipt PDF |
| 📋 Orders | Full order lifecycle, status tracking, order detail view |
| 🍔 Products | CRUD, image upload, BOM ingredients, availability toggle |
| 🏪 Inventory | Stock tracking, auto-deduction on sale, alerts, purchase orders |
| 👥 Customers | Profiles, loyalty points, purchase history, redemption |
| 👤 Employees | Staff accounts, roles, sales performance tracking |
| 👨‍🍳 Kitchen | Live KDS with Socket.IO, order queue, status flow |
| 📈 Reports | Daily/weekly/monthly sales, profit, CSV export |
| ↩️ Refunds | Request, manager approval, refund history |
| ⚙️ Settings | Restaurant config, tax rate, loyalty, receipt footer |

---

## 🛠 Tech Stack

**Frontend:**
- React 18 + React Router 6
- Tailwind CSS (custom design system)
- React Query (server state management)
- Chart.js + react-chartjs-2 (analytics)
- Socket.IO client (real-time kitchen)
- jsPDF (receipt generation)
- Axios (HTTP client)

**Backend:**
- Node.js 18+ + Express 4
- MySQL 8.0 (mysql2/promise with connection pooling)
- JWT authentication (jsonwebtoken)
- bcryptjs (password hashing)
- Socket.IO (real-time events)
- Multer (image uploads)
- Winston (structured logging)
- node-cron (scheduled jobs)
- Helmet + CORS + Rate limiting

---

## ⚙️ Prerequisites

- Node.js >= 18.0.0
- MySQL 8.0+ (or MariaDB 10.6+)
- npm >= 9.0.0

---

## 🚀 Quick Setup

### 1. Clone / Extract the project
```bash
cd mos-enterprise
```

### 2. Setup Backend
```bash
cd backend

# Install dependencies
npm install

# Copy and configure environment
cp .env.example .env
# → Edit .env with your MySQL credentials and JWT secrets

# Create database and run migrations
npm run migrate

# Seed demo data (menu items, customers, employees)
npm run seed

# Start backend
npm run dev      # development (with nodemon)
npm start        # production
```

### 3. Setup Frontend
```bash
cd ../frontend

# Install dependencies
npm install

# Start development server
npm start
```

### 4. Access the system
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000/api
- Health Check: http://localhost:5000/api/health

---

## 🔑 Environment Variables

Create `backend/.env`:

```env
# Server
PORT=5000
NODE_ENV=development

# Database
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=mos_burgers_db

# JWT (use long random strings in production!)
JWT_SECRET=your_256_bit_random_secret_here
JWT_EXPIRES_IN=8h
JWT_REFRESH_SECRET=your_refresh_token_secret_here
JWT_REFRESH_EXPIRES_IN=7d

# CORS
CLIENT_URL=http://localhost:3000

# File uploads
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=5242880
```

---

## 👥 Default Credentials

| Role    | Email                       | Password  |
|---------|-----------------------------|-----------|
| Admin   | admin@mosburgers.lk         | Admin@123 |
| Manager | kasun@mosburgers.lk         | Admin@123 |
| Cashier | nadeeka@mosburgers.lk       | Admin@123 |
| Kitchen | roshan@mosburgers.lk        | Admin@123 |

> ⚠️ **Change all default passwords before going to production!**

---

## 🔐 User Roles & Permissions

| Permission   | Admin | Manager | Cashier | Kitchen |
|-------------|-------|---------|---------|---------|
| dashboard   | ✅    | ✅      | ❌      | ❌      |
| pos         | ✅    | ✅      | ✅      | ❌      |
| products    | ✅    | ✅      | ❌      | ❌      |
| inventory   | ✅    | ✅      | ❌      | ❌      |
| orders      | ✅    | ✅      | ✅      | ❌      |
| customers   | ✅    | ✅      | ✅      | ❌      |
| employees   | ✅    | ✅      | ❌      | ❌      |
| kitchen     | ✅    | ✅      | ❌      | ✅      |
| reports     | ✅    | ✅      | ❌      | ❌      |
| refunds     | ✅    | ✅      | ❌      | ❌      |
| settings    | ✅    | ❌      | ❌      | ❌      |

---

## 📡 API Reference

All endpoints require `Authorization: Bearer <token>` unless noted.

### Authentication
```
POST   /api/auth/login            Login (no auth required)
POST   /api/auth/refresh          Refresh access token
GET    /api/auth/me               Get current user
PUT    /api/auth/change-password  Change password
```

### Dashboard
```
GET    /api/dashboard/summary     KPIs, charts, recent orders
```

### Products
```
GET    /api/products              List all (query: category, search, available)
GET    /api/products/:id          Get single product
POST   /api/products              Create (multipart/form-data for image)
PUT    /api/products/:id          Update
DELETE /api/products/:id          Soft-delete (deactivate)
PATCH  /api/products/:id/availability  Toggle availability
```

### Orders
```
GET    /api/orders                List (query: status, date_from, date_to)
GET    /api/orders/:id            Get order with items
GET    /api/orders/:id/receipt    Get receipt data
POST   /api/orders                Create new order (auto-deducts inventory)
PATCH  /api/orders/:id/status     Update order status
```

### Inventory
```
GET    /api/inventory             List ingredients (query: status, supplier_id)
GET    /api/inventory/alerts      Get low/critical/out-of-stock items
GET    /api/inventory/transactions Get stock transaction history
POST   /api/inventory             Add ingredient
PUT    /api/inventory/:id         Update ingredient
POST   /api/inventory/:id/adjust  Stock adjustment (add/deduct/waste)

GET    /api/inventory/purchase-orders         List purchase orders
POST   /api/inventory/purchase-orders         Create PO
POST   /api/inventory/purchase-orders/:id/receive  Receive stock from PO
```

### Customers
```
GET    /api/customers             List (query: search)
GET    /api/customers/:id         Get with order history
POST   /api/customers             Create
PUT    /api/customers/:id         Update
POST   /api/customers/:id/redeem  Redeem loyalty points
```

### Employees
```
GET    /api/employees             List all staff
GET    /api/employees/sales       Sales performance per employee
POST   /api/employees             Create employee
PUT    /api/employees/:id         Update
```

### Kitchen
```
GET    /api/kitchen               Active orders for kitchen display
PATCH  /api/kitchen/:id/status    Update order status (pending→preparing→ready)
```

### Reports
```
GET    /api/reports/sales         Sales report (query: period, date_from, date_to)
GET    /api/reports/profit        Profit report with COGS
```

### Refunds
```
GET    /api/refunds               List all refunds
POST   /api/refunds               Request refund
PATCH  /api/refunds/:id           Approve or reject (manager+)
```

### Suppliers
```
GET    /api/suppliers             List
POST   /api/suppliers             Create
PUT    /api/suppliers/:id         Update
```

### Settings
```
GET    /api/settings              Get all settings
PUT    /api/settings              Update settings (admin only)
```

---

## 🗄️ Database Schema

Key tables: `users`, `roles`, `branches`, `categories`, `products`, `product_ingredients`, `ingredients`, `orders`, `order_items`, `payments`, `customers`, `employees`, `inventory_transactions`, `purchase_orders`, `suppliers`, `refunds`, `audit_logs`, `settings`

Views: `v_order_summary`, `v_inventory_alerts`, `v_product_sales`

See `database/schema.sql` for complete schema with foreign keys, indexes, and constraints.

---

## 🚀 Production Deployment

### Option 1 — Ubuntu VPS (Recommended)

```bash
# 1. Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 2. Install MySQL
sudo apt install mysql-server -y
sudo mysql_secure_installation

# 3. Install PM2
sudo npm install -g pm2

# 4. Clone project, install deps, migrate & seed
cd mos-enterprise/backend
npm install --production
npm run migrate
npm run seed

# 5. Start with PM2
pm2 start server.js --name mos-burgers-api
pm2 startup
pm2 save

# 6. Build React frontend
cd ../frontend
npm run build
# Serve with Nginx

# 7. Configure Nginx
sudo nano /etc/nginx/sites-available/mosburgers
```

**Nginx config:**
```nginx
server {
    listen 80;
    server_name your-domain.com;

    # React Frontend
    location / {
        root /var/www/mos-burgers/build;
        try_files $uri $uri/ /index.html;
    }

    # API proxy
    location /api/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Socket.IO proxy
    location /socket.io/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

### Option 2 — Docker

```bash
# Coming soon — see docker-compose.yml
```

---

## 🔒 Security Checklist for Production

- [ ] Change all default passwords
- [ ] Set `NODE_ENV=production`
- [ ] Use strong, random JWT secrets (256-bit)
- [ ] Enable HTTPS with Let's Encrypt
- [ ] Set `CLIENT_URL` to your actual domain
- [ ] Configure MySQL with limited-privilege user
- [ ] Set up automated database backups
- [ ] Review and tighten rate limits
- [ ] Enable MySQL binary logging for audit trail

---

## 📞 Support

**MOS Burgers Enterprise POS v2.0**  
Built for real restaurant business operations.  
Sri Lanka 🇱🇰

---

*Upgraded from a student project to commercial-grade enterprise system.*
