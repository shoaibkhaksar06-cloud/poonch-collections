import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Product } from '../types/store';

export type ProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;

function sanitizeStringList(list: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of list) {
    const val = String(item || '').trim().slice(0, maxLength);
    if (!val) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push(val);
    if (clean.length >= maxItems) break;
  }
  return clean;
}

function sanitizeImageGallery(images: unknown, primaryUrl?: string): string[] {
  const candidates = Array.isArray(images) ? images : [];
  const clean: string[] = [];
  const seen = new Set<string>();
  const pushUrl = (raw: unknown) => {
    const val = String(raw || '').trim().slice(0, 1000);
    if (!val || val.startsWith('data:')) return;
    if (seen.has(val)) return;
    seen.add(val);
    clean.push(val);
  };
  if (primaryUrl) pushUrl(primaryUrl);
  for (const item of candidates) {
    pushUrl(item);
    if (clean.length >= 8) break;
  }
  return clean.slice(0, 8);
}

export const productService = {
  subscribePublic(
    onData: (products: Product[]) => void,
    onError: (err: Error) => void
  ) {
    const q = query(collection(db, 'products'), where('isAvailable', '==', true));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
          .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'products');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  subscribeAdmin(
    onData: (products: Product[]) => void,
    onError: (err: Error) => void
  ) {
    return onSnapshot(
      collection(db, 'products'),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
          .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'products');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async create(input: ProductInput) {
    try {
      const normalizedStock =
        typeof input.stock === 'number' && Number.isFinite(input.stock)
          ? Math.max(0, Math.min(1000000, Math.round(input.stock)))
          : null;
      const primaryImage = input.imageUrl.trim().slice(0, 1000);
      const images = sanitizeImageGallery(input.images, primaryImage);

      return await addDoc(collection(db, 'products'), {
        name: input.name.trim().slice(0, 140),
        brand: (input.brand || '').trim().slice(0, 100),
        sku: (input.sku || '').trim().slice(0, 40),
        description: (input.description || '').trim().slice(0, 2000),
        categoryId: input.categoryId,
        subcategory: (input.subcategory || '').trim().slice(0, 80),
        price: input.price,
        discountPrice: input.discountPrice,
        stock: normalizedStock,
        offerLabel: (input.offerLabel || '').trim().slice(0, 40),
        offerEnabled: Boolean(input.offerEnabled),
        offerStartDate: (input.offerStartDate || '').trim().slice(0, 20),
        offerEndDate: (input.offerEndDate || '').trim().slice(0, 20),
        imageUrl: primaryImage,
        images,
        specifications: sanitizeStringList(input.specifications, 20, 180),
        variations: sanitizeStringList(input.variations, 20, 80),
        onSale: Boolean(input.onSale ?? (input.discountPrice !== null && input.discountPrice > 0)),
        isAvailable: Boolean(input.isAvailable),
        isFeatured: Boolean(input.isFeatured),
        isNewArrival: Boolean(input.isNewArrival),
        isBestSeller: Boolean(input.isBestSeller),
        sortOrder: Number.isFinite(input.sortOrder) ? input.sortOrder : 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'products');
    }
  },

  async update(productId: string, input: Partial<ProductInput>) {
    try {
      const sanitized: Record<string, unknown> = { ...input, updatedAt: serverTimestamp() };
      if (typeof input.name === 'string') sanitized.name = input.name.trim().slice(0, 140);
      if (typeof input.brand === 'string') sanitized.brand = input.brand.trim().slice(0, 100);
      if (typeof input.sku === 'string') sanitized.sku = input.sku.trim().slice(0, 40);
      if (typeof input.description === 'string')
        sanitized.description = input.description.trim().slice(0, 2000);
      if (typeof input.subcategory === 'string')
        sanitized.subcategory = input.subcategory.trim().slice(0, 80);
      if (input.stock !== undefined) {
        sanitized.stock =
          typeof input.stock === 'number' && Number.isFinite(input.stock)
            ? Math.max(0, Math.min(1000000, Math.round(input.stock)))
            : null;
      }
      if (typeof input.offerLabel === 'string')
        sanitized.offerLabel = input.offerLabel.trim().slice(0, 40);
      if (typeof input.offerStartDate === 'string')
        sanitized.offerStartDate = input.offerStartDate.trim().slice(0, 20);
      if (typeof input.offerEndDate === 'string')
        sanitized.offerEndDate = input.offerEndDate.trim().slice(0, 20);
      if (typeof input.imageUrl === 'string')
        sanitized.imageUrl = input.imageUrl.trim().slice(0, 1000);
      if (input.images !== undefined) {
        sanitized.images = sanitizeImageGallery(
          input.images,
          typeof input.imageUrl === 'string' ? input.imageUrl : undefined
        );
      }
      if (input.specifications !== undefined) {
        sanitized.specifications = sanitizeStringList(input.specifications, 20, 180);
      }
      if (input.variations !== undefined) {
        sanitized.variations = sanitizeStringList(input.variations, 20, 80);
      }
      if (input.onSale !== undefined) {
        sanitized.onSale = Boolean(input.onSale);
      }

      await updateDoc(doc(db, 'products', productId), sanitized);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
    }
  },

  async remove(productId: string) {
    try {
      await deleteDoc(doc(db, 'products', productId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
    }
  },
};
