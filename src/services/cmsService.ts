import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_HOMEPAGE_DESIGN,
  DEFAULT_HOMEPAGE_SECTIONS,
  DEFAULT_WEBSITE_PAGES,
} from '../data/seedCatalog';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AuditLogEntry,
  HomepageBanner,
  HomepageConfigDocument,
  HomepageDesignConfig,
  HomepageSectionBlock,
  HomepageVersionSnapshot,
  MediaFolder,
  MediaLibraryItem,
  WebsiteFaqItem,
  WebsitePage,
} from '../types/store';
import { deleteStorageObject, uploadMediaAsset } from './productImageService';

function slugifyId(raw: string, fallback = 'item'): string {
  const clean = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return clean || fallback;
}

function sanitizeHomepageSections(sections: HomepageSectionBlock[]): HomepageSectionBlock[] {
  return (Array.isArray(sections) ? sections : []).slice(0, 40).map((sec, idx) => ({
    id: String(sec.id || `sec-${idx + 1}`).slice(0, 64),
    type: sec.type,
    title: String(sec.title || '').slice(0, 160),
    subtitle: String(sec.subtitle || '').slice(0, 200),
    body: String(sec.body || '').slice(0, 2500),
    imageUrl: String(sec.imageUrl || '').slice(0, 1000),
    ctaText: String(sec.ctaText || '').slice(0, 60),
    ctaLink: String(sec.ctaLink || '').slice(0, 300),
    badgeText: String(sec.badgeText || '').slice(0, 60),
    visible: Boolean(sec.visible),
    order: idx + 1,
    layout: sec.layout || 'grid',
    productMode: sec.productMode || 'featured',
    selectedProductIds: Array.isArray(sec.selectedProductIds)
      ? sec.selectedProductIds.map((id) => String(id)).slice(0, 24)
      : [],
    selectedCategoryIds: Array.isArray(sec.selectedCategoryIds)
      ? sec.selectedCategoryIds.map((id) => String(id)).slice(0, 24)
      : [],
    maxItems: Math.max(1, Math.min(24, Number(sec.maxItems) || 6)),
    showAddToCart: Boolean(sec.showAddToCart),
  }));
}

function sanitizeHomepageDesign(design: Partial<HomepageDesignConfig>): HomepageDesignConfig {
  return {
    primaryColor: String(design.primaryColor || DEFAULT_HOMEPAGE_DESIGN.primaryColor).slice(0, 24),
    secondaryColor: String(design.secondaryColor || DEFAULT_HOMEPAGE_DESIGN.secondaryColor).slice(0, 24),
    backgroundColor: String(design.backgroundColor || DEFAULT_HOMEPAGE_DESIGN.backgroundColor).slice(0, 24),
    surfaceColor: String(design.surfaceColor || DEFAULT_HOMEPAGE_DESIGN.surfaceColor).slice(0, 24),
    textColor: String(design.textColor || DEFAULT_HOMEPAGE_DESIGN.textColor).slice(0, 24),
    headingStyle: design.headingStyle === 'sans' ? 'sans' : 'serif',
    buttonStyle: design.buttonStyle === 'rounded' ? 'rounded' : 'sharp',
    sectionSpacing:
      design.sectionSpacing === 'compact' || design.sectionSpacing === 'spacious'
        ? design.sectionSpacing
        : 'comfortable',
    cardLayout:
      design.cardLayout === 'minimal' || design.cardLayout === 'bordered'
        ? design.cardLayout
        : 'editorial',
    imageAspectRatio:
      design.imageAspectRatio === '1/1' || design.imageAspectRatio === '3/4'
        ? design.imageAspectRatio
        : '4/3',
    headerStyle: design.headerStyle === 'dark' ? 'dark' : 'light',
    footerStyle: design.footerStyle === 'cream' ? 'cream' : 'dark',
  };
}

