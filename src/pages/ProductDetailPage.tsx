import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  Share2,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { useStore } from '../context/StoreContext';
import { reviewService } from '../services/reviewService';
import { orderService } from '../services/orderService';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  buildTrackOrderWhatsAppUrl,
  buildWhatsAppUrl,
  formatPKR,
  getEffectiveProductPrice,
  getProductDiscountPercentage,
  isOfferActive,
  validatePakistanMobile,
} from '../lib/whatsapp';
import {
  buildInstantWhatsAppOrderMessage,
  calculateOrderBreakdown,
  generateInvoiceNumber,
  generateUniqueOrderId,
} from '../lib/invoiceCalculations';
import { SafeImage } from '../components/SafeImage';
import { ProductCard } from '../components/ProductCard';
import type {
  OrderCustomerDetails,
  Product,
  ProductReview,
} from '../types/store';

function formatReviewDate(value: ProductReview['createdAt']): string {
  if (!value) return 'Just now';
  if (typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    return value.toDate().toLocaleDateString('en-PK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  const d = new Date(value as string | Date);
  return Number.isNaN(d.getTime())
    ? 'Recently'
    : d.toLocaleDateString('en-PK', { year: 'numeric', month: 'short', day: 'numeric' });
}

function getBarWidthClass(count: number, total: number): string {
  if (total <= 0 || count <= 0) return 'w-0';
  const ratio = count / total;
  if (ratio >= 0.95) return 'w-full';
  if (ratio >= 0.8) return 'w-5/6';
  if (ratio >= 0.65) return 'w-2/3';
  if (ratio >= 0.45) return 'w-1/2';
  if (ratio >= 0.3) return 'w-1/3';
  if (ratio >= 0.15) return 'w-1/6';
  return 'w-1/12';
}

const QUICK_CUSTOMER_STORAGE_KEY = 'pc_customer_quick_info_v1';

function loadSavedCustomer(): OrderCustomerDetails {
  try {
    const raw = localStorage.getItem(QUICK_CUSTOMER_STORAGE_KEY);
    if (!raw) {
      return { customerName: '', customerPhone: '', deliveryAddress: '', city: '', area: '', notes: '' };
    }
    const parsed = JSON.parse(raw) as Partial<{ name: string; phone: string; address: string }>;
    return {
      customerName: typeof parsed.name === 'string' ? parsed.name : '',
      customerPhone: typeof parsed.phone === 'string' ? parsed.phone : '',
      deliveryAddress: typeof parsed.address === 'string' ? parsed.address : '',
      city: '',
      area: '',
      notes: '',
    };
  } catch {
    return { customerName: '', customerPhone: '', deliveryAddress: '', city: '', area: '', notes: '' };
  }
}

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const quickOrderParam = searchParams.get('quickOrder') === '1';
  const {
    products,
    settings,
    addToCart,
    cartCount,
    getCategoryName,
    loadingCatalog,
    hasLiveProducts,
  } = useStore();

  const storeMatch = products.find((p) => p.id === id) || null;
  const [fetchedProduct, setFetchedProduct] = useState<Product | null>(null);
  const [fetching, setFetching] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [activeImageUrl, setActiveImageUrl] = useState('');
  const [selectedVariation, setSelectedVariation] = useState('');

  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const [waModalOpen, setWaModalOpen] = useState(quickOrderParam);
  const [waFormError, setWaFormError] = useState('');
  const [waPhoneTouched, setWaPhoneTouched] = useState(false);
  const waPhoneInputRef = useRef<HTMLInputElement | null>(null);
  const [customer, setCustomer] = useState<OrderCustomerDetails>(() => loadSavedCustomer());
  const [waLaunched, setWaLaunched] = useState<{
    orderId: string;
    accessToken: string;
    whatsappUrl: string;
  } | null>(null);

  useEffect(() => {
    setQuantity(1);
    setAddedFeedback(false);
    setActiveImageUrl('');
    setSelectedVariation('');
    setWaModalOpen(quickOrderParam);
    setWaLaunched(null);
    setWaPhoneTouched(false);
    setWaFormError('');
    if (storeMatch || !id) {
      setFetchedProduct(null);
      return;
    }

    let cancelled = false;
    setFetching(true);
    getDoc(doc(db, 'products', id))
      .then((snap) => {
        if (!cancelled && snap.exists()) {
          setFetchedProduct({ id: snap.id, ...(snap.data() as Omit<Product, 'id'>) });
        }
      })
      .catch(() => {
        // Unavailable or restricted products stay hidden
      })
      .finally(() => {
        if (!cancelled) setFetching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, storeMatch, quickOrderParam]);

  const product = storeMatch || fetchedProduct;
  const categoryName = product ? getCategoryName(product.categoryId) : '';

  useEffect(() => {
    if (!product) return;
    setActiveImageUrl(product.imageUrl);
    setSelectedVariation(
      Array.isArray(product.variations) && product.variations.length > 0
        ? product.variations[0]
        : ''
    );
  }, [product?.id]);

  useEffect(() => {
    if (!product?.id) {
      setReviews([]);
      setReviewsLoading(false);
      return;
    }

    setReviewsLoading(true);
    setReviewFeedback(null);

    const unsub = reviewService.subscribeByProduct(
      product.id,
      (list) => {
        setReviews(list);
        setReviewsLoading(false);
      },
      () => {
        setReviews([]);
        setReviewsLoading(false);
      }
    );

    return () => {
      unsub();
    };
  }, [product?.id]);

  const reviewCount = reviews.length;
  const averageRating =
    reviewCount > 0
      ? reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviewCount
      : 0;

  usePageMeta(
    product ? `${product.name} – ${settings.brandName}` : `Product – ${settings.brandName}`,
    product
      ? `${product.name} (${categoryName}) available in PKR at ${settings.brandName}. ${product.description.slice(0, 110)}`
      : `Explore luxury cosmetics, jewellery, and perfumes at ${settings.brandName}.`
  );

  if (loadingCatalog || fetching) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6 aspect-[4/3] bg-white border border-[#E6DEC8] animate-pulse" />
          <div className="lg:col-span-6 h-80 bg-white border border-[#E6DEC8] animate-pulse" />
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#0E0E0E]">
          Product Not Found or Currently Unavailable
        </h1>
        <p className="mt-3 text-sm text-[#57534E]">
          This item may have sold out or been archived. Browse our available collections or request it directly from our sourcing team.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            to="/products"
            className="px-6 py-3 bg-[#0E0E0E] text-white text-xs font-medium"
          >
            Back to All Products
          </Link>
          <Link
            to="/request-product"
            className="px-6 py-3 border border-[#0E0E0E] text-[#0E0E0E] text-xs font-medium"
          >
            Request Any Product
          </Link>
        </div>
      </main>
    );
  }

  const offerActive = isOfferActive(product);
  const discountPct = getProductDiscountPercentage(product);
  const effectivePrice = getEffectiveProductPrice(product);
  const isOutOfStock = !product.isAvailable || product.stock === 0;
  const displayBrand = (product.brand || '').trim() || 'POONCH COLLECTIONS';
  const related = products
    .filter((p) => p.categoryId === product.categoryId && p.id !== product.id)
    .slice(0, 3);

  const productShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/product/${encodeURIComponent(product.id)}`
      : `/product/${encodeURIComponent(product.id)}`;
  const productShareMessage = `Check out *${product.name}* (${displayBrand}) at ${settings.brandName || 'POONCH COLLECTIONS'}!\nPrice: ${formatPKR(effectivePrice)}${
    discountPct > 0 ? ` (Save ${discountPct}% · Was ${formatPKR(product.price)})` : ''
  }\n\n${productShareUrl}`;
  const productWhatsAppShareHref = `https://wa.me/?text=${encodeURIComponent(productShareMessage)}`;

  const galleryImages = Array.from(
    new Set([product.imageUrl, ...(Array.isArray(product.images) ? product.images : [])].filter(Boolean))
  );
  const mainPhotoUrl = activeImageUrl || galleryImages[0] || product.imageUrl;
  const variations = Array.isArray(product.variations)
    ? product.variations.filter((v) => v && v.trim().length > 0)
    : [];
  const specifications = Array.isArray(product.specifications)
    ? product.specifications.filter((s) => s && s.trim().length > 0)
    : [];
  const activeVariationLabel = selectedVariation || (variations.length > 0 ? variations[0] : '');

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(product, quantity, activeVariationLabel || undefined);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2500);
  };

  const directCartItem = {
    productId: product.id,
    name: activeVariationLabel ? `${product.name} (${activeVariationLabel})` : product.name,
    brand: displayBrand,
    categoryName,
    price: product.price,
    discountPrice: offerActive ? product.discountPrice : null,
    imageUrl: mainPhotoUrl,
    quantity,
  };
  const directBreakdown = calculateOrderBreakdown([directCartItem], 0, 0);

  const directMobileCheck = validatePakistanMobile(customer.customerPhone);
  const showDirectPhoneError =
    !directMobileCheck.isValid &&
    (waPhoneTouched || customer.customerPhone.trim().length > 0);

  const handleDirectWhatsAppOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setWaFormError('');
    setWaPhoneTouched(true);

    if (!directMobileCheck.isValid) {
      setWaFormError(directMobileCheck.error);
      waPhoneInputRef.current?.focus();
      return;
    }

    const orderId = generateUniqueOrderId();
    const invoiceNumber = generateInvoiceNumber(orderId);
    const trackOrderWhatsappUrl = buildTrackOrderWhatsAppUrl(
      settings.whatsappNumber,
      orderId,
      'placed'
    );
    const cleanOptionalName = customer.customerName.trim();

    try {
      localStorage.setItem(
        QUICK_CUSTOMER_STORAGE_KEY,
        JSON.stringify({
          name: cleanOptionalName,
          phone: directMobileCheck.normalized,
        })
      );
    } catch {
      // Ignore storage quota errors
    }

    const whatsappMessage = buildInstantWhatsAppOrderMessage({
      orderId,
      customerName: cleanOptionalName,
      customerPhone: directMobileCheck.normalized,
      products: directBreakdown.items,
      totalItems: directBreakdown.totalQuantity,
      grandTotal: directBreakdown.grandTotal,
      brandName: settings.brandName,
      trackOrderWhatsappUrl,
    });

    const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, whatsappMessage);
    if (!whatsappUrl) {
      setWaFormError('Store WhatsApp number is not configured. Please check Store Settings.');
      return;
    }

    // Open WhatsApp immediately without waiting for Firestore writes
    const anchor = document.createElement('a');
    anchor.href = whatsappUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.className = 'hidden';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    setWaLaunched({
      orderId,
      accessToken: trackOrderWhatsappUrl || '',
      whatsappUrl,
    });

    // Record order asynchronously in background
    void orderService
      .submitCustomerOrder({
        cartItems: [directCartItem],
        customer: {
          customerName: cleanOptionalName,
          customerPhone: directMobileCheck.normalized,
          deliveryAddress: 'To be confirmed on WhatsApp.',
          city: 'WhatsApp',
          area: '',
          notes: '',
        },
        paymentMethod: 'WhatsApp Confirmation',
        paymentStatus: 'unpaid',
        deliveryOverride: 0,
        brandName: settings.brandName,
        draftOrderId: orderId,
        draftInvoiceNumber: invoiceNumber,
      })
      .then(({ order }) => {
        setWaLaunched((prev) =>
          prev && prev.orderId === order.orderId
            ? { ...prev, accessToken: order.accessToken }
            : prev
        );
      })
      .catch(() => {
        // Never interrupt customer WhatsApp checkout
      });
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setReviewFeedback(null);

    if (reviewerName.trim().length < 2) {
      setReviewFeedback({ type: 'err', text: 'Please enter your name (at least 2 characters).' });
      return;
    }
    if (reviewComment.trim().length < 3) {
      setReviewFeedback({
        type: 'err',
        text: 'Please share a few words about your experience (at least 3 characters).',
      });
      return;
    }

    setSubmittingReview(true);
    try {
      await reviewService.create({
        productId: product.id,
        reviewerName,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewerName('');
      setReviewComment('');
      setReviewRating(5);
      setReviewFeedback({
        type: 'ok',
        text: 'Thank you! Your review has been published.',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      const isStarterUnseeded =
        !hasLiveProducts &&
        (message.toLowerCase().includes('permission') || message.includes('Missing'));
      setReviewFeedback({
        type: 'err',
        text: isStarterUnseeded
          ? 'Store catalog items must be initialized in Firestore (/admin) before reviews can be saved for starter products.'
          : message || 'Could not submit review. Please try again.',
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <main className="pb-24 lg:pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4 flex items-center justify-between gap-4">
        <Link
          to="/products"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#0E0E0E]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Catalog
        </Link>

        <a
          href={productWhatsAppShareHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Share ${product.name} on WhatsApp`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#D6CFC2] text-xs font-medium text-[#0E0E0E] hover:border-[#C5A059] hover:text-[#A6823D] transition-colors"
        >
          <Share2 className="w-3.5 h-3.5" />
          Share
        </a>
      </div>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
            <div className="bg-[#F3EDE2] border border-[#E6DEC8] overflow-hidden">
              <div className="aspect-[4/3] w-full">
                <SafeImage
                  src={mainPhotoUrl}
                  alt={product.name}
                  priority
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            {galleryImages.length > 1 && (
              <div className="grid grid-cols-5 sm:grid-cols-6 gap-2.5">
                {galleryImages.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageUrl(imgUrl)}
                    className={`aspect-square overflow-hidden border transition-all cursor-pointer ${
                      mainPhotoUrl === imgUrl
                        ? 'border-[#0E0E0E] ring-1 ring-[#0E0E0E]'
                        : 'border-[#E6DEC8] opacity-75 hover:opacity-100'
                    }`}
                    aria-label={`View product image ${idx + 1}`}
                  >
                    <SafeImage
                      src={imgUrl}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 bg-white border border-[#E6DEC8] p-6 sm:p-8 lg:p-10">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C] mb-2">
              <span>{categoryName}</span>
              {product.subcategory && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{product.subcategory}</span>
                </>
              )}
              {product.sku && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">SKU {product.sku}</span>
                </>
              )}
              {product.isNewArrival && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#A6823D] font-medium">New Arrival</span>
                </>
              )}
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0E0E0E] leading-tight">
              {product.name}
            </h1>

            <p className="mt-2 text-xs sm:text-sm font-bold uppercase tracking-wider text-[#0E0E0E]">
              BRAND: {displayBrand}
            </p>

            <a
              href="#customer-reviews"
              className="mt-3 inline-flex items-center gap-2 text-xs text-[#57534E] hover:text-[#0E0E0E] transition-colors"
            >
              <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-4 h-4 ${
                      star <= Math.round(averageRating)
                        ? 'fill-[#C5A059] text-[#C5A059]'
                        : 'text-[#D6CFC2]'
                    }`}
                  />
                ))}
              </span>
              {reviewCount > 0 ? (
                <span className="font-medium tabular-nums">
                  <strong className="text-[#0E0E0E]">{averageRating.toFixed(1)}</strong> (
                  {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
                </span>
              ) : (
                <span>No reviews yet · Be the first to review</span>
              )}
            </a>

            <div className="mt-5 flex flex-wrap items-baseline gap-3 tabular-nums">
              <span className="text-2xl font-semibold text-[#0E0E0E]">
                {formatPKR(effectivePrice)}
              </span>
              {discountPct > 0 && (
                <>
                  <span className="text-base text-[#78716C] line-through">
                    {formatPKR(product.price)}
                  </span>
                  <span className="text-xs font-semibold text-[#A6823D]">
                    {product.offerLabel ? `${product.offerLabel} · ` : ''}Save {discountPct}%
                  </span>
                </>
              )}
            </div>

            <p className={`mt-2 text-xs font-medium ${isOutOfStock ? 'text-red-700' : 'text-[#57534E]'}`}>
              {isOutOfStock
                ? 'Out of Stock · Currently Unavailable'
                : typeof product.stock === 'number' && product.stock > 0
                  ? `${product.stock} in stock · Available for WhatsApp Order`
                  : 'In Stock · Available for WhatsApp Order'}
            </p>

            {product.description ? (
              <>
                <div className="my-6 border-t border-[#F3EDE2]" />
                <p className="text-sm sm:text-base text-[#44403C] leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              </>
            ) : (
              <div className="my-5 border-t border-[#F3EDE2]" />
            )}

            {specifications.length > 0 && (
              <div className="mt-5 p-4 bg-[#FAF7F2] border border-[#E6DEC8]">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78716C] mb-2">
                  Product Specifications
                </h2>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#44403C]">
                  {specifications.map((spec, idx) => (
                    <li key={`${spec}-${idx}`} className="flex items-start gap-2">
                      <span className="text-[#C5A059] font-bold">·</span>
                      <span>{spec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {variations.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78716C] mb-2">
                  Select Option / Variation
                </p>
                <div className="flex flex-wrap gap-2">
                  {variations.map((variant) => {
                    const isSelected = activeVariationLabel === variant;
                    return (
                      <button
                        key={variant}
                        type="button"
                        onClick={() => setSelectedVariation(variant)}
                        className={`px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                            : 'bg-[#FAF7F2] text-[#0E0E0E] border-[#D6CFC2] hover:border-[#0E0E0E]'
                        }`}
                      >
                        {variant}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!isOutOfStock ? (
              <div className="mt-8 space-y-4">
                <div className="flex items-center gap-4">
                  <span className="text-xs font-medium text-[#57534E]">Quantity</span>
                  <div className="inline-flex items-center border border-[#D6CFC2] bg-[#FAF7F2]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-10 h-10 flex items-center justify-center hover:bg-white cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-medium tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                      aria-label="Increase quantity"
                      className="w-10 h-10 flex items-center justify-center hover:bg-white cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] bg-[#0E0E0E] text-white text-sm font-semibold hover:bg-[#292524] transition-colors cursor-pointer"
                  >
                    {addedFeedback ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-[#C5A059]" />
                        Added to Cart
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4" />
                        Add to Cart
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setWaModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    ORDER ON WHATSAPP
                  </button>
                </div>

                {cartCount > 0 && (
                  <Link
                    to="/cart#checkout"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] border border-[#0E0E0E] bg-white text-xs sm:text-sm font-semibold text-[#0E0E0E] hover:bg-[#FAF7F2] transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4 text-[#A6823D]" />
                    View Cart ({cartCount})
                  </Link>
                )}

                <a
                  href={productWhatsAppShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-[#D6CFC2] bg-[#FAF7F2] text-xs font-semibold text-[#0E0E0E] hover:border-[#C5A059] hover:text-[#A6823D] transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share Product on WhatsApp
                </a>

                <p className="text-xs text-[#78716C] leading-relaxed">
                  Orders and delivery details are confirmed directly with our team via WhatsApp.
                </p>
              </div>
            ) : (
              <div className="mt-8 p-5 bg-[#FAF7F2] border border-[#E6DEC8] space-y-3">
                <div>
                  <p className="text-sm font-medium text-[#0E0E0E]">
                    This item is currently unavailable for ordering.
                  </p>
                  <p className="text-xs text-[#57534E] mt-1">
                    Want us to source it or notify you when restocked?
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    to="/request-product"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A6823D] underline"
                  >
                    Request Custom Sourcing
                  </Link>
                  <a
                    href={productWhatsAppShareHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E0E0E] hover:text-[#A6823D]"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share on WhatsApp
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Customer Reviews & Ratings */}
      <section
        id="customer-reviews"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14 pt-12 border-t border-[#E6DEC8]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Summary & Review Submission Form */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#E6DEC8] p-6 sm:p-7">
              <p className="text-xs tracking-[0.18em] uppercase text-[#A6823D] font-medium">
                Verified Customer Feedback
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0E0E0E] mt-1">
                Ratings &amp; Reviews
              </h2>

              <div className="mt-5 flex items-center gap-4 pb-5 border-b border-[#F3EDE2]">
                <div className="text-4xl font-serif font-semibold text-[#0E0E0E] tabular-nums">
                  {reviewCount > 0 ? averageRating.toFixed(1) : '0.0'}
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= Math.round(averageRating)
                            ? 'fill-[#C5A059] text-[#C5A059]'
                            : 'text-[#D6CFC2]'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-[#57534E] mt-1 tabular-nums">
                    Based on {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                {[5, 4, 3, 2, 1].map((starValue) => {
                  const countForStar = reviews.filter(
                    (r) => Math.round(r.rating) === starValue
                  ).length;
                  const barWidthClass = getBarWidthClass(countForStar, reviewCount);
                  return (
                    <div key={starValue} className="flex items-center gap-3 text-xs tabular-nums">
                      <span className="w-8 text-[#57534E]">{starValue} ★</span>
                      <div className="flex-1 h-2 bg-[#F3EDE2] overflow-hidden">
                        <div className={`h-full bg-[#C5A059] transition-all ${barWidthClass}`} />
                      </div>
                      <span className="w-8 text-right text-[#78716C]">{countForStar}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={handleSubmitReview}
              className="bg-white border border-[#E6DEC8] p-6 sm:p-7 space-y-4"
            >
              <h3 className="font-serif text-xl font-semibold text-[#0E0E0E]">
                Write a Review
              </h3>

              {reviewFeedback && (
                <div
                  className={`p-3 border text-xs ${
                    reviewFeedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {reviewFeedback.text}
                </div>
              )}

              <div>
                <span className="block text-xs font-medium text-[#0E0E0E] mb-2">
                  Your Rating *
                </span>
                <div className="inline-flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} out of 5 stars`}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= reviewRating
                            ? 'fill-[#C5A059] text-[#C5A059]'
                            : 'text-[#D6CFC2]'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs text-[#57534E] tabular-nums">
                    {reviewRating} / 5
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reviewer-name"
                  className="block text-xs font-medium text-[#0E0E0E] mb-1"
                >
                  Your Name *
                </label>
                <input
                  id="reviewer-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="e.g. Zara A."
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
                />
              </div>

              <div>
                <label
                  htmlFor="review-comment"
                  className="block text-xs font-medium text-[#0E0E0E] mb-1"
                >
                  Your Review *
                </label>
                <textarea
                  id="review-comment"
                  required
                  rows={3}
                  minLength={3}
                  maxLength={1000}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share your thoughts on quality, longevity, or finish..."
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
                />
              </div>

              <button
                type="submit"
                disabled={submittingReview}
                className="w-full py-3 bg-[#0E0E0E] text-white text-xs font-semibold tracking-wide hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submittingReview ? 'Submitting Review...' : 'Submit Review'}
              </button>
            </form>
          </div>

          {/* Reviews Feed */}
          <div className="lg:col-span-7 space-y-4">
            {reviewsLoading ? (
              <div className="space-y-4">
                {[1, 2].map((i) => (
                  <div key={i} className="h-32 bg-white border border-[#E6DEC8] animate-pulse" />
                ))}
              </div>
            ) : reviews.length === 0 ? (
              <div className="bg-white border border-[#E6DEC8] p-10 text-center">
                <Star className="w-8 h-8 text-[#C5A059] mx-auto mb-3" strokeWidth={1.4} />
                <h3 className="font-serif text-xl font-semibold text-[#0E0E0E]">
                  No Reviews Yet
                </h3>
                <p className="mt-1.5 text-sm text-[#57534E] max-w-md mx-auto">
                  Be the first to share your experience with {product.name}.
                </p>
              </div>
            ) : (
              reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="bg-white border border-[#E6DEC8] p-6 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-serif text-lg font-semibold text-[#0E0E0E]">
                        {rev.reviewerName}
                      </p>
                      <div className="flex items-center gap-0.5 mt-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= rev.rating
                                ? 'fill-[#C5A059] text-[#C5A059]'
                                : 'text-[#D6CFC2]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <span className="text-xs text-[#78716C]">
                      {formatReviewDate(rev.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-[#44403C] leading-relaxed whitespace-pre-line">
                    {rev.comment}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14 pt-12 border-t border-[#E6DEC8]">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0E0E0E] mb-6">
            More from {categoryName}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {!isOutOfStock && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E6DEC8] px-4 py-2.5 flex items-center justify-between gap-2.5 shadow-[0_-6px_20px_rgba(0,0,0,0.06)]">
          <div className="min-w-0 tabular-nums">
            <p className="text-xs text-[#78716C] line-clamp-1">{product.name}</p>
            <p className="text-sm font-semibold text-[#0E0E0E]">{formatPKR(effectivePrice)}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAddToCart}
              className="px-3.5 py-2.5 min-h-[44px] bg-[#0E0E0E] text-white text-xs font-semibold cursor-pointer"
            >
              Add to Cart
            </button>
            {cartCount > 0 ? (
              <Link
                to="/cart#checkout"
                className="px-3.5 py-2.5 min-h-[44px] bg-[#16A34A] text-white text-xs font-bold inline-flex items-center"
              >
                View Cart ({cartCount})
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setWaModalOpen(true)}
                className="px-3.5 py-2.5 min-h-[44px] bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
              >
                WhatsApp
              </button>
            )}
          </div>
        </div>
      )}

      {waModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setWaModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white border border-[#E6DEC8] p-5 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#F3EDE2]">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
                  Instant Order on WhatsApp
                </h2>
                <p className="text-xs text-[#57534E] mt-1 tabular-nums">
                  {product.name} × {quantity} · GRAND TOTAL: PKR{' '}
                  {Math.round(directBreakdown.grandTotal).toLocaleString('en-PK')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWaModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-[#78716C] hover:text-[#0E0E0E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleDirectWhatsAppOrder} noValidate className="mt-5 space-y-4">
              <div className="bg-[#0E0E0E] text-white px-4 py-3.5 flex items-center justify-between tabular-nums">
                <span className="text-xs font-semibold tracking-[0.14em] uppercase text-[#C5A059]">
                  GRAND TOTAL ({directBreakdown.totalQuantity}{' '}
                  {directBreakdown.totalQuantity === 1 ? 'ITEM' : 'ITEMS'})
                </span>
                <span className="text-base sm:text-lg font-mono font-bold">
                  PKR {Math.round(directBreakdown.grandTotal).toLocaleString('en-PK')}
                </span>
              </div>

              <p className="text-xs text-[#57534E]">
                No address form needed — confirm your delivery address directly in WhatsApp.
              </p>

              {waFormError && (
                <p role="alert" className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">
                  {waFormError}
                </p>
              )}

              <div>
                <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                  Customer Full Name (Optional)
                </label>
                <input
                  type="text"
                  value={customer.customerName}
                  onChange={(e) =>
                    setCustomer((c) => ({ ...c, customerName: e.target.value }))
                  }
                  placeholder="e.g. Ayesha Khan"
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                  Mobile Number *
                </label>
                <input
                  ref={waPhoneInputRef}
                  type="tel"
                  inputMode="tel"
                  required
                  value={customer.customerPhone}
                  onChange={(e) => {
                    setCustomer((c) => ({ ...c, customerPhone: e.target.value }));
                    if (waFormError) setWaFormError('');
                  }}
                  onBlur={() => setWaPhoneTouched(true)}
                  placeholder="03XXXXXXXXX or +923XXXXXXXXX"
                  aria-invalid={showDirectPhoneError}
                  className={`w-full px-3.5 py-2.5 bg-[#FAF7F2] border text-sm focus:outline-none tabular-nums ${
                    showDirectPhoneError
                      ? 'border-red-500 focus:border-red-700'
                      : directMobileCheck.isValid
                        ? 'border-emerald-600 focus:border-emerald-700'
                        : 'border-[#D6CFC2] focus:border-[#0E0E0E]'
                  }`}
                />
                {showDirectPhoneError ? (
                  <p className="mt-1 text-xs text-red-700 font-medium">
                    {directMobileCheck.error}
                  </p>
                ) : directMobileCheck.isValid ? (
                  <p className="mt-1 text-xs text-emerald-700 tabular-nums">
                    Valid WhatsApp mobile: {directMobileCheck.normalized}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[#78716C]">
                    Enter a valid Pakistani mobile number (03XXXXXXXXX or +923XXXXXXXXX)
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3.5 min-h-[48px] bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-bold tracking-wide transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                ORDER ON WHATSAPP
              </button>
            </form>

            {waLaunched && (
              <div className="mt-4 p-4 bg-[#FAF7F2] border border-[#C5A059] space-y-2.5 text-xs text-[#44403C]">
                <p className="font-semibold text-[#0E0E0E]">
                  WhatsApp opened for Order {waLaunched.orderId}
                </p>
                <p>Press Send inside WhatsApp to confirm your order.</p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={waLaunched.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#16A34A] text-white font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open WhatsApp Again
                  </a>
                  {waLaunched.accessToken && (
                    <a
                      href={waLaunched.accessToken}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#16A34A] bg-white text-[#15803D] font-semibold hover:bg-[#FAF7F2]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Track Order on WhatsApp
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
