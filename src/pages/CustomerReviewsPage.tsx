import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ShieldCheck,
  Star,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { uploadCustomerMediaImage, formatFileSizeKb } from '../services/productImageService';
import { customerReviewService, formatSupportDate } from '../services/supportService';
import { SafeImage } from '../components/SafeImage';
import type { CustomerReview } from '../types/store';

export function CustomerReviewsPage() {
  const { products, categories, settings } = useStore();
  const brandName = settings.brandName || 'POONCH COLLECTIONS';

  usePageMeta(
    `Customer Reviews & Ratings – ${brandName}`,
    `Read verified and approved customer reviews across Perfumes, Jewellery, and Makeup & Cosmetics at ${brandName}, or share your own rating.`
  );

  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Filters
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [minRatingFilter, setMinRatingFilter] = useState<number>(0);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; alt: string } | null>(null);

  // Submission Form
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [rating, setRating] = useState(5);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [customProductName, setCustomProductName] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('perfumes');
  const [comment, setComment] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageStats, setImageStats] = useState('');
  const [imageWarning, setImageWarning] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(false);

  useEffect(() => {
    setLoading(true);
    const unsub = customerReviewService.subscribeApproved(
      (list) => {
        setReviews(list);
        setLoading(false);
        setLoadError('');
      },
      (err) => {
        setLoadError(err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const summary = useMemo(() => {
    if (reviews.length === 0) {
      return { average: 0, total: 0, verifiedCount: 0 };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const verifiedCount = reviews.filter((r) => r.isVerifiedPurchase).length;
    return {
      average: Number((sum / reviews.length).toFixed(1)),
      total: reviews.length,
      verifiedCount,
    };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (categoryFilter !== 'all' && r.categoryId !== categoryFilter) return false;
      if (minRatingFilter > 0 && r.rating < minRatingFilter) return false;
      return true;
    });
  }, [reviews, categoryFilter, minRatingFilter]);

  const getCategoryLabel = (catId: string) => {
    const match = categories.find((c) => c.id === catId);
    if (match) return match.name;
    if (catId === 'perfumes') return 'Perfumes';
    if (catId === 'jewellery') return 'Jewellery';
    if (catId === 'cosmetics') return 'Makeup & Cosmetics';
    return '';
  };

  const handleProductSelect = (pid: string) => {
    setSelectedProductId(pid);
    if (!pid) return;
    const prod = products.find((p) => p.id === pid);
    if (prod) {
      setCustomProductName(prod.name);
      setSelectedCategoryId(prod.categoryId);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingImage(true);
    setImageWarning('');
    try {
      const res = await uploadCustomerMediaImage(
        file,
        'reviews',
        customProductName || customerName
      );
      setImageUrl(res.imageUrl);
      setImageStats(
        `Photo uploaded (${formatFileSizeKb(res.originalBytes)} -> ${formatFileSizeKb(
          res.compressedBytes
        )})`
      );
    } catch {
      setImageUrl('');
      setImageStats('');
      setImageWarning(
        'Cloud photo upload is unavailable right now. You can still submit your written review without a photo.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess(false);

    const productNameToSave = customProductName.trim();
    if (customerName.trim().length < 2) {
      setSubmitError('Please enter your name (at least 2 characters).');
      return;
    }
    if (productNameToSave.length < 2) {
      setSubmitError('Please select or enter the product name.');
      return;
    }
    if (comment.trim().length < 5) {
      setSubmitError('Please share a written review of at least 5 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await customerReviewService.submit({
        customerName,
        rating,
        productName: productNameToSave,
        productId: selectedProductId,
        categoryId: selectedCategoryId,
        comment,
        imageUrl,
        honeypot,
      });
      setSubmitSuccess(true);
      setCustomerName('');
      setRating(5);
      setSelectedProductId('');
      setCustomProductName('');
      setComment('');
      setImageUrl('');
      setImageStats('');
      setImageWarning('');
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit review. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      {/* Header & Aggregate Rating */}
      <div className="bg-white border border-[#E6DEC8] p-8 sm:p-10 mb-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className="max-w-2xl">
          <p className="text-xs tracking-[0.2em] uppercase text-[#A6823D] font-medium mb-2">
            Authentic Feedback
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#0E0E0E]">
            Customer Reviews &amp; Ratings
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#57534E] leading-relaxed">
            Real reviews submitted by {brandName} shoppers across Perfumes, Jewellery, and Makeup &amp; Cosmetics. Every review is moderated prior to publication, and Verified Purchase labels are granted only after order confirmation.
          </p>
        </div>

        <div className="bg-[#FAF7F2] border border-[#E6DEC8] p-6 min-w-[240px] shrink-0">
          {summary.total > 0 ? (
            <>
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-4xl font-semibold text-[#0E0E0E] tabular-nums">
                  {summary.average.toFixed(1)}
                </span>
                <span className="text-xs text-[#78716C]">out of 5.0</span>
              </div>
              <div className="flex items-center gap-1 mt-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-4 h-4 ${
                      star <= Math.round(summary.average)
                        ? 'text-[#C5A059] fill-[#C5A059]'
                        : 'text-[#D6CFC2]'
                    }`}
                  />
                ))}
              </div>
              <p className="mt-3 text-xs text-[#57534E] tabular-nums">
                {summary.total} approved {summary.total === 1 ? 'review' : 'reviews'} ·{' '}
                {summary.verifiedCount} verified
              </p>
            </>
          ) : (
            <div>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star key={star} className="w-4 h-4 text-[#D6CFC2]" />
                ))}
              </div>
              <p className="mt-3 text-xs text-[#57534E]">
                No approved reviews yet. Share the first experience using the form below.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Reviews List & Filters */}
        <div className="lg:col-span-7 space-y-6">
          {/* Filter Bar */}
          <div className="bg-white border border-[#E6DEC8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: 'All Categories' },
                { id: 'perfumes', label: 'Perfumes' },
                { id: 'jewellery', label: 'Jewellery' },
                { id: 'cosmetics', label: 'Makeup & Cosmetics' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                    categoryFilter === cat.id
                      ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                      : 'bg-[#FAF7F2] text-[#44403C] border-[#E6DEC8] hover:border-[#0E0E0E]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by star rating"
              value={minRatingFilter}
              onChange={(e) => setMinRatingFilter(Number(e.target.value))}
              className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs font-medium text-[#0E0E0E]"
            >
              <option value={0}>All Ratings</option>
              <option value={5}>5 Stars Only</option>
              <option value={4}>4+ Stars</option>
              <option value={3}>3+ Stars</option>
            </select>
          </div>

          {loadError && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-900 text-xs">
              Unable to load reviews: {loadError}
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="bg-white border border-[#E6DEC8] h-36 animate-pulse" />
              ))}
            </div>
          ) : filteredReviews.length === 0 ? (
            <div className="bg-white border border-[#E6DEC8] p-10 text-center">
              <p className="font-serif text-2xl font-semibold text-[#0E0E0E]">
                No reviews match this filter yet
              </p>
              <p className="text-sm text-[#57534E] mt-2">
                {reviews.length === 0
                  ? 'Approved customer reviews will appear here as soon as our store team publishes submissions.'
                  : 'Try choosing another category or rating filter to see published customer reviews.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredReviews.map((review) => {
                const catLabel = getCategoryLabel(review.categoryId);
                return (
                  <article
                    key={review.id}
                    className="bg-white border border-[#E6DEC8] p-6 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-4 h-4 ${
                                star <= review.rating
                                  ? 'text-[#C5A059] fill-[#C5A059]'
                                  : 'text-[#E6DEC8]'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="mt-2 font-semibold text-sm text-[#0E0E0E]">
                          {review.customerName}
                        </p>
                      </div>

                      <div className="text-right space-y-1">
                        {review.isVerifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                            Verified Purchase
                          </span>
                        )}
                        <p className="text-xs text-[#78716C] tabular-nums">
                          {formatSupportDate(review.createdAt)}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-[#57534E]">
                      Product:{' '}
                      {review.productId ? (
                        <Link
                          to={`/product/${review.productId}`}
                          className="font-semibold text-[#0E0E0E] underline hover:text-[#A6823D]"
                        >
                          {review.productName}
                        </Link>
                      ) : (
                        <span className="font-semibold text-[#0E0E0E]">{review.productName}</span>
                      )}
                      {catLabel ? ` · ${catLabel}` : ''}
                    </p>

                    <p className="text-sm text-[#292524] leading-relaxed whitespace-pre-line">
                      {review.comment}
                    </p>

                    {review.imageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxImage({
                            url: review.imageUrl,
                            alt: `Review photo for ${review.productName}`,
                          })
                        }
                        className="block w-28 h-28 overflow-hidden border border-[#E6DEC8] bg-[#FAF7F2] hover:border-[#0E0E0E] transition-colors cursor-pointer"
                      >
                        <SafeImage
                          src={review.imageUrl}
                          alt={`Review photo for ${review.productName}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    )}

                    {review.adminNote && (
                      <div className="pt-3 border-t border-[#F3EDE2] text-xs text-[#57534E]">
                        <span className="font-semibold text-[#0E0E0E]">
                          {brandName} Response:
                        </span>{' '}
                        {review.adminNote}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Submit Review Form */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="bg-white border border-[#E6DEC8] p-6 sm:p-7 shadow-sm">
            <p className="text-xs tracking-[0.18em] uppercase text-[#A6823D] font-medium">
              Share Feedback
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E] mt-1">
              Write a Customer Review
            </h2>
            <p className="mt-1.5 text-xs text-[#57534E] leading-relaxed">
              Your review will be published once verified by our moderation team.
            </p>

            {submitSuccess && (
              <div className="mt-5 p-4 bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  Thank you for your review!
                </p>
                <p>
                  Your feedback has been submitted for admin approval before appearing publicly.
                </p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {submitError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Anti-spam honeypot */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="review-website-field">Website</label>
                <input
                  id="review-website-field"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">Star Rating *</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          star <= rating
                            ? 'text-[#C5A059] fill-[#C5A059]'
                            : 'text-[#D6CFC2] hover:text-[#C5A059]'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-medium text-[#57534E] ml-2 tabular-nums">
                    {rating} / 5
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Your Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Sana Tariq"
                  className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Select Catalog Product (Optional)
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => handleProductSelect(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                >
                  <option value="">Choose from catalog or enter below...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={customProductName}
                    onChange={(e) => setCustomProductName(e.target.value)}
                    placeholder="Product reviewed"
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Category *</label>
                  <select
                    value={selectedCategoryId}
                    onChange={(e) => setSelectedCategoryId(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  >
                    <option value="perfumes">Perfumes</option>
                    <option value="jewellery">Jewellery</option>
                    <option value="cosmetics">Makeup &amp; Cosmetics</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Written Review *</label>
                <textarea
                  rows={4}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share product quality, packaging, fragrance longevity, finish, or delivery experience..."
                  className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Optional Review Photo
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D6CFC2] bg-[#FAF7F2] text-xs font-medium hover:border-[#0E0E0E] cursor-pointer disabled:opacity-50"
                  >
                    {uploadingImage ? (
                      <span>Uploading Photo...</span>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <Camera className="w-3.5 h-3.5" />
                        <span>Upload Photo</span>
                      </>
                    )}
                  </button>
                  {imageStats && (
                    <span className="text-[11px] text-emerald-800">{imageStats}</span>
                  )}
                </div>
                {imageWarning && (
                  <p className="text-[11px] text-amber-800 mt-1">{imageWarning}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || uploadingImage}
                className="w-full py-3.5 bg-[#0E0E0E] text-white text-xs font-semibold tracking-wide hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Submitting Review...' : 'Submit Review for Approval'}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Close photo preview"
            className="absolute top-4 right-4 p-2 bg-white text-[#0E0E0E] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage.url}
            alt={lightboxImage.alt}
            className="max-w-full max-h-[85vh] object-contain border border-[#E6DEC8]"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </main>
  );
}
