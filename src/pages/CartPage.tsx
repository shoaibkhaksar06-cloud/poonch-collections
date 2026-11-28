import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  buildTrackOrderWhatsAppUrl,
  buildWhatsAppUrl,
  formatPKR,
  getEffectivePrice,
  validatePakistanMobile,
} from '../lib/whatsapp';
import {
  buildInstantWhatsAppOrderMessage,
  calculateOrderBreakdown,
  generateInvoiceNumber,
  generateUniqueOrderId,
} from '../lib/invoiceCalculations';
import {
  downloadInvoicePdf,
  type PrintableInvoiceData,
} from '../services/invoicePdfService';
import { orderService } from '../services/orderService';
import { SafeImage } from '../components/SafeImage';
import { InvoiceDocument } from '../components/InvoiceDocument';

interface LaunchedOrderBanner {
  orderId: string;
  invoiceNumber: string;
  whatsappUrl: string | null;
  trackWhatsappUrl: string | null;
  grandTotal: number;
  totalItems: number;
}

function triggerWhatsAppLaunch(url: string) {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.className = 'hidden';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

const QUICK_CUSTOMER_STORAGE_KEY = 'pc_customer_quick_info_v1';

function loadSavedQuickCustomer(): { name: string; phone: string } {
  try {
    const raw = localStorage.getItem(QUICK_CUSTOMER_STORAGE_KEY);
    if (!raw) return { name: '', phone: '' };
    const parsed = JSON.parse(raw) as Partial<{ name: string; phone: string }>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone : '',
    };
  } catch {
    return { name: '', phone: '' };
  }
}

