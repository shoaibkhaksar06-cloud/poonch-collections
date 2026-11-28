import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { validatePakistanMobile } from '../lib/whatsapp';
import type {
  ComplaintCategory,
  ComplaintStatus,
  CustomerComplaint,
  CustomerReview,
  CustomerReviewStatus,
  ReturnExchangeIssueCategory,
  ReturnExchangeRequest,
  ReturnExchangeRequestType,
  ReturnExchangeStatus,
} from '../types/store';

function getMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'object' && value !== null && 'toMillis' in value && typeof (value as { toMillis?: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  const t = new Date(value as string | Date).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export function generateSupportReferenceId(prefix: 'CMP' | 'RET'): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `${prefix}-${y}${m}${d}-${suffix}`;
}

export function formatSupportDate(value: unknown): string {
  if (!value) return 'Just now';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate?: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toLocaleString('en-PK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  const d = new Date(value as string | Date);
  return Number.isNaN(d.getTime())
    ? 'Recently'
    : d.toLocaleString('en-PK', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
}

const LAST_REVIEW_TS_KEY = 'pc_last_customer_review_ts';
const LAST_COMPLAINT_TS_KEY = 'pc_last_complaint_ts';

function enforceCooldown(storageKey: string, cooldownMs: number, label: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(storageKey);
    const prev = raw ? Number(raw) : 0;
    const now = Date.now();
    if (prev && now - prev < cooldownMs) {
      const waitSec = Math.ceil((cooldownMs - (now - prev)) / 1000);
      throw new Error(`Please wait ${waitSec}s before submitting another ${label}.`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Please wait')) {
      throw err;
    }
  }
}

function recordCooldown(storageKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, String(Date.now()));
  } catch {
    // Ignore storage quota issues
  }
}

// --- 1. Customer Reviews & Ratings (`customer_reviews`) ---

export interface SubmitCustomerReviewInput {
  customerName: string;
  rating: number;
  productName: string;
  productId?: string;
  categoryId?: string;
  comment: string;
  imageUrl?: string;
  honeypot?: string;
}

export const customerReviewService = {
  subscribeApproved(
    onData: (reviews: CustomerReview[]) => void,
    onError: (err: Error) => void
  ) {
    const q = query(
      collection(db, 'customer_reviews'),
      where('status', '==', 'approved')
    );

    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CustomerReview, 'id'>),
          }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'customer_reviews');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  subscribeAdmin(
    onData: (reviews: CustomerReview[]) => void,
    onError: (err: Error) => void
  ) {
    return onSnapshot(
      collection(db, 'customer_reviews'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CustomerReview, 'id'>),
          }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'customer_reviews');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async submit(input: SubmitCustomerReviewInput): Promise<void> {
    if (input.honeypot && input.honeypot.trim().length > 0) {
      throw new Error('Submission blocked by spam protection.');
    }

    enforceCooldown(LAST_REVIEW_TS_KEY, 25_000, 'review');

    const safeName = input.customerName.trim().slice(0, 80);
    const safeProductName = input.productName.trim().slice(0, 140);
    const safeProductId = (input.productId || '').trim().slice(0, 128);
    const safeCategoryId = (input.categoryId || '').trim().slice(0, 128);
    const safeComment = input.comment.trim().slice(0, 1500);
    const safeRating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 0)));
    const safeImageUrl = (input.imageUrl || '').trim().slice(0, 1000);

    if (safeName.length < 2) {
      throw new Error('Please enter your name (at least 2 characters).');
    }
    if (safeProductName.length < 2) {
      throw new Error('Please select or enter the product name.');
    }
    if (safeRating < 1 || safeRating > 5) {
      throw new Error('Please select a star rating between 1 and 5.');
    }
    if (safeComment.length < 5) {
      throw new Error('Please write at least 5 characters in your review.');
    }
    if (safeProductId && !/^[a-zA-Z0-9_\-]+$/.test(safeProductId)) {
      throw new Error('Invalid product reference.');
    }
    if (safeCategoryId && !/^[a-zA-Z0-9_\-]+$/.test(safeCategoryId)) {
      throw new Error('Invalid category reference.');
    }
    if (safeImageUrl && !safeImageUrl.startsWith('https://')) {
      throw new Error('Review image must be a valid HTTPS URL.');
    }

    try {
      await addDoc(collection(db, 'customer_reviews'), {
        customerName: safeName,
        rating: safeRating,
        productName: safeProductName,
        productId: safeProductId,
        categoryId: safeCategoryId,
        comment: safeComment,
        imageUrl: safeImageUrl,
        status: 'pending',
        isVerifiedPurchase: false,
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      recordCooldown(LAST_REVIEW_TS_KEY);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'customer_reviews');
    }
  },

  async moderate(
    reviewId: string,
    patch: {
      status?: CustomerReviewStatus;
      isVerifiedPurchase?: boolean;
      adminNote?: string;
    }
  ): Promise<void> {
    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.status !== undefined) updatePayload.status = patch.status;
    if (patch.isVerifiedPurchase !== undefined) {
      updatePayload.isVerifiedPurchase = patch.isVerifiedPurchase;
    }
    if (patch.adminNote !== undefined) {
      updatePayload.adminNote = patch.adminNote.trim().slice(0, 500);
    }

    try {
      await updateDoc(doc(db, 'customer_reviews', reviewId), updatePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `customer_reviews/${reviewId}`);
    }
  },

  async remove(reviewId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'customer_reviews', reviewId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `customer_reviews/${reviewId}`);
    }
  },
};

// --- 2. Customer Complaints & Support (`customer_complaints`) ---

