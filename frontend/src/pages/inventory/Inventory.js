import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getIngredients, getInventoryAlerts, getInventoryTx, createIngredient, adjustStock, getSuppliers, createPO, getPurchaseOrders } from '../../services/api';
import toast from 'react-hot-toast';
import { Plus, AlertTriangle, ArrowUpDown, ShoppingBag, X, TrendingDown, TrendingUp, Package } from 'lucide-react';

const TABS = ['Stock', 'Alerts', 'Transactions', 'Purchase Orders'];

export default function Inventory() {
  const qc = useQueryClient();
  const [tab, setTab]           = useState('Stock');
  const [addModal, setAddModal] = useState(false);
  const [adjModal, setAdjModal] = useState(null);
  const [poModal, setPoModal]   = useState(false);
  const [form, setForm]         = useState({ code:'', name:'', unit:'pcs', current_stock:0, min_stock:0, reorder_point:0, cost_per_unit:0 });
  const [adjForm, setAdjForm]   = useState({ type:'adjustment', qty_change:0, notes:'' });
  const [poForm, setPoForm]     = useState({ supplier_id:'', expected_date:'', notes:'', items:[] });

  const { data: stockData }   = useQuery({ queryKey: ['ingredients'],       queryFn: getIngredients });
  const { data: alertData }   = useQuery({ queryKey: ['inv-alerts'],        queryFn: getInventoryAlerts });
  const { data: txData }      = useQuery({ queryKey: ['inv-tx'],            queryFn: getInventoryTx });
  const { data: poData }      = useQuery({ queryKey: ['purchase-orders'],   queryFn: getPurchaseOrders });
  const { data: suppData }    = useQuery({ queryKey: ['suppliers'],         queryFn: getSuppliers });

  const ingredients = stockData?.data?.data || [];
  const alerts      = alertData?.data?.data || [];
  const transactions= txData?.data?.data    || [];
  const orders      = poData?.data?.data    || [];
  const suppliers   = suppData?.data?.data  || [];

  const createMut = useMutation({
    mutationFn: createIngredient,
    onSuccess: () => { toast.success('Ingredient added'); setAddModal(false); qc.invalidateQueries(['ingredients']); },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed'),
  });
  const adjMut = useMutation({
    mutationFn: ({ id, data }) => adjustStock(id, data),
    onSuccess: () => { toast.success('Stock adjusted'); setAdjModal(null); qc.invalidateQueries(['ingredients']); qc.invalidateQueries(['inv-tx']); },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed'),
  });
  const poMut = useMutation({
    mutationFn: createPO,
    onSuccess: () => { toast.success('Purchase order created'); setPoModal(false); qc.invalidateQueries(['purchase-orders']); },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed'),
  });

  const stockStatusColor = (s) => ({
    out_of_stock: 'badge-red', critical: 'badge-red', low: 'badge-yellow', ok: 'badge-green'
  }[s] || 'badge-gray');

  const addPoItem = () => setPoForm(f => ({...f, items: [...f.items, { ingredient_id:'', ordered_qty:1, unit_cost:0 }]}));
  const updatePoItem = (i, field, val) => setPoForm(f => { const n=[...f.items]; n[i]={...n[i],[field]:val}; return {...f,items:n}; });

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventory Management</h1>
          <p className="page-subtitle">{alerts.length} items need attention</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setPoModal(true)} className="btn btn-secondary"><ShoppingBag size={15}/> Purchase Order</button>
          <button onClick={() => setAddModal(true)} className="btn btn-primary"><Plus size={15}/> Add Ingredient</button>
        </div>
      </div>

      {/* Alert Banner */}
      {alerts.filter(a => a.stock_status !== 'ok').length > 0 && (
        <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/30 rounded-xl mb-5">
          <AlertTriangle size={18} className="text-red-400 flex-shrink-0"/>
          <div>
            <span className="font-semibold text-red-400">Stock Alert: </span>
            <span className="text-sm text-gray-300">{alerts.filter(a => a.stock_status === 'out_of_stock').length} out of stock, {alerts.filter(a => a.stock_status === 'critical').length} critical, {alerts.filter(a => a.stock_status === 'low').length} low</span>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 mb-5 border-b border-gray-800 pb-0">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${tab===t ? 'border-amber-500 text-amber-400' : 'border-transparent text-gray-400 hover:text-gray-200'}`}>
            {t}
          </button>
        ))}
      </div>

      {/* Stock Tab */}
      {tab === 'Stock' && (
        <div className="card p-0 overflow-hidden">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Code</th><th>Ingredient</th><th>Unit</th><th>Current Stock</th><th>Min Stock</th><th>Reorder At</th><th>Cost/Unit</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {ingredients.map(i => (
                  <tr key={i.id}>
                    <td><code className="text-xs bg-gray-800 px-1.5 py-0.5 rounded">{i.code}</code></td>
                    <td className="font-medium">{i.name}</td>
                    <td className="text-gray-400">{i.unit}</td>
                    <td className={parseFloat(i.current_stock) <= parseFloat(i.min_stock) ? 'text-red-400 font-bold' : 'font-semibold'}>
                      {Number(i.current_stock).toFixed(2)}
                    </td>
                    <td className="text-gray-400">{Number(i.min_stock).toFixed(2)}</td>
                    <td className="text-gray-400">{Number(i.reorder_point).toFixed(2)}</td>
                    <td>LKR {Number(i.cost_per_unit).toLocaleString()}</td>
                    <td><span className={`badge ${stockStatusColor(i.stock_status)}`}>{i.stock_status.replace('_',' ')}</span></td>
                    <td>
                      <button onClick={() => { setAdjModal(i); setAdjForm({type:'adjustment',qty_change:0,notes:''}); }}
                        className="btn btn-ghost btn-sm"><ArrowUpDown size={13}/> Adjust</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Alerts Tab */}
      {tab === 'Alerts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {alerts.filter(a => a.stock_status !== 'ok').map(a => (
            <div key={a.id} className={`card border ${a.stock_status === 'out_of_stock' || a.stock_status === 'critical' ? 'border-red-500/40' : 'border-yellow-500/40'}`}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-semibold">{a.name}</div>
                  <div className="text-xs text-gray-400">{a.code}</div>
                  {a.supplier_name && <div className="text-xs text-gray-500 mt-1">Supplier: {a.supplier_name}</div>}
                </div>
                <span className={`badge ${stockStatusColor(a.stock_status)}`}>{a.stock_status.replace('_',' ')}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div><div className="text-gray-500">Current</div><div className={`font-bold text-lg ${a.stock_status === 'out_of_stock' ? 'text-red-400' : 'text-yellow-400'}`}>{Number(a.current_stock).toFixed(2)} {a.unit}</div></div>
                <div><div className="text-gray-500">Minimum</div><div className="font-semibold">{Number(a.min_stock).toFixed(2)} {a.unit}</div></div>
              </div>
            </div>
          ))}
          {alerts.filter(a => a.stock_status !== 'ok').length === 0 && (
            <div className="col-span-3 text-center py-12 text-gray-500">
              <Package size={40} className="mx-auto mb-3 opacity-30"/>
              <div>All stock levels are healthy!</div>
            </div>
          )}
        </div>
      )}

      {/* Transactions Tab */}
      {tab === 'Transactions' && (
        <div className="card p-0 overflow-hidden">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Ingredient</th><th>Type</th><th>Change</th><th>Before</th><th>After</th><th>By</th><th>Notes</th></tr></thead>
              <tbody>
                {transactions.map(t => (
                  <tr key={t.id}>
                    <td className="text-xs text-gray-400">{new Date(t.created_at).toLocaleString()}</td>
                    <td className="font-medium">{t.ingredient_name}</td>
                    <td><span className={`badge ${t.type==='purchase'||t.type==='return' ? 'badge-green' : t.type==='sale_deduction' ? 'badge-blue' : 'badge-red'}`}>{t.type.replace('_',' ')}</span></td>
                    <td className={parseFloat(t.qty_change) > 0 ? 'text-green-400 font-bold' : 'text-red-400 font-bold'}>
                      {parseFloat(t.qty_change) > 0 ? <TrendingUp size={13} className="inline mr-1"/> : <TrendingDown size={13} className="inline mr-1"/>}
                      {parseFloat(t.qty_change).toFixed(3)} {t.unit}
                    </td>
                    <td className="text-gray-400">{Number(t.qty_before).toFixed(3)}</td>
                    <td className="font-semibold">{Number(t.qty_after).toFixed(3)}</td>
                    <td className="text-gray-400 text-xs">{t.created_by_name}</td>
                    <td className="text-gray-400 text-xs">{t.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Purchase Orders Tab */}
      {tab === 'Purchase Orders' && (
        <div className="card p-0 overflow-hidden">
          <div className="table-wrap">
            <table>
              <thead><tr><th>PO No.</th><th>Supplier</th><th>Status</th><th>Total</th><th>Ordered By</th><th>Expected</th><th>Created</th></tr></thead>
              <tbody>
                {orders.map(o => (
                  <tr key={o.id}>
                    <td><code className="text-xs bg-gray-800 px-1.5 py-0.5 rounded">{o.po_no}</code></td>
                    <td className="font-medium">{o.supplier_name}</td>
                    <td><span className={`badge ${o.status==='received'?'badge-green':o.status==='sent'?'badge-blue':o.status==='cancelled'?'badge-red':'badge-yellow'}`}>{o.status}</span></td>
                    <td className="font-semibold text-amber-400">LKR {Number(o.total_amount).toLocaleString()}</td>
                    <td className="text-gray-400 text-xs">{o.ordered_by_name}</td>
                    <td className="text-gray-400 text-xs">{o.expected_date}</td>
                    <td className="text-gray-400 text-xs">{new Date(o.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Ingredient Modal */}
      {addModal && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header"><h3 className="font-syne font-bold">Add Ingredient</h3><button onClick={() => setAddModal(false)} className="btn btn-ghost btn-sm"><X size={16}/></button></div>
            <div className="modal-body grid grid-cols-2 gap-3">
              <div><label className="label">Code *</label><input className="input" required value={form.code} onChange={e => setForm({...form,code:e.target.value})}/></div>
              <div><label className="label">Name *</label><input className="input" required value={form.name} onChange={e => setForm({...form,name:e.target.value})}/></div>
              <div><label className="label">Unit</label><select className="select" value={form.unit} onChange={e => setForm({...form,unit:e.target.value})}>{['pcs','kg','g','L','ml'].map(u=><option key={u}>{u}</option>)}</select></div>
              <div><label className="label">Current Stock</label><input type="number" step="0.001" className="input" value={form.current_stock} onChange={e => setForm({...form,current_stock:e.target.value})}/></div>
              <div><label className="label">Min Stock</label><input type="number" step="0.001" className="input" value={form.min_stock} onChange={e => setForm({...form,min_stock:e.target.value})}/></div>
              <div><label className="label">Reorder Point</label><input type="number" step="0.001" className="input" value={form.reorder_point} onChange={e => setForm({...form,reorder_point:e.target.value})}/></div>
              <div><label className="label">Cost per Unit (LKR)</label><input type="number" step="0.01" className="input" value={form.cost_per_unit} onChange={e => setForm({...form,cost_per_unit:e.target.value})}/></div>
              <div><label className="label">Supplier</label><select className="select" value={form.supplier_id||''} onChange={e => setForm({...form,supplier_id:e.target.value})}><option value="">None</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setAddModal(false)} className="btn btn-secondary">Cancel</button>
              <button onClick={() => createMut.mutate(form)} disabled={createMut.isPending} className="btn btn-primary">{createMut.isPending ? <div className="loading-spinner w-4 h-4"/> : null} Add Ingredient</button>
            </div>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {adjModal && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header"><h3 className="font-syne font-bold">Adjust Stock — {adjModal.name}</h3><button onClick={() => setAdjModal(null)} className="btn btn-ghost btn-sm"><X size={16}/></button></div>
            <div className="modal-body space-y-3">
              <div className="p-3 bg-gray-800 rounded-lg text-sm">Current: <strong className="text-amber-400">{Number(adjModal.current_stock).toFixed(3)} {adjModal.unit}</strong></div>
              <div><label className="label">Adjustment Type</label>
                <select className="select" value={adjForm.type} onChange={e => setAdjForm({...adjForm,type:e.target.value})}>
                  {['adjustment','purchase','waste','damage','return'].map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
                </select>
              </div>
              <div><label className="label">Quantity Change (use negative to deduct)</label><input type="number" step="0.001" className="input" value={adjForm.qty_change} onChange={e => setAdjForm({...adjForm,qty_change:e.target.value})}/></div>
              <div><label className="label">Notes</label><input className="input" value={adjForm.notes} onChange={e => setAdjForm({...adjForm,notes:e.target.value})}/></div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setAdjModal(null)} className="btn btn-secondary">Cancel</button>
              <button onClick={() => adjMut.mutate({id:adjModal.id, data:adjForm})} disabled={adjMut.isPending} className="btn btn-primary">{adjMut.isPending ? <div className="loading-spinner w-4 h-4"/> : null} Apply Adjustment</button>
            </div>
          </div>
        </div>
      )}

      {/* Create PO Modal */}
      {poModal && (
        <div className="modal-backdrop">
          <div className="modal modal-lg">
            <div className="modal-header"><h3 className="font-syne font-bold">Create Purchase Order</h3><button onClick={() => setPoModal(false)} className="btn btn-ghost btn-sm"><X size={16}/></button></div>
            <div className="modal-body space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Supplier *</label><select required className="select" value={poForm.supplier_id} onChange={e => setPoForm({...poForm,supplier_id:e.target.value})}><option value="">Select supplier…</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
                <div><label className="label">Expected Date</label><input type="date" className="input" value={poForm.expected_date} onChange={e => setPoForm({...poForm,expected_date:e.target.value})}/></div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="label mb-0">Items</label>
                  <button type="button" onClick={addPoItem} className="btn btn-ghost btn-sm text-amber-400"><Plus size={13}/> Add Row</button>
                </div>
                {poForm.items.map((item, i) => (
                  <div key={i} className="grid grid-cols-3 gap-2 mb-2">
                    <select className="select" value={item.ingredient_id} onChange={e => updatePoItem(i,'ingredient_id',e.target.value)}>
                      <option value="">Select ingredient…</option>
                      {ingredients.map(x => <option key={x.id} value={x.id}>{x.name} ({x.unit})</option>)}
                    </select>
                    <input type="number" step="0.001" placeholder="Qty" className="input" value={item.ordered_qty} onChange={e => updatePoItem(i,'ordered_qty',e.target.value)}/>
                    <input type="number" step="0.01" placeholder="Unit Cost (LKR)" className="input" value={item.unit_cost} onChange={e => updatePoItem(i,'unit_cost',e.target.value)}/>
                  </div>
                ))}
                {poForm.items.length > 0 && (
                  <div className="text-right text-sm font-bold text-amber-400">
                    Total: LKR {poForm.items.reduce((s,i) => s + (parseFloat(i.ordered_qty)||0)*(parseFloat(i.unit_cost)||0), 0).toLocaleString()}
                  </div>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setPoModal(false)} className="btn btn-secondary">Cancel</button>
              <button onClick={() => poMut.mutate(poForm)} disabled={poMut.isPending || !poForm.supplier_id || !poForm.items.length} className="btn btn-primary">{poMut.isPending ? <div className="loading-spinner w-4 h-4"/> : null} Create PO</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
