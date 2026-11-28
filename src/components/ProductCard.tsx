import { Link } from 'react-router-dom';
import { MessageCircle, ShoppingBag } from 'lucide-react';
import { SafeImage } from './SafeImage';
import {
  formatPKR,
  getEffectiveProductPrice,
  getProductDiscountPercentage,
} from '../lib/whatsapp';
import { useStore } from '../context/StoreContext';
import type { HomepageDesignConfig, Product } from '../types/store';

interface ProductCardProps {
  product: Product;
  cardLayout?: HomepageDesignConfig['cardLayout'];
  imageAspectRatio?: HomepageDesignConfig['imageAspectRatio'];
  buttonStyle?: HomepageDesignConfig['buttonStyle'];
  showAddToCart?: boolean;
}

export function ProductCard({
  product,
  cardLayout = 'editorial',
  imageAspectRatio = '4/3',
  buttonStyle = 'sharp',
  showAddToCart = true,
}: ProductCardProps) {
  const { addToCart, getCategoryName } = useStore();
  const discountPct = getProductDiscountPercentage(product);
  const effectivePrice = getEffectiveProductPrice(product);
  const categoryName = getCategoryName(product.categoryId);
  const isOutOfStock = !product.isAvailable || product.stock === 0;
  const displayBrand = (product.brand || '').trim() || 'POONCH COLLECTIONS';

  const subtleTag = isOutOfStock
    ? 'Out of Stock'
    : discountPct > 0
      ? product.offerLabel
        ? `${product.offerLabel} · -${discountPct}%`
        : `Save ${discountPct}%`
      : product.onSale
        ? 'On Sale'
        : product.isNewArrival
          ? 'New Arrival'
          : null;

  const aspectClass =
    imageAspectRatio === '1/1'
      ? 'aspect-square'
      : imageAspectRatio === '3/4'
        ? 'aspect-[3/4]'
        : 'aspect-[4/3]';

  const cardSurfaceClass =
    cardLayout === 'bordered'
      ? 'border-2 border-[#0E0E0E]/20'
      : cardLayout === 'minimal'
        ? 'border border-transparent hover:border-[#E6DEC8]'
        : 'border border-[#E6DEC8]/80';

  const radiusClass = buttonStyle === 'rounded' ? 'rounded-md' : '';

  return (
    <article
      className={`group flex flex-col bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(14,14,14,0.07)] ${cardSurfaceClass} ${radiusClass}`}
    >
      <Link
        to={`/product/${product.id}`}
        className={`relative block ${aspectClass} w-full overflow-hidden bg-[#F3EDE2]`}
      >
        <SafeImage
          src={product.imageUrl}
          alt={product.name}
          className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${
            isOutOfStock ? 'opacity-75 grayscale-[25%]' : ''
          }`}
        />
        {subtleTag && (
          <span
            className={`absolute top-3 left-3 px-2.5 py-1 text-[11px] font-semibold tracking-wide ${
              isOutOfStock
                ? 'bg-red-700 text-white'
                : 'bg-[#0E0E0E]/88 text-[#FAF7F2]'
            }`}
          >
            {subtleTag}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#78716C] mb-1">
            <span>{categoryName}</span>
            {product.subcategory && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{product.subcategory}</span>
              </>
            )}
          </div>

          <Link to={`/product/${product.id}`} className="block">
            <h3 className="font-serif text-xl font-semibold text-[#0E0E0E] leading-snug line-clamp-1 group-hover:text-[#A6823D] transition-colors">
              {product.name}
            </h3>
          </Link>

          <p className="mt-1 text-xs font-bold uppercase tracking-wide text-[#0E0E0E] line-clamp-1">
            BRAND: {displayBrand}
          </p>

          {product.description ? (
            <p className="mt-1.5 text-sm text-[#57534E] line-clamp-2 leading-relaxed">
              {product.description}
            </p>
          ) : null}
        </div>

        <div className="mt-4 pt-4 border-t border-[#F3EDE2] space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-lg font-bold text-[#0E0E0E]">
                {formatPKR(effectivePrice)}
              </span>
              {discountPct > 0 && (
                <span className="text-xs text-[#78716C] line-through">
                  {formatPKR(product.price)}
                </span>
              )}
            </div>
            <span
              className={`text-[11px] font-medium ${
                isOutOfStock ? 'text-red-700' : 'text-[#57534E]'
              }`}
            >
              {isOutOfStock
                ? 'Out of Stock'
                : typeof product.stock === 'number' && product.stock > 0 && product.stock <= 5
                  ? `Only ${product.stock} left`
                  : 'In Stock'}
            </span>
          </div>

          {!isOutOfStock ? (
            <div className={`grid ${showAddToCart ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
              {showAddToCart && (
                <button
                  type="button"
                  onClick={() => addToCart(product, 1)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#0E0E0E] text-white text-xs font-bold tracking-wide hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors whitespace-nowrap cursor-pointer min-h-[44px] ${radiusClass}`}
                  aria-label={`Add ${product.name} to cart`}
                >
                  <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                  ADD TO CART
                </button>
              )}
              <Link
                to={`/product/${product.id}?quickOrder=1`}
                aria-label={`Order ${product.name} on WhatsApp`}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold tracking-wide transition-colors whitespace-nowrap min-h-[44px] ${radiusClass}`}
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                ORDER ON WHATSAPP
              </Link>
            </div>
          ) : (
            <Link
              to={`/product/${product.id}`}
              className={`w-full inline-flex items-center justify-center px-3.5 py-2.5 border border-[#D6CFC2] text-xs font-medium text-[#57534E] whitespace-nowrap min-h-[44px] hover:border-[#0E0E0E] ${radiusClass}`}
            >
              Out of Stock · View Details
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
