const db   = require('../config/database');

const pad = (n, len = 6) => String(n).padStart(len, '0');

// Generate next order number
async function nextOrderNo() {
  const [rows] = await db.query('SELECT MAX(id) mx FROM orders');
  const n = (rows[0].mx || 0) + 1;
  const [setting] = await db.query("SELECT `value` FROM settings WHERE `key`='order_prefix'");
  const prefix = setting[0]?.value || 'ORD';
  return `${prefix}-${pad(n)}`;
}

exports.getAll = async (req, res, next) => {
  try {
    const { status, date_from, date_to, cashier_id, limit = 50, offset = 0 } = req.query;
    let sql = `SELECT o.*, CONCAT(u.first_name,' ',u.last_name) cashier_name,
                      CONCAT(IFNULL(c.first_name,'Walk-in'),' ',IFNULL(c.last_name,'')) customer_name,
                      c.phone customer_phone
               FROM orders o
               JOIN users u ON o.cashier_id=u.id
               LEFT JOIN customers c ON o.customer_id=c.id
               WHERE 1=1`;
    const params = [];
    if (status)     { sql += ' AND o.status=?';             params.push(status); }
    if (date_from)  { sql += ' AND DATE(o.created_at)>=?';  params.push(date_from); }
    if (date_to)    { sql += ' AND DATE(o.created_at)<=?';  params.push(date_to); }
    if (cashier_id) { sql += ' AND o.cashier_id=?';         params.push(cashier_id); }
    sql += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const [rows] = await db.query(sql, params);
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) total FROM orders WHERE 1=1
       ${status ? 'AND status=?' : ''}`, status ? [status] : []);

    res.json({ success: true, data: rows, total });
  } catch (err) { next(err); }
};

exports.getOne = async (req, res, next) => {
  try {
    const [orders] = await db.query(
      `SELECT o.*, CONCAT(u.first_name,' ',u.last_name) cashier_name,
              CONCAT(IFNULL(c.first_name,'Walk-in'),' ',IFNULL(c.last_name,'')) customer_name,
              c.phone customer_phone, c.loyalty_points
       FROM orders o
       JOIN users u ON o.cashier_id=u.id
       LEFT JOIN customers c ON o.customer_id=c.id
       WHERE o.id=?`, [req.params.id]);
    if (!orders.length) return res.status(404).json({ success: false, message: 'Order not found.' });

    const [items] = await db.query(
      `SELECT oi.*, p.image_url FROM order_items oi
       LEFT JOIN products p ON oi.product_id=p.id
       WHERE oi.order_id=?`, [req.params.id]);

    orders[0].items = items;
    res.json({ success: true, data: orders[0] });
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const { customer_id, items, order_type = 'dine_in', table_no,
            discount_pct = 0, payment_method = 'cash',
            paid_amount, notes, use_loyalty_points = 0 } = req.body;

    if (!items?.length) return res.status(400).json({ success: false, message: 'Order items required.' });

    await db.transaction(async (conn) => {
      // Fetch products
      const ids = items.map(i => i.product_id);
      const [products] = await conn.execute(
        `SELECT id, name, sku, selling_price, discount_pct, tax_rate, cost_price
         FROM products WHERE id IN (${ids.map(() => '?').join(',')}) AND is_available=1`, ids);
      if (products.length !== ids.length)
        throw Object.assign(new Error('Some products unavailable.'), { statusCode: 400 });

      const pMap = Object.fromEntries(products.map(p => [p.id, p]));

      let subtotal = 0;
      const orderItems = [];
      for (const item of items) {
        const p = pMap[item.product_id];
        const qty  = item.quantity || 1;
        const disc = item.discount_pct ?? p.discount_pct;
        const lineTotal = parseFloat(p.selling_price) * qty * (1 - disc / 100);
        subtotal += lineTotal;
        orderItems.push({ ...item, product: p, qty, disc, lineTotal });
      }

      const [taxSetting] = await conn.execute("SELECT `value` FROM settings WHERE `key`='tax_rate'");
      const taxRate    = parseFloat(taxSetting[0]?.value || 0);
      const discountAmt = subtotal * (discount_pct / 100);
      const taxable     = subtotal - discountAmt;
      const taxAmt      = taxable * (taxRate / 100);
      const total       = taxable + taxAmt;
      const paidAmt     = parseFloat(paid_amount) || total;
      const changeAmt   = Math.max(0, paidAmt - total);

      const orderNo = await nextOrderNo();
      const [result] = await conn.execute(
        `INSERT INTO orders (order_no,branch_id,customer_id,cashier_id,order_type,table_no,
          subtotal,discount_pct,discount_amt,tax_amt,total,paid_amount,change_amount,
          payment_method,notes,status)
         VALUES (?,1,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [orderNo, customer_id||null, req.user.id, order_type, table_no||null,
         subtotal, discount_pct, discountAmt, taxAmt, total, paidAmt, changeAmt,
         payment_method, notes||null, 'pending']
      );
      const orderId = result.insertId;

      // Insert order items
      for (const oi of orderItems) {
        await conn.execute(
          `INSERT INTO order_items (order_id,product_id,product_name,sku,quantity,
            unit_price,discount_pct,line_total,notes)
           VALUES (?,?,?,?,?,?,?,?,?)`,
          [orderId, oi.product_id, oi.product.name, oi.product.sku, oi.qty,
           oi.product.selling_price, oi.disc, oi.lineTotal, oi.notes||null]
        );
      }

      // Payment record
      await conn.execute(
        `INSERT INTO payments (order_id,method,amount,processed_by) VALUES (?,?,?,?)`,
        [orderId, payment_method, paidAmt, req.user.id]
      );

      // Auto deduct inventory
      for (const oi of orderItems) {
        const [bom] = await conn.execute(
          `SELECT pi.ingredient_id, pi.quantity, i.current_stock, i.name
           FROM product_ingredients pi JOIN ingredients i ON pi.ingredient_id=i.id
           WHERE pi.product_id=?`, [oi.product_id]);
        for (const b of bom) {
          const deduct = b.quantity * oi.qty;
          const before = parseFloat(b.current_stock);
          const after  = Math.max(0, before - deduct);
          await conn.execute('UPDATE ingredients SET current_stock=? WHERE id=?', [after, b.ingredient_id]);
          await conn.execute(
            `INSERT INTO inventory_transactions
             (ingredient_id,type,qty_change,qty_before,qty_after,reference_id,reference_type,created_by)
             VALUES (?,?,?,?,?,?,?,?)`,
            [b.ingredient_id, 'sale_deduction', -deduct, before, after, orderId, 'order', req.user.id]
          );
        }
      }

      // Update customer stats & loyalty
      if (customer_id) {
        const pts = Math.floor(total / 100);
        await conn.execute(
          `UPDATE customers SET total_spent=total_spent+?, visit_count=visit_count+1,
           loyalty_points=loyalty_points+? WHERE id=?`,
          [total, pts, customer_id]
        );
      }

      // Emit to kitchen
      const io = req.app.get('io');
      if (io) io.to('kitchen').emit('new_order', { orderId, orderNo });

      res.status(201).json({
        success: true, message: 'Order created.',
        data: { id: orderId, orderNo, total, taxAmt, changeAmt },
      });
    });
  } catch (err) { next(err); }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const valid = ['pending','preparing','ready','completed','cancelled'];
    if (!valid.includes(status))
      return res.status(400).json({ success: false, message: 'Invalid status.' });

    const [rows] = await db.query('SELECT id, order_no, status FROM orders WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Order not found.' });

    const extra = status === 'cancelled'
      ? ', cancelled_by=?, cancelled_at=NOW(), cancel_reason=?' : '';
    const extraVals = status === 'cancelled'
      ? [req.user.id, req.body.reason || null] : [];

    await db.query(
      `UPDATE orders SET status=? ${extra} WHERE id=?`,
      [status, ...extraVals, req.params.id]
    );

    const io = req.app.get('io');
    if (io) io.to('cashier').emit('order_status', { orderId: req.params.id, status });
    if (io) io.to('kitchen').emit('order_status', { orderId: req.params.id, status });

    res.json({ success: true, message: 'Order status updated.' });
  } catch (err) { next(err); }
};

exports.getReceipt = async (req, res, next) => {
  try {
    const [orders] = await db.query(
      `SELECT o.*, CONCAT(u.first_name,' ',u.last_name) cashier_name,
              CONCAT(IFNULL(c.first_name,'Walk-in'),' ',IFNULL(c.last_name,'')) customer_name
       FROM orders o JOIN users u ON o.cashier_id=u.id
       LEFT JOIN customers c ON o.customer_id=c.id WHERE o.id=?`, [req.params.id]);
    if (!orders.length) return res.status(404).json({ success: false, message: 'Order not found.' });
    const [items] = await db.query('SELECT * FROM order_items WHERE order_id=?', [req.params.id]);
    const [settings] = await db.query("SELECT `key`,`value` FROM settings WHERE `key` IN ('restaurant_name','restaurant_address','restaurant_phone','receipt_footer')");
    const cfg = Object.fromEntries(settings.map(s => [s.key, s.value]));
    orders[0].items = items;
    orders[0].config = cfg;
    res.json({ success: true, data: orders[0] });
  } catch (err) { next(err); }
};
