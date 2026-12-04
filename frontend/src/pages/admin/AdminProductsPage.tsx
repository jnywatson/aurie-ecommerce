import { useEffect, useState } from 'react';
import { Edit2, Plus, Power, Trash2, Upload, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatFcfa, resolveImageUrl } from '../../lib/format';
import type { Category, Product } from '../../types';

interface VariantForm {
  id?: string;
  label: string;
  volumeMl: number;
  sku: string;
  priceFcfa: number;
  compareAtPriceFcfa: string;
  stock: number;
  lowStockThreshold: number;
  isActive: boolean;
  isDefault: boolean;
}

export function AdminProductsPage() {
  const [tab, setTab] = useState<'products' | 'categories'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    shortDescription: '',
    description: '',
    benefitsText: '',
    usageTips: '',
    ingredients: '',
    categoryId: '',
    priceFcfa: 6500,
    compareAtPriceFcfa: '',
    volume: '250 ml',
    sku: '',
    stock: 20,
    lowStockThreshold: 5,
    isActive: true,
    isFeatured: false,
    images: [] as string[],
    variants: [] as VariantForm[],
  });

  const [catForm, setCatForm] = useState({ name: '', description: '', displayOrder: 0 });

  const loadData = async () => {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        apiRequest<{ products: Product[] }>('/admin/products'),
        apiRequest<{ categories: Category[] }>('/admin/products/categories'),
      ]);
      setProducts(pRes.products || []);
      setCategories(cRes.categories || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      name: '',
      shortDescription: '',
      description: '',
      benefitsText: '',
      usageTips: '',
      ingredients: 'Cocos Nucifera (Coconut) Oil — 100% pure.',
      categoryId: categories[0]?.id || '',
      priceFcfa: 6500,
      compareAtPriceFcfa: '',
      volume: '250 ml',
      sku: `AUR-${Date.now().toString().slice(-5)}`,
      stock: 20,
      lowStockThreshold: 5,
      isActive: true,
      isFeatured: false,
      images: ['/images/aurie/gamme-bois-lumiere.jpg'],
      variants: [],
    });
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingId(p.id);
    const configuredDefaultIndex = p.variants?.findIndex((v) => v.isDefault && v.isActive) ?? -1;
    const primaryVariantIndex = configuredDefaultIndex >= 0
      ? configuredDefaultIndex
      : p.variants?.findIndex((v) => v.isActive) ?? -1;
    setForm({
      name: p.name,
      shortDescription: p.shortDescription,
      description: p.description,
      benefitsText: (p.benefits || []).join('\n'),
      usageTips: p.usageTips || '',
      ingredients: p.ingredients || '',
      categoryId: p.categoryId,
      priceFcfa: p.priceFcfa,
      compareAtPriceFcfa: p.compareAtPriceFcfa ? String(p.compareAtPriceFcfa) : '',
      volume: p.volume,
      sku: p.sku,
      stock: p.stock,
      lowStockThreshold: p.lowStockThreshold,
      isActive: p.isActive,
      isFeatured: p.isFeatured,
      images: p.images || [],
      variants: (p.variants || []).map((v, idx) => ({
        id: v.id,
        label: v.label,
        volumeMl: v.volumeMl,
        sku: v.sku,
        priceFcfa: idx === primaryVariantIndex ? p.priceFcfa : v.priceFcfa,
        compareAtPriceFcfa: idx === primaryVariantIndex
          ? (p.compareAtPriceFcfa ? String(p.compareAtPriceFcfa) : '')
          : (v.compareAtPriceFcfa ? String(v.compareAtPriceFcfa) : ''),
        stock: v.stock,
        lowStockThreshold: v.lowStockThreshold,
        isActive: v.isActive,
        isDefault: idx === primaryVariantIndex,
      })),
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    setUploading(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('images', f));
      const res = await apiRequest<{ urls: string[] }>('/admin/products/upload', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setForm((prev) => ({ ...prev, images: [...prev.images, ...res.urls] }));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur téléversement image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const configuredDefaultIndex = form.variants.findIndex((variant) => variant.isDefault && variant.isActive);
      const primaryVariantIndex = configuredDefaultIndex >= 0
        ? configuredDefaultIndex
        : form.variants.findIndex((variant) => variant.isActive);
      const payload = {
        name: form.name,
        shortDescription: form.shortDescription,
        description: form.description,
        benefits: form.benefitsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        usageTips: form.usageTips || null,
        ingredients: form.ingredients || null,
        categoryId: form.categoryId,
        priceFcfa: Number(form.priceFcfa),
        compareAtPriceFcfa: form.compareAtPriceFcfa ? Number(form.compareAtPriceFcfa) : null,
        volume: form.volume,
        sku: form.sku,
        stock: Number(form.stock),
        lowStockThreshold: Number(form.lowStockThreshold),
        isActive: form.isActive,
        isFeatured: form.isFeatured,
        images: form.images,
        variants: form.variants.map((v, idx) => ({
          ...(v.id ? { id: v.id } : {}),
          label: v.label,
          volumeMl: Number(v.volumeMl),
          sku: v.sku,
          priceFcfa: Number(v.priceFcfa),
          compareAtPriceFcfa: v.compareAtPriceFcfa ? Number(v.compareAtPriceFcfa) : null,
          stock: Number(v.stock),
          lowStockThreshold: Number(v.lowStockThreshold),
          isActive: v.isActive,
          isDefault: idx === primaryVariantIndex,
        })),
      };

      if (editingId) {
        await apiRequest(`/admin/products/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await loadData();
      setFeedback(editingId ? 'Produit mis à jour.' : 'Produit créé avec succès.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur enregistrement produit.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleProduct = async (id: string) => {
    await apiRequest(`/admin/products/${id}/toggle`, { method: 'PATCH' });
    await loadData();
  };

  const handleDeleteProduct = async (id: string) => {
    if (!window.confirm('Supprimer ou archiver ce produit ?')) return;
    await apiRequest(`/admin/products/${id}`, { method: 'DELETE' });
    await loadData();
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/products/categories', {
        method: 'POST',
        body: JSON.stringify(catForm),
      });
      setCatForm({ name: '', description: '', displayOrder: 0 });
      await loadData();
      setFeedback('Catégorie ajoutée.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur création catégorie.');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await apiRequest(`/admin/products/categories/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Suppression impossible.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#143628]">
            Produits & Catégories
          </h1>
          <p className="text-xs text-[#6A7770] mt-1">
            Gérez votre catalogue, formats/volumes, prix en FCFA, images et visibilité.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
              tab === 'products' ? 'bg-[#143628] text-[#F6F0E6]' : 'bg-white border border-[#E7DFD1]'
            }`}
          >
            Produits ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('categories')}
            className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
              tab === 'categories' ? 'bg-[#143628] text-[#F6F0E6]' : 'bg-white border border-[#E7DFD1]'
            }`}
          >
            Catégories ({categories.length})
          </button>
          {tab === 'products' && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C6A45B] text-[#143628] text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Ajouter un produit
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#F6F0E6] border border-[#C6A45B]/50 text-xs font-medium text-[#143628]">
          {feedback}
        </div>
      )}

      {tab === 'products' ? (
        <div className="bg-white rounded-2xl border border-[#E7DFD1] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#FBF8F3] border-b border-[#E7DFD1] text-[#6A7770]">
                <tr>
                  <th className="p-4 text-left">Produit</th>
                  <th className="p-4 text-left">Catégorie</th>
                  <th className="p-4 text-left">Prix & Formats</th>
                  <th className="p-4 text-left">Stock</th>
                  <th className="p-4 text-left">Statut</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9DC]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[#6A7770]">
                      Chargement...
                    </td>
                  </tr>
                ) : (
                  products.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FBF8F3]/60">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveImageUrl(p.images?.[0])}
                            alt={p.name}
                            className="w-12 h-12 rounded-xl object-cover bg-[#F6F0E6]"
                          />
                          <div>
                            <div className="font-semibold text-[#143628]">{p.name}</div>
                            <div className="text-[11px] text-[#76827B]">
                              SKU : {p.sku} • {p.volume}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-[#4A5851]">{p.category?.name}</td>
                      <td className="p-4">
                        <div className="font-semibold text-[#143628]">{formatFcfa(p.priceFcfa)}</div>
                        {p.variants?.length > 0 && (
                          <div className="text-[11px] text-[#76827B]">
                            {p.variants.length} format(s)
                          </div>
                        )}
                      </td>
                      <td className="p-4">
                        <span className="font-semibold text-[#143628]">{p.stock}</span>
                        {p.reservedStock > 0 && (
                          <span className="text-[11px] text-amber-700 ml-1">
                            ({p.reservedStock} rés.)
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            p.isActive
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {p.isActive ? 'Actif' : 'Désactivé'}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="p-2 rounded-lg hover:bg-[#F6F0E6] text-[#143628] cursor-pointer"
                            title="Modifier"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleProduct(p.id)}
                            className="p-2 rounded-lg hover:bg-[#F6F0E6] text-amber-700 cursor-pointer"
                            title="Activer / Désactiver"
                          >
                            <Power className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id)}
                            className="p-2 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <form
              onSubmit={handleCreateCategory}
              className="p-6 rounded-2xl bg-white border border-[#E7DFD1] space-y-4"
            >
              <h2 className="font-display text-2xl font-semibold text-[#143628]">
                Nouvelle catégorie
              </h2>
              <div>
                <label className="block text-xs font-semibold mb-1">Nom *</label>
                <input
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={catForm.description}
                  onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Créer la catégorie
              </button>
            </form>
          </div>
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E7DFD1] divide-y divide-[#F0E9DC]">
            {categories.map((cat) => (
              <div key={cat.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-sm text-[#143628]">{cat.name}</div>
                  <div className="text-xs text-[#6A7770]">
                    Slug : {cat.slug} • {cat._count?.products ?? 0} produit(s)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat.id)}
                  className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E7DFD1] pb-4">
              <h2 className="font-display text-3xl text-[#143628]">
                {editingId ? 'Modifier le produit' : 'Nouveau produit'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-full hover:bg-[#F6F0E6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Nom du produit *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Catégorie *</label>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">SKU *</label>
                  <input
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {form.variants.length > 0 ? 'Prix du format par défaut (FCFA) *' : 'Prix (FCFA) *'}
                  </label>
                  <input
                    required
                    type="number"
                    min={100}
                    value={form.priceFcfa}
                    onChange={(e) => {
                      const priceFcfa = Number(e.target.value);
                      setForm((prev) => {
                        const defaultIndex = prev.variants.findIndex((variant) => variant.isDefault);
                        const primaryIndex = defaultIndex >= 0 ? defaultIndex : 0;
                        return {
                          ...prev,
                          priceFcfa,
                          variants: prev.variants.map((variant, index) =>
                            index === primaryIndex ? { ...variant, priceFcfa } : variant
                          ),
                        };
                      });
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
                  />
                  {form.variants.length > 0 && (
                    <p className="mt-1 text-[10px] text-[#6A7770]">
                      Ce prix principal est affiché sur la boutique et synchronisé avec le format par défaut.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Prix barré (FCFA)</label>
                  <input
                    type="number"
                    value={form.compareAtPriceFcfa}
                    onChange={(e) => {
                      const compareAtPriceFcfa = e.target.value;
                      setForm((prev) => {
                        const defaultIndex = prev.variants.findIndex((variant) => variant.isDefault);
                        const primaryIndex = defaultIndex >= 0 ? defaultIndex : 0;
                        return {
                          ...prev,
                          compareAtPriceFcfa,
                          variants: prev.variants.map((variant, index) =>
                            index === primaryIndex ? { ...variant, compareAtPriceFcfa } : variant
                          ),
                        };
                      });
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
                  />
                  {form.variants.length > 0 && (
                    <p className="mt-1 text-[10px] text-[#6A7770]">
                      S’applique aussi au format par défaut.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Volume affiché *</label>
                  <input
                    required
                    value={form.volume}
                    onChange={(e) => setForm({ ...form, volume: e.target.value })}
                    placeholder="250 ml"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Stock total *</label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description courte *</label>
                <input
                  required
                  value={form.shortDescription}
                  onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description détaillée *</label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Bienfaits (un par ligne)
                </label>
                <textarea
                  rows={2}
                  value={form.benefitsText}
                  onChange={(e) => setForm({ ...form, benefitsText: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
                />
              </div>

              {/* Images */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold">Images produit</label>
                <div className="flex flex-wrap items-center gap-3">
                  {form.images.map((url, idx) => (
                    <div key={`${url}-${idx}`} className="relative w-18 h-18 rounded-xl overflow-hidden border">
                      <img src={resolveImageUrl(url)} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            images: prev.images.filter((_, i) => i !== idx),
                          }))
                        }
                        className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full p-0.5 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  <label className="w-18 h-18 rounded-xl border-2 border-dashed border-[#C6A45B] flex flex-col items-center justify-center text-[10px] text-[#143628] cursor-pointer hover:bg-[#F6F0E6]">
                    <Upload className="w-4 h-4 mb-1" />
                    <span>{uploading ? '...' : 'Uploader'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Formats / Variantes */}
              <div className="p-4 rounded-2xl bg-[#FBF8F3] border border-[#E7DFD1] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#143628]">
                    Formats / Variantes ({form.variants.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        variants: [
                          ...prev.variants,
                          {
                            label: '250 ml',
                            volumeMl: 250,
                            sku: `${prev.sku || 'AUR'}-V${prev.variants.length + 1}`,
                            priceFcfa: prev.priceFcfa,
                            compareAtPriceFcfa: '',
                            stock: 10,
                            lowStockThreshold: 5,
                            isActive: true,
                            isDefault: prev.variants.length === 0,
                          },
                        ],
                      }))
                    }
                    className="text-xs font-semibold text-[#9D7C36] hover:underline cursor-pointer"
                  >
                    + Ajouter un format
                  </button>
                </div>
                {form.variants.map((v, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl border">
                    <input
                      placeholder="Libellé (ex: 250 ml)"
                      value={v.label}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...v, label: e.target.value };
                        setForm({ ...form, variants: next });
                      }}
                      className="col-span-3 px-2 py-1.5 rounded border text-xs"
                    />
                    <input
                      type="number"
                      placeholder="ml"
                      value={v.volumeMl}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...v, volumeMl: Number(e.target.value) };
                        setForm({ ...form, variants: next });
                      }}
                      className="col-span-2 px-2 py-1.5 rounded border text-xs"
                    />
                    <input
                      placeholder="SKU"
                      value={v.sku}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...v, sku: e.target.value };
                        setForm({ ...form, variants: next });
                      }}
                      className="col-span-2 px-2 py-1.5 rounded border text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Prix"
                      value={v.priceFcfa}
                      onChange={(e) => {
                        const priceFcfa = Number(e.target.value);
                        setForm((prev) => {
                          const defaultIndex = prev.variants.findIndex((variant) => variant.isDefault);
                          const primaryIndex = defaultIndex >= 0 ? defaultIndex : 0;
                          const variants = [...prev.variants];
                          variants[idx] = { ...variants[idx], priceFcfa };
                          return { ...prev, variants, ...(idx === primaryIndex ? { priceFcfa } : {}) };
                        });
                      }}
                      className="col-span-2 px-2 py-1.5 rounded border text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Stock"
                      value={v.stock}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...v, stock: Number(e.target.value) };
                        setForm({ ...form, variants: next });
                      }}
                      className="col-span-2 px-2 py-1.5 rounded border text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          variants: prev.variants.filter((_, i) => i !== idx),
                        }))
                      }
                      className="col-span-1 text-rose-600 flex justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-6 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  />
                  <span>Produit actif sur la boutique</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                  />
                  <span>Mettre en vedette (Accueil)</span>
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#E7DFD1]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 py-2.5 rounded-full border border-[#DFD5C5] text-xs font-semibold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-wider disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
