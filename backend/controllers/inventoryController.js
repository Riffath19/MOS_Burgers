const db = require('../config/database');

exports.getIngredients = async (req, res, next) => {
  try {
    const { status, supplier_id } = req.query;
    let sql = `SELECT i.*, s.name supplier_name,
                CASE WHEN i.current_stock=0 THEN 'out_of_stock'
                     WHEN i.current_stock<=i.min_stock THEN 'critical'
                     WHEN i.current_stock<=i.reorder_point THEN 'low'
                     ELSE 'ok' END stock_status
               FROM ingredients i LEFT JOIN suppliers s ON i.supplier_id=s.id WHERE i.is_active=1`;
    const params = [];
    if (supplier_id) { sql += ' AND i.supplier_id=?'; params.push(supplier_id); }
    if (status === 'low')  sql += ' AND i.current_stock<=i.reorder_point';
    if (status === 'critical') sql += ' AND i.current_stock<=i.min_stock';
    sql += ' ORDER BY stock_status DESC, i.name';
    const [rows] = await db.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

exports.getAlerts = async (req, res, next) => {
  try {
    const [rows] = await db.query(`SELECT * FROM v_inventory_alerts WHERE stock_status != 'ok' ORDER BY stock_status`);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

exports.createIngredient = async (req, res, next) => {
  try {
    const { code, name, unit, current_stock, min_stock, max_stock, cost_per_unit,
            reorder_point, reorder_qty, supplier_id, expiry_date } = req.body;
    if (!code || !name) return res.status(400).json({ success: false, message: 'Code and name required.' });
    const [r] = await db.query(
      `INSERT INTO ingredients (code,name,unit,current_stock,min_stock,max_stock,
        cost_per_unit,reorder_point,reorder_qty,supplier_id,expiry_date)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [code, name, unit||'pcs', current_stock||0, min_stock||0, max_stock||null,
       cost_per_unit||0, reorder_point||0, reorder_qty||null, supplier_id||null, expiry_date||null]
    );
    res.status(201).json({ success: true, data: { id: r.insertId } });
  } catch (err) { next(err); }
};

exports.updateIngredient = async (req, res, next) => {
  try {
    const { name, unit, min_stock, max_stock, cost_per_unit, reorder_point,
            reorder_qty, supplier_id, expiry_date } = req.body;
    await db.query(
      `UPDATE ingredients SET name=COALESCE(?,name), unit=COALESCE(?,unit),
        min_stock=COALESCE(?,min_stock), max_stock=COALESCE(?,max_stock),
        cost_per_unit=COALESCE(?,cost_per_unit), reorder_point=COALESCE(?,reorder_point),
        reorder_qty=COALESCE(?,reorder_qty), supplier_id=COALESCE(?,supplier_id),
        expiry_date=COALESCE(?,expiry_date) WHERE id=?`,
      [name, unit, min_stock, max_stock, cost_per_unit, reorder_point,
       reorder_qty, supplier_id, expiry_date, req.params.id]
    );
    res.json({ success: true, message: 'Ingredient updated.' });
  } catch (err) { next(err); }
};

exports.adjustStock = async (req, res, next) => {
  try {
    const { type, qty_change, notes } = req.body;
    const validTypes = ['purchase','adjustment','waste','damage','return'];
    if (!validTypes.includes(type))
      return res.status(400).json({ success: false, message: 'Invalid adjustment type.' });

    await db.transaction(async (conn) => {
      const [[ing]] = await conn.execute('SELECT current_stock FROM ingredients WHERE id=? FOR UPDATE', [req.params.id]);
      if (!ing) throw Object.assign(new Error('Ingredient not found.'), { statusCode: 404 });
      const before = parseFloat(ing.current_stock);
      const after  = before + parseFloat(qty_change);
      if (after < 0) throw Object.assign(new Error('Stock cannot go below 0.'), { statusCode: 400 });
      await conn.execute('UPDATE ingredients SET current_stock=? WHERE id=?', [after, req.params.id]);
      await conn.execute(
        `INSERT INTO inventory_transactions (ingredient_id,type,qty_change,qty_before,qty_after,notes,created_by)
         VALUES (?,?,?,?,?,?,?)`,
        [req.params.id, type, qty_change, before, after, notes||null, req.user.id]
      );
    });
    res.json({ success: true, message: 'Stock adjusted.' });
  } catch (err) { next(err); }
};

exports.getTransactions = async (req, res, next) => {
  try {
    const { ingredient_id, type, date_from, date_to } = req.query;
    let sql = `SELECT it.*, i.name ingredient_name, i.unit,
                      CONCAT(u.first_name,' ',u.last_name) created_by_name
               FROM inventory_transactions it
               JOIN ingredients i ON it.ingredient_id=i.id
               JOIN users u ON it.created_by=u.id WHERE 1=1`;
    const params = [];
    if (ingredient_id) { sql += ' AND it.ingredient_id=?'; params.push(ingredient_id); }
    if (type)          { sql += ' AND it.type=?';          params.push(type); }
    if (date_from)     { sql += ' AND DATE(it.created_at)>=?'; params.push(date_from); }
    if (date_to)       { sql += ' AND DATE(it.created_at)<=?'; params.push(date_to); }
    sql += ' ORDER BY it.created_at DESC LIMIT 200';
    const [rows] = await db.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

// Purchase Orders
exports.getPurchaseOrders = async (req, res, next) => {
  try {
    const [rows] = await db.query(`
      SELECT po.*, s.name supplier_name, CONCAT(u.first_name,' ',u.last_name) ordered_by_name
      FROM purchase_orders po
      JOIN suppliers s ON po.supplier_id=s.id
      JOIN users u ON po.ordered_by=u.id
      ORDER BY po.created_at DESC`);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

exports.createPurchaseOrder = async (req, res, next) => {
  try {
    const { supplier_id, items, expected_date, notes } = req.body;
    if (!supplier_id || !items?.length)
      return res.status(400).json({ success: false, message: 'Supplier and items required.' });

    await db.transaction(async (conn) => {
      const [cnt] = await conn.execute('SELECT COUNT(*)+1 n FROM purchase_orders');
      const poNo  = `PO-${String(cnt[0].n).padStart(5,'0')}`;
      const total = items.reduce((s, i) => s + i.ordered_qty * i.unit_cost, 0);
      const [r] = await conn.execute(
        `INSERT INTO purchase_orders (po_no,supplier_id,total_amount,ordered_by,expected_date,notes)
         VALUES (?,?,?,?,?,?)`,
        [poNo, supplier_id, total, req.user.id, expected_date||null, notes||null]
      );
      for (const item of items) {
        await conn.execute(
          `INSERT INTO purchase_order_items (purchase_order_id,ingredient_id,ordered_qty,unit_cost,line_total)
           VALUES (?,?,?,?,?)`,
          [r.insertId, item.ingredient_id, item.ordered_qty, item.unit_cost, item.ordered_qty * item.unit_cost]
        );
      }
      res.status(201).json({ success: true, data: { id: r.insertId, poNo } });
    });
  } catch (err) { next(err); }
};

exports.receivePurchaseOrder = async (req, res, next) => {
  try {
    const { items } = req.body; // [{purchase_order_item_id, received_qty}]
    await db.transaction(async (conn) => {
      for (const item of items) {
        const [[poi]] = await conn.execute(
          'SELECT ingredient_id, ordered_qty, received_qty FROM purchase_order_items WHERE id=?',
          [item.id]);
        const newReceived = parseFloat(poi.received_qty) + parseFloat(item.received_qty);
        await conn.execute('UPDATE purchase_order_items SET received_qty=? WHERE id=?', [newReceived, item.id]);
        // Add stock
        const [[ing]] = await conn.execute('SELECT current_stock FROM ingredients WHERE id=? FOR UPDATE', [poi.ingredient_id]);
        const before = parseFloat(ing.current_stock);
        const after  = before + parseFloat(item.received_qty);
        await conn.execute('UPDATE ingredients SET current_stock=? WHERE id=?', [after, poi.ingredient_id]);
        await conn.execute(
          `INSERT INTO inventory_transactions (ingredient_id,type,qty_change,qty_before,qty_after,reference_id,reference_type,created_by)
           VALUES (?,?,?,?,?,?,?,?)`,
          [poi.ingredient_id,'purchase',item.received_qty,before,after,req.params.id,'po',req.user.id]
        );
      }
      await conn.execute("UPDATE purchase_orders SET status='received',received_at=NOW() WHERE id=?", [req.params.id]);
    });
    res.json({ success: true, message: 'Stock received.' });
  } catch (err) { next(err); }
};
