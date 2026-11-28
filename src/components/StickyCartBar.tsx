import { Link, useLocation } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPKR } from '../lib/whatsapp';

export function StickyCartBar() {
  const { cartCount, subtotal, isCartDrawerOpen } = useStore();
  const location = useLocation();

  if (
    cartCount === 0 ||
    isCartDrawerOpen ||
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/cart') ||
    location.pathname.startsWith('/product/')
  ) {
    return null;
  }

  return (
    <div className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E6DEC8] px-4 py-3 shadow-[0_-8px_24px_rgba(14,14,14,0.08)] print:hidden">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 bg-[#FAF7F2] border border-[#E6DEC8] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-4 h-4 text-[#A6823D]" />
          </div>
          <div className="min-w-0 tabular-nums">
            <p className="text-xs text-[#57534E]">
              {cartCount} {cartCount === 1 ? 'item' : 'items'} in cart
            </p>
            <p className="text-sm sm:text-base font-semibold text-[#0E0E0E] truncate">
              {formatPKR(subtotal)}
            </p>
          </div>
        </div>

        <Link
          to="/cart#checkout"
          className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] bg-[#16A34A] hover:bg-[#15803D] text-white text-xs sm:text-sm font-bold tracking-wide transition-colors whitespace-nowrap shrink-0"
        >
          View Cart
        </Link>
      </div>
    </div>
  );
}
