# 🍔 MOS Burgers Enterprise POS System v2.0

> Commercial-grade Restaurant POS & Management System  
> React • Node.js • Express • MySQL • Socket.IO • JWT

---

## 📁 Project Structure

```
mos-enterprise/
├── backend/                    ← Node.js + Express REST API
│   ├── config/
│   │   └── database.js         ← MySQL connection pool
│   ├── controllers/
│   │   ├── authController.js   ← Login, refresh, password change
│   │   ├── dashboardController.js ← KPIs & analytics
│   │   ├── orderController.js  ← Order creation, status, receipt
│   │   ├── productController.js ← Product CRUD + image upload
│   │   ├── inventoryController.js ← Stock, adjustments, POs
│   │   └── miscControllers.js  ← Customers, employees, kitchen, reports, etc.
│   ├── middleware/
│   │   ├── auth.js             ← JWT verify + role authorization
│   │   ├── audit.js            ← Audit trail middleware
│   │   └── errorHandler.js     ← Global error handler
│   ├── routes/                 ← Express route definitions (13 modules)
│   ├── scripts/
│   │   ├── migrate.js          ← Run database migrations
│   │   └── seed.js             ← Populate demo data
│   ├── utils/
│   │   └── logger.js           ← Winston logger
│   ├── uploads/                ← Product images (auto-created)
│   ├── logs/                   ← Application logs (auto-created)
│   ├── package.json
│   ├── server.js               ← Main server entry point
│   └── .env.example            ← Environment template
│
├── frontend/                   ← React.js SPA
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── components/
│   │   │   └── layout/
│   │   │       └── Layout.js   ← Sidebar + topbar shell
│   │   ├── context/
│   │   │   └── AuthContext.js  ← Auth state + login/logout
│   │   ├── pages/
│   │   │   ├── auth/Login.js
│   │   │   ├── dashboard/Dashboard.js
│   │   │   ├── pos/POS.js
│   │   │   ├── products/Products.js
│   │   │   ├── inventory/Inventory.js
│   │   │   ├── kitchen/Kitchen.js
│   │   │   ├── orders/Orders.js + OrderDetail.js
│   │   │   ├── customers/Customers.js
│   │   │   ├── employees/Employees.js
│   │   │   ├── reports/Reports.js
│   │   │   ├── refunds/Refunds.js
│   │   │   └── settings/Settings.js
│   │   ├── services/
│   │   │   └── api.js          ← All API calls (Axios)
│   │   ├── App.js              ← Routes
│   │   ├── index.js
│   │   └── index.css           ← Design system
│   ├── package.json
│   └── tailwind.config.js
│
└── database/
    └── schema.sql              ← Complete MySQL schema
```

---

## ⚡ Quick Start

```bash
# Backend
cd backend && npm install && cp .env.example .env
# Edit .env with your DB credentials
npm run migrate && npm run seed && npm run dev

# Frontend (new terminal)
cd frontend && npm install && npm start
```

**Login:** admin@mosburgers.lk / Admin@123

---

See `docs/README.md` for full documentation.
