// ─── CUSTOMERS ──────────────────────────────────────────────────────────────
const db     = require('../config/database');
const bcrypt = require('bcryptjs');

exports.getAll = async (req, res, next) => {
  try {
    const { search } = req.query;
    let sql = `SELECT * FROM customers WHERE is_active=1`;
    const params = [];
    if (search) { sql += ' AND (first_name LIKE ? OR last_name LIKE ? OR phone LIKE ?)'; params.push(`%${search}%`,`%${search}%`,`%${search}%`); }
    sql += ' ORDER BY total_spent DESC';
    const [rows] = await db.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

exports.getOne = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM customers WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Customer not found.' });
    const [orders] = await db.query(
      'SELECT id,order_no,total,status,created_at FROM orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 20',
      [req.params.id]);
    rows[0].recentOrders = orders;
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const { first_name, last_name, phone, email, address, dob } = req.body;
    if (!first_name || !phone)
      return res.status(400).json({ success: false, message: 'Name and phone required.' });
    const [cnt] = await db.query('SELECT COUNT(*)+1 n FROM customers');
    const customerNo = `CUST-${String(cnt[0].n).padStart(4,'0')}`;
    const [r] = await db.query(
      `INSERT INTO customers (customer_no,first_name,last_name,phone,email,address,dob)
       VALUES (?,?,?,?,?,?,?)`,
      [customerNo, first_name, last_name||'', phone, email||null, address||null, dob||null]
    );
    res.status(201).json({ success: true, data: { id: r.insertId, customerNo } });
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const { first_name, last_name, phone, email, address, dob, notes } = req.body;
    await db.query(
      `UPDATE customers SET first_name=COALESCE(?,first_name), last_name=COALESCE(?,last_name),
       phone=COALESCE(?,phone), email=COALESCE(?,email), address=COALESCE(?,address),
       dob=COALESCE(?,dob), notes=COALESCE(?,notes) WHERE id=?`,
      [first_name,last_name,phone,email,address,dob,notes,req.params.id]
    );
    res.json({ success: true, message: 'Customer updated.' });
  } catch (err) { next(err); }
};

exports.redeemPoints = async (req, res, next) => {
  try {
    const { points } = req.body;
    const [rows] = await db.query('SELECT loyalty_points FROM customers WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Customer not found.' });
    if (rows[0].loyalty_points < points)
      return res.status(400).json({ success: false, message: 'Insufficient points.' });
    await db.query('UPDATE customers SET loyalty_points=loyalty_points-? WHERE id=?', [points, req.params.id]);
    const [setting] = await db.query("SELECT `value` FROM settings WHERE `key`='loyalty_redeem'");
    const value = parseFloat(setting[0]?.value || 100) * points;
    res.json({ success: true, data: { discount: value } });
  } catch (err) { next(err); }
};

// ─── EMPLOYEES ──────────────────────────────────────────────────────────────
exports.getAllEmployees = async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT u.id, u.employee_id, u.first_name, u.last_name, u.email, u.phone,
              u.is_active, u.last_login, u.created_at, r.name role_name
       FROM users u JOIN roles r ON u.role_id=r.id ORDER BY u.created_at DESC`);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

exports.createEmployee = async (req, res, next) => {
  try {
    const { first_name, last_name, email, phone, role_id, password } = req.body;
    if (!first_name || !email || !role_id || !password)
      return res.status(400).json({ success: false, message: 'Name, email, role and password required.' });
    const [cnt] = await db.query('SELECT COUNT(*)+1 n FROM users');
    const empId = `EMP-${String(cnt[0].n).padStart(4,'0')}`;
    const hash  = await bcrypt.hash(password, 12);
    const [r] = await db.query(
      `INSERT INTO users (employee_id,first_name,last_name,email,phone,password_hash,role_id)
       VALUES (?,?,?,?,?,?,?)`,
      [empId, first_name, last_name||'', email.toLowerCase(), phone||null, hash, role_id]
    );
    res.status(201).json({ success: true, data: { id: r.insertId, employeeId: empId } });
  } catch (err) { next(err); }
};

exports.updateEmployee = async (req, res, next) => {
  try {
    const { first_name, last_name, phone, role_id, is_active } = req.body;
    await db.query(
      `UPDATE users SET first_name=COALESCE(?,first_name), last_name=COALESCE(?,last_name),
       phone=COALESCE(?,phone), role_id=COALESCE(?,role_id),
       is_active=COALESCE(?,is_active) WHERE id=?`,
      [first_name, last_name, phone, role_id, is_active !== undefined ? (is_active ? 1 : 0) : null, req.params.id]
    );
    res.json({ success: true, message: 'Employee updated.' });
  } catch (err) { next(err); }
};

exports.getEmployeeSales = async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT u.id, CONCAT(u.first_name,' ',u.last_name) name,
             COUNT(o.id) total_orders, IFNULL(SUM(o.total),0) total_sales
      FROM users u LEFT JOIN orders o ON u.id=o.cashier_id AND o.status='completed'
      WHERE u.is_active=1 GROUP BY u.id ORDER BY total_sales DESC`);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

