import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Category, Product } from '../types/store';

export const categoryService = {
  subscribePublic(
    onData: (categories: Category[]) => void,
    onError: (err: Error) => void
  ) {
    const q = query(collection(db, 'categories'), where('isActive', '==', true));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'categories');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  subscribeAdmin(
    onData: (categories: Category[]) => void,
    onError: (err: Error) => void
  ) {
    return onSnapshot(
      collection(db, 'categories'),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'categories');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async save(
    categoryId: string,
    data: {
      name: string;
      description: string;
      imageUrl: string;
      bannerUrl?: string;
      iconName?: string;
      isFeatured?: boolean;
      isActive: boolean;
      sortOrder: number;
      subcategories?: string[];
    },
    isNew: boolean
  ) {
    try {
      const cleanBanner = (data.bannerUrl || data.imageUrl || '').trim().slice(0, 1000);
      const payload: Record<string, unknown> = {
        name: data.name.trim().slice(0, 80),
        description: data.description.trim().slice(0, 600),
        imageUrl: data.imageUrl.trim().slice(0, 1000),
        bannerUrl: cleanBanner.startsWith('data:') ? data.imageUrl.trim().slice(0, 1000) : cleanBanner,
        iconName: (data.iconName || 'Sparkles').trim().slice(0, 40),
        isFeatured: data.isFeatured ?? true,
        isActive: Boolean(data.isActive),
        sortOrder: Math.max(0, Math.min(1000, Number(data.sortOrder) || 1)),
        updatedAt: serverTimestamp(),
      };
      if (Array.isArray(data.subcategories)) {
        const seen = new Set<string>();
        const cleanSubs: string[] = [];
        for (const raw of data.subcategories) {
          const clean = String(raw || '').trim().slice(0, 80);
          if (!clean) continue;
          const key = clean.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          cleanSubs.push(clean);
          if (cleanSubs.length >= 50) break;
        }
        payload.subcategories = cleanSubs;
      }
      if (isNew) {
        payload.createdAt = serverTimestamp();
      }
      await setDoc(doc(db, 'categories', categoryId), payload, { merge: !isNew });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `categories/${categoryId}`);
    }
  },

  async removeSafe(categoryId: string, existingProducts: Product[]) {
    const linked = existingProducts.filter((p) => p.categoryId === categoryId);
    if (linked.length > 0) {
      throw new Error(
        `Cannot delete this category because ${linked.length} product(s) are still assigned to it. Reassign those products first.`
      );
    }
    try {
      await deleteDoc(doc(db, 'categories', categoryId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
    }
  },
};
