import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { ProductReview } from '../types/store';

export interface CreateReviewInput {
  productId: string;
  reviewerName: string;
  rating: number;
  comment: string;
}

function getReviewMillis(review: ProductReview): number {
  const value = review.createdAt;
  if (!value) return 0;
  if (typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') {
    return value.toMillis();
  }
  const t = new Date(value as string | Date).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export const reviewService = {
  subscribeByProduct(
    productId: string,
    onData: (reviews: ProductReview[]) => void,
    onError: (err: Error) => void
  ) {
    const q = query(
      collection(db, 'reviews'),
      where('productId', '==', productId),
      where('isApproved', '==', true)
    );

    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ProductReview, 'id'>),
          }))
          .sort((a, b) => getReviewMillis(b) - getReviewMillis(a));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'reviews');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async create(input: CreateReviewInput): Promise<void> {
    const safeProductId = input.productId.trim();
    const safeName = input.reviewerName.trim().slice(0, 80);
    const safeComment = input.comment.trim().slice(0, 1000);
    const safeRating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 5)));

    if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(safeProductId)) {
      throw new Error('Invalid product reference.');
    }
    if (safeName.length < 2) {
      throw new Error('Please enter your name (at least 2 characters).');
    }
    if (safeComment.length < 3) {
      throw new Error('Please enter a short review comment (at least 3 characters).');
    }

    try {
      await addDoc(collection(db, 'reviews'), {
        productId: safeProductId,
        reviewerName: safeName,
        rating: safeRating,
        comment: safeComment,
        isApproved: true,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'reviews');
    }
  },

  async remove(reviewId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'reviews', reviewId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
    }
  },
};