// ─── KITCHEN ────────────────────────────────────────────────────────────────
exports.getKitchenOrders = async (req, res, next) => {
  try {
    const [orders] = await db.query(`
      SELECT o.id, o.order_no, o.order_type, o.table_no, o.status, o.notes, o.created_at,
             CONCAT(IFNULL(c.first_name,'Walk-in'),' ',IFNULL(c.last_name,'')) customer_name
      FROM orders o LEFT JOIN customers c ON o.customer_id=c.id
      WHERE o.status IN ('pending','preparing','ready')
      ORDER BY o.created_at ASC`);
    const ids = orders.map(o => o.id);
    if (!ids.length) return res.json({ success: true, data: [] });
    const [items] = await db.query(
      `SELECT oi.order_id, oi.product_name, oi.quantity, oi.kitchen_status, oi.notes,
              p.prep_time_mins
       FROM order_items oi JOIN products p ON oi.product_id=p.id
       WHERE oi.order_id IN (${ids.map(()=>'?').join(',')})`, ids);
    const itemsMap = {};
    items.forEach(i => { if (!itemsMap[i.order_id]) itemsMap[i.order_id]=[]; itemsMap[i.order_id].push(i); });
    orders.forEach(o => { o.items = itemsMap[o.id] || []; });
    res.json({ success: true, data: orders });
  } catch (err) { next(err); }
};

exports.updateKitchenStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    await db.query('UPDATE orders SET status=? WHERE id=?', [status, req.params.id]);
    const io = req.app.get('io');
    if (io) io.to('cashier').emit('order_status', { orderId: req.params.id, status });
    res.json({ success: true });
  } catch (err) { next(err); }
};

