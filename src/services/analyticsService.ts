import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { AnalyticsEvent } from '../types/store';

export interface LogWhatsAppClickInput {
  source: string;
  path: string;
  isCatalogPage: boolean;
  pulseActive: boolean;
}

export const analyticsService = {
  async logWhatsAppClick(input: LogWhatsAppClickInput): Promise<void> {
    const safeSource = (input.source || 'floating_whatsapp').trim().slice(0, 80) || 'floating_whatsapp';
    const safePath = (input.path || '/').trim().slice(0, 200) || '/';

    try {
      await addDoc(collection(db, 'analytics'), {
        eventType: 'whatsapp_click',
        source: safeSource,
        path: safePath,
        isCatalogPage: Boolean(input.isCatalogPage),
        pulseActive: Boolean(input.pulseActive),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'analytics');
    }
  },

  subscribeAdmin(
    onData: (events: AnalyticsEvent[]) => void,
    onError: (err: Error) => void
  ) {
    const q = query(
      collection(db, 'analytics'),
      orderBy('createdAt', 'desc'),
      limit(250)
    );
    return onSnapshot(
      q,
      (snap) => {
        onData(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AnalyticsEvent, 'id'>),
          }))
        );
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'analytics');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },
};
