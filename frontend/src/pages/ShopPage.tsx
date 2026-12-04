import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { ProductCard } from '../components/common/ProductCard';
import { SeoHead } from '../components/common/SeoHead';
import type { Category, Product } from '../types';

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const selectedCategory = searchParams.get('category') || '';
  const sort = searchParams.get('sort') || 'featured';
  const inStockOnly = searchParams.get('inStock') === 'true';
  const initialSearch = searchParams.get('search') || '';
  const [searchInput, setSearchInput] = useState(initialSearch);

  useEffect(() => {
    setSearchInput(searchParams.get('search') || '');
  }, [searchParams]);

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/storefront/categories')
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedCategory) params.set('category', selectedCategory);
    if (sort) params.set('sort', sort);
    if (inStockOnly) params.set('inStock', 'true');
    if (initialSearch) params.set('search', initialSearch);

    apiRequest<{ products: Product[] }>(`/storefront/products?${params.toString()}`)
      .then((res) => setProducts((res.products || []).filter((product) => product.isActive)))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [selectedCategory, sort, inStockOnly, initialSearch]);

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParam('search', searchInput.trim() || null);
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SeoHead
        title="Boutique — Huile de Coco Vierge AURIE au Bénin"
        description="Parcourez notre catalogue d’huiles de coco vierges pures, élixirs capillaires, baumes apothicaires et coffrets cadeaux AURIE en FCFA."
      />

      {/* Header */}
      <div className="text-center max-w-2xl mx-auto mb-12">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9D7C36]">
          Catalogue Officiel
        </p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-medium text-[#143628]">
          La Boutique AURIE
        </h1>
        <p className="mt-3 text-sm text-[#5B6861]">
          Huiles de coco vierges pures et coffrets cosmétiques naturels disponibles au Bénin.
        </p>
      </div>

      {/* Filters toolbar */}
      <div className="bg-white rounded-2xl border border-[#E7DFD1] p-4 sm:p-5 mb-8 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Search */}
          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#76827B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Rechercher un produit, format (250ml, 500ml)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#FBF8F3] border border-[#DFD5C5] text-sm focus:outline-none focus:border-[#143628]"
            />
          </form>

          {/* Sort & In stock */}
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#143628] cursor-pointer select-none px-3 py-2 rounded-full bg-[#F6F0E6]">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => updateParam('inStock', e.target.checked ? 'true' : null)}
                className="accent-[#143628]"
              />
              <span>En stock uniquement</span>
            </label>

            <div className="inline-flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#9D7C36]" />
              <select
                value={sort}
                onChange={(e) => updateParam('sort', e.target.value)}
                aria-label="Trier les produits"
                className="px-3.5 py-2 rounded-full bg-[#FBF8F3] border border-[#DFD5C5] text-xs font-medium text-[#143628] focus:outline-none focus:border-[#143628]"
              >
                <option value="featured">En vedette</option>
                <option value="price_asc">Prix croissant</option>
                <option value="price_desc">Prix décroissant</option>
                <option value="newest">Nouveautés</option>
                <option value="name_asc">Nom (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F0E9DC]">
          <button
            type="button"
            onClick={() => updateParam('category', null)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
              !selectedCategory
                ? 'bg-[#143628] text-[#F6F0E6]'
                : 'bg-[#F6F0E6] text-[#143628] hover:bg-[#EDE3D2]'
            }`}
          >
            Toutes les catégories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParam('category', cat.slug)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                selectedCategory === cat.slug
                  ? 'bg-[#143628] text-[#F6F0E6]'
                  : 'bg-[#F6F0E6] text-[#143628] hover:bg-[#EDE3D2]'
              }`}
            >
              {cat.name}
            </button>
          ))}

          {(selectedCategory || initialSearch || inStockOnly) && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto inline-flex items-center gap-1 text-xs text-rose-700 hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Réinitialiser
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-96 rounded-2xl bg-white animate-pulse border border-[#E7DFD1]" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-[#E7DFD1]">
          <p className="font-display text-3xl text-[#143628]">Aucun produit trouvé</p>
          <p className="mt-2 text-sm text-[#5B6861]">
            Essayez de modifier vos filtres ou votre terme de recherche.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-6 px-6 py-3 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-semibold uppercase tracking-widest cursor-pointer"
          >
            Afficher tout le catalogue
          </button>
        </div>
      ) : (
        <>
          <p className="text-xs text-[#6A7770] mb-5">
            {products.length} produit{products.length > 1 ? 's' : ''} disponible{products.length > 1 ? 's' : ''}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