// ─── REFUNDS ────────────────────────────────────────────────────────────────
exports.getRefunds = async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT r.*, o.order_no, CONCAT(u.first_name,' ',u.last_name) requested_by_name,
             CONCAT(IFNULL(a.first_name,''),' ',IFNULL(a.last_name,'')) approved_by_name
      FROM refunds r JOIN orders o ON r.order_id=o.id
      JOIN users u ON r.requested_by=u.id LEFT JOIN users a ON r.approved_by=a.id
      ORDER BY r.created_at DESC`);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

exports.requestRefund = async (req, res, next) => {
  try {
    const { order_id, amount, reason, method } = req.body;
    if (!order_id || !amount || !reason)
      return res.status(400).json({ success: false, message: 'Order, amount and reason required.' });
    const [cnt] = await db.query('SELECT COUNT(*)+1 n FROM refunds');
    const refundNo = `REF-${String(cnt[0].n).padStart(5,'0')}`;
    const [r] = await db.query(
      `INSERT INTO refunds (refund_no,order_id,amount,reason,method,requested_by) VALUES (?,?,?,?,?,?)`,
      [refundNo, order_id, amount, reason, method||'cash', req.user.id]
    );
    res.status(201).json({ success: true, data: { id: r.insertId, refundNo } });
  } catch (err) { next(err); }
};

exports.approveRefund = async (req, res, next) => {
  try {
    const { action } = req.body; // 'approve' | 'reject'
    const status = action === 'approve' ? 'approved' : 'rejected';
    await db.query(
      `UPDATE refunds SET status=?, approved_by=?, approved_at=NOW() WHERE id=?`,
      [status, req.user.id, req.params.id]
    );
    if (action === 'approve') {
      const [[ref]] = await db.query('SELECT order_id FROM refunds WHERE id=?', [req.params.id]);
      await db.query("UPDATE orders SET status='refunded' WHERE id=?", [ref.order_id]);
    }
    res.json({ success: true, message: `Refund ${status}.` });
  } catch (err) { next(err); }
};

// ─── REPORTS ────────────────────────────────────────────────────────────────
exports.getSalesReport = async (req, res, next) => {
  try {
    const { period = 'daily', date_from, date_to } = req.query;
    const from = date_from || new Date(Date.now() - 30*24*60*60*1000).toISOString().split('T')[0];
    const to   = date_to   || new Date().toISOString().split('T')[0];

    const groupBy = period === 'monthly' ? 'DATE_FORMAT(created_at,"%Y-%m")' :
                    period === 'weekly'  ? 'YEARWEEK(created_at,1)' : 'DATE(created_at)';

    const [daily] = await db.query(`
      SELECT ${groupBy} period,
             COUNT(*) total_orders, SUM(total) revenue,
             SUM(discount_amt) discounts, SUM(tax_amt) taxes,
             SUM(CASE WHEN payment_method='cash' THEN total ELSE 0 END) cash,
             SUM(CASE WHEN payment_method='card' THEN total ELSE 0 END) card
      FROM orders WHERE status='completed' AND DATE(created_at) BETWEEN ? AND ?
      GROUP BY ${groupBy} ORDER BY period`, [from, to]);

    const [products] = await db.query(`
      SELECT p.name, p.sku, cat.name category,
             SUM(oi.quantity) qty, SUM(oi.line_total) revenue
      FROM order_items oi JOIN orders o ON oi.order_id=o.id
      JOIN products p ON oi.product_id=p.id JOIN categories cat ON p.category_id=cat.id
      WHERE o.status='completed' AND DATE(o.created_at) BETWEEN ? AND ?
      GROUP BY p.id ORDER BY revenue DESC LIMIT 20`, [from, to]);

    const [summary] = await db.query(`
      SELECT COUNT(*) total_orders, IFNULL(SUM(total),0) total_revenue,
             IFNULL(SUM(discount_amt),0) total_discounts, IFNULL(SUM(tax_amt),0) total_tax
      FROM orders WHERE status='completed' AND DATE(created_at) BETWEEN ? AND ?`, [from, to]);

    res.json({ success: true, data: { summary: summary[0], daily, topProducts: products, period, from, to } });
  } catch (err) { next(err); }
};

exports.getProfitReport = async (req, res, next) => {
  try {
    const { date_from, date_to } = req.query;
    const from = date_from || new Date(Date.now() - 30*24*60*60*1000).toISOString().split('T')[0];
    const to   = date_to   || new Date().toISOString().split('T')[0];
    const [rows] = await db.query(`
      SELECT DATE(o.created_at) date,
             SUM(oi.line_total) revenue,
             SUM(oi.quantity * p.cost_price) cogs,
             SUM(oi.line_total) - SUM(oi.quantity * p.cost_price) gross_profit
      FROM order_items oi JOIN orders o ON oi.order_id=o.id
      JOIN products p ON oi.product_id=p.id
      WHERE o.status='completed' AND DATE(o.created_at) BETWEEN ? AND ?
      GROUP BY DATE(o.created_at) ORDER BY date`, [from, to]);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

// ─── SETTINGS ───────────────────────────────────────────────────────────────
exports.getSettings = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT `key`,`value`,description FROM settings');
    const obj = Object.fromEntries(rows.map(r => [r.key, r.value]));
    res.json({ success: true, data: obj });
  } catch (err) { next(err); }
};

exports.updateSettings = async (req, res, next) => {
  try {
    for (const [key, value] of Object.entries(req.body)) {
      await db.query("UPDATE settings SET `value`=? WHERE `key`=?", [value, key]);
    }
    res.json({ success: true, message: 'Settings saved.' });
  } catch (err) { next(err); }
};

// ─── CATEGORIES ─────────────────────────────────────────────────────────────
exports.getCategories = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM categories WHERE is_active=1 ORDER BY sort_order');
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

exports.createCategory = async (req, res, next) => {
  try {
    const { name, slug, icon, sort_order } = req.body;
    const [r] = await db.query('INSERT INTO categories (name,slug,icon,sort_order) VALUES (?,?,?,?)',
      [name, slug, icon||'🍽️', sort_order||0]);
    res.status(201).json({ success: true, data: { id: r.insertId } });
  } catch (err) { next(err); }
};

// ─── SUPPLIERS ──────────────────────────────────────────────────────────────
exports.getSuppliers = async (req, res, next) => {
  try {
    const [rows] = await db.query('SELECT * FROM suppliers WHERE is_active=1 ORDER BY name');
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

exports.createSupplier = async (req, res, next) => {
  try {
    const { code, name, contact_name, phone, email, address, payment_terms } = req.body;
    const [r] = await db.query(
      `INSERT INTO suppliers (code,name,contact_name,phone,email,address,payment_terms)
       VALUES (?,?,?,?,?,?,?)`,
      [code, name, contact_name||null, phone||null, email||null, address||null, payment_terms||null]
    );
    res.status(201).json({ success: true, data: { id: r.insertId } });
  } catch (err) { next(err); }
};

exports.updateSupplier = async (req, res, next) => {
  try {
    const { name, contact_name, phone, email, address, payment_terms } = req.body;
    await db.query(
      `UPDATE suppliers SET name=COALESCE(?,name), contact_name=COALESCE(?,contact_name),
       phone=COALESCE(?,phone), email=COALESCE(?,email), address=COALESCE(?,address),
       payment_terms=COALESCE(?,payment_terms) WHERE id=?`,
      [name, contact_name, phone, email, address, payment_terms, req.params.id]
    );
    res.json({ success: true, message: 'Supplier updated.' });
  } catch (err) { next(err); }
};
