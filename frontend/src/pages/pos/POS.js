import React, { useState, useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getProducts, getCategories, getCustomers, createOrder, getReceipt } from '../../services/api';
import toast from 'react-hot-toast';
import { Search, Plus, Minus, Trash2, User, Receipt, X, CheckCircle } from 'lucide-react';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

const fmt = (n) => Number(n || 0).toLocaleString('en-LK', { minimumFractionDigits: 2 });

export default function POS() {
  const qc = useQueryClient();
  const [cart, setCart]           = useState([]);
  const [categoryFilter, setCat]  = useState('all');
  const [search, setSearch]       = useState('');
  const [customer, setCustomer]   = useState(null);
  const [customerSearch, setCustS]= useState('');
  const [discountPct, setDiscount]= useState(0);
  const [payMethod, setPayMethod] = useState('cash');
  const [paidAmt, setPaidAmt]     = useState('');
  const [orderType, setOrderType] = useState('dine_in');
  const [tableNo, setTableNo]     = useState('');
  const [notes, setNotes]         = useState('');
  const [receipt, setReceipt]     = useState(null);
  const [showPayment, setShowPay] = useState(false);
  const [TAX_RATE]                = useState(8);

  const { data: prodsData } = useQuery({ queryKey: ['pos-products'], queryFn: () => getProducts({ available: true }) });
  const { data: catsData }  = useQuery({ queryKey: ['categories'],   queryFn: getCategories });
  const { data: custsData } = useQuery({
    queryKey: ['customers-search', customerSearch],
    queryFn:  () => getCustomers({ search: customerSearch }),
    enabled:  customerSearch.length > 1,
  });

  const createMutation = useMutation({
    mutationFn: createOrder,
    onSuccess: async (res) => {
      const d = res.data.data;
      toast.success(`Order ${d.orderNo} placed!`);
      setCart([]); setDiscount(0); setPaidAmt(''); setCustomer(null);
      setShowPay(false);
      qc.invalidateQueries(['dashboard']);
      try {
        const full = await getReceipt(d.id);
        setReceipt(full.data.data);   // full order + items + cashier + customer + store config
      } catch {
        setReceipt(d);                // fallback to the bare data if the fetch fails
      }
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Order failed'),
  });

  const products  = prodsData?.data?.data || [];
  const categories= catsData?.data?.data  || [];

  const filtered = useMemo(() => products.filter(p => {
    const matchCat = categoryFilter === 'all' || p.category_slug === categoryFilter;
    const matchSrch= !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.includes(search);
    return matchCat && matchSrch;
  }), [products, categoryFilter, search]);

  const addToCart = useCallback((product) => {
    if (!product.is_available) return;
    setCart(prev => {
      const idx = prev.findIndex(i => i.product_id === product.id);
      if (idx >= 0) {
        const n = [...prev];
        n[idx] = { ...n[idx], quantity: n[idx].quantity + 1 };
        return n;
      }
      return [...prev, { product_id: product.id, name: product.name, sku: product.sku,
        price: parseFloat(product.selling_price), discount_pct: parseFloat(product.discount_pct),
        quantity: 1, image_url: product.image_url ? `http://localhost:5000${product.image_url}` : null }];
    });
  }, []);

  const updateQty = (id, delta) => {
    setCart(prev => prev.map(i => i.product_id === id
      ? { ...i, quantity: Math.max(0, i.quantity + delta) }
      : i).filter(i => i.quantity > 0));
  };
  const removeItem = (id) => setCart(prev => prev.filter(i => i.product_id !== id));

  const subtotal  = cart.reduce((s, i) => s + i.price * i.quantity * (1 - i.discount_pct/100), 0);
  const discAmt   = subtotal * (discountPct / 100);
  const taxAmt    = (subtotal - discAmt) * (TAX_RATE / 100);
  const total     = subtotal - discAmt + taxAmt;
  const change    = payMethod === 'cash' ? Math.max(0, (parseFloat(paidAmt) || 0) - total) : 0;

  const placeOrder = () => {
    if (!cart.length) return toast.error('Cart is empty');
    if (payMethod === 'cash' && parseFloat(paidAmt) < total)
      return toast.error('Insufficient payment');
    createMutation.mutate({
      customer_id:    customer?.id || null,
      items:          cart.map(i => ({ product_id: i.product_id, quantity: i.quantity, discount_pct: i.discount_pct })),
      order_type:     orderType,
      table_no:       tableNo || null,
      discount_pct:   discountPct,
      payment_method: payMethod,
      paid_amount:    parseFloat(paidAmt) || total,
      notes,
    });
  };

  const printReceipt = (r) => {
    if (!r) return;
    const cfg   = r.config || {};
    const items = r.items || cart.map(i => ({
      product_name: i.name, quantity: i.quantity, unit_price: i.price, line_total: i.price * i.quantity,
    }));
    const storeName = cfg.restaurant_name    || 'MOS BURGERS';
    const storeAddr = cfg.restaurant_address || '';
    const storePhone= cfg.restaurant_phone   || '';
    const footerMsg = cfg.receipt_footer     || 'Thank you for choosing us!';

    const orderNo   = r.order_no || r.orderNo;
    const dateStr   = new Date(r.created_at || Date.now()).toLocaleString('en-LK');
    const cashier   = r.cashier_name || 'N/A';
    const custName  = r.customer_name && !r.customer_name.startsWith('Walk-in') ? r.customer_name : null;
    const orderType = (r.order_type || 'dine_in').replace('_', ' ');
    const tableNoV  = r.table_no || null;

    const subtotalV = parseFloat(r.subtotal ?? subtotal);
    const discAmtV  = parseFloat(r.discount_amt ?? discAmt);
    const taxAmtV   = parseFloat(r.tax_amt ?? r.taxAmt ?? taxAmt);
    const totalV    = parseFloat(r.total ?? total);
    const paidV     = parseFloat(r.paid_amount ?? paidAmt ?? totalV);
    const changeV   = parseFloat(r.change_amount ?? r.changeAmt ?? change);
    const payMeth   = (r.payment_method || payMethod).toUpperCase();

    const WIDTH = 80;           // mm, standard thermal receipt width
    const MARGIN = 5;
    const CONTENT_W = WIDTH - MARGIN * 2;

    // ── Estimate height dynamically so nothing gets cut off ──
    let estLines = 14 + items.length * 2;                 // header/footer/base lines
    const doc = new jsPDF({ unit: 'mm', format: [WIDTH, Math.max(150, estLines * 5 + 40)] });

    let y = 8;
    const center = (txt, size = 10, bold = false) => {
      doc.setFontSize(size);
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.text(txt, WIDTH / 2, y, { align: 'center' });
      y += size * 0.42 + 1.5;
    };
    const line = () => { doc.setLineDash([1, 1]); doc.line(MARGIN, y, WIDTH - MARGIN, y); doc.setLineDash([]); y += 4; };
    const row = (left, right, size = 8, bold = false) => {
      doc.setFontSize(size);
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.text(left, MARGIN, y);
      doc.text(right, WIDTH - MARGIN, y, { align: 'right' });
      y += size * 0.42 + 1.8;
    };

    // ── Header ──
    center(storeName, 13, true);
    if (storeAddr)  center(storeAddr, 7.5);
    if (storePhone) center(`Tel: ${storePhone}`, 7.5);
    y += 1; line();

    // ── Order meta ──
    row('Order No:', orderNo, 8, true);
    row('Date:', dateStr, 7.5);
    row('Cashier:', cashier, 7.5);
    row('Type:', orderType, 7.5);
    if (tableNoV) row('Table:', String(tableNoV), 7.5);
    if (custName) row('Customer:', custName, 7.5);
    line();

    // ── Items ──
    doc.setFontSize(7.5); doc.setFont('helvetica', 'bold');
    doc.text('ITEM', MARGIN, y);
    doc.text('TOTAL', WIDTH - MARGIN, y, { align: 'right' });
    y += 4;
    doc.setFont('helvetica', 'normal');

    items.forEach(it => {
      const nameLines = doc.splitTextToSize(it.product_name || it.name, CONTENT_W - 15);
      nameLines.forEach((ln, idx) => {
        doc.setFontSize(8);
        doc.text(ln, MARGIN, y);
        if (idx === 0) {
          doc.text(`LKR ${fmt(it.line_total ?? (it.price * it.quantity))}`, WIDTH - MARGIN, y, { align: 'right' });
        }
        y += 3.6;
      });
      doc.setFontSize(7);
      doc.setTextColor(90);
      doc.text(`  ${it.quantity} x LKR ${fmt(it.unit_price ?? it.price)}`, MARGIN, y);
      doc.setTextColor(0);
      y += 4.2;
    });

    line();

    // ── Totals ──
    row('Subtotal:', `LKR ${fmt(subtotalV)}`, 8);
    if (discAmtV > 0) row('Discount:', `- LKR ${fmt(discAmtV)}`, 8);
    row(`Tax (${cfg.tax_rate || TAX_RATE}%):`, `LKR ${fmt(taxAmtV)}`, 8);
    y += 0.5; line();
    row('TOTAL:', `LKR ${fmt(totalV)}`, 11, true);
    y += 1; line();

    // ── Payment ──
    row('Payment Method:', payMeth, 7.5);
    row('Amount Paid:', `LKR ${fmt(paidV)}`, 7.5);
    row('Change:', `LKR ${fmt(changeV)}`, 7.5);

    // ── Footer ──
    y += 2; line();
    center(footerMsg, 8, true);
    center('Powered by MOS Burgers POS', 6.5);

    doc.save(`receipt-${orderNo}.pdf`);
  };

  return (
    <div className="pos-layout" style={{ height: '100vh', margin: '-24px' }}>
      {/* LEFT — Menu */}
      <div className="pos-menu bg-gray-950">
        {/* Search & filters */}
        <div className="flex gap-2 mb-4">
          <div className="search-bar flex-1">
            <Search size={14} className="text-gray-500 flex-shrink-0" />
            <input placeholder="Search menu…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="select w-auto" value={orderType} onChange={e => setOrderType(e.target.value)}>
            <option value="dine_in">Dine In</option>
            <option value="takeaway">Takeaway</option>
            <option value="delivery">Delivery</option>
          </select>
        </div>

        {/* Categories */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
          <button onClick={() => setCat('all')}
            className={`btn btn-sm flex-shrink-0 ${categoryFilter==='all' ? 'btn-primary' : 'btn-secondary'}`}>
            All
          </button>
          {categories.map(c => (
            <button key={c.id} onClick={() => setCat(c.slug)}
              className={`btn btn-sm flex-shrink-0 ${categoryFilter===c.slug ? 'btn-primary' : 'btn-secondary'}`}>
              {c.name}
            </button>
          ))}
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {filtered.map(p => (
            <div key={p.id}
              className={`product-card ${!p.is_available ? 'unavailable' : ''}`}
              onClick={() => addToCart(p)}>
              <div className="aspect-square rounded-lg bg-gray-800 mb-2 overflow-hidden flex items-center justify-center text-3xl relative">
  <span>🍔</span>
  {p.image_url && (
    <img
      src={p.image_url}
      alt={p.name}
      className="w-full h-full object-cover absolute inset-0"
      onLoad={(e) => { e.target.previousSibling.style.display = 'none'; }}
      onError={(e) => { e.target.style.display = 'none'; }}
    />
  )}
</div>
              <div className="text-xs font-semibold leading-tight mb-1 truncate">{p.name}</div>
              <div className="text-amber-400 font-bold text-sm">LKR {fmt(p.selling_price)}</div>
              {p.discount_pct > 0 && <div className="text-green-400 text-xs">{p.discount_pct}% off</div>}
            </div>
          ))}
        </div>
      </div>

      {/* RIGHT — Cart */}
      <div className="pos-cart">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
          <span className="font-syne font-bold">Order Cart</span>
          <span className="badge badge-blue">{cart.length} items</span>
        </div>

        {/* Customer */}
        <div className="px-4 py-2 border-b border-gray-700">
          {customer ? (
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400"><User size={14}/></div>
              <div className="flex-1 text-sm">
                <div className="font-semibold">{customer.first_name} {customer.last_name}</div>
                <div className="text-xs text-gray-400">{customer.loyalty_points} pts</div>
              </div>
              <button onClick={() => setCustomer(null)} className="text-gray-500 hover:text-red-400"><X size={14}/></button>
            </div>
          ) : (
            <div className="relative">
              <input className="input text-xs py-1.5" placeholder="Search customer (optional)…"
                value={customerSearch} onChange={e => setCustS(e.target.value)} />
              {custsData?.data?.data?.length > 0 && customerSearch && (
                <div className="absolute top-full left-0 right-0 bg-gray-800 border border-gray-600 rounded-lg z-10 mt-1 max-h-32 overflow-y-auto">
                  {custsData.data.data.map(c => (
                    <div key={c.id} className="px-3 py-2 text-xs cursor-pointer hover:bg-gray-700"
                      onClick={() => { setCustomer(c); setCustS(''); }}>
                      {c.first_name} {c.last_name} — {c.phone}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-3 py-2">
          {!cart.length ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <div className="text-4xl mb-2">🛒</div>
              <div className="text-sm">Cart is empty</div>
              <div className="text-xs">Tap a menu item to add</div>
            </div>
          ) : cart.map(item => (
            <div key={item.product_id} className="flex items-center gap-2 py-2 border-b border-gray-800">
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold truncate">{item.name}</div>
                <div className="text-amber-400 text-xs">LKR {fmt(item.price)}</div>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => updateQty(item.product_id, -1)} className="w-6 h-6 rounded bg-gray-700 hover:bg-gray-600 flex items-center justify-center">
                  <Minus size={10}/>
                </button>
                <span className="text-xs font-bold w-6 text-center">{item.quantity}</span>
                <button onClick={() => updateQty(item.product_id, 1)} className="w-6 h-6 rounded bg-gray-700 hover:bg-gray-600 flex items-center justify-center">
                  <Plus size={10}/>
                </button>
              </div>
              <div className="text-xs font-bold w-16 text-right">
                LKR {fmt(item.price * item.quantity * (1 - item.discount_pct/100))}
              </div>
              <button onClick={() => removeItem(item.product_id)} className="text-gray-600 hover:text-red-400">
                <Trash2 size={12}/>
              </button>
            </div>
          ))}
        </div>

        {/* Totals & Payment */}
        {cart.length > 0 && (
          <div className="border-t border-gray-700 p-4 space-y-3">
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="label text-xs">Discount %</label>
                <input type="number" min="0" max="100" value={discountPct}
                  onChange={e => setDiscount(parseFloat(e.target.value)||0)}
                  className="input text-xs py-1.5" />
              </div>
              {orderType === 'dine_in' && (
                <div className="flex-1">
                  <label className="label text-xs">Table No.</label>
                  <input value={tableNo} onChange={e => setTableNo(e.target.value)} className="input text-xs py-1.5" placeholder="T01" />
                </div>
              )}
            </div>
            <div className="text-xs space-y-1 text-gray-400">
              <div className="flex justify-between"><span>Subtotal</span><span>LKR {fmt(subtotal)}</span></div>
              {discAmt > 0 && <div className="flex justify-between text-green-400"><span>Discount ({discountPct}%)</span><span>-LKR {fmt(discAmt)}</span></div>}
              <div className="flex justify-between"><span>Tax ({TAX_RATE}%)</span><span>LKR {fmt(taxAmt)}</span></div>
              <div className="flex justify-between font-bold text-white text-sm border-t border-gray-700 pt-1 mt-1">
                <span>TOTAL</span><span className="text-amber-400">LKR {fmt(total)}</span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {['cash','card','split'].map(m => (
                <button key={m} onClick={() => setPayMethod(m)}
                  className={`btn btn-sm justify-center capitalize ${payMethod===m ? 'btn-primary' : 'btn-secondary'}`}>
                  {m}
                </button>
              ))}
            </div>
            {payMethod === 'cash' && (
              <div>
                <label className="label text-xs">Cash Received</label>
                <input type="number" value={paidAmt} onChange={e => setPaidAmt(e.target.value)}
                  className="input text-xs py-1.5" placeholder={`Min: LKR ${fmt(total)}`} />
                {parseFloat(paidAmt) > 0 && <div className="text-green-400 text-xs mt-1">Change: LKR {fmt(change)}</div>}
              </div>
            )}
            <button onClick={placeOrder} disabled={createMutation.isPending}
              className="btn btn-primary w-full justify-center text-sm">
              {createMutation.isPending ? <><div className="loading-spinner w-4 h-4"/>Processing…</> : <>
                <CheckCircle size={16}/> Place Order
              </>}
            </button>
          </div>
        )}
      </div>

      {/* Receipt Modal */}
      {receipt && (
        <div className="modal-backdrop" onClick={() => setReceipt(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="font-syne font-bold">Order Placed!</h3>
                <p className="text-gray-400 text-xs">{receipt.orderNo}</p>
              </div>
              <button onClick={() => setReceipt(null)} className="btn btn-ghost btn-sm"><X size={16}/></button>
            </div>
            <div className="modal-body text-center">
              <div className="text-5xl mb-3">✅</div>
              <div className="text-2xl font-bold text-amber-400 mb-1">LKR {fmt(receipt.total)}</div>
              <div className="text-gray-400 text-sm mb-1">Change: LKR {fmt(receipt.changeAmt)}</div>
              <div className="text-gray-400 text-xs">Tax: LKR {fmt(receipt.taxAmt)}</div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setReceipt(null)} className="btn btn-secondary">Close</button>
              <button onClick={() => printReceipt(receipt)} className="btn btn-primary">
                <Receipt size={14}/> Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