export const auditLogService = {
  subscribeAdmin(onData: (logs: AuditLogEntry[]) => void, onError: (err: Error) => void) {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(60));
    return onSnapshot(
      q,
      (snap) => {
        onData(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AuditLogEntry, 'id'>),
          }))
        );
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'auditLogs');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async log(action: string, entityType: string, entityId: string, summary: string) {
    const user = auth.currentUser;
    if (!user) return;
    try {
      await addDoc(collection(db, 'auditLogs'), {
        action: action.trim().slice(0, 80),
        entityType: entityType.trim().slice(0, 60),
        entityId: String(entityId || '').slice(0, 128),
        summary: summary.trim().slice(0, 400),
        actorUid: user.uid,
        actorEmail: (user.email || BOOTSTRAPPED_ADMIN_EMAIL).slice(0, 254),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Audit log write skipped:', err);
    }
  },
};

export type BannerInput = Omit<HomepageBanner, 'id' | 'createdAt' | 'updatedAt'>;

export const bannerService = {
  subscribePublic(onData: (banners: HomepageBanner[]) => void, onError: (err: Error) => void) {
    const q = query(collection(db, 'banners'), where('isActive', '==', true));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<HomepageBanner, 'id'>) }))
          .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'banners');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  subscribeAdmin(onData: (banners: HomepageBanner[]) => void, onError: (err: Error) => void) {
    return onSnapshot(
      collection(db, 'banners'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<HomepageBanner, 'id'>) }))
          .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'banners');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async create(input: BannerInput) {
    try {
      const docRef = await addDoc(collection(db, 'banners'), {
        heading: input.heading.trim().slice(0, 160),
        description: input.description.trim().slice(0, 400),
        buttonText: input.buttonText.trim().slice(0, 60),
        buttonDestination: input.buttonDestination.trim().slice(0, 300),
        desktopImageUrl: input.desktopImageUrl.trim().slice(0, 1000),
        mobileImageUrl: (input.mobileImageUrl || input.desktopImageUrl).trim().slice(0, 1000),
        backgroundColor: (input.backgroundColor || '#0E0E0E').trim().slice(0, 30),
        isActive: Boolean(input.isActive),
        sortOrder: Math.max(0, Math.min(1000, Number(input.sortOrder) || 1)),
        startDate: (input.startDate || '').trim().slice(0, 20),
        endDate: (input.endDate || '').trim().slice(0, 20),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await auditLogService.log('banner_create', 'banner', docRef.id, `Created banner "${input.heading}"`);
      return docRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'banners');
    }
  },

  async update(bannerId: string, input: Partial<BannerInput>) {
    try {
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (input.heading !== undefined) payload.heading = input.heading.trim().slice(0, 160);
      if (input.description !== undefined) payload.description = input.description.trim().slice(0, 400);
      if (input.buttonText !== undefined) payload.buttonText = input.buttonText.trim().slice(0, 60);
      if (input.buttonDestination !== undefined)
        payload.buttonDestination = input.buttonDestination.trim().slice(0, 300);
      if (input.desktopImageUrl !== undefined)
        payload.desktopImageUrl = input.desktopImageUrl.trim().slice(0, 1000);
      if (input.mobileImageUrl !== undefined)
        payload.mobileImageUrl = input.mobileImageUrl.trim().slice(0, 1000);
      if (input.backgroundColor !== undefined)
        payload.backgroundColor = input.backgroundColor.trim().slice(0, 30);
      if (input.isActive !== undefined) payload.isActive = Boolean(input.isActive);
      if (input.sortOrder !== undefined)
        payload.sortOrder = Math.max(0, Math.min(1000, Number(input.sortOrder) || 1));
      if (input.startDate !== undefined) payload.startDate = input.startDate.trim().slice(0, 20);
      if (input.endDate !== undefined) payload.endDate = input.endDate.trim().slice(0, 20);

      await updateDoc(doc(db, 'banners', bannerId), payload);
      await auditLogService.log(
        'banner_update',
        'banner',
        bannerId,
        `Updated banner ${input.heading ? `"${input.heading}"` : bannerId}`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `banners/${bannerId}`);
    }
  },

  async remove(bannerId: string, heading?: string) {
    try {
      await deleteDoc(doc(db, 'banners', bannerId));
      await auditLogService.log('banner_delete', 'banner', bannerId, `Deleted banner "${heading || bannerId}"`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `banners/${bannerId}`);
    }
  },
};

