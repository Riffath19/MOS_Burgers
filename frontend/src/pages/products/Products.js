import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getProducts, getCategories, getIngredients, createProduct, updateProduct, deleteProduct, toggleProduct } from '../../services/api';
import toast from 'react-hot-toast';
import { Plus, Search, Edit2, Trash2, ToggleLeft, ToggleRight, X, Upload, Package2 } from 'lucide-react';

const EMPTY = { sku:'', name:'', description:'', category_id:'', selling_price:'', cost_price:'',
  tax_rate:'', discount_pct:'0', prep_time_mins:'5', barcode:'', calories:'',
  is_available: true, is_featured: false, ingredients:[] };

export default function Products() {
  const qc = useQueryClient();
  const [modal, setModal]     = useState(null); // null | 'add' | 'edit'
  const [form, setForm]       = useState(EMPTY);
  const [imageFile, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [search, setSearch]   = useState('');
  const [catFilter, setCat]   = useState('');

  const { data: prodsData, isLoading } = useQuery({ queryKey: ['products', search, catFilter], queryFn: () => getProducts({ search, category: catFilter || undefined }) });
  const { data: catsData }  = useQuery({ queryKey: ['categories'],  queryFn: getCategories });
  const { data: ingsData }  = useQuery({ queryKey: ['ingredients'], queryFn: () => getIngredients() });

  const products    = prodsData?.data?.data    || [];
  const categories  = catsData?.data?.data     || [];
  const ingredients = ingsData?.data?.data     || [];

  const saveMut = useMutation({
    mutationFn: (fd) => modal === 'edit' ? updateProduct(form.id, fd) : createProduct(fd),
    onSuccess: () => { toast.success(`Product ${modal === 'edit' ? 'updated' : 'created'}`); closeModal(); qc.invalidateQueries(['products']); },
    onError: (e) => toast.error(e.response?.data?.message || 'Save failed'),
  });
  const deleteMut = useMutation({
    mutationFn: deleteProduct,
    onSuccess: () => { toast.success('Product deactivated'); qc.invalidateQueries(['products']); },
  });
  const toggleMut = useMutation({
    mutationFn: toggleProduct,
    onSuccess: () => qc.invalidateQueries(['products']),
  });

  const openAdd  = () => { setForm(EMPTY); setImage(null); setPreview(null); setModal('add'); };
  const openEdit = (p) => {
    setForm({ ...p, ingredients: p.ingredients || [] });
    setPreview(p.image_url ? (p.image_url.startsWith('/') ? `http://localhost:5000${p.image_url}` : p.image_url) : null);
    setImage(null); setModal('edit');
  };
  const closeModal = () => { setModal(null); setForm(EMPTY); setImage(null); setPreview(null); };

  const handleImageChange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    setImage(f);
    setPreview(URL.createObjectURL(f));
  };

  const addIngredient = () => setForm(f => ({ ...f, ingredients: [...f.ingredients, { id: '', quantity: '', name: '' }] }));
  const updateIng = (i, field, val) => setForm(f => {
    const n = [...f.ingredients];
    n[i] = { ...n[i], [field]: val };
    if (field === 'id') {
      const ing = ingredients.find(x => String(x.id) === String(val));
      if (ing) n[i].name = ing.name;
    }
    return { ...f, ingredients: n };
  });
  const removeIng = (i) => setForm(f => ({ ...f, ingredients: f.ingredients.filter((_,j) => j !== i) }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (k === 'ingredients') fd.append('ingredients', JSON.stringify(v.filter(i => i.id)));
      else if (v !== null && v !== undefined) fd.append(k, v);
    });
    if (imageFile) fd.append('image', imageFile);
    saveMut.mutate(fd);
  };

  const margin = (sp, cp) => sp > 0 ? (((sp - cp) / sp) * 100).toFixed(1) : 0;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div><h1 className="page-title">Menu Items</h1><p className="page-subtitle">{products.length} products</p></div>
        <button onClick={openAdd} className="btn btn-primary"><Plus size={16}/>Add Product</button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-5">
        <div className="search-bar flex-1">
          <Search size={14} className="text-gray-500"/>
          <input placeholder="Search products…" value={search} onChange={e => setSearch(e.target.value)}/>
        </div>
        <select className="select w-48" value={catFilter} onChange={e => setCat(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Product</th><th>SKU</th><th>Category</th><th>Price</th><th>Cost</th><th>Margin</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan="8" className="text-center py-10"><div className="loading-spinner mx-auto"/></td></tr>
              ) : products.map(p => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-gray-800 flex items-center justify-center overflow-hidden flex-shrink-0">
                        {p.image_url ? <img src={`http://localhost:5000${p.image_url}`} alt="" className="w-full h-full object-cover"/> : <Package2 size={16} className="text-gray-600"/>}
                      </div>
                      <div><div className="font-semibold text-sm">{p.name}</div><div className="text-xs text-gray-400">{p.prep_time_mins}min prep</div></div>
                    </div>
                  </td>
                  <td><code className="text-xs bg-gray-800 px-1.5 py-0.5 rounded">{p.sku}</code></td>
                  <td><span className="badge badge-blue">{p.category_name}</span></td>
                  <td className="font-semibold text-amber-400">LKR {Number(p.selling_price).toLocaleString()}</td>
                  <td className="text-gray-400">LKR {Number(p.cost_price).toLocaleString()}</td>
                  <td><span className={`badge ${parseFloat(margin(p.selling_price, p.cost_price)) > 30 ? 'badge-green' : 'badge-yellow'}`}>{margin(p.selling_price, p.cost_price)}%</span></td>
                  <td>
                    <button onClick={() => toggleMut.mutate(p.id)} className="text-gray-400 hover:text-amber-400">
                      {p.is_available ? <ToggleRight size={20} className="text-green-400"/> : <ToggleLeft size={20}/>}
                    </button>
                  </td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(p)} className="btn btn-ghost btn-sm"><Edit2 size={13}/></button>
                      <button onClick={() => { if(window.confirm('Deactivate this product?')) deleteMut.mutate(p.id); }} className="btn btn-ghost btn-sm text-red-400"><Trash2 size={13}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {modal && (
        <div className="modal-backdrop">
          <div className="modal modal-lg">
            <div className="modal-header">
              <h3 className="font-syne font-bold">{modal === 'edit' ? 'Edit Product' : 'Add Product'}</h3>
              <button onClick={closeModal} className="btn btn-ghost btn-sm"><X size={16}/></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body grid grid-cols-2 gap-4">
                {/* Image */}
                <div className="col-span-2">
                  <label className="label">Product Image</label>
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-xl bg-gray-800 overflow-hidden flex items-center justify-center">
                      {preview ? <img src={preview} alt="" className="w-full h-full object-cover"/> : <Upload size={24} className="text-gray-600"/>}
                    </div>
                    <label className="btn btn-secondary btn-sm cursor-pointer">
                      <Upload size={13}/> Upload Image
                      <input type="file" accept="image/*" className="hidden" onChange={handleImageChange}/>
                    </label>
                  </div>
                </div>

                <div><label className="label">SKU *</label><input required className="input" value={form.sku} onChange={e => setForm({...form, sku: e.target.value})}/></div>
                <div><label className="label">Product Name *</label><input required className="input" value={form.name} onChange={e => setForm({...form, name: e.target.value})}/></div>
                <div className="col-span-2"><label className="label">Description</label><textarea className="textarea" rows={2} value={form.description||''} onChange={e => setForm({...form, description: e.target.value})}/></div>
                <div>
                  <label className="label">Category *</label>
                  <select required className="select" value={form.category_id} onChange={e => setForm({...form, category_id: e.target.value})}>
                    <option value="">Select…</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div><label className="label">Barcode</label><input className="input" value={form.barcode||''} onChange={e => setForm({...form, barcode: e.target.value})}/></div>
                <div><label className="label">Selling Price (LKR) *</label><input required type="number" step="0.01" className="input" value={form.selling_price} onChange={e => setForm({...form, selling_price: e.target.value})}/></div>
                <div><label className="label">Cost Price (LKR)</label><input type="number" step="0.01" className="input" value={form.cost_price||''} onChange={e => setForm({...form, cost_price: e.target.value})}/></div>
                <div><label className="label">Tax Rate (%)</label><input type="number" step="0.1" className="input" value={form.tax_rate||''} onChange={e => setForm({...form, tax_rate: e.target.value})}/></div>
                <div><label className="label">Discount (%)</label><input type="number" step="0.1" className="input" value={form.discount_pct||'0'} onChange={e => setForm({...form, discount_pct: e.target.value})}/></div>
                <div><label className="label">Prep Time (mins)</label><input type="number" className="input" value={form.prep_time_mins||'5'} onChange={e => setForm({...form, prep_time_mins: e.target.value})}/></div>
                <div><label className="label">Calories</label><input type="number" className="input" value={form.calories||''} onChange={e => setForm({...form, calories: e.target.value})}/></div>
                <div className="col-span-2 flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.is_available} onChange={e => setForm({...form, is_available: e.target.checked})} className="w-4 h-4 accent-amber-500"/>
                    <span className="text-sm">Available</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.is_featured} onChange={e => setForm({...form, is_featured: e.target.checked})} className="w-4 h-4 accent-amber-500"/>
                    <span className="text-sm">Featured</span>
                  </label>
                </div>

                {/* Ingredients BOM */}
                <div className="col-span-2">
                  <div className="flex items-center justify-between mb-2">
                    <label className="label mb-0">Ingredients (BOM)</label>
                    <button type="button" onClick={addIngredient} className="btn btn-ghost btn-sm text-amber-400"><Plus size={13}/> Add</button>
                  </div>
                  <div className="space-y-2">
                    {form.ingredients.map((ing, i) => (
                      <div key={i} className="flex gap-2 items-center">
                        <select className="select flex-1" value={ing.id} onChange={e => updateIng(i,'id',e.target.value)}>
                          <option value="">Select ingredient…</option>
                          {ingredients.map(x => <option key={x.id} value={x.id}>{x.name} ({x.unit})</option>)}
                        </select>
                        <input type="number" step="0.001" placeholder="Qty" className="input w-24" value={ing.quantity} onChange={e => updateIng(i,'quantity',e.target.value)}/>
                        <button type="button" onClick={() => removeIng(i)} className="text-gray-500 hover:text-red-400"><X size={14}/></button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={closeModal} className="btn btn-secondary">Cancel</button>
                <button type="submit" disabled={saveMut.isPending} className="btn btn-primary">
                  {saveMut.isPending ? <div className="loading-spinner w-4 h-4"/> : null}
                  {modal === 'edit' ? 'Update' : 'Create'} Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
