import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_PUBLIC_SETTINGS,
  STARTER_CATEGORIES,
  STARTER_PRODUCTS,
} from '../data/seedCatalog';
import { cleanWhatsAppInput, normalizeBusinessWhatsAppNumber } from '../lib/whatsapp';
import type { AdminSettings, AdminUserRecord, PublicSettings } from '../types/store';

export const settingsService = {
  subscribePublic(
    onData: (settings: PublicSettings | null) => void,
    onError: (err: Error) => void
  ) {
    return onSnapshot(
      doc(db, 'publicSettings', 'storefront'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<PublicSettings>;
          onData({
            ...DEFAULT_PUBLIC_SETTINGS,
            ...data,
            contactNumber:
              data.contactNumber && data.contactNumber !== 'Configure in Store Settings'
                ? data.contactNumber
                : DEFAULT_PUBLIC_SETTINGS.contactNumber,
            whatsappCountryCode:
              data.whatsappCountryCode || DEFAULT_PUBLIC_SETTINGS.whatsappCountryCode,
            whatsappNumber:
              normalizeBusinessWhatsAppNumber(
                data.whatsappNumber || '',
                data.whatsappCountryCode || DEFAULT_PUBLIC_SETTINGS.whatsappCountryCode
              ) || DEFAULT_PUBLIC_SETTINGS.whatsappNumber,
            socialLinks: {
              ...DEFAULT_PUBLIC_SETTINGS.socialLinks,
              ...(data.socialLinks || {}),
            },
            heroBanner: {
              ...DEFAULT_PUBLIC_SETTINGS.heroBanner,
              ...(data.heroBanner || {}),
            },
            homepageSections: {
              ...DEFAULT_PUBLIC_SETTINGS.homepageSections,
              ...(data.homepageSections || {}),
            },
          });
        } else {
          onData(null);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, 'publicSettings/storefront');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async savePublic(settings: PublicSettings) {
    try {
      const countryCode = cleanWhatsAppInput(settings.whatsappCountryCode || '92').slice(0, 6) || '92';
      const cleanedWa = normalizeBusinessWhatsAppNumber(settings.whatsappNumber, countryCode);
      const payload = {
        brandName: settings.brandName.trim().slice(0, 100) || 'POONCH COLLECTIONS',
        tagline: settings.tagline.trim().slice(0, 200),
        logoUrl: settings.logoUrl.trim().slice(0, 1000),
        faviconUrl: settings.faviconUrl.trim().slice(0, 1000),
        businessDescription: settings.businessDescription.trim().slice(0, 1500),
        contactNumber: settings.contactNumber.trim().slice(0, 30),
        businessEmail: settings.businessEmail.trim().slice(0, 150),
        businessAddress: settings.businessAddress.trim().slice(0, 300),
        whatsappCountryCode: countryCode,
        whatsappNumber: cleanedWa.slice(0, 20),
        welcomeMessage: settings.welcomeMessage.trim().slice(0, 400),
        orderMessageTemplate: settings.orderMessageTemplate.trim().slice(0, 800),
        customRequestTemplate: settings.customRequestTemplate.trim().slice(0, 800),
        socialLinks: {
          instagram: (settings.socialLinks?.instagram || '').trim().slice(0, 300),
          facebook: (settings.socialLinks?.facebook || '').trim().slice(0, 300),
          tiktok: (settings.socialLinks?.tiktok || '').trim().slice(0, 300),
        },
        heroBanner: {
          heading: settings.heroBanner.heading.trim().slice(0, 160),
          description: settings.heroBanner.description.trim().slice(0, 320),
          imageUrl: settings.heroBanner.imageUrl.trim().slice(0, 1000),
          ctaText: settings.heroBanner.ctaText.trim().slice(0, 60) || 'Explore Collection',
        },
        homepageSections: {
          promotionalBannerText: settings.homepageSections.promotionalBannerText
            .trim()
            .slice(0, 200),
          promotionalBannerEnabled: Boolean(
            settings.homepageSections.promotionalBannerEnabled
          ),
          customRequestTitle: settings.homepageSections.customRequestTitle
            .trim()
            .slice(0, 120),
          customRequestDescription: settings.homepageSections.customRequestDescription
            .trim()
            .slice(0, 320),
          showFeatured: Boolean(settings.homepageSections.showFeatured),
          showNewArrivals: Boolean(settings.homepageSections.showNewArrivals),
          showBestSellers: Boolean(settings.homepageSections.showBestSellers),
        },
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'publicSettings', 'storefront'), payload);
      return cleanedWa;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'publicSettings/storefront');
    }
  },

  subscribeAdmin(onData: (settings: AdminSettings) => void) {
    return onSnapshot(
      doc(db, 'adminSettings', 'owner'),
      (snap) => {
        if (snap.exists()) {
          onData(snap.data() as AdminSettings);
        }
      },
      () => {
        // Optional until first saved
      }
    );
  },

  async saveAdmin(settings: AdminSettings) {
    try {
      await setDoc(doc(db, 'adminSettings', 'owner'), {
        adminNotes: settings.adminNotes.trim().slice(0, 2000),
        requireConfirmationNotice: Boolean(settings.requireConfirmationNotice),
        appCheckSiteKey: (settings.appCheckSiteKey || '').trim().slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'adminSettings/owner');
    }
  },

  subscribeAdminUsers(onData: (users: AdminUserRecord[]) => void) {
    return onSnapshot(
      collection(db, 'adminUsers'),
      (snap) => {
        onData(snap.docs.map((d) => d.data() as AdminUserRecord));
      },
      () => {
        // Only available to list-authorized owner
      }
    );
  },

  async addAdminUser(uid: string, email: string, role: 'admin' | 'owner') {
    try {
      await setDoc(doc(db, 'adminUsers', uid), {
        uid,
        email: email.trim(),
        role,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `adminUsers/${uid}`);
    }
  },

  async removeAdminUser(uid: string) {
    try {
      await deleteDoc(doc(db, 'adminUsers', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `adminUsers/${uid}`);
    }
  },

  async seedInitialStore(currentSettings: PublicSettings) {
    // Batch 1: Categories must exist before products pass Firestore exists() invariant
    const catBatch = writeBatch(db);
    for (const cat of STARTER_CATEGORIES) {
      catBatch.set(doc(db, 'categories', cat.id), {
        name: cat.name,
        description: cat.description,
        imageUrl: cat.imageUrl,
        isActive: cat.isActive,
        sortOrder: cat.sortOrder,
        subcategories: cat.subcategories || [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await catBatch.commit();

    // Batch 2: Starter products + publicSettings + adminSettings
    const prodBatch = writeBatch(db);
    for (const prod of STARTER_PRODUCTS) {
      prodBatch.set(doc(db, 'products', prod.id), {
        name: prod.name,
        brand: prod.brand || 'POONCH COLLECTIONS',
        sku: prod.sku || '',
        description: prod.description,
        categoryId: prod.categoryId,
        subcategory: prod.subcategory,
        price: prod.price,
        discountPrice: prod.discountPrice,
        stock: typeof prod.stock === 'number' ? prod.stock : null,
        offerLabel: prod.offerLabel || '',
        offerEnabled: Boolean(prod.offerEnabled),
        offerStartDate: prod.offerStartDate || '',
        offerEndDate: prod.offerEndDate || '',
        imageUrl: prod.imageUrl,
        isAvailable: prod.isAvailable,
        isFeatured: prod.isFeatured,
        isNewArrival: prod.isNewArrival,
        isBestSeller: Boolean(prod.isBestSeller),
        sortOrder: prod.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    prodBatch.set(doc(db, 'publicSettings', 'storefront'), {
      ...currentSettings,
      updatedAt: serverTimestamp(),
    });

    prodBatch.set(doc(db, 'adminSettings', 'owner'), {
      adminNotes: 'Store initialized via POONCH COLLECTIONS Admin Dashboard.',
      requireConfirmationNotice: true,
      appCheckSiteKey: '',
      updatedAt: serverTimestamp(),
    });

    await prodBatch.commit();
  },
};