export function CartPage() {
  const { hash } = useLocation();
  const {
    cartItems,
    cartCount,
    orderNotes,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    settings,
  } = useStore();

  usePageMeta(
    `Cart & Instant WhatsApp Order – ${settings.brandName}`,
    `Review your selected items, enter your mobile number, and order instantly on WhatsApp with ${settings.brandName}.`
  );

  const initialSaved = useMemo(() => loadSavedQuickCustomer(), []);
  const [draftOrderId, setDraftOrderId] = useState<string>(() => generateUniqueOrderId());
  const [customerName, setCustomerName] = useState(initialSaved.name);
  const [customerPhone, setCustomerPhone] = useState(initialSaved.phone);
  const [phoneTouched, setPhoneTouched] = useState(false);

  const [formError, setFormError] = useState('');
  const [launchedOrder, setLaunchedOrder] = useState<LaunchedOrderBanner | null>(null);
  const [showInvoicePreview, setShowInvoicePreview] = useState(false);
  const checkoutSectionRef = useRef<HTMLDivElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (hash === '#checkout' && checkoutSectionRef.current) {
      checkoutSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [hash]);

  const breakdown = useMemo(() => calculateOrderBreakdown(cartItems, 0, 0), [cartItems]);
  const mobileCheck = useMemo(() => validatePakistanMobile(customerPhone), [customerPhone]);
  const draftInvoiceNumber = useMemo(() => generateInvoiceNumber(draftOrderId), [draftOrderId]);
  const formattedTotalAmount = useMemo(
    () => Math.round(breakdown.grandTotal).toLocaleString('en-PK'),
    [breakdown.grandTotal]
  );

  const showPhoneError =
    !mobileCheck.isValid && (phoneTouched || customerPhone.trim().length > 0);

  const liveDraftPrintable = useMemo<PrintableInvoiceData>(
    () => ({
      orderId: launchedOrder?.orderId || draftOrderId,
      invoiceNumber: launchedOrder?.invoiceNumber || draftInvoiceNumber,
      customerDetails: {
        customerName: customerName.trim() || 'WhatsApp Customer',
        customerPhone: mobileCheck.isValid ? mobileCheck.normalized : customerPhone.trim(),
        deliveryAddress: 'To be confirmed on WhatsApp.',
        city: 'WhatsApp',
        area: '',
        notes: orderNotes || '',
      },
      products: breakdown.items,
      totalQuantity: breakdown.totalQuantity,
      subtotal: breakdown.subtotal,
      discount: breakdown.discount,
      deliveryCharges: breakdown.deliveryCharges,
      grandTotal: breakdown.grandTotal,
      paymentMethod: 'WhatsApp Confirmation',
      paymentStatus: 'unpaid',
      orderStatus: 'pending',
      createdAt: new Date(),
      brandName: settings.brandName,
      tagline: settings.tagline,
      logoUrl: settings.logoUrl,
      whatsappContact: settings.contactNumber,
    }),
    [
      launchedOrder,
      draftOrderId,
      draftInvoiceNumber,
      customerName,
      customerPhone,
      mobileCheck,
      orderNotes,
      breakdown,
      settings,
    ]
  );

  const executeInstantWhatsAppOrder = () => {
    setFormError('');
    setPhoneTouched(true);

    if (cartItems.length === 0) {
      setFormError('Your shopping cart is empty.');
      return;
    }

    if (!mobileCheck.isValid) {
      setFormError(mobileCheck.error);
      phoneInputRef.current?.focus();
      phoneInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const orderId = draftOrderId;
    const invoiceNumber = draftInvoiceNumber;
    const trackOrderWhatsappUrl = buildTrackOrderWhatsAppUrl(
      settings.whatsappNumber,
      orderId,
      'placed'
    );
    const cleanOptionalName = customerName.trim();

    try {
      localStorage.setItem(
        QUICK_CUSTOMER_STORAGE_KEY,
        JSON.stringify({
          name: cleanOptionalName,
          phone: mobileCheck.normalized,
        })
      );
    } catch {
      // Ignore storage quota errors
    }

    const whatsappMessage = buildInstantWhatsAppOrderMessage({
      orderId,
      customerName: cleanOptionalName,
      customerPhone: mobileCheck.normalized,
      products: breakdown.items,
      totalItems: breakdown.totalQuantity,
      grandTotal: breakdown.grandTotal,
      brandName: settings.brandName,
      trackOrderWhatsappUrl,
    });

    const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, whatsappMessage);

    if (!whatsappUrl) {
      setFormError('Store WhatsApp number is not configured. Please check Store Settings.');
      return;
    }

    // Open WhatsApp IMMEDIATELY and synchronously before any Firestore background write
    triggerWhatsAppLaunch(whatsappUrl);

    // Keep cart intact in case WhatsApp is unavailable or customer returns without pressing Send
    setLaunchedOrder({
      orderId,
      invoiceNumber,
      whatsappUrl,
      trackWhatsappUrl: trackOrderWhatsappUrl,
      grandTotal: breakdown.grandTotal,
      totalItems: breakdown.totalQuantity,
    });

    // Rotate draft ID for any future separate submission
    const nextOrderId = generateUniqueOrderId();
    setDraftOrderId(nextOrderId);

    // Save order in Firestore asynchronously in the background without blocking WhatsApp
    void orderService
      .submitCustomerOrder({
        cartItems,
        customer: {
          customerName: cleanOptionalName,
          customerPhone: mobileCheck.normalized,
          deliveryAddress: 'To be confirmed on WhatsApp.',
          city: 'WhatsApp',
          area: '',
          notes: orderNotes || '',
        },
        paymentMethod: 'WhatsApp Confirmation',
        paymentStatus: 'unpaid',
        deliveryOverride: 0,
        brandName: settings.brandName,
        draftOrderId: orderId,
        draftInvoiceNumber: invoiceNumber,
      })
      .catch(() => {
        // Never interrupt or block the customer's WhatsApp order flow
      });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeInstantWhatsAppOrder();
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-28 lg:pb-12 min-h-[70vh]">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E6DEC8] print:hidden">
        <div>
          <p className="text-xs tracking-[0.18em] uppercase text-[#A6823D] font-medium">
            Instant WhatsApp Ordering
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0E0E0E] mt-1">
            Your Shopping Cart
          </h1>
        </div>
        {cartItems.length > 0 && (
          <div className="flex items-center gap-4">
            <Link
              to="/products"
              className="text-xs font-medium text-[#0E0E0E] hover:text-[#A6823D] underline"
            >
              Add More Items
            </Link>
            <button
              type="button"
              onClick={() => {
                clearCart();
                setLaunchedOrder(null);
              }}
              className="text-xs font-medium text-[#78716C] hover:text-red-700 underline cursor-pointer"
            >
              Clear Cart
            </button>
          </div>
        )}
      </div>

      {cartItems.length === 0 ? (
        <div className="bg-white border border-[#E6DEC8] p-10 sm:p-12 text-center mt-8">
          <ShoppingBag className="w-10 h-10 text-[#C5A059] mx-auto mb-3" strokeWidth={1.4} />
          <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
            Your cart is currently empty
          </h2>
          <p className="mt-2 text-sm text-[#57534E] max-w-md mx-auto">
            Add one or multiple products, enter your mobile number, and send your complete order straight to WhatsApp.
          </p>
          <Link
            to="/products"
            className="mt-6 inline-flex items-center px-6 py-3 min-h-[44px] bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors"
          >
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start print:hidden">
            {/* Left Column: Selected Products with Quantity Steppers */}
            <div className="lg:col-span-7 space-y-4">
              {cartItems.map((item) => {
                const unitPrice = getEffectivePrice(item.price, item.discountPrice);
                const lineTotal = unitPrice * item.quantity;
                const hasSale = unitPrice < item.price;

                return (
                  <div
                    key={item.productId}
                    className="bg-white border border-[#E6DEC8] p-4 sm:p-5 flex gap-4 sm:gap-5 items-center"
                  >
                    <Link
                      to={`/product/${item.productId}`}
                      className="w-20 h-20 sm:w-24 sm:h-24 bg-[#F3EDE2] shrink-0 overflow-hidden"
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
                          <p className="text-xs text-[#78716C]">{item.categoryName}</p>
                          <Link
                            to={`/product/${item.productId}`}
                            className="font-serif text-lg sm:text-xl font-semibold text-[#0E0E0E] hover:text-[#A6823D] line-clamp-1"
                          >
                            {item.name}
                          </Link>
                          {item.brand && (
                            <p className="text-[11px] font-bold uppercase tracking-wide text-[#0E0E0E] mt-0.5">
                              BRAND: {item.brand}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId)}
                          aria-label={`Remove ${item.name}`}
                          className="p-2 text-[#78716C] hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center border border-[#D6CFC2] bg-[#FAF7F2]">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                            aria-label="Decrease quantity"
                            className="w-11 h-11 flex items-center justify-center hover:bg-white cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-10 text-center text-sm font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                            aria-label="Increase quantity"
                            className="w-11 h-11 flex items-center justify-center hover:bg-white cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="text-right tabular-nums">
                          <p className="text-xs text-[#78716C]">
                            {formatPKR(unitPrice)} each
                            {hasSale && (
                              <span className="ml-1.5 line-through text-[#A8A29E]">
                                {formatPKR(item.price)}
                              </span>
                            )}
                          </p>
                          <p className="text-base font-semibold text-[#0E0E0E]">
                            {formatPKR(lineTotal)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right Column: Minimal 2-Field Form + Instant Green ORDER ON WHATSAPP Button */}
            <div
              id="checkout"
              ref={checkoutSectionRef}
              className="lg:col-span-5 bg-white border border-[#E6DEC8] p-6 sm:p-7 space-y-5 scroll-mt-24"
            >
              <div className="bg-[#0E0E0E] text-white px-4 py-4 space-y-1.5 tabular-nums">
                <div className="flex items-center justify-between text-xs text-[#D6CFC2]">
                  <span>Total Items</span>
                  <span className="font-semibold text-white">
                    {breakdown.totalQuantity} {breakdown.totalQuantity === 1 ? 'item' : 'items'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-white/15">
                  <span className="text-xs font-semibold tracking-[0.14em] uppercase text-[#C5A059]">
                    GRAND TOTAL
                  </span>
                  <span className="text-lg sm:text-xl font-mono font-bold">
                    PKR {formattedTotalAmount}
                  </span>
                </div>
              </div>

              <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
                    Quick WhatsApp Checkout
                  </h2>
                  <p className="text-xs text-[#57534E] mt-1">
                    No address form needed — confirm delivery address directly on WhatsApp.
                  </p>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="p-3.5 bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="checkout-full-name"
                    className="block text-xs font-medium text-[#0E0E0E] mb-1"
                  >
                    Customer Full Name (Optional)
                  </label>
                  <input
                    id="checkout-full-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Ayesha Khan"
                    className="w-full px-3.5 py-3 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="checkout-mobile"
                    className="block text-xs font-medium text-[#0E0E0E] mb-1"
                  >
                    Mobile Number *
                  </label>
                  <input
                    ref={phoneInputRef}
                    id="checkout-mobile"
                    type="tel"
                    inputMode="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      if (formError) setFormError('');
                    }}
                    onBlur={() => setPhoneTouched(true)}
                    placeholder="03XXXXXXXXX or +923XXXXXXXXX"
                    aria-invalid={showPhoneError}
                    className={`w-full px-3.5 py-3 bg-[#FAF7F2] border text-sm focus:outline-none tabular-nums ${
                      showPhoneError
                        ? 'border-red-500 focus:border-red-700'
                        : mobileCheck.isValid
                          ? 'border-emerald-600 focus:border-emerald-700'
                          : 'border-[#D6CFC2] focus:border-[#0E0E0E]'
                    }`}
                  />
                  {showPhoneError ? (
                    <p className="mt-1 text-xs text-red-700 font-medium">{mobileCheck.error}</p>
                  ) : mobileCheck.isValid ? (
                    <p className="mt-1 text-xs text-emerald-700 tabular-nums">
                      Valid WhatsApp mobile: {mobileCheck.normalized}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-[#78716C]">
                      Enter Pakistani mobile number (03XXXXXXXXX or +923XXXXXXXXX)
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full py-4 px-5 min-h-[50px] bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-bold tracking-wide transition-colors inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  ORDER ON WHATSAPP
                </button>
              </form>

              {/* Unobtrusive Inline Launch Status (Preserves Cart Until Customer Clears) */}
              {launchedOrder && (
                <div className="p-4 bg-[#FAF7F2] border border-[#C5A059] space-y-3 text-xs text-[#44403C]">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#0E0E0E]">
                        Order {launchedOrder.orderId} ready in WhatsApp
                      </p>
                      <p className="mt-0.5 leading-relaxed">
                        Press <strong>Send</strong> inside WhatsApp to confirm your order. Your cart stays saved here if WhatsApp did not open or you want to add items.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {launchedOrder.whatsappUrl && (
                      <a
                        href={launchedOrder.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open WhatsApp Again
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        clearCart();
                        setLaunchedOrder(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#0E0E0E] bg-white text-[#0E0E0E] font-semibold hover:bg-[#FAF7F2] cursor-pointer"
                    >
                      Order Sent — Clear Cart
                    </button>
                    {launchedOrder.trackWhatsappUrl && (
                      <a
                        href={launchedOrder.trackWhatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#16A34A] bg-white text-[#15803D] font-semibold hover:bg-[#FAF7F2]"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Track Order on WhatsApp
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void downloadInvoicePdf(liveDraftPrintable)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D6CFC2] bg-white text-[#0E0E0E] font-medium hover:border-[#0E0E0E] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#A6823D]" />
                      Download Invoice PDF
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Optional Printable Invoice Toggle (Preserves Invoice Feature Without Cluttering Checkout) */}
          <section aria-label="Printable Invoice Preview" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
              <button
                type="button"
                onClick={() => setShowInvoicePreview((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#D6CFC2] bg-white text-xs font-semibold text-[#0E0E0E] hover:border-[#0E0E0E] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#A6823D]" />
                {showInvoicePreview ? 'Hide Printable Invoice' : 'Show Printable Invoice'}
              </button>
              {showInvoicePreview && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#0E0E0E] bg-white text-xs font-semibold text-[#0E0E0E] hover:bg-[#FAF7F2] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Invoice
                </button>
              )}
            </div>

            {showInvoicePreview && <InvoiceDocument invoice={liveDraftPrintable} isDraftPreview />}
          </section>
        </div>
      )}

      {/* Mobile Sticky Bottom Cart Summary & Instant ORDER ON WHATSAPP Bar */}
      {cartItems.length > 0 && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E6DEC8] px-4 py-3 flex items-center justify-between gap-3 shadow-[0_-8px_24px_rgba(14,14,14,0.09)] print:hidden">
          <div className="min-w-0 tabular-nums">
            <p className="text-[11px] text-[#57534E]">
              {cartCount} {cartCount === 1 ? 'item' : 'items'}
            </p>
            <p className="text-sm font-bold text-[#0E0E0E] truncate">
              PKR {formattedTotalAmount}
            </p>
          </div>
          <button
            type="button"
            onClick={executeInstantWhatsAppOrder}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-3 min-h-[44px] bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold tracking-wide transition-colors shrink-0 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            ORDER ON WHATSAPP
          </button>
        </div>
      )}
    </main>
  );
}
