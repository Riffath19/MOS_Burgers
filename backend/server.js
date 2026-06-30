/**
 * MOS Burgers Enterprise POS — Main Server
 * Node.js + Express + Socket.IO
 */

require('dotenv').config();
const express    = require('express');
const http       = require('http');
const { Server } = require('socket.io');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const compression = require('compression');
const rateLimit  = require('express-rate-limit');
const path       = require('path');
const cron       = require('node-cron');

const db          = require('./config/database');
const logger      = require('./utils/logger');
const errorHandler= require('./middleware/errorHandler');

// ── Routes ───────────────────────────────────────────────────
const authRoutes       = require('./routes/auth');
const productRoutes    = require('./routes/products');
const categoryRoutes   = require('./routes/categories');
const orderRoutes      = require('./routes/orders');
const inventoryRoutes  = require('./routes/inventory');
const customerRoutes   = require('./routes/customers');
const employeeRoutes   = require('./routes/employees');
const reportRoutes     = require('./routes/reports');
const kitchenRoutes    = require('./routes/kitchen');
const supplierRoutes   = require('./routes/suppliers');
const refundRoutes     = require('./routes/refunds');
const settingsRoutes   = require('./routes/settings');
const dashboardRoutes  = require('./routes/dashboard');

const app    = express();
const server = http.createServer(app);

// ── Socket.IO ────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
});

app.set('io', io);  // make io accessible in req

io.on('connection', (socket) => {
  logger.info(`Socket connected: ${socket.id}`);
  socket.on('join_kitchen', () => socket.join('kitchen'));
  socket.on('join_cashier',  () => socket.join('cashier'));
  socket.on('disconnect', () => logger.info(`Socket disconnected: ${socket.id}`));
});

// ── Security & Middleware ─────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(compression());
app.use(morgan('combined', { stream: { write: msg => logger.info(msg.trim()) } }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Rate Limiting ─────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max:      parseInt(process.env.RATE_LIMIT_MAX)        || 200,
  message:  { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Auth endpoints get a stricter limiter
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Too many login attempts.' },
});
app.use('/api/auth/login', authLimiter);

// ── API Routes ────────────────────────────────────────────────
app.use('/api/auth',       authRoutes);
app.use('/api/dashboard',  dashboardRoutes);
app.use('/api/products',   productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/orders',     orderRoutes);
app.use('/api/inventory',  inventoryRoutes);
app.use('/api/customers',  customerRoutes);
app.use('/api/employees',  employeeRoutes);
app.use('/api/reports',    reportRoutes);
app.use('/api/kitchen',    kitchenRoutes);
app.use('/api/suppliers',  supplierRoutes);
app.use('/api/refunds',    refundRoutes);
app.use('/api/settings',   settingsRoutes);

// ── Health Check ──────────────────────────────────────────────
app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', timestamp: new Date(), database: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', database: 'disconnected' });
  }
});

// ── 404 ───────────────────────────────────────────────────────
app.use('*', (req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });
});

// ── Error Handler ─────────────────────────────────────────────
app.use(errorHandler);

// ── Scheduled Jobs ────────────────────────────────────────────
// Rebuild daily sales summary at midnight
cron.schedule('0 0 * * *', async () => {
  try {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const date = yesterday.toISOString().split('T')[0];
    await db.query(`
      INSERT INTO daily_sales_summary (date, total_orders, completed_orders, cancelled_orders,
        gross_sales, discounts, taxes, net_sales, cash_sales, card_sales)
      SELECT
        DATE(created_at), COUNT(*),
        SUM(status = 'completed'), SUM(status = 'cancelled'),
        SUM(CASE WHEN status='completed' THEN subtotal ELSE 0 END),
        SUM(CASE WHEN status='completed' THEN discount_amt ELSE 0 END),
        SUM(CASE WHEN status='completed' THEN tax_amt ELSE 0 END),
        SUM(CASE WHEN status='completed' THEN total ELSE 0 END),
        SUM(CASE WHEN status='completed' AND payment_method='cash' THEN total ELSE 0 END),
        SUM(CASE WHEN status='completed' AND payment_method='card' THEN total ELSE 0 END)
      FROM orders WHERE DATE(created_at) = ?
      ON DUPLICATE KEY UPDATE
        total_orders=VALUES(total_orders), net_sales=VALUES(net_sales)
    `, [date]);
    logger.info(`Daily summary computed for ${date}`);
  } catch (err) {
    logger.error('Cron error:', err);
  }
}, { timezone: 'Asia/Colombo' });

// ── Start ─────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
server.listen(PORT, async () => {
  try {
    await db.query('SELECT 1');
    logger.info(`✅ Database connected`);
    logger.info(`🚀 MOS Burgers API running on port ${PORT} [${process.env.NODE_ENV}]`);
  } catch (err) {
    logger.error('❌ Database connection failed:', err.message);
    process.exit(1);
  }
});

module.exports = { app, io };