export interface SubmitComplaintInput {
  customerName: string;
  customerPhone: string;
  orderNumber?: string;
  category: ComplaintCategory;
  productName?: string;
  description: string;
  imageUrl?: string;
  honeypot?: string;
}

export const complaintService = {
  subscribeAdmin(
    onData: (complaints: CustomerComplaint[]) => void,
    onError: (err: Error) => void
  ) {
    return onSnapshot(
      collection(db, 'customer_complaints'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CustomerComplaint, 'id'>),
          }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'customer_complaints');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async submit(input: SubmitComplaintInput): Promise<{ referenceId: string }> {
    if (input.honeypot && input.honeypot.trim().length > 0) {
      throw new Error('Submission blocked by spam protection.');
    }

    enforceCooldown(LAST_COMPLAINT_TS_KEY, 20_000, 'support ticket');

    const safeName = input.customerName.trim().slice(0, 100);
    const phoneCheck = validatePakistanMobile(input.customerPhone);
    const safeOrderNumber = (input.orderNumber || '').trim().slice(0, 64);
    const safeProductName = (input.productName || '').trim().slice(0, 140);
    const safeDescription = input.description.trim().slice(0, 2000);
    const safeImageUrl = (input.imageUrl || '').trim().slice(0, 1000);

    if (safeName.length < 2) {
      throw new Error('Please enter your full name (at least 2 characters).');
    }
    if (!phoneCheck.isValid) {
      throw new Error(phoneCheck.error);
    }
    if (safeDescription.length < 5) {
      throw new Error('Please provide a detailed description (at least 5 characters).');
    }
    if (safeImageUrl && !safeImageUrl.startsWith('https://')) {
      throw new Error('Attachment URL must be a valid HTTPS URL.');
    }

    const referenceId = generateSupportReferenceId('CMP');

    try {
      await setDoc(doc(db, 'customer_complaints', referenceId), {
        referenceId,
        customerName: safeName,
        customerPhone: phoneCheck.normalized,
        orderNumber: safeOrderNumber,
        category: input.category,
        productName: safeProductName,
        description: safeDescription,
        imageUrl: safeImageUrl,
        status: 'new' as ComplaintStatus,
        adminNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      recordCooldown(LAST_COMPLAINT_TS_KEY);
      return { referenceId };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `customer_complaints/${referenceId}`);
    }
  },

  async updateAdmin(
    complaintId: string,
    patch: { status: ComplaintStatus; adminNotes: string }
  ): Promise<void> {
    try {
      await updateDoc(doc(db, 'customer_complaints', complaintId), {
        status: patch.status,
        adminNotes: patch.adminNotes.trim().slice(0, 1500),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `customer_complaints/${complaintId}`);
    }
  },

  async remove(complaintId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'customer_complaints', complaintId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `customer_complaints/${complaintId}`);
    }
  },
};

// --- 3. Return & Exchange Requests (`return_exchange_requests`) ---

export interface SubmitReturnExchangeInput {
  requestType: ReturnExchangeRequestType;
  customerName: string;
  customerPhone: string;
  orderNumber: string;
  productName: string;
  issueCategory: ReturnExchangeIssueCategory;
  issueDescription: string;
  imageUrl?: string;
}

export const returnRequestService = {
  subscribeAdmin(
    onData: (requests: ReturnExchangeRequest[]) => void,
    onError: (err: Error) => void
  ) {
    return onSnapshot(
      collection(db, 'return_exchange_requests'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ReturnExchangeRequest, 'id'>),
          }))
          .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'return_exchange_requests');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async submit(input: SubmitReturnExchangeInput): Promise<{ referenceId: string }> {
    const safeName = input.customerName.trim().slice(0, 100);
    const phoneCheck = validatePakistanMobile(input.customerPhone);
    const safeOrderNumber = input.orderNumber.trim().slice(0, 64);
    const safeProductName = input.productName.trim().slice(0, 140);
    const safeDescription = input.issueDescription.trim().slice(0, 2000);
    const safeImageUrl = (input.imageUrl || '').trim().slice(0, 1000);

    if (safeName.length < 2) {
      throw new Error('Please enter your full name (at least 2 characters).');
    }
    if (!phoneCheck.isValid) {
      throw new Error(phoneCheck.error);
    }
    if (safeOrderNumber.length < 2) {
      throw new Error('Please enter your Order ID or Order Number.');
    }
    if (safeProductName.length < 2) {
      throw new Error('Please enter the product name.');
    }
    if (safeDescription.length < 5) {
      throw new Error('Please describe the issue (at least 5 characters).');
    }
    if (safeImageUrl && !safeImageUrl.startsWith('https://')) {
      throw new Error('Attachment URL must be a valid HTTPS URL.');
    }

    const referenceId = generateSupportReferenceId('RET');

    try {
      await setDoc(doc(db, 'return_exchange_requests', referenceId), {
        referenceId,
        requestType: input.requestType,
        customerName: safeName,
        customerPhone: phoneCheck.normalized,
        orderNumber: safeOrderNumber,
        productName: safeProductName,
        issueCategory: input.issueCategory,
        issueDescription: safeDescription,
        imageUrl: safeImageUrl,
        status: 'pending' as ReturnExchangeStatus,
        adminNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { referenceId };
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `return_exchange_requests/${referenceId}`
      );
    }
  },

  async updateAdmin(
    requestId: string,
    patch: { status: ReturnExchangeStatus; adminNotes: string }
  ): Promise<void> {
    try {
      await updateDoc(doc(db, 'return_exchange_requests', requestId), {
        status: patch.status,
        adminNotes: patch.adminNotes.trim().slice(0, 1500),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `return_exchange_requests/${requestId}`);
    }
  },

  async remove(requestId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'return_exchange_requests', requestId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `return_exchange_requests/${requestId}`);
    }
  },
};
