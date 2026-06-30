/**
 * MOS Burgers — Database Seed Script
 * Run: node scripts/seed.js
 * Populates real Sri Lankan restaurant menu data
 */
require('dotenv').config();
const db     = require('../config/database');
const bcrypt = require('bcryptjs');

async function seed() {
  console.log('🌱 Seeding MOS Burgers database…\n');

  // ── Suppliers ─────────────────────────────────────────────
  console.log('  → Suppliers');
  await db.query(`INSERT IGNORE INTO suppliers (code,name,contact_name,phone,email,address,payment_terms) VALUES
    ('SUP-001','Lanka Meat Co.','Sunil Perera','0112223344','sunil@lankameat.lk','Peliyagoda, Colombo','Net 30'),
    ('SUP-002','Fresh Veggie Mart','Kamala Silva','0112334455','kamala@freshveg.lk','Dambulla','Net 15'),
    ('SUP-003','Ceylon Dairy Ltd','Nimal Fernando','0112445566','nimal@ceylondairy.lk','Ambewela','Net 30'),
    ('SUP-004','Star Beverages','Ruwan Gunasena','0112556677','ruwan@starbev.lk','Colombo 14','Prepaid')
  `);

  // ── Ingredients ───────────────────────────────────────────
  console.log('  → Ingredients');
  await db.query(`INSERT IGNORE INTO ingredients (code,name,unit,current_stock,min_stock,reorder_point,cost_per_unit,supplier_id) VALUES
    ('ING-001','Beef Patty',        'pcs',  200, 50,  80,  95.00, 1),
    ('ING-002','Chicken Fillet',    'pcs',  150, 40,  60,  80.00, 1),
    ('ING-003','Burger Bun',        'pcs',  250, 60,  100, 25.00, 2),
    ('ING-004','Submarine Roll',    'pcs',  100, 30,  50,  30.00, 2),
    ('ING-005','Cheddar Cheese Slice','pcs',300,80,  120, 35.00, 3),
    ('ING-006','Lettuce Leaf',      'pcs',  400, 100, 150, 5.00,  2),
    ('ING-007','Tomato Slice',      'pcs',  500, 100, 150, 4.00,  2),
    ('ING-008','Onion Rings',       'pcs',  300, 80,  120, 3.00,  2),
    ('ING-009','Burger Sauce',      'g',    5000,1000,2000,0.20,  2),
    ('ING-010','Mayonnaise',        'g',    3000,500, 1000,0.25,  2),
    ('ING-011','French Fries',      'g',    8000,2000,3000,0.15,  2),
    ('ING-012','Coca-Cola Can',     'pcs',  120, 30,  50,  60.00, 4),
    ('ING-013','Sprite Can',        'pcs',  100, 30,  50,  60.00, 4),
    ('ING-014','Mango Juice Bottle','pcs',  80,  20,  40,  75.00, 4),
    ('ING-015','Spaghetti',         'g',    5000,1000,2000,0.18,  2),
    ('ING-016','Pasta Sauce',       'g',    4000,800, 1500,0.22,  2),
    ('ING-017','Chocolate Sundae Mix','g',  2000,500, 800, 0.40,  3),
    ('ING-018','Vanilla Ice Cream', 'g',    3000,600, 1000,0.35,  3),
    ('ING-019','Jalapeño',          'pcs',  200, 50,  80,  8.00,  2),
    ('ING-020','Bacon Strip',       'pcs',  150, 40,  60,  55.00, 1)
  `);

  // ── Products ──────────────────────────────────────────────
  console.log('  → Products');
  const products = [
    // Burgers (cat 1)
    ['PRD-001','MOS Classic Burger',    'Our signature beef burger with fresh lettuce, tomato and secret sauce', 1, 890,  320, 8, 0, 8,  '🍔'],
    ['PRD-002','Double Smash Burger',   'Double beef patties with extra cheese and caramelised onions',         1, 1190, 420, 8, 0, 10, '🍔'],
    ['PRD-003','Crispy Chicken Burger', 'Crispy fried chicken fillet with coleslaw and honey mustard',          1, 850,  290, 8, 0, 7,  '🍗'],
    ['PRD-004','Spicy Jalapeño Burger', 'Beef burger loaded with jalapeños and sriracha mayo',                  1, 950,  340, 8, 5, 8,  '🌶️'],
    ['PRD-005','Bacon Cheese Burger',   'Classic burger topped with crispy bacon and extra cheddar',            1, 1090, 390, 8, 0, 9,  '🥓'],
    // Submarines (cat 2)
    ['PRD-006','Chicken Submarine',     'Toasted sub with grilled chicken, veggies and garlic sauce',           2, 750,  260, 8, 0, 6,  '🥖'],
    ['PRD-007','Beef Submarine',        'Hearty beef sub with cheese, pickles and mustard',                     2, 890,  310, 8, 0, 7,  '🥖'],
    // Fries (cat 3)
    ['PRD-008','Regular Fries',         'Crispy golden fries with seasoning',                                   3, 350,  80,  8, 0, 4,  '🍟'],
    ['PRD-009','Large Fries',           'Large portion crispy fries',                                           3, 450,  110, 8, 0, 4,  '🍟'],
    ['PRD-010','Loaded Cheese Fries',   'Fries topped with melted cheddar and jalapeños',                       3, 590,  160, 8, 0, 5,  '🧀'],
    // Chicken (cat 4)
    ['PRD-011','Chicken Strips (3pc)',  '3 crispy chicken strips with dipping sauce',                           4, 690,  220, 8, 0, 7,  '🍗'],
    ['PRD-012','Chicken Strips (6pc)',  '6 crispy chicken strips with two dipping sauces',                      4, 1190, 400, 8, 5, 7,  '🍗'],
    // Pasta (cat 5)
    ['PRD-013','Bolognese Pasta',       'Spaghetti with rich beef bolognese sauce',                             5, 690,  230, 8, 0, 12, '🍝'],
    ['PRD-014','Creamy Chicken Pasta',  'Penne pasta with grilled chicken in cream sauce',                      5, 750,  260, 8, 0, 12, '🍝'],
    // Beverages (cat 6)
    ['PRD-015','Coca-Cola',             'Chilled Coca-Cola can 330ml',                                          6, 150,  60,  8, 0, 1,  '🥤'],
    ['PRD-016','Sprite',                'Chilled Sprite can 330ml',                                             6, 150,  60,  8, 0, 1,  '🥤'],
    ['PRD-017','Mango Juice',           'Fresh mango juice 250ml bottle',                                       6, 200,  75,  8, 0, 1,  '🧃'],
    // Desserts (cat 7)
    ['PRD-018','Chocolate Sundae',      'Rich chocolate ice cream sundae with toppings',                        7, 490,  140, 8, 0, 5,  '🍫'],
    ['PRD-019','Vanilla Soft Serve',    'Classic soft serve vanilla ice cream',                                 7, 350,  100, 8, 0, 4,  '🍦'],
    // Combos (cat 8)
    ['PRD-020','Classic Combo',         'MOS Classic Burger + Regular Fries + Any Cold Drink',                  8, 1190, 460, 8,10, 8,  '🍱'],
    ['PRD-021','Chicken Combo',         'Crispy Chicken Burger + Regular Fries + Any Cold Drink',               8, 1090, 430, 8,10, 8,  '🍱'],
    ['PRD-022','Family Combo (4 pax)',  '4 Classic Burgers + 2 Large Fries + 4 Drinks',                        8, 4290,1640, 8,15, 8,  '🍱'],
  ];

  for (const p of products) {
    await db.query(`INSERT IGNORE INTO products
      (sku,name,description,category_id,selling_price,cost_price,tax_rate,discount_pct,prep_time_mins,is_available,is_featured)
      VALUES (?,?,?,?,?,?,?,?,?,1,?)`,
      [...p.slice(0,9), p[1].includes('Classic')||p[1].includes('Combo') ? 1 : 0]
    );
  }

  // ── BOM (Bill of Materials) ───────────────────────────────
  console.log('  → Product Ingredients (BOM)');
  const bom = [
    // Classic Burger
    { name:'MOS Classic Burger', ingredients: [{name:'Beef Patty',qty:1},{name:'Burger Bun',qty:1},{name:'Cheddar Cheese Slice',qty:1},{name:'Lettuce Leaf',qty:2},{name:'Tomato Slice',qty:2},{name:'Onion Rings',qty:3},{name:'Burger Sauce',qty:20}] },
    // Double Smash
    { name:'Double Smash Burger', ingredients: [{name:'Beef Patty',qty:2},{name:'Burger Bun',qty:1},{name:'Cheddar Cheese Slice',qty:2},{name:'Onion Rings',qty:4},{name:'Burger Sauce',qty:25}] },
    // Crispy Chicken
    { name:'Crispy Chicken Burger', ingredients: [{name:'Chicken Fillet',qty:1},{name:'Burger Bun',qty:1},{name:'Lettuce Leaf',qty:2},{name:'Mayonnaise',qty:20}] },
    // Regular Fries
    { name:'Regular Fries', ingredients: [{name:'French Fries',qty:150}] },
    // Large Fries
    { name:'Large Fries', ingredients: [{name:'French Fries',qty:250}] },
    // Bolognese
    { name:'Bolognese Pasta', ingredients: [{name:'Spaghetti',qty:200},{name:'Beef Patty',qty:1},{name:'Pasta Sauce',qty:150}] },
    // Coke
    { name:'Coca-Cola', ingredients: [{name:'Coca-Cola Can',qty:1}] },
    { name:'Sprite',    ingredients: [{name:'Sprite Can',qty:1}] },
    { name:'Mango Juice',ingredients:[{name:'Mango Juice Bottle',qty:1}] },
  ];

  // Resolve product ids and ingredient ids
  const [prods] = await db.query('SELECT id, name FROM products');
  const [ings]  = await db.query('SELECT id, name FROM ingredients');
  const prodMap = Object.fromEntries(prods.map(p => [p.name, p.id]));
  const ingMap  = Object.fromEntries(ings.map(i => [i.name, i.id]));

  for (const item of bom) {
    const pid = prodMap[item.name];
    if (!pid) continue;
    for (const ing of item.ingredients) {
      const iid = ingMap[ing.name];
      if (!iid) continue;
      await db.query('INSERT IGNORE INTO product_ingredients VALUES (?,?,?)', [pid, iid, ing.qty]);
    }
  }

  // ── Sample customers ─────────────────────────────────────
  console.log('  → Sample Customers');
  await db.query(`INSERT IGNORE INTO customers (customer_no,first_name,last_name,phone,email,loyalty_points,total_spent,visit_count) VALUES
    ('CUST-0001','Saman','Perera','0771234567','saman@email.com',245,24500,18),
    ('CUST-0002','Nadeeka','Silva','0772345678','nadeeka@email.com',180,18000,12),
    ('CUST-0003','Kasun','Fernando','0773456789','kasun@email.com',320,32000,24),
    ('CUST-0004','Amaya','Jayawardena','0774567890','amaya@email.com',95,9500,7),
    ('CUST-0005','Ruwan','Gunasekara','0775678901','ruwan@email.com',410,41000,30)
  `);

  console.log('\n✅ Seed complete!\n');
  console.log('Default login: admin@mosburgers.lk / Admin@123\n');
  process.exit(0);
}

seed().catch(err => { console.error('Seed failed:', err); process.exit(1); });
