import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPKR, getEffectivePrice } from '../lib/whatsapp';
import { SafeImage } from './SafeImage';

export function CartDrawer() {
  const {
    cartItems,
    cartCount,
    subtotal,
    totalSavings,
    isCartDrawerOpen,
    setCartDrawerOpen,
    updateCartQuantity,
    removeFromCart,
  } = useStore();

  if (!isCartDrawerOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/45 transition-opacity"
        onClick={() => setCartDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside
        aria-label="Shopping Bag"
        className="relative z-10 w-full max-w-md bg-[#FAF7F2] h-full flex flex-col border-l border-[#E6DEC8] shadow-2xl"
      >
        <div className="px-6 py-5 border-b border-[#E6DEC8] flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#A6823D]" />
            <h2 className="font-serif text-xl font-semibold text-[#0E0E0E]">
              Your Cart ({cartCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close shopping cart"
            className="p-2 text-[#57534E] hover:text-[#0E0E0E] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {cartItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-[#C5A059] mb-3" strokeWidth={1.3} />
              <p className="font-serif text-xl font-semibold text-[#0E0E0E]">
                Your cart is empty
              </p>
              <p className="text-sm text-[#57534E] mt-1 max-w-xs">
                Explore our curated cosmetics, bridal jewellery, and signature fragrances.
              </p>
              <Link
                to="/products"
                onClick={() => setCartDrawerOpen(false)}
                className="mt-6 px-6 py-2.5 bg-[#0E0E0E] text-white text-xs font-medium tracking-wide hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors"
              >
                Browse Collection
              </Link>
            </div>
          ) : (
            cartItems.map((item) => {
              const unitPrice = getEffectivePrice(item.price, item.discountPrice);
              return (
                <div
                  key={item.productId}
                  className="flex gap-4 pb-5 border-b border-[#E6DEC8] last:border-b-0"
                >
                  <Link
                    to={`/product/${item.productId}`}
                    onClick={() => setCartDrawerOpen(false)}
                    className="w-20 h-20 bg-[#F3EDE2] shrink-0 overflow-hidden"
                  >
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-[#78716C]">{item.categoryName}</p>
                        <Link
                          to={`/product/${item.productId}`}
                          onClick={() => setCartDrawerOpen(false)}
                          className="font-serif text-base font-semibold text-[#0E0E0E] hover:text-[#A6823D] line-clamp-1"
                        >
                          {item.name}
                        </Link>
                        {item.brand && (
                          <p className="text-[10px] font-bold uppercase tracking-wide text-[#0E0E0E]">
                            BRAND: {item.brand}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId)}
                        aria-label={`Remove ${item.name}`}
                        className="text-[#78716C] hover:text-red-700 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#D6CFC2] bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.productId, item.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                          className="w-9 h-9 flex items-center justify-center text-[#0E0E0E] hover:bg-[#F3EDE2] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.productId, item.quantity + 1)
                          }
                          aria-label="Increase quantity"
                          className="w-9 h-9 flex items-center justify-center text-[#0E0E0E] hover:bg-[#F3EDE2] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-right tabular-nums">
                        <p className="text-sm font-semibold text-[#0E0E0E]">
                          {formatPKR(unitPrice * item.quantity)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {cartItems.length > 0 && (
          <div className="p-6 border-t border-[#E6DEC8] bg-white space-y-4">
            <div className="space-y-1.5 text-sm">
              {totalSavings > 0 && (
                <div className="flex justify-between text-[#A6823D] tabular-nums">
                  <span>Offer Savings</span>
                  <span>− {formatPKR(totalSavings)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold text-[#0E0E0E] tabular-nums">
                <span>Total ({cartCount} {cartCount === 1 ? 'item' : 'items'})</span>
                <span>{formatPKR(subtotal)}</span>
              </div>
              <p className="text-xs text-[#78716C]">
                Enter only your phone number on the next step to order directly on WhatsApp.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <Link
                to="/cart#checkout"
                onClick={() => setCartDrawerOpen(false)}
                className="w-full py-3 px-4 min-h-[44px] bg-[#16A34A] hover:bg-[#15803D] text-white text-center text-sm font-bold transition-colors flex items-center justify-center"
              >
                View Cart &amp; Order on WhatsApp
              </Link>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                className="w-full py-2.5 px-4 border border-[#0E0E0E] text-[#0E0E0E] text-xs font-semibold hover:bg-[#FAF7F2] transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
