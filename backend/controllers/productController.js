const db     = require('../config/database');
const multer = require('multer');
const path   = require('path');
const fs     = require('fs');

// Multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads/products');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `product_${Date.now()}${ext}`);
  },
});
exports.upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/image\/(jpeg|jpg|png|webp)/.test(file.mimetype)) cb(null, true);
    else cb(new Error('Only image files allowed.'));
  },
});

exports.getAll = async (req, res, next) => {
  try {
    const { category, search, available } = req.query;
    let sql = `
      SELECT p.*, c.name category_name, c.slug category_slug,
             ROUND((p.selling_price - p.cost_price)/p.selling_price*100,1) margin_pct
      FROM products p
      JOIN categories c ON p.category_id = c.id
      WHERE 1=1`;
    const params = [];
    if (category) { sql += ' AND c.slug=?';     params.push(category); }
    if (search)   { sql += ' AND p.name LIKE ?'; params.push(`%${search}%`); }
    if (available !== undefined) { sql += ' AND p.is_available=?'; params.push(available === 'true' ? 1 : 0); }
    sql += ' ORDER BY c.sort_order, p.name';
    const [rows] = await db.query(sql, params);

    // Fetch ingredients per product
    const [bom] = await db.query(`
      SELECT pi.product_id, i.id, i.name, i.unit, pi.quantity
      FROM product_ingredients pi JOIN ingredients i ON pi.ingredient_id=i.id`);
    const bomMap = {};
    bom.forEach(b => {
      if (!bomMap[b.product_id]) bomMap[b.product_id] = [];
      bomMap[b.product_id].push(b);
    });
    rows.forEach(r => { r.ingredients = bomMap[r.id] || []; });

    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

exports.getOne = async (req, res, next) => {
  try {
    const [rows] = await db.query(
      `SELECT p.*, c.name category_name FROM products p
       JOIN categories c ON p.category_id=c.id WHERE p.id=?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Product not found.' });
    const [bom] = await db.query(
      `SELECT pi.ingredient_id id, i.name, i.unit, pi.quantity
       FROM product_ingredients pi JOIN ingredients i ON pi.ingredient_id=i.id
       WHERE pi.product_id=?`, [req.params.id]);
    rows[0].ingredients = bom;
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const { sku, name, description, category_id, selling_price, cost_price,
            tax_rate, discount_pct, prep_time_mins, barcode, calories,
            is_available, is_featured, ingredients } = req.body;

    if (!sku || !name || !category_id || !selling_price)
      return res.status(400).json({ success: false, message: 'SKU, name, category and price are required.' });

    const image_url = req.file ? `/uploads/products/${req.file.filename}` : null;

    const [result] = await db.query(
      `INSERT INTO products (sku,name,description,category_id,selling_price,cost_price,
        tax_rate,discount_pct,prep_time_mins,image_url,barcode,calories,is_available,is_featured)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [sku, name, description||null, category_id, selling_price, cost_price||0,
       tax_rate||0, discount_pct||0, prep_time_mins||5, image_url, barcode||null,
       calories||null, is_available !== false ? 1 : 0, is_featured ? 1 : 0]
    );
    const pid = result.insertId;

    // Save BOM
    if (ingredients) {
      const ing = typeof ingredients === 'string' ? JSON.parse(ingredients) : ingredients;
      for (const i of ing) {
        await db.query('INSERT INTO product_ingredients VALUES (?,?,?)', [pid, i.id, i.quantity]);
      }
    }
    res.status(201).json({ success: true, message: 'Product created.', data: { id: pid } });
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const { name, description, category_id, selling_price, cost_price,
            tax_rate, discount_pct, prep_time_mins, barcode, calories,
            is_available, is_featured, ingredients } = req.body;

    const sets = [];
    const vals = [];
    const add = (col, val) => { if (val !== undefined) { sets.push(`${col}=?`); vals.push(val); } };

    add('name', name); add('description', description); add('category_id', category_id);
    add('selling_price', selling_price); add('cost_price', cost_price);
    add('tax_rate', tax_rate); add('discount_pct', discount_pct);
    add('prep_time_mins', prep_time_mins); add('barcode', barcode);
    add('calories', calories); add('is_featured', is_featured ? 1 : 0);
    add('is_available', is_available !== undefined ? (is_available ? 1 : 0) : undefined);
    if (req.file) add('image_url', `/uploads/products/${req.file.filename}`);

    if (sets.length) {
      vals.push(req.params.id);
      await db.query(`UPDATE products SET ${sets.join(',')} WHERE id=?`, vals);
    }

    if (ingredients !== undefined) {
      const ing = typeof ingredients === 'string' ? JSON.parse(ingredients) : ingredients;
      await db.query('DELETE FROM product_ingredients WHERE product_id=?', [req.params.id]);
      for (const i of ing) {
        await db.query('INSERT INTO product_ingredients VALUES (?,?,?)', [req.params.id, i.id, i.quantity]);
      }
    }
    res.json({ success: true, message: 'Product updated.' });
  } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
  try {
    await db.query('UPDATE products SET is_available=0 WHERE id=?', [req.params.id]);
    res.json({ success: true, message: 'Product deactivated.' });
  } catch (err) { next(err); }
};

exports.toggleAvailability = async (req, res, next) => {
  try {
    await db.query('UPDATE products SET is_available = NOT is_available WHERE id=?', [req.params.id]);
    res.json({ success: true, message: 'Availability toggled.' });
  } catch (err) { next(err); }
};
