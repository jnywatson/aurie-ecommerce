import { Link } from 'react-router-dom';
import { ShoppingBag, Star } from 'lucide-react';
import type { Product } from '../../types';
import { formatFcfa, resolveImageUrl } from '../../lib/format';
import { useCart } from '../../context/CartContext';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addItem } = useCart();

  const defaultVariant =
    product.variants?.find((v) => v.isDefault && v.isActive) ??
    product.variants?.find((v) => v.isActive) ??
    null;

  const displayPrice = defaultVariant ? defaultVariant.priceFcfa : product.priceFcfa;
  const compareAt = defaultVariant
    ? defaultVariant.compareAtPriceFcfa
    : product.compareAtPriceFcfa;
  const available =
    defaultVariant?.availableStock ??
    product.availableStock ??
    Math.max(0, product.stock - product.reservedStock);
  const inStock = available > 0;
  const mainImage = resolveImageUrl(product.images?.[0]);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock) return;
    addItem({
      productId: product.id,
      variantId: defaultVariant?.id ?? null,
      slug: product.slug,
      name: product.name,
      variantLabel: defaultVariant?.label ?? product.volume,
      unitPriceFcfa: displayPrice,
      quantity: 1,
      imageUrl: mainImage,
      maxStock: available,
    });
  };

  return (
    <article className="group flex flex-col bg-white rounded-2xl overflow-hidden border border-[#E7DFD1]/80 hover:border-[#C6A45B]/60 transition-all duration-500 hover:shadow-[0_20px_50px_-20px_rgba(20,54,40,0.18)]">
      <Link to={`/produit/${product.slug}`} className="relative block aspect-square overflow-hidden bg-[#F6F0E6]">
        <img
          src={mainImage}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
        <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-1.5">
          <span className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] rounded-full bg-[#FBF8F3]/95 text-[#143628] backdrop-blur-sm border border-[#E7DFD1]">
            {product.volume}
          </span>
          {compareAt && compareAt > displayPrice && (
            <span className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] rounded-full bg-[#143628] text-[#F6F0E6]">
              Offre
            </span>
          )}
        </div>
        {!inStock && (
          <div className="absolute inset-0 bg-[#143628]/45 backdrop-blur-[1px] flex items-center justify-center">
            <span className="px-4 py-1.5 rounded-full bg-white/95 text-[#143628] text-xs font-semibold uppercase tracking-[0.16em]">
              Rupture de stock
            </span>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#9D7C36] uppercase tracking-[0.14em]">
          <span>{product.category?.name}</span>
          {product.averageRating ? (
            <span className="inline-flex items-center gap-1 text-[#143628] font-medium normal-case tracking-normal">
              <Star className="w-3.5 h-3.5 fill-[#C6A45B] text-[#C6A45B]" />
              {product.averageRating}
            </span>
          ) : null}
        </div>

        <Link to={`/produit/${product.slug}`} className="mt-2 block">
          <h3 className="font-display text-xl font-semibold text-[#143628] leading-snug group-hover:text-[#9D7C36] transition-colors">
            {product.name}
          </h3>
        </Link>

        <p className="mt-2 text-xs text-[#4A5851] leading-relaxed line-clamp-2 flex-1">
          {product.shortDescription}
        </p>

        <div className="mt-4 pt-4 border-t border-[#F0E9DC] flex items-center justify-between gap-3">
          <div>
            <div className="text-base font-semibold text-[#143628]">
              {formatFcfa(displayPrice)}
            </div>
            {compareAt && compareAt > displayPrice ? (
              <div className="text-xs text-[#8C9691] line-through">
                {formatFcfa(compareAt)}
              </div>
            ) : (
              <div className="text-[11px] text-[#2B6B4D]">
                {inStock ? `${available} en stock` : 'Indisponible'}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={!inStock}
            aria-label={`Ajouter ${product.name} au panier`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-medium tracking-wide hover:bg-[#0D261C] disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Ajouter</span>
          </button>
        </div>
      </div>
    </article>
  );
}