export const homepageBuilderService = {
  subscribePublished(
    onData: (config: HomepageConfigDocument | null) => void,
    onError: (err: Error) => void
  ) {
    return onSnapshot(
      doc(db, 'homepageConfig', 'published'),
      (snap) => {
        if (!snap.exists()) {
          onData(null);
          return;
        }
        const raw = snap.data() as Omit<HomepageConfigDocument, 'id'>;
        onData({
          id: snap.id,
          sections: sanitizeHomepageSections(
            raw.sections?.length ? raw.sections : DEFAULT_HOMEPAGE_SECTIONS
          ),
          design: sanitizeHomepageDesign(raw.design || DEFAULT_HOMEPAGE_DESIGN),
          versionNote: raw.versionNote || 'Published Storefront',
          updatedByEmail: raw.updatedByEmail || BOOTSTRAPPED_ADMIN_EMAIL,
          publishedAt: raw.publishedAt,
          updatedAt: raw.updatedAt,
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, 'homepageConfig/published');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  subscribeDraft(
    onData: (config: HomepageConfigDocument | null) => void,
    onError: (err: Error) => void
  ) {
    return onSnapshot(
      doc(db, 'homepageConfig', 'draft'),
      (snap) => {
        if (!snap.exists()) {
          onData(null);
          return;
        }
        const raw = snap.data() as Omit<HomepageConfigDocument, 'id'>;
        onData({
          id: snap.id,
          sections: sanitizeHomepageSections(
            raw.sections?.length ? raw.sections : DEFAULT_HOMEPAGE_SECTIONS
          ),
          design: sanitizeHomepageDesign(raw.design || DEFAULT_HOMEPAGE_DESIGN),
          versionNote: raw.versionNote || 'Draft Layout',
          updatedByEmail: raw.updatedByEmail || BOOTSTRAPPED_ADMIN_EMAIL,
          publishedAt: raw.publishedAt,
          updatedAt: raw.updatedAt,
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, 'homepageConfig/draft');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  subscribeHistory(
    onData: (history: HomepageVersionSnapshot[]) => void,
    onError: (err: Error) => void
  ) {
    const q = query(collection(db, 'homepageHistory'), orderBy('createdAt', 'desc'), limit(15));
    return onSnapshot(
      q,
      (snap) => {
        onData(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<HomepageVersionSnapshot, 'id'>),
          }))
        );
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'homepageHistory');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async saveDraft(
    sections: HomepageSectionBlock[],
    design: HomepageDesignConfig,
    versionNote = 'Saved Draft'
  ) {
    try {
      const email = auth.currentUser?.email || BOOTSTRAPPED_ADMIN_EMAIL;
      await setDoc(doc(db, 'homepageConfig', 'draft'), {
        sections: sanitizeHomepageSections(sections),
        design: sanitizeHomepageDesign(design),
        versionNote: versionNote.trim().slice(0, 200) || 'Saved Draft',
        updatedByEmail: email.slice(0, 254),
        updatedAt: serverTimestamp(),
      });
      await auditLogService.log('homepage_draft_save', 'homepageConfig', 'draft', `Saved homepage draft (${versionNote})`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'homepageConfig/draft');
    }
  },

  async publish(
    sections: HomepageSectionBlock[],
    design: HomepageDesignConfig,
    versionNote = 'Published Homepage Update'
  ) {
    try {
      const email = auth.currentUser?.email || BOOTSTRAPPED_ADMIN_EMAIL;
      const cleanSections = sanitizeHomepageSections(sections);
      const cleanDesign = sanitizeHomepageDesign(design);
      const cleanNote = versionNote.trim().slice(0, 200) || 'Published Homepage Update';

      await setDoc(doc(db, 'homepageConfig', 'published'), {
        sections: cleanSections,
        design: cleanDesign,
        versionNote: cleanNote,
        updatedByEmail: email.slice(0, 254),
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'homepageConfig', 'draft'), {
        sections: cleanSections,
        design: cleanDesign,
        versionNote: cleanNote,
        updatedByEmail: email.slice(0, 254),
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'homepageHistory'), {
        sections: cleanSections,
        design: cleanDesign,
        versionNote: cleanNote,
        updatedByEmail: email.slice(0, 254),
        createdAt: serverTimestamp(),
      });

      await auditLogService.log('homepage_publish', 'homepageConfig', 'published', `Published homepage: ${cleanNote}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'homepageConfig/published');
    }
  },

  async resetToDefault() {
    await this.saveDraft(
      DEFAULT_HOMEPAGE_CONFIG.sections,
      DEFAULT_HOMEPAGE_CONFIG.design,
      'Reset Draft to Default Atelier Layout'
    );
  },
};

export const websitePageService = {
  subscribePublic(onData: (pages: WebsitePage[]) => void, onError: (err: Error) => void) {
    const q = query(collection(db, 'websitePages'), where('isVisible', '==', true));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WebsitePage, 'id'>) }))
          .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'websitePages');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  subscribeAdmin(onData: (pages: WebsitePage[]) => void, onError: (err: Error) => void) {
    return onSnapshot(
      collection(db, 'websitePages'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WebsitePage, 'id'>) }))
          .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
        onData(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'websitePages');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async save(
    pageIdOrSlug: string,
    data: Omit<WebsitePage, 'id' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) {
    const cleanId = slugifyId(pageIdOrSlug || data.slug || data.title, 'page');
    const cleanFaqs: WebsiteFaqItem[] = (Array.isArray(data.faqItems) ? data.faqItems : [])
      .map((item) => ({
        question: String(item.question || '').trim().slice(0, 260),
        answer: String(item.answer || '').trim().slice(0, 1500),
      }))
      .filter((item) => item.question.length > 0 && item.answer.length > 0)
      .slice(0, 40);

    try {
      const payload: Record<string, unknown> = {
        slug: cleanId,
        title: data.title.trim().slice(0, 120),
        subtitle: (data.subtitle || '').trim().slice(0, 200),
        heroHeading: (data.heroHeading || data.title).trim().slice(0, 200),
        heroDescription: (data.heroDescription || '').trim().slice(0, 800),
        heroImageUrl: (data.heroImageUrl || '').trim().slice(0, 1000),
        bodyContent: (data.bodyContent || '').trim().slice(0, 12000),
        faqItems: cleanFaqs,
        isVisible: Boolean(data.isVisible),
        showInNav: Boolean(data.showInNav),
        showInFooter: Boolean(data.showInFooter),
        sortOrder: Math.max(0, Math.min(1000, Number(data.sortOrder) || 10)),
        isSystemPage: Boolean(data.isSystemPage),
        updatedAt: serverTimestamp(),
      };
      if (isNew) {
        payload.createdAt = serverTimestamp();
      }
      await setDoc(doc(db, 'websitePages', cleanId), payload, { merge: !isNew });
      await auditLogService.log(
        isNew ? 'page_create' : 'page_update',
        'websitePage',
        cleanId,
        `${isNew ? 'Created' : 'Updated'} page "${data.title}"`
      );
      return cleanId;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `websitePages/${cleanId}`);
    }
  },

  async seedSystemPages(existingPages: WebsitePage[]) {
    const existingIds = new Set(existingPages.map((p) => p.id));
    for (const sysPage of DEFAULT_WEBSITE_PAGES) {
      if (!existingIds.has(sysPage.id)) {
        await this.save(
          sysPage.id,
          {
            slug: sysPage.slug,
            title: sysPage.title,
            subtitle: sysPage.subtitle,
            heroHeading: sysPage.heroHeading,
            heroDescription: sysPage.heroDescription,
            heroImageUrl: sysPage.heroImageUrl,
            bodyContent: sysPage.bodyContent,
            faqItems: sysPage.faqItems,
            isVisible: sysPage.isVisible,
            showInNav: sysPage.showInNav,
            showInFooter: sysPage.showInFooter,
            sortOrder: sysPage.sortOrder,
            isSystemPage: true,
          },
          true
        );
      }
    }
  },

  async remove(page: WebsitePage) {
    if (page.isSystemPage) {
      throw new Error('Core system pages cannot be deleted, though you can edit or hide them from navigation.');
    }
    try {
      await deleteDoc(doc(db, 'websitePages', page.id));
      await auditLogService.log('page_delete', 'websitePage', page.id, `Deleted custom page "${page.title}"`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `websitePages/${page.id}`);
    }
  },
};

export const mediaLibraryService = {
  subscribeAdmin(onData: (items: MediaLibraryItem[]) => void, onError: (err: Error) => void) {
    const q = query(collection(db, 'mediaLibrary'), orderBy('createdAt', 'desc'), limit(200));
    return onSnapshot(
      q,
      (snap) => {
        onData(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MediaLibraryItem, 'id'>),
          }))
        );
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'mediaLibrary');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async recordUpload(params: {
    name: string;
    url: string;
    storagePath: string;
    folder: MediaFolder;
    linkedEntityType?: string;
    linkedEntityId?: string;
    width: number;
    height: number;
    sizeBytes: number;
    mimeType?: string;
  }) {
    try {
      const refDoc = await addDoc(collection(db, 'mediaLibrary'), {
        name: params.name.trim().slice(0, 140) || 'image.jpg',
        url: params.url.trim().slice(0, 1000),
        storagePath: (params.storagePath || '').trim().slice(0, 400),
        folder: params.folder,
        linkedEntityType: (params.linkedEntityType || '').trim().slice(0, 40),
        linkedEntityId: (params.linkedEntityId || '').trim().slice(0, 128),
        width: Math.max(0, Math.round(params.width || 0)),
        height: Math.max(0, Math.round(params.height || 0)),
        sizeBytes: Math.max(0, Math.round(params.sizeBytes || 0)),
        mimeType: (params.mimeType || 'image/jpeg').slice(0, 60),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return refDoc.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'mediaLibrary');
    }
  },

  async uploadAndRecord(
    file: File,
    folder: MediaFolder,
    nameHint?: string,
    linkedEntityType = '',
    linkedEntityId = ''
  ) {
    const uploaded = await uploadMediaAsset(file, folder, nameHint);
    const id = await this.recordUpload({
      name: nameHint || file.name,
      url: uploaded.imageUrl,
      storagePath: uploaded.storagePath,
      folder,
      linkedEntityType,
      linkedEntityId,
      width: uploaded.width,
      height: uploaded.height,
      sizeBytes: uploaded.compressedBytes,
      mimeType: uploaded.mimeType,
    });
    await auditLogService.log('media_upload', 'mediaLibrary', id || '', `Uploaded image "${nameHint || file.name}" to ${folder}`);
    return { ...uploaded, mediaId: id };
  },

  async remove(item: MediaLibraryItem) {
    try {
      await deleteStorageObject(item.storagePath);
      await deleteDoc(doc(db, 'mediaLibrary', item.id));
      await auditLogService.log('media_delete', 'mediaLibrary', item.id, `Removed media "${item.name}"`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `mediaLibrary/${item.id}`);
    }
  },
};
