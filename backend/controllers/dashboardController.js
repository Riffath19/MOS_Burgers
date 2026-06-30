const db = require('../config/database');

exports.getSummary = async (req, res, next) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const monthStart = today.substring(0, 7) + '-01';

    const [[todaySales]]  = await db.query(`SELECT COUNT(*) total_orders, IFNULL(SUM(total),0) revenue FROM orders WHERE DATE(created_at)=? AND status='completed'`, [today]);
    const [[monthSales]]  = await db.query(`SELECT COUNT(*) total_orders, IFNULL(SUM(total),0) revenue FROM orders WHERE DATE(created_at)>=? AND status='completed'`, [monthStart]);
    const [[yesterday]]   = await db.query(`SELECT IFNULL(SUM(total),0) revenue FROM orders WHERE DATE(created_at)=DATE_SUB(?,INTERVAL 1 DAY) AND status='completed'`, [today]);
    const [[activeOrders]]= await db.query(`SELECT COUNT(*) cnt FROM orders WHERE status IN('pending','preparing')`);
    const [[customers]]   = await db.query(`SELECT COUNT(*) cnt FROM customers WHERE is_active=1`);
    const [lowStock]      = await db.query(`SELECT COUNT(*) cnt FROM ingredients WHERE current_stock <= min_stock AND is_active=1`);
    const [pending]       = await db.query(`SELECT COUNT(*) cnt FROM refunds WHERE status='pending'`);

    // Hourly chart (today)
    const [hourly] = await db.query(`
      SELECT HOUR(created_at) hour, IFNULL(SUM(total),0) revenue, COUNT(*) orders
      FROM orders WHERE DATE(created_at)=? AND status='completed'
      GROUP BY HOUR(created_at) ORDER BY hour`, [today]);

    // Last 7 days
    const [weekly] = await db.query(`
      SELECT DATE(created_at) date, IFNULL(SUM(total),0) revenue, COUNT(*) orders
      FROM orders WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND status='completed'
      GROUP BY DATE(created_at) ORDER BY date`);

    // Top products today
    const [topProducts] = await db.query(`
      SELECT p.name, SUM(oi.quantity) qty, SUM(oi.line_total) revenue
      FROM order_items oi
      JOIN orders o  ON oi.order_id=o.id
      JOIN products p ON oi.product_id=p.id
      WHERE DATE(o.created_at)=? AND o.status='completed'
      GROUP BY p.id ORDER BY qty DESC LIMIT 5`, [today]);

    // Recent orders
    const [recentOrders] = await db.query(`
      SELECT o.order_no, o.total, o.status, o.payment_method, o.created_at,
             CONCAT(c.first_name,' ',c.last_name) customer_name
      FROM orders o LEFT JOIN customers c ON o.customer_id=c.id
      ORDER BY o.created_at DESC LIMIT 10`);

    // Category sales today
    const [categorySales] = await db.query(`
      SELECT cat.name, SUM(oi.line_total) revenue
      FROM order_items oi
      JOIN orders o      ON oi.order_id=o.id
      JOIN products p    ON oi.product_id=p.id
      JOIN categories cat ON p.category_id=cat.id
      WHERE DATE(o.created_at)=? AND o.status='completed'
      GROUP BY cat.id ORDER BY revenue DESC`, [today]);

    const yRevenue = parseFloat(yesterday.revenue) || 0;
    const tRevenue = parseFloat(todaySales.revenue) || 0;
    const revGrowth = yRevenue > 0 ? (((tRevenue - yRevenue) / yRevenue) * 100).toFixed(1) : 0;

    res.json({
      success: true,
      data: {
        today: {
          orders:   todaySales.total_orders,
          revenue:  tRevenue,
          growth:   parseFloat(revGrowth),
        },
        month: {
          orders:  monthSales.total_orders,
          revenue: parseFloat(monthSales.revenue),
        },
        activeOrders:     activeOrders[0].cnt,
        totalCustomers:   customers.cnt,
        lowStockItems:    lowStock[0].cnt,
        pendingRefunds:   pending[0].cnt,
        hourlyChart:      hourly,
        weeklyChart:      weekly,
        topProducts,
        recentOrders,
        categorySales,
      },
    });
  } catch (err) { next(err); }
};
