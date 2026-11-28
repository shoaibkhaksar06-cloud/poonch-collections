import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ShieldCheck,
  Star,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { customerReviewService, formatSupportDate } from '../../services/supportService';
import { SafeImage } from '../SafeImage';
import type { CustomerReview, CustomerReviewStatus, OrderRecord } from '../../types/store';

interface AdminCustomerReviewsPanelProps {
  reviews: CustomerReview[];
  orders: OrderRecord[];
  notify: (type: 'ok' | 'err', text: string) => void;
}

export function AdminCustomerReviewsPanel({
  reviews,
  orders,
  notify,
}: AdminCustomerReviewsPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | CustomerReviewStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState<number>(0);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      total: reviews.length,
      pending: reviews.filter((r) => r.status === 'pending').length,
      approved: reviews.filter((r) => r.status === 'approved').length,
      rejected: reviews.filter((r) => r.status === 'rejected').length,
    };
  }, [reviews]);

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && r.categoryId !== categoryFilter) return false;
      if (ratingFilter > 0 && r.rating !== ratingFilter) return false;
      return true;
    });
  }, [reviews, statusFilter, categoryFilter, ratingFilter]);

  const findMatchingOrder = (review: CustomerReview): OrderRecord | null => {
    const revName = review.customerName.trim().toLowerCase();
    const revProd = review.productName.trim().toLowerCase();
    return (
      orders.find((o) => {
        const custMatch = o.customerDetails.customerName.trim().toLowerCase() === revName;
        const prodMatch = o.products.some(
          (p) =>
            p.productId === review.productId ||
            p.name.trim().toLowerCase().includes(revProd) ||
            revProd.includes(p.name.trim().toLowerCase())
        );
        return custMatch && prodMatch;
      }) || null
    );
  };

  const handleModerate = async (
    review: CustomerReview,
    patch: { status?: CustomerReviewStatus; isVerifiedPurchase?: boolean; adminNote?: string },
    successMsg: string
  ) => {
    setBusyId(review.id);
    try {
      await customerReviewService.moderate(review.id, patch);
      notify('ok', successMsg);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update review.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (review: CustomerReview) => {
    setBusyId(review.id);
    try {
      await customerReviewService.remove(review.id);
      notify('ok', `Deleted review from ${review.customerName}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete review.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-[#0E0E0E]">
          Customer Reviews &amp; Ratings
        </h1>
        <p className="text-sm text-[#57534E] mt-1">
          Approve or reject submitted customer reviews, confirm Verified Purchase badges against recorded orders, and post store replies.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Submissions', value: counts.total },
          { label: 'Pending Moderation', value: counts.pending },
          { label: 'Approved & Live', value: counts.approved },
          { label: 'Rejected', value: counts.rejected },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-[#E6DEC8] p-4">
            <p className="text-xs text-[#78716C]">{kpi.label}</p>
            <p className="font-serif text-2xl font-semibold text-[#0E0E0E] mt-1 tabular-nums">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E6DEC8] p-4 flex flex-wrap items-center gap-3 justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium capitalize border cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                  : 'bg-[#FAF7F2] text-[#44403C] border-[#E6DEC8]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
          >
            <option value="all">All Categories</option>
            <option value="perfumes">Perfumes</option>
            <option value="jewellery">Jewellery</option>
            <option value="cosmetics">Makeup &amp; Cosmetics</option>
          </select>
          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(Number(e.target.value))}
            className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
          >
            <option value={0}>All Ratings</option>
            <option value={5}>5 Stars</option>
            <option value={4}>4 Stars</option>
            <option value={3}>3 Stars</option>
            <option value={2}>2 Stars</option>
            <option value={1}>1 Star</option>
          </select>
        </div>
      </div>

      {/* Reviews List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E6DEC8] p-10 text-center text-sm text-[#57534E]">
          No customer reviews match the selected filters.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((review) => {
            const matchedOrder = findMatchingOrder(review);
            const draftNote =
              noteDrafts[review.id] !== undefined ? noteDrafts[review.id] : review.adminNote || '';
            const isBusy = busyId === review.id;

            return (
              <div
                key={review.id}
                className="bg-white border border-[#E6DEC8] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-0.5">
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
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                        {review.status}
                      </span>
                      {review.isVerifiedPurchase && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Verified Purchase
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 font-semibold text-sm text-[#0E0E0E]">
                      {review.customerName}
                    </p>
                    <p className="text-xs text-[#57534E]">
                      Product: <strong>{review.productName}</strong> · Category:{' '}
                      {review.categoryId || 'General'} · Submitted:{' '}
                      {formatSupportDate(review.createdAt)}
                    </p>
                  </div>

                  {matchedOrder && (
                    <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5">
                      Matches Order <strong>{matchedOrder.orderId}</strong> ({matchedOrder.orderStatus})
                    </div>
                  )}
                </div>

                <p className="text-sm text-[#292524] leading-relaxed bg-[#FAF7F2] border border-[#F3EDE2] p-3.5">
                  {review.comment}
                </p>

                {review.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewImg(review.imageUrl)}
                    className="block w-24 h-24 overflow-hidden border border-[#E6DEC8] cursor-pointer"
                  >
                    <SafeImage
                      src={review.imageUrl}
                      alt={`Review attachment for ${review.productName}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                )}

                <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#F3EDE2]">
                  <input
                    type="text"
                    value={draftNote}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [review.id]: e.target.value }))
                    }
                    placeholder="Optional public store reply..."
                    className="flex-1 px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      handleModerate(
                        review,
                        { adminNote: draftNote },
                        'Saved store response note.'
                      )
                    }
                    className="px-3.5 py-2 border border-[#D6CFC2] text-xs font-medium hover:border-[#0E0E0E] cursor-pointer whitespace-nowrap"
                  >
                    Save Reply
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {review.status !== 'approved' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handleModerate(
                          review,
                          { status: 'approved' },
                          `Approved and published review by ${review.customerName}.`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve &amp; Publish
                    </button>
                  )}
                  {review.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handleModerate(
                          review,
                          { status: 'rejected' },
                          `Rejected review by ${review.customerName}.`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-amber-700 text-amber-800 text-xs font-semibold hover:bg-amber-50 cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      handleModerate(
                        review,
                        { isVerifiedPurchase: !review.isVerifiedPurchase },
                        review.isVerifiedPurchase
                          ? 'Removed Verified Purchase label.'
                          : 'Marked as Verified Purchase.'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D6CFC2] text-xs font-medium text-[#0E0E0E] hover:border-[#0E0E0E] cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5 text-[#A6823D]" />
                    {review.isVerifiedPurchase
                      ? 'Unmark Verified Purchase'
                      : 'Mark Verified Purchase'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDelete(review)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-red-200 text-red-700 text-xs font-medium hover:bg-red-50 cursor-pointer ml-auto disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewImg(null)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 p-2 bg-white text-[#0E0E0E] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewImg}
            alt="Customer review attachment"
            className="max-w-full max-h-[85vh] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
