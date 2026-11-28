import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  FolderTree,
  Globe,
  History,
  Image as ImageIcon,
  KeyRound,
  Layout,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  PackageCheck,
  Percent,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Star,
  Store,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePageMeta } from '../../hooks/usePageMeta';
import {
  CATEGORY_ICON_OPTIONS,
  DEFAULT_CATEGORY_SUBCATEGORIES,
  DEFAULT_HOMEPAGE_SECTIONS,
  DEFAULT_PUBLIC_SETTINGS,
  getCategorySubcategories,
  isSafeImageUrl,
  STARTER_CATEGORIES,
} from '../../data/seedCatalog';
import { productService } from '../../services/productService';
import { categoryService } from '../../services/categoryService';
import { settingsService } from '../../services/settingsService';
import { analyticsService } from '../../services/analyticsService';
import { isValidOrderId, orderService, sanitizeOrderId } from '../../services/orderService';
import {
  complaintService,
  customerReviewService,
  returnRequestService,
} from '../../services/supportService';
import {
  auditLogService,
  bannerService,
  homepageBuilderService,
  mediaLibraryService,
  websitePageService,
} from '../../services/cmsService';
import { formatFileSizeKb, uploadProductImage } from '../../services/productImageService';
import {
  buildHostedInvoiceUrl,
  buildInvoiceWhatsAppMessage,
  calculateOrderBreakdown,
  generateUniqueOrderId,
} from '../../lib/invoiceCalculations';
import { CategoryIcon } from '../../lib/categoryIcons';
import {
  downloadInvoicePdf,
  downloadShippingLabelPdf,
  generateInvoicePdfBlob,
  uploadInvoicePdfToStorage,
  type PrintableInvoiceData,
} from '../../services/invoicePdfService';
import {
  buildTrackOrderWhatsAppUrl,
  buildWhatsAppUrl,
  cleanWhatsAppInput,
  formatCartOrderMessage,
  formatPKR,
  getDiscountPercentage,
  getEffectiveProductPrice,
  getOfferStatus,
  isOfferActive,
  isValidWhatsAppNumber,
  normalizeBusinessWhatsAppNumber,
} from '../../lib/whatsapp';
import { SafeImage } from '../../components/SafeImage';
import { InvoiceDocument } from '../../components/InvoiceDocument';
import { CourierShippingLabel } from '../../components/CourierShippingLabel';
import { AdminCustomerReviewsPanel } from '../../components/admin/AdminCustomerReviewsPanel';
import { AdminSupportComplaintsPanel } from '../../components/admin/AdminSupportComplaintsPanel';
import {
  AdminHomepageBuilderPanel,
  type BuilderSubTab,
} from '../../components/admin/AdminHomepageBuilderPanel';
import {
  AdminMediaLibraryPanel,
  MediaPickerModal,
} from '../../components/admin/AdminMediaLibraryPanel';
import { AdminPagesBuilderPanel } from '../../components/admin/AdminPagesBuilderPanel';
import { AdminAuditLogPanel } from '../../components/admin/AdminAuditLogPanel';
import type {
  AdminSettings,
  AdminUserRecord,
  AnalyticsEvent,
  AuditLogEntry,
  CartItem,
  Category,
  CustomerComplaint,
  CustomerReview,
  HomepageBanner,
  HomepageConfigDocument,
  HomepageVersionSnapshot,
  MediaFolder,
  MediaLibraryItem,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  PublicSettings,
  ReturnExchangeRequest,
  WebsitePage,
} from '../../types/store';

type AdminSection =
  | 'dashboard'
  | 'products'
  | 'orders'
  | 'reviews'
  | 'support'
  | 'categories'
  | 'offers'
  | 'featured'
  | 'homepage'
  | 'media'
  | 'pages'
  | 'audit'
  | 'whatsapp'
  | 'store'
  | 'security';

const LOCAL_ASSET_PRESETS = [
  { label: 'Oud & Amber Parfum', url: '/src/assets/images/prod_oud_parfum_1795592166466.jpg' },
  { label: 'Pearl Chandbali Earrings', url: '/src/assets/images/prod_kundan_set_1795592166366.jpg' },
  { label: 'Radiance Vitamin C Serum', url: '/src/assets/images/prod_serum_glow_1795592165994.jpg' },
  { label: 'Velvet Rosewood Lipstick', url: '/src/assets/images/prod_velvet_lip_1795592166768.jpg' },
  { label: 'Cosmetics Banner', url: '/src/assets/images/cat_cosmetics_1795592163702.jpg' },
  { label: 'Jewellery Banner', url: '/src/assets/images/cat_jewellery_1795592164751.jpg' },
  { label: 'Perfumes Banner', url: '/src/assets/images/cat_perfumes_1795592164552.jpg' },
  { label: 'Atelier Hero Banner', url: '/src/assets/images/hero_poonch_atelier_1795592163704.jpg' },
];

const PAGE_SIZE = 8;

export function AdminDashboard() {
  const { user, isBootstrappedAdmin, hasPasswordLinked, createOrUpdatePasswordWithGmail, logout } =
    useAuth();

  usePageMeta(
    'Owner Admin Dashboard – POONCH COLLECTIONS',
    'Manage catalog products, categories, offers, banners, WhatsApp settings, and store security.'
  );

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [builderSubTab, setBuilderSubTab] = useState<BuilderSubTab>('sections');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [publicSettings, setPublicSettings] = useState<PublicSettings>(DEFAULT_PUBLIC_SETTINGS);
  const [adminSettings, setAdminSettings] = useState<AdminSettings>({
    adminNotes: '',
    requireConfirmationNotice: true,
    appCheckSiteKey: '',
  });
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [analyticsEvents, setAnalyticsEvents] = useState<AnalyticsEvent[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customerReviews, setCustomerReviews] = useState<CustomerReview[]>([]);
  const [customerComplaints, setCustomerComplaints] = useState<CustomerComplaint[]>([]);
  const [returnRequests, setReturnRequests] = useState<ReturnExchangeRequest[]>([]);
  const [banners, setBanners] = useState<HomepageBanner[]>([]);
  const [draftHomepageConfig, setDraftHomepageConfig] =
    useState<HomepageConfigDocument | null>(null);
  const [publishedHomepageConfig, setPublishedHomepageConfig] =
    useState<HomepageConfigDocument | null>(null);
  const [homepageHistory, setHomepageHistory] = useState<HomepageVersionSnapshot[]>([]);
  const [websitePages, setWebsitePages] = useState<WebsitePage[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaLibraryItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [mediaPickerTarget, setMediaPickerTarget] = useState<{
    open: boolean;
    folder: MediaFolder;
    onSelect: (url: string) => void;
  } | null>(null);

  const [loadingData, setLoadingData] = useState(true);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [seeding, setSeeding] = useState(false);
  const [ownerNewPassword, setOwnerNewPassword] = useState('');
  const [ownerConfirmPassword, setOwnerConfirmPassword] = useState('');
  const [showOwnerPwd, setShowOwnerPwd] = useState(false);
  const [savingOwnerPwd, setSavingOwnerPwd] = useState(false);
  const [ownerPwdError, setOwnerPwdError] = useState('');
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [refreshingData, setRefreshingData] = useState(false);

  // Product table controls
  const [productSearch, setProductSearch] = useState('');
  const [productCatFilter, setProductCatFilter] = useState('all');
  const [productAvailFilter, setProductAvailFilter] = useState<
    'all' | 'available' | 'unavailable' | 'out_of_stock'
  >('all');
  const [productSort, setProductSort] = useState<
    'order' | 'price-asc' | 'price-desc' | 'name'
  >('order');
  const [productPage, setProductPage] = useState(1);

  // Product modal & image uploader
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const categoryImageInputRef = useRef<HTMLInputElement | null>(null);
  const categoryBannerInputRef = useRef<HTMLInputElement | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [uploadingProductImage, setUploadingProductImage] = useState(false);
  const [productImageStats, setProductImageStats] = useState('');
  const [customSubcategoryMode, setCustomSubcategoryMode] = useState(false);
  const [productForm, setProductForm] = useState({
    name: '',
    brand: '',
    sku: '',
    description: '',
    categoryId: 'perfumes',
    subcategory: '',
    sellingPrice: '',
    originalPrice: '',
    stock: '',
    offerLabel: '',
    offerEnabled: true,
    offerStartDate: '',
    offerEndDate: '',
    imageUrl: LOCAL_ASSET_PRESETS[0].url,
    images: [LOCAL_ASSET_PRESETS[0].url] as string[],
    specificationsText: '',
    variationsText: '',
    onSale: false,
    isAvailable: true,
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: false,
    sortOrder: '1',
  });
  const [savingProduct, setSavingProduct] = useState(false);
  const [deleteProductTarget, setDeleteProductTarget] = useState<Product | null>(null);

  // Dedicated Product Images Manager modal
  const [isImageManagerOpen, setIsImageManagerOpen] = useState(false);
  const [imageManagerUploadingId, setImageManagerUploadingId] = useState<string | null>(null);

  // Category modal, subcategories & delete guard
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [uploadingCategoryImage, setUploadingCategoryImage] = useState(false);
  const [uploadingCategoryBanner, setUploadingCategoryBanner] = useState(false);
  const [newSubcategoryDrafts, setNewSubcategoryDrafts] = useState<Record<string, string>>({});
  const [renamingSubcat, setRenamingSubcat] = useState<{
    categoryId: string;
    index: number;
    value: string;
  } | null>(null);
  const [modalNewSubcat, setModalNewSubcat] = useState('');
  const [categoryForm, setCategoryForm] = useState({
    id: '',
    name: '',
    description: '',
    imageUrl: LOCAL_ASSET_PRESETS[4].url,
    bannerUrl: LOCAL_ASSET_PRESETS[4].url,
    iconName: 'Sparkles',
    isFeatured: true,
    isActive: true,
    sortOrder: '1',
    subcategories: [] as string[],
  });
  const [savingCategory, setSavingCategory] = useState(false);
  const [deleteCategoryTarget, setDeleteCategoryTarget] = useState<Category | null>(null);

  // Settings & Security state
  const [savingSettings, setSavingSettings] = useState(false);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'owner'>('admin');
  const [uidCopied, setUidCopied] = useState(false);

  // Orders & Invoices state
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [viewingInvoiceOrder, setViewingInvoiceOrder] = useState<OrderRecord | null>(null);
  const [invoicePreviewMode, setInvoicePreviewMode] = useState<'invoice' | 'label'>('invoice');
  const [viewingCustomerOrder, setViewingCustomerOrder] = useState<OrderRecord | null>(null);
  const [deleteOrderTarget, setDeleteOrderTarget] = useState<OrderRecord | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [regeneratingOrderId, setRegeneratingOrderId] = useState<string | null>(null);
  const [downloadingOrderId, setDownloadingOrderId] = useState<string | null>(null);
  const [orderSearch, setOrderSearch] = useState('');
  const [manualItems, setManualItems] = useState<CartItem[]>([]);
  const [manualSelectedProductId, setManualSelectedProductId] = useState('');
  const [manualCustomName, setManualCustomName] = useState('');
  const [manualCustomPrice, setManualCustomPrice] = useState('');
  const [manualCustomQty, setManualCustomQty] = useState('1');
  const [orderForm, setOrderForm] = useState<{
    orderId: string;
    customerName: string;
    customerPhone: string;
    city: string;
    area: string;
    deliveryAddress: string;
    notes: string;
    orderStatus: OrderStatus;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    discount: string;
    deliveryCharges: string;
    courierName: string;
    trackingNumber: string;
    statusNote: string;
  }>({
    orderId: '',
    customerName: '',
    customerPhone: '',
    city: '',
    area: '',
    deliveryAddress: '',
    notes: '',
    orderStatus: 'confirmed',
    paymentMethod: 'Cash on Delivery',
    paymentStatus: 'cod_due',
    discount: '0',
    deliveryCharges: '250',
    courierName: '',
    trackingNumber: '',
    statusNote: '',
  });

  useEffect(() => {
    if (!user) return;
    setLoadingData(true);

    const unsubProds = productService.subscribeAdmin(
      (list) => {
        setProducts(list);
        setLoadingData(false);
        setRefreshingData(false);
      },
      (err) => {
        setStatusBanner({ type: 'err', text: err.message });
        setLoadingData(false);
        setRefreshingData(false);
      }
    );

    const unsubCats = categoryService.subscribeAdmin(
      (list) => setCategories(list),
      (err) => setStatusBanner({ type: 'err', text: err.message })
    );

    const unsubPub = settingsService.subscribePublic(
      (docSettings) => {
        if (docSettings) setPublicSettings(docSettings);
      },
      (err) => setStatusBanner({ type: 'err', text: err.message })
    );

    const unsubAdm = settingsService.subscribeAdmin((docAdm) => setAdminSettings(docAdm));
    const unsubAdmins = isBootstrappedAdmin
      ? settingsService.subscribeAdminUsers((list) => setAdminUsers(list))
      : () => {};
    const unsubAnalytics = isBootstrappedAdmin
      ? analyticsService.subscribeAdmin(
          (events) => setAnalyticsEvents(events),
          () => {
            // Analytics list requires verified list-owner permission
          }
        )
      : () => {};
    const unsubOrders = isBootstrappedAdmin
      ? orderService.subscribeAdmin(
          (list) => setOrders(list),
          () => {
            // Orders list requires verified list-owner permission
          }
        )
      : () => {};
    const unsubCustReviews = isBootstrappedAdmin
      ? customerReviewService.subscribeAdmin(
          (list) => setCustomerReviews(list),
          () => {
            // Customer reviews admin list requires verified list-owner permission
          }
        )
      : () => {};
    const unsubComplaints = isBootstrappedAdmin
      ? complaintService.subscribeAdmin(
          (list) => setCustomerComplaints(list),
          () => {
            // Complaints admin list requires verified list-owner permission
          }
        )
      : () => {};
    const unsubReturns = isBootstrappedAdmin
      ? returnRequestService.subscribeAdmin(
          (list) => setReturnRequests(list),
          () => {
            // Return requests admin list requires verified list-owner permission
          }
        )
      : () => {};
    const unsubBanners = isBootstrappedAdmin
      ? bannerService.subscribeAdmin(
          (list) => setBanners(list),
          () => {}
        )
      : () => {};
    const unsubDraftHomepage = isBootstrappedAdmin
      ? homepageBuilderService.subscribeDraft(
          (docCfg) => setDraftHomepageConfig(docCfg),
          () => {}
        )
      : () => {};
    const unsubPublishedHomepage = homepageBuilderService.subscribePublished(
      (docCfg) => setPublishedHomepageConfig(docCfg),
      () => {}
    );
    const unsubHomepageHistory = isBootstrappedAdmin
      ? homepageBuilderService.subscribeHistory(
          (list) => setHomepageHistory(list),
          () => {}
        )
      : () => {};
    const unsubWebsitePages = isBootstrappedAdmin
      ? websitePageService.subscribeAdmin(
          (list) => setWebsitePages(list),
          () => {}
        )
      : () => {};
    const unsubMediaLibrary = isBootstrappedAdmin
      ? mediaLibraryService.subscribeAdmin(
          (list) => setMediaItems(list),
          () => {}
        )
      : () => {};
    const unsubAuditLogs = isBootstrappedAdmin
      ? auditLogService.subscribeAdmin(
          (list) => setAuditLogs(list),
          () => {}
        )
      : () => {};

    return () => {
      unsubProds();
      unsubCats();
      unsubPub();
      unsubAdm();
      unsubAdmins();
      unsubAnalytics();
      unsubOrders();
      unsubCustReviews();
      unsubComplaints();
      unsubReturns();
      unsubBanners();
      unsubDraftHomepage();
      unsubPublishedHomepage();
      unsubHomepageHistory();
      unsubWebsitePages();
      unsubMediaLibrary();
      unsubAuditLogs();
    };
  }, [user, isBootstrappedAdmin, refreshNonce]);

  const handleRefreshDashboard = () => {
    setRefreshingData(true);
    setRefreshNonce((n) => n + 1);
    notify('ok', 'Dashboard synced with live database.');
  };

  const notify = (type: 'ok' | 'err', text: string) => {
    setStatusBanner({ type, text });
    if (type === 'ok') {
      setTimeout(() => setStatusBanner(null), 4000);
    }
  };

  const handleSaveOwnerPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnerPwdError('');
    if (ownerNewPassword.length < 8) {
      setOwnerPwdError('Password must be at least 8 characters long.');
      return;
    }
    if (ownerNewPassword !== ownerConfirmPassword) {
      setOwnerPwdError('Passwords do not match.');
      return;
    }
    setSavingOwnerPwd(true);
    try {
      const res = await createOrUpdatePasswordWithGmail(ownerNewPassword);
      setOwnerNewPassword('');
      setOwnerConfirmPassword('');
      notify(
        'ok',
        `Admin login password ${res.mode === 'linked' ? 'created and linked' : 'updated'} for ${res.email}.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save admin password.';
      setOwnerPwdError(msg);
      notify('err', msg);
    } finally {
      setSavingOwnerPwd(false);
    }
  };

  // Dashboard metrics
  const stats = useMemo(() => {
    const totalProducts = products.length;
    const perfumeProducts = products.filter((p) => p.categoryId === 'perfumes').length;
    const jewelleryProducts = products.filter((p) => p.categoryId === 'jewellery').length;
    const makeupProducts = products.filter((p) => p.categoryId === 'cosmetics').length;
    const activeProducts = products.filter((p) => p.isAvailable && p.stock !== 0).length;
    const outOfStockProducts = products.filter((p) => !p.isAvailable || p.stock === 0).length;
    const featuredProducts = products.filter((p) => p.isFeatured).length;
    const discountedProducts = products.filter((p) => isOfferActive(p)).length;
    const pendingOrders = orders.filter((o) =>
      ['pending', 'confirmed', 'packed'].includes(o.orderStatus)
    ).length;
    const completedOrders = orders.filter((o) => o.orderStatus === 'delivered').length;
    const activeHomepageSections = (
      draftHomepageConfig?.sections ||
      publishedHomepageConfig?.sections ||
      DEFAULT_HOMEPAGE_SECTIONS
    ).filter((s) => s.visible).length;
    const activeBanners = banners.filter((b) => b.isActive).length;
    return {
      totalProducts,
      perfumeProducts,
      jewelleryProducts,
      makeupProducts,
      activeProducts,
      outOfStockProducts,
      availableProducts: activeProducts,
      unavailableProducts: outOfStockProducts,
      totalCategories: categories.length > 0 ? categories.length : STARTER_CATEGORIES.length,
      featuredProducts,
      discountedProducts,
      totalOrders: orders.length,
      pendingOrders,
      completedOrders,
      activeHomepageSections,
      activeBanners,
    };
  }, [products, categories, orders, draftHomepageConfig, publishedHomepageConfig, banners]);

  const effectiveCategories = useMemo(
    () => (categories.length > 0 ? categories : STARTER_CATEGORIES),
    [categories]
  );

  const selectedProductCategoryObj = useMemo(
    () => effectiveCategories.find((c) => c.id === productForm.categoryId) || null,
    [effectiveCategories, productForm.categoryId]
  );

  const productModalSubcategoryOptions = useMemo(
    () => getCategorySubcategories(selectedProductCategoryObj),
    [selectedProductCategoryObj]
  );

  const engagementStats = useMemo(() => {
    const whatsappClicks = analyticsEvents.filter((e) => e.eventType === 'whatsapp_click');
    const catalogClicks = whatsappClicks.filter((e) => e.isCatalogPage).length;
    const pulseClicks = whatsappClicks.filter((e) => e.pulseActive).length;
    return {
      totalClicks: whatsappClicks.length,
      catalogClicks,
      pulseClicks,
      latestPath: whatsappClicks[0]?.path || '—',
    };
  }, [analyticsEvents]);

  const recentProducts = useMemo(() => {
    return [...products]
      .sort((a, b) => {
        const ta =
          a.updatedAt && typeof a.updatedAt === 'object' && 'toMillis' in a.updatedAt
            ? a.updatedAt.toMillis()
            : 0;
        const tb =
          b.updatedAt && typeof b.updatedAt === 'object' && 'toMillis' in b.updatedAt
            ? b.updatedAt.toMillis()
            : 0;
        return tb - ta;
      })
      .slice(0, 6);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = products.filter((p) => {
      if (productCatFilter !== 'all' && p.categoryId !== productCatFilter) return false;
      const isOutOfStock = !p.isAvailable || p.stock === 0;
      if (productAvailFilter === 'available' && isOutOfStock) return false;
      if (productAvailFilter === 'unavailable' && p.isAvailable) return false;
      if (productAvailFilter === 'out_of_stock' && p.stock !== 0) return false;
      if (q) {
        const hay = `${p.name} ${p.brand || ''} ${p.sku || ''} ${p.subcategory} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (productSort === 'price-asc') {
        return getEffectiveProductPrice(a) - getEffectiveProductPrice(b);
      }
      if (productSort === 'price-desc') {
        return getEffectiveProductPrice(b) - getEffectiveProductPrice(a);
      }
      if (productSort === 'name') return a.name.localeCompare(b.name);
      return (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
    });
  }, [products, productSearch, productCatFilter, productAvailFilter, productSort]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(productPage, totalPages);
  const paginatedProducts = filteredProducts.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  useEffect(() => {
    setProductPage(1);
  }, [productSearch, productCatFilter, productAvailFilter, productSort]);

  const handleSeedStore = async () => {
    setSeeding(true);
    try {
      await settingsService.seedInitialStore(publicSettings);
      notify('ok', 'Default categories, starter PKR products, and store settings initialized.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to initialize catalog.');
    } finally {
      setSeeding(false);
    }
  };

  const openAddProductModal = (preferredCategoryId?: string) => {
    const defaultCatId =
      preferredCategoryId && preferredCategoryId !== 'all'
        ? preferredCategoryId
        : categories[0]?.id || 'perfumes';
    const defaultCat = effectiveCategories.find((c) => c.id === defaultCatId);
    const defaultSub = getCategorySubcategories(defaultCat)[0] || '';
    setEditingProduct(null);
    setProductImageStats('');
    setCustomSubcategoryMode(false);
    setProductForm({
      name: '',
      brand: '',
      sku: '',
      description: '',
      categoryId: defaultCatId,
      subcategory: defaultSub,
      sellingPrice: '',
      originalPrice: '',
      stock: '',
      offerLabel: '',
      offerEnabled: true,
      offerStartDate: '',
      offerEndDate: '',
      imageUrl: LOCAL_ASSET_PRESETS[0].url,
      images: [LOCAL_ASSET_PRESETS[0].url],
      specificationsText: '',
      variationsText: '',
      onSale: false,
      isAvailable: true,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      sortOrder: String(products.length + 1),
    });
    setIsProductModalOpen(true);
  };

  const openEditProductModal = (p: Product) => {
    const hasOriginalCompare = p.discountPrice !== null && p.discountPrice < p.price;
    const cat = effectiveCategories.find((c) => c.id === p.categoryId);
    const knownSubs = getCategorySubcategories(cat);
    const isCustomSub =
      Boolean(p.subcategory) &&
      !knownSubs.some((s) => s.toLowerCase() === p.subcategory.trim().toLowerCase());
    const combinedGallery = Array.from(
      new Set([p.imageUrl, ...(Array.isArray(p.images) ? p.images : [])].filter(Boolean))
    );

    setEditingProduct(p);
    setProductImageStats('');
    setCustomSubcategoryMode(isCustomSub);
    setProductForm({
      name: p.name,
      brand: p.brand || '',
      sku: p.sku || '',
      description: p.description || '',
      categoryId: p.categoryId,
      subcategory: p.subcategory || '',
      sellingPrice: String(hasOriginalCompare ? p.discountPrice : p.price),
      originalPrice: hasOriginalCompare ? String(p.price) : '',
      stock: typeof p.stock === 'number' ? String(p.stock) : '',
      offerLabel: p.offerLabel || '',
      offerEnabled: p.offerEnabled !== false,
      offerStartDate: p.offerStartDate || '',
      offerEndDate: p.offerEndDate || '',
      imageUrl: p.imageUrl,
      images: combinedGallery.length > 0 ? combinedGallery : [p.imageUrl],
      specificationsText: Array.isArray(p.specifications) ? p.specifications.join('\n') : '',
      variationsText: Array.isArray(p.variations) ? p.variations.join(', ') : '',
      onSale: Boolean(p.onSale || hasOriginalCompare),
      isAvailable: p.isAvailable,
      isFeatured: p.isFeatured,
      isNewArrival: p.isNewArrival,
      isBestSeller: Boolean(p.isBestSeller),
      sortOrder: String(p.sortOrder ?? 1),
    });
    setIsProductModalOpen(true);
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setUploadingProductImage(true);
    try {
      const uploadedUrls: string[] = [];
      let totalCompressed = 0;
      let totalOrig = 0;
      for (const file of files.slice(0, 6)) {
        const result = await mediaLibraryService.uploadAndRecord(
          file,
          'products',
          productForm.name ? `${productForm.name}-${file.name}` : file.name,
          'product',
          editingProduct?.id || ''
        );
        uploadedUrls.push(result.imageUrl);
        totalCompressed += result.compressedBytes;
        totalOrig += result.originalBytes;
      }

      setProductForm((f) => {
        const merged = Array.from(
          new Set([...f.images.filter(Boolean), ...uploadedUrls])
        ).slice(0, 8);
        const primary =
          !f.imageUrl || f.imageUrl === LOCAL_ASSET_PRESETS[0].url
            ? uploadedUrls[0]
            : f.imageUrl;
        return {
          ...f,
          imageUrl: primary,
          images: Array.from(new Set([primary, ...merged])).slice(0, 8),
        };
      });
      setProductImageStats(
        `Uploaded ${uploadedUrls.length} image(s) to Firebase Storage & Media Library (optimized ${formatFileSizeKb(
          totalOrig
        )} → ${formatFileSizeKb(totalCompressed)})`
      );
      notify('ok', `Uploaded ${uploadedUrls.length} product image(s) to Storage & Media Library.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingProductImage(false);
    }
  };

  const handleQuickImageReplace = async (
    product: Product,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImageManagerUploadingId(product.id);
    try {
      const result = await uploadProductImage(file, product.name);
      await productService.update(product.id, { imageUrl: result.imageUrl });
      notify(
        'ok',
        `Updated photo for "${product.name}" (${formatFileSizeKb(result.compressedBytes)}).`
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not replace product image.');
    } finally {
      setImageManagerUploadingId(null);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const sellingNum = Number(productForm.sellingPrice);
    const originalRaw = productForm.originalPrice.trim()
      ? Number(productForm.originalPrice)
      : null;
    const stockNum = productForm.stock.trim() ? Number(productForm.stock) : null;

    if (!productForm.imageUrl.trim() || !isSafeImageUrl(productForm.imageUrl)) {
      notify(
        'err',
        'Product image is required. Upload from gallery/camera or provide a valid image URL.'
      );
      return;
    }
    if (productForm.name.trim().length < 2 || productForm.name.trim().length > 140) {
      notify('err', 'Product name must be between 2 and 140 characters.');
      return;
    }
    if (productForm.brand.trim().length < 1 || productForm.brand.trim().length > 100) {
      notify('err', 'Company / Brand name is required.');
      return;
    }
    if (!Number.isFinite(sellingNum) || sellingNum <= 0) {
      notify('err', 'Selling price must be greater than 0 PKR.');
      return;
    }
    if (
      originalRaw !== null &&
      (!Number.isFinite(originalRaw) || originalRaw <= 0)
    ) {
      notify('err', 'Original price must be a valid positive PKR amount or left blank.');
      return;
    }
    if (
      stockNum !== null &&
      (!Number.isFinite(stockNum) || stockNum < 0)
    ) {
      notify('err', 'Available stock must be 0 or greater (leave blank if unlimited).');
      return;
    }
    if (categories.length === 0) {
      notify('err', 'Initialize categories first or create a category before adding products.');
      return;
    }

    const hasHigherOriginal = originalRaw !== null && originalRaw > sellingNum;
    const firestorePrice = hasHigherOriginal ? originalRaw : sellingNum;
    const firestoreDiscountPrice = hasHigherOriginal ? sellingNum : null;

    setSavingProduct(true);
    try {
      const parsedSpecs = productForm.specificationsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const parsedVariations = productForm.variationsText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      const galleryImages = Array.from(
        new Set([productForm.imageUrl.trim(), ...productForm.images].filter(Boolean))
      );

      const payload = {
        name: productForm.name,
        brand: productForm.brand,
        sku: productForm.sku,
        description: productForm.description,
        categoryId: productForm.categoryId,
        subcategory: productForm.subcategory,
        price: firestorePrice,
        discountPrice: firestoreDiscountPrice,
        stock: stockNum,
        offerLabel: productForm.offerLabel,
        offerEnabled:
          firestoreDiscountPrice !== null ? productForm.offerEnabled : false,
        offerStartDate: productForm.offerStartDate,
        offerEndDate: productForm.offerEndDate,
        imageUrl: productForm.imageUrl,
        images: galleryImages,
        specifications: parsedSpecs,
        variations: parsedVariations,
        onSale: Boolean(productForm.onSale || firestoreDiscountPrice !== null),
        isAvailable: productForm.isAvailable,
        isFeatured: productForm.isFeatured,
        isNewArrival: productForm.isNewArrival,
        isBestSeller: productForm.isBestSeller,
        sortOrder: Math.max(0, Number(productForm.sortOrder) || 0),
      };

      if (editingProduct) {
        await productService.update(editingProduct.id, payload);
        await auditLogService.log(
          'product_update',
          'product',
          editingProduct.id,
          `Updated product "${payload.name.trim()}" (${formatPKR(sellingNum)})`
        );
        notify('ok', `Updated "${payload.name.trim()}" (${payload.brand.trim()}).`);
      } else {
        const createdRef = await productService.create(payload);
        await auditLogService.log(
          'product_create',
          'product',
          createdRef?.id || '',
          `Added new product "${payload.name.trim()}" (${formatPKR(sellingNum)})`
        );
        notify('ok', `Added "${payload.name.trim()}" (${payload.brand.trim()}) to catalog.`);
      }
      setIsProductModalOpen(false);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductFlag = async (
    product: Product,
    field: 'isAvailable' | 'isFeatured' | 'isNewArrival' | 'isBestSeller' | 'offerEnabled',
    nextVal: boolean
  ) => {
    try {
      await productService.update(product.id, { [field]: nextVal });
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not update product.');
    }
  };

  const handleToggleOutOfStock = async (product: Product) => {
    const isCurrentlyOut = product.stock === 0;
    try {
      await productService.update(product.id, {
        stock: isCurrentlyOut ? null : 0,
      });
      notify(
        'ok',
        isCurrentlyOut
          ? `Marked "${product.name}" back in stock.`
          : `Marked "${product.name}" as Out of Stock.`
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not update stock status.');
    }
  };

  const handleDeleteProduct = async () => {
    if (!deleteProductTarget) return;
    try {
      const targetName = deleteProductTarget.name;
      const targetId = deleteProductTarget.id;
      await productService.remove(targetId);
      await auditLogService.log('product_delete', 'product', targetId, `Deleted product "${targetName}"`);
      notify('ok', `Deleted "${targetName}".`);
      setDeleteProductTarget(null);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete product.');
    }
  };

  const openCategoryModal = (cat?: Category) => {
    setModalNewSubcat('');
    if (cat) {
      setEditingCategory(cat);
      setCategoryForm({
        id: cat.id,
        name: cat.name,
        description: cat.description,
        imageUrl: cat.imageUrl,
        bannerUrl: cat.bannerUrl || cat.imageUrl,
        iconName: cat.iconName || 'Sparkles',
        isFeatured: cat.isFeatured !== false,
        isActive: cat.isActive,
        sortOrder: String(cat.sortOrder),
        subcategories: getCategorySubcategories(cat),
      });
    } else {
      setEditingCategory(null);
      setCategoryForm({
        id: '',
        name: '',
        description: '',
        imageUrl: LOCAL_ASSET_PRESETS[4].url,
        bannerUrl: LOCAL_ASSET_PRESETS[4].url,
        iconName: 'Sparkles',
        isFeatured: true,
        isActive: true,
        sortOrder: String(categories.length + 1),
        subcategories: [],
      });
    }
    setIsCategoryModalOpen(true);
  };

  const handleCategoryImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    targetField: 'imageUrl' | 'bannerUrl' = 'imageUrl'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (targetField === 'bannerUrl') {
      setUploadingCategoryBanner(true);
    } else {
      setUploadingCategoryImage(true);
    }
    try {
      const result = await mediaLibraryService.uploadAndRecord(
        file,
        'categories',
        `category-${categoryForm.name || categoryForm.id || 'asset'}-${targetField}`,
        'category',
        editingCategory?.id || categoryForm.id || ''
      );
      setCategoryForm((f) => ({
        ...f,
        [targetField]: result.imageUrl,
        ...(targetField === 'imageUrl' && !f.bannerUrl ? { bannerUrl: result.imageUrl } : {}),
      }));
      notify('ok', 'Category image uploaded to Firebase Storage & Media Library.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Category image upload failed.');
    } finally {
      setUploadingCategoryImage(false);
      setUploadingCategoryBanner(false);
    }
  };

  const persistCategorySubcategories = async (cat: Category, nextSubs: string[]) => {
    const isAlreadyInFirestore = categories.some((c) => c.id === cat.id);
    await categoryService.save(
      cat.id,
      {
        name: cat.name,
        description: cat.description,
        imageUrl: cat.imageUrl,
        bannerUrl: cat.bannerUrl || cat.imageUrl,
        iconName: cat.iconName || 'Sparkles',
        isFeatured: cat.isFeatured !== false,
        isActive: cat.isActive,
        sortOrder: cat.sortOrder,
        subcategories: nextSubs,
      },
      !isAlreadyInFirestore
    );
  };

  const handleAddSubcategoryToCategory = async (cat: Category) => {
    const clean = (newSubcategoryDrafts[cat.id] || '').trim();
    if (!clean) return;
    const current = getCategorySubcategories(cat);
    if (current.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      notify('err', `"${clean}" already exists under ${cat.name}.`);
      return;
    }
    try {
      await persistCategorySubcategories(cat, [...current, clean]);
      setNewSubcategoryDrafts((prev) => ({ ...prev, [cat.id]: '' }));
      notify('ok', `Added subcategory "${clean}" to ${cat.name}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not add subcategory.');
    }
  };

  const handleRemoveSubcategoryFromCategory = async (cat: Category, subToRemove: string) => {
    const current = getCategorySubcategories(cat);
    const next = current.filter((s) => s !== subToRemove);
    try {
      await persistCategorySubcategories(cat, next);
      notify('ok', `Removed subcategory "${subToRemove}" from ${cat.name}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not remove subcategory.');
    }
  };

  const handleCommitRenameSubcategory = async (cat: Category) => {
    if (!renamingSubcat || renamingSubcat.categoryId !== cat.id) return;
    const trimmed = renamingSubcat.value.trim();
    if (!trimmed) {
      setRenamingSubcat(null);
      return;
    }
    const current = [...getCategorySubcategories(cat)];
    current[renamingSubcat.index] = trimmed;
    try {
      await persistCategorySubcategories(cat, current);
      setRenamingSubcat(null);
      notify('ok', `Renamed subcategory to "${trimmed}".`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not rename subcategory.');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawId = editingCategory
      ? editingCategory.id
      : categoryForm.id.trim().toLowerCase().replace(/[^a-z0-9_\-]/g, '-');

    if (!rawId || !/^[a-zA-Z0-9_\-]+$/.test(rawId)) {
      notify('err', 'Category ID must contain only letters, numbers, hyphens, or underscores.');
      return;
    }
    if (categoryForm.imageUrl.trim() && !isSafeImageUrl(categoryForm.imageUrl)) {
      notify('err', 'Please use a valid HTTPS URL or static asset path for category image.');
      return;
    }
    if (categoryForm.bannerUrl.trim() && !isSafeImageUrl(categoryForm.bannerUrl)) {
      notify('err', 'Please use a valid HTTPS URL or static asset path for category banner.');
      return;
    }

    setSavingCategory(true);
    try {
      await categoryService.save(
        rawId,
        {
          name: categoryForm.name,
          description: categoryForm.description,
          imageUrl: categoryForm.imageUrl,
          bannerUrl: categoryForm.bannerUrl || categoryForm.imageUrl,
          iconName: categoryForm.iconName || 'Sparkles',
          isFeatured: categoryForm.isFeatured,
          isActive: categoryForm.isActive,
          sortOrder: Number(categoryForm.sortOrder) || 1,
          subcategories: categoryForm.subcategories,
        },
        !editingCategory
      );
      await auditLogService.log(
        editingCategory ? 'category_update' : 'category_create',
        'category',
        rawId,
        `${editingCategory ? 'Updated' : 'Created'} category "${categoryForm.name.trim()}"`
      );
      notify('ok', `Saved category "${categoryForm.name.trim()}".`);
      setIsCategoryModalOpen(false);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteCategoryTarget) return;
    try {
      const targetName = deleteCategoryTarget.name;
      const targetId = deleteCategoryTarget.id;
      await categoryService.removeSafe(targetId, products);
      await auditLogService.log('category_delete', 'category', targetId, `Deleted category "${targetName}"`);
      notify('ok', `Deleted category "${targetName}".`);
      setDeleteCategoryTarget(null);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not delete category.');
      setDeleteCategoryTarget(null);
    }
  };

  const handleSavePublicSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedWa = normalizeBusinessWhatsAppNumber(
      publicSettings.whatsappNumber,
      publicSettings.whatsappCountryCode
    );
    if (normalizedWa && !isValidWhatsAppNumber(normalizedWa)) {
      notify(
        'err',
        'Enter a valid WhatsApp Business number (e.g. 03466726207 or 923466726207).'
      );
      return;
    }

    const urlsToCheck = [
      publicSettings.logoUrl,
      publicSettings.faviconUrl,
      publicSettings.heroBanner.imageUrl,
    ];
    if (urlsToCheck.some((u) => u.trim() && !isSafeImageUrl(u))) {
      notify('err', 'Logo, Favicon, and Banner URLs must be HTTPS or static asset paths.');
      return;
    }

    setSavingSettings(true);
    try {
      const savedWa = await settingsService.savePublic(publicSettings);
      if (typeof savedWa === 'string') {
        setPublicSettings((prev) => ({ ...prev, whatsappNumber: savedWa }));
      }
      notify('ok', 'Storefront configuration saved to Firestore.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveAdminSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await settingsService.saveAdmin(adminSettings);
      notify('ok', 'Private admin settings saved.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save admin settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddAdminUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = newAdminUid.trim();
    const email = newAdminEmail.trim();
    if (!uid || !/^[a-zA-Z0-9_\-]+$/.test(uid)) {
      notify('err', 'Please provide a valid Firebase Auth UID.');
      return;
    }
    if (!email || !email.includes('@')) {
      notify('err', 'Please provide a valid email address.');
      return;
    }
    try {
      await settingsService.addAdminUser(uid, email, newAdminRole);
      setNewAdminUid('');
      setNewAdminEmail('');
      notify('ok', `Authorized ${email} (${newAdminRole}).`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to authorize user.');
    }
  };

  const handleRemoveAdminUser = async (uid: string) => {
    if (uid === user?.uid) {
      notify('err', 'Cannot remove your own currently signed-in owner account.');
      return;
    }
    try {
      await settingsService.removeAdminUser(uid);
      notify('ok', 'Admin authorization removed.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not remove admin.');
    }
  };

  const copyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setUidCopied(true);
      setTimeout(() => setUidCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const toPrintableInvoice = (order: OrderRecord): PrintableInvoiceData => ({
    ...order,
    brandName: publicSettings.brandName,
    tagline: publicSettings.tagline,
    logoUrl: publicSettings.logoUrl,
    whatsappContact: publicSettings.contactNumber,
  });

  const getCustomerWhatsAppShareUrl = (order: OrderRecord): string => {
    const trackOrderWhatsappUrl = buildTrackOrderWhatsAppUrl(
      publicSettings.whatsappNumber,
      order.orderId,
      'placed'
    );
    const msg = buildInvoiceWhatsAppMessage({
      orderId: order.orderId,
      invoiceNumber: order.invoiceNumber,
      customerName: order.customerDetails.customerName,
      customerPhone: order.customerDetails.customerPhone,
      deliveryAddress: order.customerDetails.deliveryAddress,
      city: order.customerDetails.city,
      area: order.customerDetails.area,
      products: order.products,
      subtotal: order.subtotal,
      discount: order.discount,
      deliveryCharges: order.deliveryCharges,
      grandTotal: order.grandTotal,
      trackOrderWhatsappUrl,
      brandName: publicSettings.brandName,
      createdAt: order.createdAt,
    });
    const rawDigits = cleanWhatsAppInput(order.customerDetails.customerPhone || '');
    let targetPhone = '';
    if (rawDigits.startsWith('03') && rawDigits.length === 11) {
      targetPhone = `92${rawDigits.slice(1)}`;
    } else if (rawDigits.startsWith('92') && rawDigits.length >= 11) {
      targetPhone = rawDigits;
    } else if (rawDigits.length >= 10 && !rawDigits.startsWith('0')) {
      targetPhone = rawDigits;
    }
    if (targetPhone && isValidWhatsAppNumber(targetPhone)) {
      return `https://wa.me/${targetPhone}?text=${encodeURIComponent(msg)}`;
    }
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  const handlePrintOrderLayout = (order: OrderRecord, mode: 'invoice' | 'label') => {
    setInvoicePreviewMode(mode);
    setViewingInvoiceOrder(order);
    window.setTimeout(() => {
      window.print();
    }, 180);
  };

  const handleDownloadOrderPdf = async (order: OrderRecord) => {
    setDownloadingOrderId(order.orderId);
    try {
      await downloadInvoicePdf(toPrintableInvoice(order));
      notify('ok', `Downloaded PDF invoice for ${order.orderId}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to generate invoice PDF.');
    } finally {
      setDownloadingOrderId(null);
    }
  };

  const handleDownloadOrderLabelPdf = async (order: OrderRecord) => {
    setDownloadingOrderId(order.orderId);
    try {
      await downloadShippingLabelPdf({
        ...toPrintableInvoice(order),
        courierName: order.courierName,
        trackingNumber: order.trackingNumber,
        shipperAddress: publicSettings.businessAddress,
      });
      notify('ok', `Downloaded PostEx / Daraz print slip PDF for ${order.orderId}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to generate courier slip PDF.');
    } finally {
      setDownloadingOrderId(null);
    }
  };

  const handleRegenerateInvoice = async (order: OrderRecord) => {
    setRegeneratingOrderId(order.orderId);
    try {
      const printable = toPrintableInvoice(order);
      const blob = await generateInvoicePdfBlob(printable);
      const hostedUrl = buildHostedInvoiceUrl(order.orderId, order.accessToken);
      let finalUrl = hostedUrl;
      let uploaded = false;

      try {
        const res = await uploadInvoicePdfToStorage(order.orderId, order.invoiceNumber, blob);
        if (res.storageUploaded && res.url) {
          finalUrl = res.url;
          uploaded = true;
        }
      } catch {
        uploaded = false;
      }

      const itemsSummary =
        order.products.map((p) => `${p.name} × ${p.quantity}`).join(', ') || 'Order Items';
      const nameParts = order.customerDetails.customerName.trim().split(/\s+/).filter(Boolean);
      const customerLabel =
        nameParts.length > 1
          ? `${nameParts[0]} ${nameParts[1][0].toUpperCase()}.`
          : nameParts[0] || 'Customer';

      await orderService.updateAdminOrder(order.orderId, order.accessToken, {
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        discount: order.discount,
        deliveryCharges: order.deliveryCharges,
        subtotal: order.subtotal,
        courierName: order.courierName,
        trackingNumber: order.trackingNumber,
        statusNote: order.statusNote,
        invoicePdfUrl: finalUrl,
        customerFirstName: customerLabel,
        itemsSummary,
      });

      if (uploaded) {
        notify('ok', `Re-generated and uploaded PDF invoice for ${order.orderId}.`);
      } else {
        await downloadInvoicePdf(printable);
        notify(
          'ok',
          `Re-generated invoice for ${order.orderId} and downloaded PDF locally (Storage unavailable; hosted link synced).`
        );
      }
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to re-generate invoice.');
    } finally {
      setRegeneratingOrderId(null);
    }
  };

  const handleQuickOrderStatusChange = async (
    order: OrderRecord,
    nextOrderStatus: OrderStatus,
    nextPaymentStatus: PaymentStatus
  ) => {
    try {
      const itemsSummary =
        order.products.map((p) => `${p.name} × ${p.quantity}`).join(', ') || 'Order Items';
      const nameParts = order.customerDetails.customerName.trim().split(/\s+/).filter(Boolean);
      const customerLabel =
        nameParts.length > 1
          ? `${nameParts[0]} ${nameParts[1][0].toUpperCase()}.`
          : nameParts[0] || 'Customer';

      await orderService.updateAdminOrder(order.orderId, order.accessToken, {
        orderStatus: nextOrderStatus,
        paymentStatus: nextPaymentStatus,
        discount: order.discount,
        deliveryCharges: order.deliveryCharges,
        subtotal: order.subtotal,
        courierName: order.courierName,
        trackingNumber: order.trackingNumber,
        statusNote: order.statusNote,
        invoicePdfUrl:
          order.invoicePdfUrl || buildHostedInvoiceUrl(order.orderId, order.accessToken),
        customerFirstName: customerLabel,
        itemsSummary,
      });
      notify('ok', `Updated ${order.orderId} (${nextOrderStatus} · ${nextPaymentStatus}).`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update order status.');
    }
  };

  const openOrderModal = (order?: OrderRecord) => {
    if (order) {
      setEditingOrder(order);
      setManualItems([]);
      setOrderForm({
        orderId: order.orderId,
        customerName: order.customerDetails.customerName,
        customerPhone: order.customerDetails.customerPhone,
        city: order.customerDetails.city,
        area: order.customerDetails.area || '',
        deliveryAddress: order.customerDetails.deliveryAddress,
        notes: order.customerDetails.notes || '',
        orderStatus: order.orderStatus,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        discount: String(order.discount),
        deliveryCharges: String(order.deliveryCharges),
        courierName: order.courierName,
        trackingNumber: order.trackingNumber,
        statusNote: order.statusNote,
      });
    } else {
      setEditingOrder(null);
      const firstProd = products[0];
      setManualSelectedProductId(firstProd?.id || '');
      setManualItems(
        firstProd
          ? [
              {
                productId: firstProd.id,
                name: firstProd.name,
                categoryName: categories.find((c) => c.id === firstProd.categoryId)?.name || '',
                price: firstProd.price,
                discountPrice: isOfferActive(firstProd) ? firstProd.discountPrice : null,
                imageUrl: firstProd.imageUrl,
                quantity: 1,
              },
            ]
          : []
      );
      setManualCustomName('');
      setManualCustomPrice('');
      setManualCustomQty('1');
      setOrderForm({
        orderId: generateUniqueOrderId(),
        customerName: '',
        customerPhone: '',
        city: '',
        area: '',
        deliveryAddress: '',
        notes: '',
        orderStatus: 'confirmed',
        paymentMethod: 'WhatsApp Confirmation',
        paymentStatus: 'unpaid',
        discount: '0',
        deliveryCharges: '250',
        courierName: '',
        trackingNumber: '',
        statusNote: 'Confirmed on WhatsApp. Preparing your order.',
      });
    }
    setIsOrderModalOpen(true);
  };

  const addCatalogProductToManualOrder = () => {
    const prod = products.find((p) => p.id === manualSelectedProductId);
    if (!prod) return;
    setManualItems((prev) => {
      const existing = prev.find((i) => i.productId === prod.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === prod.id ? { ...i, quantity: Math.min(99, i.quantity + 1) } : i
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          categoryName: categories.find((c) => c.id === prod.categoryId)?.name || '',
          price: prod.price,
          discountPrice: isOfferActive(prod) ? prod.discountPrice : null,
          imageUrl: prod.imageUrl,
          quantity: 1,
        },
      ];
    });
  };

  const addCustomLineToManualOrder = () => {
    const cleanName = manualCustomName.trim();
    const priceNum = Number(manualCustomPrice);
    const qtyNum = Math.max(1, Math.min(99, Math.round(Number(manualCustomQty) || 1)));
    if (cleanName.length < 2 || !Number.isFinite(priceNum) || priceNum < 0) {
      notify('err', 'Enter a valid item name and unit price (PKR).');
      return;
    }
    setManualItems((prev) => [
      ...prev,
      {
        productId: `custom-${Date.now()}`,
        name: cleanName,
        categoryName: 'Custom Order',
        price: Math.round(priceNum),
        discountPrice: null,
        imageUrl: '',
        quantity: qtyNum,
      },
    ]);
    setManualCustomName('');
    setManualCustomPrice('');
    setManualCustomQty('1');
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = sanitizeOrderId(orderForm.orderId).toUpperCase();
    if (!editingOrder && !isValidOrderId(cleanId)) {
      notify(
        'err',
        'Order ID must be 3–64 characters using only letters, numbers, hyphens, or underscores.'
      );
      return;
    }

    const discountNum = Math.max(0, Math.round(Number(orderForm.discount) || 0));
    const deliveryNum = Math.max(0, Math.round(Number(orderForm.deliveryCharges) || 0));

    setSavingOrder(true);
    try {
      if (editingOrder) {
        const clampedDiscount = Math.min(editingOrder.subtotal, discountNum);
        const itemsSummary =
          editingOrder.products.map((p) => `${p.name} × ${p.quantity}`).join(', ') || 'Order Items';
        const nameParts = editingOrder.customerDetails.customerName
          .trim()
          .split(/\s+/)
          .filter(Boolean);
        const customerLabel =
          nameParts.length > 1
            ? `${nameParts[0]} ${nameParts[1][0].toUpperCase()}.`
            : nameParts[0] || 'Customer';

        await orderService.updateAdminOrder(editingOrder.orderId, editingOrder.accessToken, {
          orderStatus: orderForm.orderStatus,
          paymentStatus: orderForm.paymentStatus,
          discount: clampedDiscount,
          deliveryCharges: deliveryNum,
          subtotal: editingOrder.subtotal,
          courierName: orderForm.courierName,
          trackingNumber: orderForm.trackingNumber,
          statusNote: orderForm.statusNote,
          invoicePdfUrl:
            editingOrder.invoicePdfUrl ||
            buildHostedInvoiceUrl(editingOrder.orderId, editingOrder.accessToken),
          customerFirstName: customerLabel,
          itemsSummary,
        });
        notify('ok', `Order "${editingOrder.orderId}" & invoice updated.`);
      } else {
        if (
          orderForm.customerName.trim().length < 2 ||
          orderForm.customerPhone.trim().length < 6 ||
          orderForm.city.trim().length < 2 ||
          orderForm.deliveryAddress.trim().length < 4
        ) {
          notify('err', 'Please enter customer name, phone, city, and delivery address.');
          setSavingOrder(false);
          return;
        }
        if (manualItems.length === 0) {
          notify('err', 'Please add at least one product to the manual order.');
          setSavingOrder(false);
          return;
        }

        const breakdown = calculateOrderBreakdown(manualItems, discountNum, deliveryNum);
        await orderService.createAdminOrder({
          orderId: cleanId,
          customerDetails: {
            customerName: orderForm.customerName.trim(),
            customerPhone: orderForm.customerPhone.trim(),
            city: orderForm.city.trim(),
            area: orderForm.area.trim(),
            deliveryAddress: orderForm.deliveryAddress.trim(),
            notes: orderForm.notes.trim(),
          },
          items: breakdown.items,
          discount: breakdown.discount,
          deliveryCharges: breakdown.deliveryCharges,
          paymentMethod: orderForm.paymentMethod,
          paymentStatus: orderForm.paymentStatus,
          orderStatus: orderForm.orderStatus,
          courierName: orderForm.courierName,
          trackingNumber: orderForm.trackingNumber,
          statusNote: orderForm.statusNote,
          brandName: publicSettings.brandName,
        });
        notify('ok', `Order "${cleanId}" & official invoice created.`);
      }
      setIsOrderModalOpen(false);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save order.');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleDeleteOrder = async () => {
    if (!deleteOrderTarget) return;
    try {
      await orderService.removeAdminOrder(deleteOrderTarget.orderId, deleteOrderTarget.accessToken);
      notify('ok', `Order "${deleteOrderTarget.orderId}" deleted.`);
      setDeleteOrderTarget(null);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Could not delete order.');
    }
  };

  const navItems: {
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'homepage', label: 'Homepage Builder', icon: Layout },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'media', label: 'Media Library', icon: FolderOpen },
    { id: 'pages', label: 'Website Pages', icon: Globe },
    { id: 'orders', label: 'Orders & Invoices', icon: ClipboardList },
    { id: 'offers', label: 'Discounts & Offers', icon: Percent },
    { id: 'featured', label: 'Featured Products', icon: Sparkles },
    { id: 'reviews', label: 'Customer Reviews', icon: Star },
    { id: 'support', label: 'Complaints & Returns', icon: AlertTriangle },
    { id: 'audit', label: 'Activity Logs', icon: History },
    { id: 'whatsapp', label: 'WhatsApp Settings', icon: MessageCircle },
    { id: 'store', label: 'Store Settings', icon: Store },
    { id: 'security', label: 'Admin Security', icon: Shield },
  ];

  const activeNavLabel = navItems.find((i) => i.id === section)?.label || 'Dashboard';

  const previewWaUrl = buildWhatsAppUrl(
    normalizeBusinessWhatsAppNumber(
      publicSettings.whatsappNumber,
      publicSettings.whatsappCountryCode
    ),
    publicSettings.welcomeMessage
  );

  const sampleOrderPreview = formatCartOrderMessage(
    [
      {
        productId: 'sample',
        name: products[0]?.name || 'Royal Oud & Amber Extrait',
        categoryName: 'PERFUMES',
        price: products[0]?.price || 7800,
        discountPrice: products[0]?.discountPrice ?? null,
        imageUrl: '',
        quantity: 1,
      },
    ],
    {
      customerName: 'Ayesha Khan',
      customerPhone: '03XXXXXXXXX',
      deliveryAddress: 'House 12, Sector F-7, Islamabad',
      notes: 'Please confirm delivery window',
    },
    publicSettings.orderMessageTemplate,
    publicSettings.brandName
  );

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full">
      <div>
        <div className="p-6 border-b border-[#262626]">
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#C5A059] font-medium">
            Owner Studio
          </p>
          <p className="font-serif text-xl font-semibold text-white mt-0.5 truncate">
            {publicSettings.brandName || 'POONCH COLLECTIONS'}
          </p>
          <p className="text-xs text-[#A8A29E] mt-1 truncate">{user?.email}</p>
        </div>

        <nav className="p-3 space-y-1" aria-label="Admin sections">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C5A059] text-[#0E0E0E] font-semibold'
                    : 'text-[#D6D3D1] hover:bg-[#1C1917] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-[#262626] space-y-2">
        <Link
          to="/"
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 border border-[#44403C] text-xs text-[#FAF7F2] hover:border-[#C5A059] transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          View Storefront
        </Link>
        <button
          type="button"
          onClick={() => logout()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-[#1C1917] text-xs text-[#D6D3D1] hover:text-white cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#0E0E0E] flex">
      {/* Desktop Black Sidebar */}
      <aside className="hidden lg:block w-64 bg-[#0E0E0E] text-[#FAF7F2] shrink-0 sticky top-0 h-screen overflow-y-auto print:hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Collapsible Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-68 max-w-[82vw] bg-[#0E0E0E] text-[#FAF7F2] h-full overflow-y-auto shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close admin sidebar"
              className="absolute top-4 right-4 p-1.5 text-[#A8A29E] hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col print:hidden">
        {/* Top Bar */}
        <header className="bg-white border-b border-[#E6DEC8] px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin navigation"
              className="lg:hidden p-2 -ml-2 text-[#0E0E0E] hover:text-[#A6823D] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-[#78716C] flex items-center gap-2 truncate">
              <span>Admin</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[#0E0E0E]">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleRefreshDashboard}
              disabled={refreshingData}
              title="Refresh data"
              aria-label="Refresh admin data"
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D6CFC2] bg-white text-[#0E0E0E] text-xs font-medium hover:border-[#0E0E0E] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => openAddProductModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Product
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 lg:p-10 max-w-6xl w-full mx-auto">
          {statusBanner && (
            <div
              className={`mb-6 p-4 border text-xs flex items-center justify-between gap-4 ${
                statusBanner.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span className="flex items-center gap-2">
                {statusBanner.type === 'ok' ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                {statusBanner.text}
              </span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* 1. DASHBOARD OVERVIEW */}
          {section === 'dashboard' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-serif text-3xl font-semibold text-[#0E0E0E]">
                  Owner Studio &amp; Store Control Center
                </h1>
                <p className="text-sm text-[#57534E] mt-1">
                  100% control over homepage layout, banners, unlimited categories, multi-image products, pricing, pages, media assets, and orders.
                </p>
              </div>

              {/* Owner Summary KPIs */}
              {loadingData ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                    <div key={i} className="bg-white border border-[#E6DEC8] h-24 animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                    {[
                      { label: 'Total Products', value: stats.totalProducts },
                      { label: 'Total Categories', value: stats.totalCategories },
                      { label: 'Total Orders', value: stats.totalOrders },
                      { label: 'Pending Orders', value: stats.pendingOrders },
                      { label: 'Completed Orders', value: stats.completedOrders },
                      { label: 'Active Products', value: stats.activeProducts },
                      { label: 'Out of Stock', value: stats.outOfStockProducts },
                      { label: 'Homepage Sections', value: stats.activeHomepageSections },
                      { label: 'Active Banners', value: stats.activeBanners },
                      { label: 'Media Assets', value: mediaItems.length },
                    ].map((kpi) => (
                      <div key={kpi.label} className="bg-white border border-[#E6DEC8] p-5">
                        <p className="text-xs text-[#78716C]">{kpi.label}</p>
                        <p className="font-serif text-3xl font-semibold text-[#0E0E0E] mt-2 tabular-nums">
                          {kpi.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 8 Quick Action Buttons */}
              <div className="bg-white border border-[#E6DEC8] p-6">
                <h2 className="font-serif text-xl font-semibold text-[#0E0E0E] mb-4">
                  Owner Quick Actions
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    type="button"
                    onClick={() => openAddProductModal()}
                    className="px-4 py-3 min-h-[44px] bg-[#0E0E0E] text-white text-xs font-bold tracking-wider uppercase hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer text-left flex items-center justify-between"
                  >
                    <span>Add Product</span>
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openCategoryModal()}
                    className="px-4 py-3 min-h-[44px] border border-[#0E0E0E] bg-[#FAF7F2] text-[#0E0E0E] text-xs font-bold tracking-wider uppercase hover:bg-[#0E0E0E] hover:text-white transition-colors cursor-pointer text-left flex items-center justify-between"
                  >
                    <span>Create Category</span>
                    <FolderTree className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('media')}
                    className="px-4 py-3 min-h-[44px] border border-[#0E0E0E] bg-[#FAF7F2] text-[#0E0E0E] text-xs font-bold tracking-wider uppercase hover:bg-[#0E0E0E] hover:text-white transition-colors cursor-pointer text-left flex items-center justify-between"
                  >
                    <span>Upload Images</span>
                    <FolderOpen className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('products')}
                    className="px-4 py-3 min-h-[44px] border border-[#0E0E0E] bg-[#FAF7F2] text-[#0E0E0E] text-xs font-bold tracking-wider uppercase hover:bg-[#0E0E0E] hover:text-white transition-colors cursor-pointer text-left flex items-center justify-between"
                  >
                    <span>Change Prices</span>
                    <Percent className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBuilderSubTab('sections');
                      setSection('homepage');
                    }}
                    className="px-4 py-3 min-h-[44px] bg-[#C5A059] text-[#0E0E0E] text-xs font-bold tracking-wider uppercase hover:bg-[#D6B46E] transition-colors cursor-pointer text-left flex items-center justify-between"
                  >
                    <span>Open Homepage Builder</span>
                    <Layout className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBuilderSubTab('banners');
                      setSection('homepage');
                    }}
                    className="px-4 py-3 min-h-[44px] border border-[#D6CFC2] bg-white text-[#0E0E0E] text-xs font-bold tracking-wider uppercase hover:border-[#0E0E0E] transition-colors cursor-pointer text-left flex items-center justify-between"
                  >
                    <span>Manage Banners</span>
                    <ImageIcon className="w-4 h-4 text-[#A6823D]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('orders')}
                    className="px-4 py-3 min-h-[44px] border border-[#D6CFC2] bg-white text-[#0E0E0E] text-xs font-bold tracking-wider uppercase hover:border-[#0E0E0E] transition-colors cursor-pointer text-left flex items-center justify-between"
                  >
                    <span>Manage Orders</span>
                    <ClipboardList className="w-4 h-4 text-[#A6823D]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('pages')}
                    className="px-4 py-3 min-h-[44px] border border-[#D6CFC2] bg-white text-[#0E0E0E] text-xs font-bold tracking-wider uppercase hover:border-[#0E0E0E] transition-colors cursor-pointer text-left flex items-center justify-between"
                  >
                    <span>Edit Website Pages</span>
                    <Globe className="w-4 h-4 text-[#A6823D]" />
                  </button>
                </div>

                {/* Category & Support Shortcut Row */}
                <div className="mt-4 pt-4 border-t border-[#F3EDE2] flex flex-wrap gap-3">
                  {effectiveCategories.slice(0, 6).map((cat) => {
                    const count = products.filter((p) => p.categoryId === cat.id).length;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setProductCatFilter(cat.id);
                          setSection('products');
                        }}
                        className="px-3.5 py-2 border border-[#D6CFC2] text-[#0E0E0E] text-xs font-medium hover:border-[#0E0E0E] cursor-pointer"
                      >
                        {cat.name} ({count})
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setIsImageManagerOpen(true)}
                    className="px-3.5 py-2 border border-[#D6CFC2] text-[#0E0E0E] text-xs font-medium hover:border-[#0E0E0E] cursor-pointer"
                  >
                    Quick Photo Replacer
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('offers')}
                    className="px-3.5 py-2 border border-[#D6CFC2] text-[#0E0E0E] text-xs font-medium hover:border-[#0E0E0E] cursor-pointer"
                  >
                    Manage Offers ({stats.discountedProducts})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('whatsapp')}
                    className="px-3.5 py-2 border border-[#D6CFC2] text-[#0E0E0E] text-xs font-medium hover:border-[#0E0E0E] cursor-pointer"
                  >
                    Update WhatsApp Number
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('reviews')}
                    className="px-3.5 py-2 border border-[#D6CFC2] text-[#0E0E0E] text-xs font-medium hover:border-[#0E0E0E] cursor-pointer"
                  >
                    Customer Reviews ({customerReviews.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('support')}
                    className="px-3.5 py-2 border border-[#D6CFC2] text-[#0E0E0E] text-xs font-medium hover:border-[#0E0E0E] cursor-pointer"
                  >
                    Complaints &amp; Returns ({customerComplaints.length + returnRequests.length})
                  </button>
                </div>
              </div>

              {/* First-time Seed Prompt */}
              {(categories.length === 0 || products.length === 0) && (
                <div className="bg-white border border-[#C5A059] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#A6823D] uppercase tracking-wider mb-1">
                      <Database className="w-4 h-4" />
                      <span>Initial Firestore Bootstrap</span>
                    </div>
                    <h3 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
                      Initialize Default Categories &amp; Starter Products
                    </h3>
                    <p className="text-sm text-[#57534E] mt-1 max-w-xl">
                      Populate PERFUMES, JEWELLERY, and MAKEUP &amp; COSMETICS (with all default subcategories) and starter PKR products in Firestore.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedStore}
                    className="px-6 py-3 bg-[#C5A059] text-[#0E0E0E] text-xs font-semibold hover:bg-[#D6B46E] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {seeding ? 'Initializing...' : 'Initialize Catalog Now'}
                  </button>
                </div>
              )}

              {/* WhatsApp Alert */}
              {!isValidWhatsAppNumber(
                normalizeBusinessWhatsAppNumber(
                  publicSettings.whatsappNumber,
                  publicSettings.whatsappCountryCode
                )
              ) && (
                <div className="bg-amber-50 border border-amber-200 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-amber-950">
                      WhatsApp Business Number Not Configured
                    </h3>
                    <p className="text-xs text-amber-900 mt-1">
                      Configure your international WhatsApp Business number so storefront order buttons open your chat directly.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('whatsapp')}
                    className="px-4 py-2 bg-[#0E0E0E] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Configure Now
                  </button>
                </div>
              )}

              {/* WhatsApp Engagement (Live Firestore Analytics) */}
              <div className="bg-white border border-[#E6DEC8] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-[#0E0E0E]">
                      WhatsApp Engagement
                    </h2>
                    <p className="text-xs text-[#78716C] mt-0.5">
                      Live floating WhatsApp click events logged in Firestore (<code className="text-[11px]">analytics</code>).
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-[#A6823D] uppercase tracking-wider">
                    Latest 250 Events
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-[#FAF7F2] border border-[#E6DEC8] p-4">
                    <p className="text-xs text-[#78716C]">Total WhatsApp Clicks</p>
                    <p className="font-serif text-2xl font-semibold text-[#0E0E0E] mt-1 tabular-nums">
                      {engagementStats.totalClicks}
                    </p>
                  </div>
                  <div className="bg-[#FAF7F2] border border-[#E6DEC8] p-4">
                    <p className="text-xs text-[#78716C]">From Catalog Pages</p>
                    <p className="font-serif text-2xl font-semibold text-[#0E0E0E] mt-1 tabular-nums">
                      {engagementStats.catalogClicks}
                    </p>
                  </div>
                  <div className="bg-[#FAF7F2] border border-[#E6DEC8] p-4">
                    <p className="text-xs text-[#78716C]">After 30s Pulse Cue</p>
                    <p className="font-serif text-2xl font-semibold text-[#A6823D] mt-1 tabular-nums">
                      {engagementStats.pulseClicks}
                    </p>
                  </div>
                  <div className="bg-[#FAF7F2] border border-[#E6DEC8] p-4">
                    <p className="text-xs text-[#78716C]">Last Clicked Route</p>
                    <p className="text-sm font-medium text-[#0E0E0E] mt-2 truncate">
                      {engagementStats.latestPath}
                    </p>
                  </div>
                </div>
              </div>

              {/* Recent Products */}
              <div className="bg-white border border-[#E6DEC8]">
                <div className="px-6 py-4 border-b border-[#E6DEC8] flex items-center justify-between">
                  <h2 className="font-serif text-xl font-semibold">Recent Products</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setProductCatFilter('all');
                      setSection('products');
                    }}
                    className="text-xs font-medium text-[#A6823D] hover:text-[#0E0E0E] cursor-pointer"
                  >
                    View All Products
                  </button>
                </div>
                {recentProducts.length === 0 ? (
                  <p className="p-6 text-sm text-[#78716C]">No products saved in Firestore yet.</p>
                ) : (
                  <div className="divide-y divide-[#F3EDE2]">
                    {recentProducts.map((p) => {
                      const catName =
                        effectiveCategories.find((c) => c.id === p.categoryId)?.name ||
                        p.categoryId;
                      const effective = getEffectiveProductPrice(p);
                      const isOut = !p.isAvailable || p.stock === 0;
                      return (
                        <div
                          key={p.id}
                          className="px-6 py-3.5 flex items-center justify-between gap-4 text-sm"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 bg-[#F3EDE2] shrink-0 overflow-hidden">
                              <SafeImage
                                src={p.imageUrl}
                                alt={p.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium truncate">{p.name}</p>
                              <p className="text-xs text-[#78716C] truncate">
                                <strong className="text-[#0E0E0E] uppercase">
                                  {p.brand || 'POONCH COLLECTIONS'}
                                </strong>{' '}
                                · {catName}
                                {p.subcategory ? ` (${p.subcategory})` : ''} ·{' '}
                                <span className={isOut ? 'text-red-700 font-medium' : ''}>
                                  {p.stock === 0
                                    ? 'Out of Stock'
                                    : p.isAvailable
                                      ? 'Active'
                                      : 'Inactive'}
                                </span>
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4 shrink-0 tabular-nums">
                            <span className="font-semibold">{formatPKR(effective)}</span>
                            <button
                              type="button"
                              onClick={() => openEditProductModal(p)}
                              className="text-xs underline text-[#57534E] hover:text-[#0E0E0E] cursor-pointer"
                            >
                              Edit
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recent Administrative Activities */}
              <div className="bg-white border border-[#E6DEC8]">
                <div className="px-6 py-4 border-b border-[#E6DEC8] flex items-center justify-between">
                  <h2 className="font-serif text-xl font-semibold">Recent Administrative Activities</h2>
                  <button
                    type="button"
                    onClick={() => setSection('audit')}
                    className="text-xs font-medium text-[#A6823D] hover:text-[#0E0E0E] cursor-pointer"
                  >
                    View All Logs ({auditLogs.length})
                  </button>
                </div>
                {auditLogs.length === 0 ? (
                  <p className="p-6 text-sm text-[#78716C]">
                    No recent activity logs yet. Owner updates to products, categories, banners, pages, or homepage publishing appear here automatically.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F3EDE2]">
                    {auditLogs.slice(0, 6).map((entry) => (
                      <div
                        key={entry.id}
                        className="px-6 py-3 flex items-center justify-between gap-4 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="px-2 py-0.5 bg-[#0E0E0E] text-[#FAF7F2] uppercase text-[10px] font-semibold shrink-0">
                            {entry.entityType}
                          </span>
                          <span className="font-medium text-[#0E0E0E] truncate">
                            {entry.summary}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#78716C] shrink-0">
                          {entry.actorEmail}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. PRODUCTS */}
          {section === 'products' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-serif text-3xl font-semibold">Product Management</h1>
                  <p className="text-sm text-[#57534E]">
                    Add unlimited products to Perfumes, Jewellery, and Makeup &amp; Cosmetics with mobile gallery/camera image upload, brand, stock, and subcategories.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsImageManagerOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#0E0E0E] bg-white text-[#0E0E0E] text-xs font-semibold hover:bg-[#FAF7F2] cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4 text-[#A6823D]" />
                    Manage Images
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddProductModal(productCatFilter)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add New Product
                  </button>
                </div>
              </div>

              {/* Category Tabs */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setProductCatFilter('all')}
                  className={`px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                    productCatFilter === 'all'
                      ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                      : 'bg-white text-[#57534E] border-[#D6CFC2] hover:border-[#0E0E0E]'
                  }`}
                >
                  All Categories ({products.length})
                </button>
                {effectiveCategories.map((cat) => {
                  const count = products.filter((p) => p.categoryId === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setProductCatFilter(cat.id)}
                      className={`px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                        productCatFilter === cat.id
                          ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                          : 'bg-white text-[#57534E] border-[#D6CFC2] hover:border-[#0E0E0E]'
                      }`}
                    >
                      {cat.name} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Filters & Sort Bar */}
              <div className="bg-white border border-[#E6DEC8] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search by product name, brand, SKU..."
                    className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
                  />
                </div>
                <select
                  value={productCatFilter}
                  onChange={(e) => setProductCatFilter(e.target.value)}
                  className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                >
                  <option value="all">All Categories</option>
                  {effectiveCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={productAvailFilter}
                  onChange={(e) =>
                    setProductAvailFilter(
                      e.target.value as 'all' | 'available' | 'unavailable' | 'out_of_stock'
                    )
                  }
                  className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                >
                  <option value="all">All Statuses</option>
                  <option value="available">Active &amp; In Stock</option>
                  <option value="unavailable">Inactive Only</option>
                  <option value="out_of_stock">Out of Stock (Stock = 0)</option>
                </select>
                <select
                  value={productSort}
                  onChange={(e) =>
                    setProductSort(
                      e.target.value as 'order' | 'price-asc' | 'price-desc' | 'name'
                    )
                  }
                  className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                >
                  <option value="order">Sort: Display Order</option>
                  <option value="price-asc">Sort: Price Low to High</option>
                  <option value="price-desc">Sort: Price High to Low</option>
                  <option value="name">Sort: Name A–Z</option>
                </select>
              </div>

              {/* Product Table */}
              <div className="bg-white border border-[#E6DEC8] overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FAF7F2] border-b border-[#E6DEC8] text-xs text-[#57534E]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Image</th>
                      <th className="py-3 px-4 font-medium">Product &amp; Brand</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium">Selling Price</th>
                      <th className="py-3 px-4 font-medium">Original / Offer</th>
                      <th className="py-3 px-4 font-medium">Stock &amp; Status</th>
                      <th className="py-3 px-4 font-medium">Featured</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EDE2]">
                    {paginatedProducts.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-sm text-[#78716C]">
                          No products match your filter criteria.
                        </td>
                      </tr>
                    ) : (
                      paginatedProducts.map((p) => {
                        const catName =
                          effectiveCategories.find((c) => c.id === p.categoryId)?.name ||
                          p.categoryId;
                        const effectivePrice = getEffectiveProductPrice(p);
                        const hasOriginal =
                          p.discountPrice !== null && p.discountPrice < p.price;
                        const offerStatus = getOfferStatus(p);
                        return (
                          <tr key={p.id} className="hover:bg-[#FAF7F2]/60">
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => setIsImageManagerOpen(true)}
                                title="Click to manage images"
                                className="w-12 h-12 bg-[#F3EDE2] overflow-hidden shrink-0 block cursor-pointer"
                              >
                                <SafeImage
                                  src={p.imageUrl}
                                  alt={p.name}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#0E0E0E] max-w-[220px] truncate">
                                {p.name}
                              </p>
                              <p className="text-[11px] font-bold uppercase text-[#0E0E0E] truncate">
                                BRAND: {p.brand || 'POONCH COLLECTIONS'}
                              </p>
                              <p className="text-[11px] text-[#78716C] tabular-nums">
                                {p.sku ? `SKU: ${p.sku} · ` : ''}Order #{p.sortOrder ?? 0}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-xs text-[#57534E]">
                              <p className="font-medium text-[#0E0E0E]">{catName}</p>
                              {p.subcategory && (
                                <p className="text-[11px] text-[#78716C]">{p.subcategory}</p>
                              )}
                            </td>
                            <td className="py-3 px-4 tabular-nums font-semibold text-[#0E0E0E]">
                              {formatPKR(effectivePrice)}
                            </td>
                            <td className="py-3 px-4 tabular-nums">
                              {hasOriginal ? (
                                <div>
                                  <span className="text-xs text-[#78716C] line-through">
                                    {formatPKR(p.price)}
                                  </span>
                                  <span className="block text-[11px] text-[#A6823D] capitalize">
                                    {offerStatus}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-xs text-[#78716C]">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-col items-start gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleProductFlag(p, 'isAvailable', !p.isAvailable)
                                  }
                                  className={`px-2.5 py-0.5 text-[11px] font-medium border cursor-pointer ${
                                    p.isAvailable
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                      : 'bg-stone-100 border-stone-300 text-stone-700'
                                  }`}
                                >
                                  {p.isAvailable ? 'Active' : 'Inactive'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleOutOfStock(p)}
                                  className={`px-2 py-0.5 text-[11px] font-medium border cursor-pointer ${
                                    p.stock === 0
                                      ? 'bg-red-50 border-red-200 text-red-700'
                                      : 'bg-white border-[#E6DEC8] text-[#57534E] hover:border-[#0E0E0E]'
                                  }`}
                                >
                                  {p.stock === 0
                                    ? 'Out of Stock'
                                    : typeof p.stock === 'number'
                                      ? `Stock: ${p.stock}`
                                      : 'Mark Out of Stock'}
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleProductFlag(p, 'isFeatured', !p.isFeatured)
                                }
                                className={`px-2.5 py-1 text-xs font-medium border cursor-pointer ${
                                  p.isFeatured
                                    ? 'bg-[#FAF7F2] border-[#C5A059] text-[#A6823D]'
                                    : 'bg-white border-[#E6DEC8] text-[#78716C]'
                                }`}
                              >
                                {p.isFeatured ? 'Yes (Featured)' : 'No'}
                              </button>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditProductModal(p)}
                                  aria-label={`Edit ${p.name}`}
                                  className="p-2 text-[#57534E] hover:text-[#0E0E0E] cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteProductTarget(p)}
                                  aria-label={`Delete ${p.name}`}
                                  className="p-2 text-[#57534E] hover:text-red-700 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between text-xs text-[#57534E] tabular-nums">
                <span>
                  Showing {filteredProducts.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredProducts.length)} of{' '}
                  {filteredProducts.length} products
                </span>
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setProductPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-[#D6CFC2] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Prev
                  </button>
                  <span>
                    Page {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setProductPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-[#D6CFC2] disabled:opacity-40 cursor-pointer"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. CATEGORIES & SUBCATEGORIES */}
          {section === 'categories' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-serif text-3xl font-semibold">
                    Category &amp; Subcategory Management
                  </h1>
                  <p className="text-sm text-[#57534E]">
                    Manage PERFUMES, JEWELLERY, MAKEUP &amp; COSMETICS, and create, rename, or organize subcategories for each collection.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openCategoryModal()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Category
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {effectiveCategories.map((cat) => {
                  const assignedCount = products.filter(
                    (p) => p.categoryId === cat.id
                  ).length;
                  const subs = getCategorySubcategories(cat);
                  return (
                    <div key={cat.id} className="bg-white border border-[#E6DEC8] flex flex-col">
                      <div className="aspect-[4/3] bg-[#F3EDE2] overflow-hidden">
                        <SafeImage
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-7 h-7 bg-[#FAF7F2] border border-[#E6DEC8] flex items-center justify-center text-[#A6823D] shrink-0">
                                <CategoryIcon name={cat.iconName} className="w-4 h-4" />
                              </span>
                              <h3 className="font-serif text-2xl font-semibold truncate">
                                {cat.name}
                              </h3>
                            </div>
                            <span className="text-xs text-[#78716C] tabular-nums shrink-0">
                              Order #{cat.sortOrder}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#78716C] mt-1 tabular-nums">
                            {assignedCount} {assignedCount === 1 ? 'product' : 'products'} ·{' '}
                            {subs.length} subcategories ·{' '}
                            {cat.isActive ? 'Active' : 'Inactive (hidden)'}
                            {cat.isFeatured !== false ? ' · Featured' : ''}
                          </p>
                          <p className="text-xs text-[#57534E] mt-2.5 line-clamp-3">
                            {cat.description}
                          </p>
                        </div>

                        <div className="mt-5 pt-4 border-t border-[#F3EDE2] flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              categoryService
                                .save(
                                  cat.id,
                                  {
                                    name: cat.name,
                                    description: cat.description,
                                    imageUrl: cat.imageUrl,
                                    bannerUrl: cat.bannerUrl || cat.imageUrl,
                                    iconName: cat.iconName || 'Sparkles',
                                    isFeatured: cat.isFeatured !== false,
                                    isActive: !cat.isActive,
                                    sortOrder: cat.sortOrder,
                                    subcategories: subs,
                                  },
                                  false
                                )
                                .catch((err) =>
                                  notify(
                                    'err',
                                    err instanceof Error ? err.message : 'Update failed.'
                                  )
                                )
                            }
                            className="text-xs font-medium underline text-[#57534E] hover:text-[#0E0E0E] cursor-pointer"
                          >
                            {cat.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openCategoryModal(cat)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#0E0E0E] text-xs font-medium hover:bg-[#FAF7F2] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteCategoryTarget(cat)}
                              aria-label={`Delete ${cat.name}`}
                              className="p-1.5 border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Dynamic Subcategory Manager */}
              <div className="bg-white border border-[#E6DEC8] p-6 space-y-6">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
                    Subcategory Manager
                  </h2>
                  <p className="text-xs text-[#57534E] mt-1">
                    Create, rename, or remove subcategories for Perfumes, Jewellery, and Makeup &amp; Cosmetics. Changes sync immediately to storefront filters and the Add Product form.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {effectiveCategories.map((cat) => {
                    const subs = getCategorySubcategories(cat);
                    const draft = newSubcategoryDrafts[cat.id] || '';
                    return (
                      <div
                        key={cat.id}
                        className="bg-[#FAF7F2] border border-[#E6DEC8] p-4 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E6DEC8]">
                            <h3 className="font-serif text-lg font-semibold text-[#0E0E0E]">
                              {cat.name}
                            </h3>
                            {DEFAULT_CATEGORY_SUBCATEGORIES[cat.id] && (
                              <button
                                type="button"
                                onClick={() =>
                                  persistCategorySubcategories(
                                    cat,
                                    DEFAULT_CATEGORY_SUBCATEGORIES[cat.id]
                                  )
                                    .then(() =>
                                      notify('ok', `Restored default subcategories for ${cat.name}.`)
                                    )
                                    .catch((err) =>
                                      notify(
                                        'err',
                                        err instanceof Error ? err.message : 'Restore failed.'
                                      )
                                    )
                                }
                                className="text-[11px] underline text-[#78716C] hover:text-[#0E0E0E] cursor-pointer"
                              >
                                Reset Defaults
                              </button>
                            )}
                          </div>

                          <ul className="mt-3 space-y-1.5">
                            {subs.length === 0 ? (
                              <li className="text-xs text-[#78716C] py-2">
                                No subcategories added yet.
                              </li>
                            ) : (
                              subs.map((sub, idx) => {
                                const isEditingThis =
                                  renamingSubcat?.categoryId === cat.id &&
                                  renamingSubcat.index === idx;
                                return (
                                  <li
                                    key={`${cat.id}-${sub}`}
                                    className="bg-white border border-[#E6DEC8] px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs"
                                  >
                                    {isEditingThis ? (
                                      <input
                                        type="text"
                                        autoFocus
                                        value={renamingSubcat.value}
                                        onChange={(e) =>
                                          setRenamingSubcat({
                                            categoryId: cat.id,
                                            index: idx,
                                            value: e.target.value,
                                          })
                                        }
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            void handleCommitRenameSubcategory(cat);
                                          }
                                          if (e.key === 'Escape') {
                                            setRenamingSubcat(null);
                                          }
                                        }}
                                        onBlur={() => void handleCommitRenameSubcategory(cat)}
                                        className="flex-1 px-2 py-0.5 border border-[#0E0E0E] text-xs focus:outline-none"
                                      />
                                    ) : (
                                      <span className="font-medium text-[#0E0E0E] truncate">
                                        {sub}
                                      </span>
                                    )}
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setRenamingSubcat({
                                            categoryId: cat.id,
                                            index: idx,
                                            value: sub,
                                          })
                                        }
                                        title={`Rename ${sub}`}
                                        className="p-1 text-[#78716C] hover:text-[#0E0E0E] cursor-pointer"
                                      >
                                        <Edit3 className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleRemoveSubcategoryFromCategory(cat, sub)
                                        }
                                        title={`Remove ${sub}`}
                                        className="p-1 text-[#78716C] hover:text-red-700 cursor-pointer"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </li>
                                );
                              })
                            )}
                          </ul>
                        </div>

                        <div className="flex gap-2 pt-2 border-t border-[#E6DEC8]">
                          <input
                            type="text"
                            value={draft}
                            onChange={(e) =>
                              setNewSubcategoryDrafts((prev) => ({
                                ...prev,
                                [cat.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleAddSubcategoryToCategory(cat);
                              }
                            }}
                            placeholder="New subcategory..."
                            className="flex-1 min-w-0 px-2.5 py-2 bg-white border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
                          />
                          <button
                            type="button"
                            onClick={() => void handleAddSubcategoryToCategory(cat)}
                            className="px-3 py-2 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] cursor-pointer whitespace-nowrap"
                          >
                            + Add
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 3B. ORDERS & INVOICES */}
          {section === 'orders' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-serif text-3xl font-semibold">Orders &amp; Invoices</h1>
                  <p className="text-sm text-[#57534E]">
                    View customer orders, inspect or download A4 PDF invoices, share invoice links on WhatsApp, and update live parcel tracking.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openOrderModal()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create Order &amp; Invoice
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E6DEC8] p-4">
                  <p className="text-xs text-[#78716C]">Total Orders</p>
                  <p className="font-serif text-2xl font-semibold mt-1 tabular-nums">
                    {orders.length}
                  </p>
                </div>
                <div className="bg-white border border-[#E6DEC8] p-4">
                  <p className="text-xs text-[#78716C]">Pending / Confirmed</p>
                  <p className="font-serif text-2xl font-semibold text-[#A6823D] mt-1 tabular-nums">
                    {orders.filter((o) => ['pending', 'confirmed', 'packed'].includes(o.orderStatus)).length}
                  </p>
                </div>
                <div className="bg-white border border-[#E6DEC8] p-4">
                  <p className="text-xs text-[#78716C]">Dispatched / Delivered</p>
                  <p className="font-serif text-2xl font-semibold text-emerald-800 mt-1 tabular-nums">
                    {orders.filter((o) => ['dispatched', 'delivered'].includes(o.orderStatus)).length}
                  </p>
                </div>
                <div className="bg-white border border-[#E6DEC8] p-4">
                  <p className="text-xs text-[#78716C]">Order Volume</p>
                  <p className="font-serif text-2xl font-semibold mt-1 tabular-nums">
                    {formatPKR(
                      orders
                        .filter((o) => o.orderStatus !== 'cancelled')
                        .reduce((sum, o) => sum + o.grandTotal, 0)
                    )}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E6DEC8] p-4">
                <div className="relative max-w-md">
                  <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search Order ID, Invoice #, customer name, phone, city, or product..."
                    className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                  />
                </div>
              </div>

              <div className="bg-white border border-[#E6DEC8] overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FAF7F2] border-b border-[#E6DEC8] text-xs text-[#57534E]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Order / Invoice</th>
                      <th className="py-3 px-4 font-medium">Customer</th>
                      <th className="py-3 px-4 font-medium">Products</th>
                      <th className="py-3 px-4 font-medium">Totals &amp; Payment</th>
                      <th className="py-3 px-4 font-medium">Status &amp; Tracking</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EDE2]">
                    {orders
                      .filter((o) => {
                        const q = orderSearch.trim().toLowerCase();
                        if (!q) return true;
                        const itemsText = o.products.map((p) => p.name).join(' ').toLowerCase();
                        return (
                          o.orderId.toLowerCase().includes(q) ||
                          o.invoiceNumber.toLowerCase().includes(q) ||
                          o.customerDetails.customerName.toLowerCase().includes(q) ||
                          o.customerDetails.customerPhone.toLowerCase().includes(q) ||
                          o.customerDetails.deliveryAddress.toLowerCase().includes(q) ||
                          o.customerDetails.city.toLowerCase().includes(q) ||
                          o.courierName.toLowerCase().includes(q) ||
                          itemsText.includes(q)
                        );
                      })
                      .map((o) => {
                        const waShareHref = getCustomerWhatsAppShareUrl(o);
                        return (
                          <tr key={o.orderId} className="align-top">
                            <td className="py-3.5 px-4 tabular-nums">
                              <p className="font-semibold text-[#0E0E0E]">{o.orderId}</p>
                              <p className="text-[11px] text-[#A6823D] font-medium">
                                {o.invoiceNumber}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-xs max-w-[230px]">
                              <p className="font-semibold text-[#0E0E0E]">
                                {o.customerDetails.customerName}
                              </p>
                              <p className="text-[#57534E] font-mono tabular-nums mt-0.5">
                                {o.customerDetails.customerPhone}
                              </p>
                              <p className="text-[11px] text-[#57534E] line-clamp-2 mt-0.5 leading-snug">
                                {o.customerDetails.deliveryAddress}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 max-w-[210px] text-xs">
                              <p className="font-medium text-[#0E0E0E] line-clamp-2">
                                {o.products.map((p) => `${p.name} × ${p.quantity}`).join(', ')}
                              </p>
                              <p className="text-[11px] text-[#78716C] tabular-nums mt-0.5">
                                {o.totalQuantity} item{o.totalQuantity === 1 ? '' : 's'}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-xs tabular-nums">
                              <p className="font-semibold text-[#0E0E0E]">
                                {formatPKR(o.grandTotal)}
                              </p>
                              <p className="text-[11px] text-[#78716C] mt-0.5">
                                {o.paymentMethod}
                              </p>
                              <select
                                aria-label={`Payment status for ${o.orderId}`}
                                value={o.paymentStatus}
                                onChange={(e) =>
                                  handleQuickOrderStatusChange(
                                    o,
                                    o.orderStatus,
                                    e.target.value as PaymentStatus
                                  )
                                }
                                className={`mt-1 px-2 py-0.5 border text-[10px] font-semibold uppercase cursor-pointer ${
                                  o.paymentStatus === 'paid'
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                    : o.paymentStatus === 'refunded'
                                      ? 'bg-stone-100 border-stone-300 text-stone-700'
                                      : 'bg-amber-50 border-amber-200 text-amber-800'
                                }`}
                              >
                                <option value="unpaid">Unpaid</option>
                                <option value="paid">Paid</option>
                                <option value="cod_due">COD Due</option>
                                <option value="pending">Pending</option>
                                <option value="refunded">Refunded</option>
                              </select>
                            </td>
                            <td className="py-3.5 px-4 text-xs">
                              <select
                                aria-label={`Order status for ${o.orderId}`}
                                value={o.orderStatus}
                                onChange={(e) =>
                                  handleQuickOrderStatusChange(
                                    o,
                                    e.target.value as OrderStatus,
                                    o.paymentStatus
                                  )
                                }
                                className="px-2 py-0.5 bg-[#FAF7F2] border border-[#E6DEC8] text-[#A6823D] font-semibold uppercase text-[10px] cursor-pointer"
                              >
                                <option value="pending">Pending WhatsApp Confirmation</option>
                                <option value="confirmed">Confirmed</option>
                                <option value="packed">Packed</option>
                                <option value="dispatched">Dispatched</option>
                                <option value="delivered">Delivered</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                              {o.courierName && (
                                <p className="text-[11px] text-[#57534E] mt-1">
                                  {o.courierName}
                                  {o.trackingNumber ? ` · ${o.trackingNumber}` : ''}
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInvoicePreviewMode('invoice');
                                    setViewingInvoiceOrder(o);
                                  }}
                                  title="View Invoice & Courier Slip"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#0E0E0E] text-white text-[11px] font-medium hover:bg-[#C5A059] hover:text-[#0E0E0E] cursor-pointer"
                                >
                                  <FileText className="w-3 h-3" />
                                  Invoice
                                </button>
                                <button
                                  type="button"
                                  disabled={downloadingOrderId === o.orderId}
                                  onClick={() => handleDownloadOrderPdf(o)}
                                  title="Download A4 PDF Invoice"
                                  className="p-1.5 border border-[#D6CFC2] hover:border-[#0E0E0E] cursor-pointer disabled:opacity-50"
                                  aria-label={`Download PDF for ${o.orderId}`}
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePrintOrderLayout(o, 'invoice')}
                                  title="Print A4 Invoice"
                                  className="p-1.5 border border-[#D6CFC2] hover:border-[#0E0E0E] cursor-pointer"
                                  aria-label={`Print A4 invoice for ${o.orderId}`}
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePrintOrderLayout(o, 'label')}
                                  title="Print PostEx / Daraz Courier Slip"
                                  className="p-1.5 border border-[#0E0E0E] text-[#0E0E0E] hover:bg-[#0E0E0E] hover:text-white cursor-pointer"
                                  aria-label={`Print PostEx / Daraz slip for ${o.orderId}`}
                                >
                                  <PackageCheck className="w-3.5 h-3.5" />
                                </button>
                                <a
                                  href={waShareHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Share Invoice on WhatsApp"
                                  className="p-1.5 border border-[#C5A059] text-[#A6823D] hover:bg-[#FAF7F2]"
                                  aria-label={`Share ${o.orderId} on WhatsApp`}
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => setViewingCustomerOrder(o)}
                                  title="View Customer Details"
                                  className="p-1.5 border border-[#D6CFC2] hover:border-[#0E0E0E] cursor-pointer"
                                  aria-label={`Customer details for ${o.orderId}`}
                                >
                                  <User className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={regeneratingOrderId === o.orderId}
                                  onClick={() => handleRegenerateInvoice(o)}
                                  title="Re-generate Invoice PDF"
                                  className="p-1.5 border border-[#D6CFC2] hover:border-[#0E0E0E] cursor-pointer disabled:opacity-50"
                                  aria-label={`Re-generate invoice for ${o.orderId}`}
                                >
                                  <RefreshCw
                                    className={`w-3.5 h-3.5 ${
                                      regeneratingOrderId === o.orderId ? 'animate-spin' : ''
                                    }`}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openOrderModal(o)}
                                  title="Update Status & Totals"
                                  className="p-1.5 border border-[#D6CFC2] hover:border-[#0E0E0E] cursor-pointer"
                                  aria-label={`Edit ${o.orderId}`}
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteOrderTarget(o)}
                                  title="Delete Order"
                                  className="p-1.5 border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                                  aria-label={`Delete ${o.orderId}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    {orders.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-10 px-4 text-center text-xs text-[#78716C]">
                          No orders recorded yet. Customer WhatsApp orders automatically appear here with full A4 invoices, or you can create one manually above.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. DISCOUNTS & OFFERS */}
          {section === 'offers' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-serif text-3xl font-semibold">Discounts &amp; Offers</h1>
                <p className="text-sm text-[#57534E]">
                  Configure sale prices, offer labels, and start/end dates. Expired or disabled offers are automatically hidden from the storefront.
                </p>
              </div>

              <div className="bg-white border border-[#E6DEC8] overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FAF7F2] border-b border-[#E6DEC8] text-xs text-[#57534E]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Product</th>
                      <th className="py-3 px-4 font-medium">Regular</th>
                      <th className="py-3 px-4 font-medium">Sale Price</th>
                      <th className="py-3 px-4 font-medium">Discount %</th>
                      <th className="py-3 px-4 font-medium">Window</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EDE2]">
                    {products.map((p) => {
                      const pct = getDiscountPercentage(p.price, p.discountPrice);
                      const status = getOfferStatus(p);
                      return (
                        <tr key={p.id}>
                          <td className="py-3 px-4">
                            <p className="font-medium">{p.name}</p>
                            {p.offerLabel && (
                              <p className="text-xs text-[#A6823D]">{p.offerLabel}</p>
                            )}
                          </td>
                          <td className="py-3 px-4 tabular-nums">{formatPKR(p.price)}</td>
                          <td className="py-3 px-4 tabular-nums font-semibold">
                            {p.discountPrice !== null && p.discountPrice < p.price
                              ? formatPKR(p.discountPrice)
                              : '—'}
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            {pct > 0 ? `−${pct}%` : '—'}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#57534E] tabular-nums">
                            {p.offerStartDate || p.offerEndDate
                              ? `${p.offerStartDate || 'Now'} → ${p.offerEndDate || 'Open'}`
                              : 'Always when enabled'}
                          </td>
                          <td className="py-3 px-4 text-xs capitalize">
                            {status === 'active' ? (
                              <span className="text-emerald-800 font-medium">Active</span>
                            ) : status === 'expired' ? (
                              <span className="text-red-700 font-medium">Expired</span>
                            ) : status === 'scheduled' ? (
                              <span className="text-amber-800 font-medium">Scheduled</span>
                            ) : status === 'disabled' ? (
                              <span className="text-stone-500">Disabled</span>
                            ) : (
                              <span className="text-[#78716C]">Regular Price</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              {p.discountPrice !== null && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleProductFlag(
                                      p,
                                      'offerEnabled',
                                      p.offerEnabled === false
                                    )
                                  }
                                  className="px-2.5 py-1 border border-[#D6CFC2] text-xs cursor-pointer"
                                >
                                  {p.offerEnabled === false ? 'Enable' : 'Disable'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditProductModal(p)}
                                className="px-3 py-1 border border-[#0E0E0E] text-xs font-medium cursor-pointer"
                              >
                                Edit Offer
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 5. FEATURED PRODUCTS */}
          {section === 'featured' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-serif text-3xl font-semibold">
                  Featured, New Arrivals &amp; Best Sellers
                </h1>
                <p className="text-sm text-[#57534E]">
                  Curate which items appear in each Homepage Signature Creations tab.
                </p>
              </div>

              <div className="bg-white border border-[#E6DEC8] divide-y divide-[#F3EDE2]">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-[#F3EDE2] overflow-hidden shrink-0">
                        <SafeImage
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{p.name}</p>
                        <p className="text-xs text-[#78716C] tabular-nums">
                          {formatPKR(p.price)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleProductFlag(p, 'isFeatured', !p.isFeatured)
                        }
                        className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                          p.isFeatured
                            ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                            : 'bg-white text-[#57534E] border-[#D6CFC2]'
                        }`}
                      >
                        {p.isFeatured ? 'Featured: On' : 'Featured: Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleProductFlag(p, 'isNewArrival', !p.isNewArrival)
                        }
                        className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                          p.isNewArrival
                            ? 'bg-[#C5A059] text-[#0E0E0E] border-[#C5A059]'
                            : 'bg-white text-[#57534E] border-[#D6CFC2]'
                        }`}
                      >
                        {p.isNewArrival ? 'New Arrival: On' : 'New Arrival: Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleProductFlag(p, 'isBestSeller', !p.isBestSeller)
                        }
                        className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                          p.isBestSeller
                            ? 'bg-[#F3EDE2] text-[#0E0E0E] border-[#C5A059]'
                            : 'bg-white text-[#57534E] border-[#D6CFC2]'
                        }`}
                      >
                        {p.isBestSeller ? 'Best Seller: On' : 'Best Seller: Off'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. DYNAMIC HOMEPAGE BUILDER & BANNERS */}
          {section === 'homepage' && (
            <AdminHomepageBuilderPanel
              draftConfig={draftHomepageConfig}
              publishedConfig={publishedHomepageConfig}
              history={homepageHistory}
              banners={banners}
              categories={effectiveCategories}
              products={products}
              settings={publicSettings}
              mediaItems={mediaItems}
              initialSubTab={builderSubTab}
            />
          )}

          {/* 7. WHATSAPP SETTINGS */}
          {section === 'whatsapp' && (
            <form onSubmit={handleSavePublicSettings} className="space-y-6 max-w-3xl">
              <div>
                <h1 className="font-serif text-3xl font-semibold">WhatsApp Business Settings</h1>
                <p className="text-sm text-[#57534E]">
                  Configure your live WhatsApp Business number and message templates. All customer WhatsApp buttons read this configuration dynamically from Firestore.
                </p>
              </div>

              <div className="bg-white border border-[#E6DEC8] p-6 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Country Code
                    </label>
                    <input
                      type="text"
                      value={publicSettings.whatsappCountryCode}
                      onChange={(e) =>
                        setPublicSettings((s) => ({
                          ...s,
                          whatsappCountryCode: cleanWhatsAppInput(e.target.value),
                        }))
                      }
                      placeholder="92"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium mb-1">
                      WhatsApp Business Number (e.g. 03466726207 or 923466726207)
                    </label>
                    <input
                      type="text"
                      value={publicSettings.whatsappNumber}
                      onChange={(e) =>
                        setPublicSettings((s) => ({
                          ...s,
                          whatsappNumber: cleanWhatsAppInput(e.target.value),
                        }))
                      }
                      placeholder="03466726207 or 923466726207"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                    />
                    <p className="text-[11px] text-[#78716C] mt-1 tabular-nums">
                      Local numbers like 03466726207 automatically normalize to {normalizeBusinessWhatsAppNumber(publicSettings.whatsappNumber || '03466726207', publicSettings.whatsappCountryCode)} for wa.me ordering links.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Welcome Message</label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={publicSettings.welcomeMessage}
                    onChange={(e) =>
                      setPublicSettings((s) => ({ ...s, welcomeMessage: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    Order Message Template Header
                  </label>
                  <input
                    type="text"
                    maxLength={800}
                    value={publicSettings.orderMessageTemplate}
                    onChange={(e) =>
                      setPublicSettings((s) => ({
                        ...s,
                        orderMessageTemplate: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    Custom Request Message Template Header
                  </label>
                  <input
                    type="text"
                    maxLength={800}
                    value={publicSettings.customRequestTemplate}
                    onChange={(e) =>
                      setPublicSettings((s) => ({
                        ...s,
                        customRequestTemplate: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>

                {previewWaUrl && (
                  <div className="p-3.5 bg-[#FAF7F2] border border-[#E6DEC8] text-xs space-y-1">
                    <p className="font-semibold text-[#0E0E0E]">Configured Click-to-Chat URL:</p>
                    <a
                      href={previewWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#A6823D] underline break-all"
                    >
                      {previewWaUrl}
                    </a>
                  </div>
                )}

                <div className="p-4 bg-[#FAF7F2] border border-[#E6DEC8] space-y-2">
                  <p className="text-xs font-semibold text-[#0E0E0E]">
                    Live Sample WhatsApp Order Message Preview
                  </p>
                  <pre className="text-[11px] text-[#44403C] whitespace-pre-wrap font-sans bg-white p-3 border border-[#E6DEC8]">
                    {sampleOrderPreview}
                  </pre>
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-6 py-3 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] cursor-pointer"
                >
                  {savingSettings ? 'Saving...' : 'Save WhatsApp Settings'}
                </button>
              </div>
            </form>
          )}

          {/* 8. STORE SETTINGS */}
          {section === 'store' && (
            <form onSubmit={handleSavePublicSettings} className="space-y-6 max-w-4xl">
              <div>
                <h1 className="font-serif text-3xl font-semibold">Store Settings</h1>
                <p className="text-sm text-[#57534E]">
                  Edit your store identity, logo/favicon URLs, About Us narrative, and social links with live preview.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white border border-[#E6DEC8] p-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Brand Name</label>
                      <input
                        type="text"
                        required
                        value={publicSettings.brandName}
                        onChange={(e) =>
                          setPublicSettings((s) => ({ ...s, brandName: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Tagline</label>
                      <input
                        type="text"
                        value={publicSettings.tagline}
                        onChange={(e) =>
                          setPublicSettings((s) => ({ ...s, tagline: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Logo URL</label>
                      <input
                        type="text"
                        value={publicSettings.logoUrl}
                        onChange={(e) =>
                          setPublicSettings((s) => ({ ...s, logoUrl: e.target.value }))
                        }
                        placeholder="https://... or /src/assets/..."
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Favicon URL</label>
                      <input
                        type="text"
                        value={publicSettings.faviconUrl}
                        onChange={(e) =>
                          setPublicSettings((s) => ({ ...s, faviconUrl: e.target.value }))
                        }
                        placeholder="https://..."
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">About Us Text</label>
                    <textarea
                      rows={4}
                      value={publicSettings.businessDescription}
                      onChange={(e) =>
                        setPublicSettings((s) => ({
                          ...s,
                          businessDescription: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Contact Number</label>
                      <input
                        type="text"
                        value={publicSettings.contactNumber}
                        onChange={(e) =>
                          setPublicSettings((s) => ({
                            ...s,
                            contactNumber: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Business Email</label>
                      <input
                        type="email"
                        value={publicSettings.businessEmail}
                        onChange={(e) =>
                          setPublicSettings((s) => ({
                            ...s,
                            businessEmail: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        Business Address
                      </label>
                      <input
                        type="text"
                        value={publicSettings.businessAddress}
                        onChange={(e) =>
                          setPublicSettings((s) => ({
                            ...s,
                            businessAddress: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">
                        WhatsApp Number
                      </label>
                      <input
                        type="text"
                        value={publicSettings.whatsappNumber}
                        onChange={(e) =>
                          setPublicSettings((s) => ({
                            ...s,
                            whatsappNumber: cleanWhatsAppInput(e.target.value),
                          }))
                        }
                        placeholder="03466726207 or 923466726207"
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#F3EDE2]">
                    <div>
                      <label className="block text-xs font-medium mb-1">Facebook URL</label>
                      <input
                        type="url"
                        value={publicSettings.socialLinks?.facebook || ''}
                        onChange={(e) =>
                          setPublicSettings((s) => ({
                            ...s,
                            socialLinks: { ...s.socialLinks, facebook: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Instagram URL</label>
                      <input
                        type="url"
                        value={publicSettings.socialLinks?.instagram || ''}
                        onChange={(e) =>
                          setPublicSettings((s) => ({
                            ...s,
                            socialLinks: { ...s.socialLinks, instagram: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">TikTok URL</label>
                      <input
                        type="url"
                        value={publicSettings.socialLinks?.tiktok || ''}
                        onChange={(e) =>
                          setPublicSettings((s) => ({
                            ...s,
                            socialLinks: { ...s.socialLinks, tiktok: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-6 py-3 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] cursor-pointer"
                  >
                    {savingSettings ? 'Saving...' : 'Save Store Settings'}
                  </button>
                </div>

                {/* Live Brand Preview */}
                <div className="lg:col-span-5 bg-white border border-[#E6DEC8] p-6 space-y-4">
                  <p className="text-xs tracking-[0.18em] uppercase text-[#A6823D] font-medium">
                    Live Storefront Preview
                  </p>
                  <div className="p-4 bg-[#FAF7F2] border border-[#E6DEC8] flex items-center gap-3">
                    {isSafeImageUrl(publicSettings.logoUrl) && (
                      <img
                        src={publicSettings.logoUrl}
                        alt="Logo preview"
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 object-contain bg-white border border-[#E6DEC8]"
                      />
                    )}
                    <div>
                      <p className="font-serif text-xl font-semibold text-[#0E0E0E]">
                        {publicSettings.brandName || 'POONCH COLLECTIONS'}
                      </p>
                      <p className="text-xs text-[#57534E]">{publicSettings.tagline}</p>
                    </div>
                  </div>
                  <div className="text-xs text-[#57534E] space-y-1.5">
                    <p>
                      <strong>Email:</strong> {publicSettings.businessEmail}
                    </p>
                    <p>
                      <strong>Phone:</strong> {publicSettings.contactNumber}
                    </p>
                    <p>
                      <strong>Address:</strong> {publicSettings.businessAddress}
                    </p>
                    <p>
                      <strong>WhatsApp:</strong>{' '}
                      {publicSettings.whatsappNumber || 'Not configured yet'}
                    </p>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* 9. ADMIN SECURITY */}
          {section === 'security' && (
            <div className="space-y-6 max-w-3xl">
              <div>
                <h1 className="font-serif text-3xl font-semibold">Admin Security &amp; Owner Setup</h1>
                <p className="text-sm text-[#57534E]">
                  Manage owner authorization, private admin settings, and Firestore Security Rules UID pinning.
                </p>
              </div>

              <div className="bg-white border border-[#E6DEC8] p-6 space-y-3 text-xs">
                <p className="font-semibold text-sm text-[#0E0E0E]">Authenticated Owner Session</p>
                <p className="text-[#57534E]">
                  Email: <strong className="text-[#0E0E0E]">{user?.email}</strong> · Verified:{' '}
                  {user?.emailVerified ? 'Yes' : 'No'} · Password Linked:{' '}
                  <strong className={hasPasswordLinked ? 'text-emerald-700' : 'text-[#A6823D]'}>
                    {hasPasswordLinked ? 'Yes (Gmail + Password ready)' : 'Not set yet (Google only)'}
                  </strong>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[#57534E]">Firebase Auth UID:</span>
                  <code className="bg-[#FAF7F2] px-2 py-1 border border-[#E6DEC8] text-[#0E0E0E]">
                    {user?.uid}
                  </code>
                  <button
                    type="button"
                    onClick={copyUid}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#D6CFC2] hover:border-[#0E0E0E] cursor-pointer"
                  >
                    {uidCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {uidCopied ? 'Copied UID' : 'Copy UID'}
                  </button>
                </div>
              </div>

              {/* Create / Update Admin Password with Gmail */}
              <form
                onSubmit={handleSaveOwnerPassword}
                className="bg-white border border-[#E6DEC8] p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-serif text-xl font-semibold flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#A6823D]" />
                      {hasPasswordLinked
                        ? 'Update Admin Login Password'
                        : 'Create Admin Password for Gmail Login'}
                    </h2>
                    <p className="text-xs text-[#57534E] mt-1">
                      Link a password to <strong>{user?.email}</strong> so you can sign in to{' '}
                      <code>/admin/login</code> using either Google Sign-In or Email &amp; Password.
                    </p>
                  </div>
                </div>

                {ownerPwdError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800 space-y-1">
                    <p>{ownerPwdError}</p>
                    {ownerPwdError.includes('Email/Password authentication is currently disabled') && (
                      <a
                        href="https://console.firebase.google.com/project/witty-agility-4k4jk/authentication/providers"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block underline font-semibold text-red-950"
                      >
                        Open Firebase Console → Enable Email/Password →
                      </a>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      New Password (min. 8 characters)
                    </label>
                    <div className="relative">
                      <input
                        type={showOwnerPwd ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={ownerNewPassword}
                        onChange={(e) => setOwnerNewPassword(e.target.value)}
                        placeholder="Enter password"
                        className="w-full px-3.5 py-2.5 pr-10 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOwnerPwd((s) => !s)}
                        aria-label={showOwnerPwd ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#0E0E0E] cursor-pointer"
                      >
                        {showOwnerPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Confirm Password</label>
                    <input
                      type={showOwnerPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={ownerConfirmPassword}
                      onChange={(e) => setOwnerConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingOwnerPwd}
                  className="px-5 py-2.5 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingOwnerPwd
                    ? 'Saving Password...'
                    : hasPasswordLinked
                      ? 'Update Login Password'
                      : 'Create Login Password'}
                </button>
              </form>

              <form
                onSubmit={handleSaveAdminSettings}
                className="bg-white border border-[#E6DEC8] p-6 space-y-4"
              >
                <h2 className="font-serif text-xl font-semibold">
                  Private Owner Settings (`adminSettings`)
                </h2>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Internal Operational Notes (Never visible publicly)
                  </label>
                  <textarea
                    rows={3}
                    value={adminSettings.adminNotes}
                    onChange={(e) =>
                      setAdminSettings((s) => ({ ...s, adminNotes: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Firebase App Check reCAPTCHA Site Key (Optional future protection)
                  </label>
                  <input
                    type="text"
                    value={adminSettings.appCheckSiteKey}
                    onChange={(e) =>
                      setAdminSettings((s) => ({ ...s, appCheckSiteKey: e.target.value }))
                    }
                    placeholder="Optional reCAPTCHA v3 site key"
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-[#44403C]">
                  <input
                    type="checkbox"
                    checked={adminSettings.requireConfirmationNotice}
                    onChange={(e) =>
                      setAdminSettings((s) => ({
                        ...s,
                        requireConfirmationNotice: e.target.checked,
                      }))
                    }
                  />
                  Show WhatsApp manual confirmation disclaimer on customer checkout
                </label>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-5 py-2.5 bg-[#0E0E0E] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Private Admin Settings
                </button>
              </form>

              {isBootstrappedAdmin && (
                <div className="bg-white border border-[#E6DEC8] p-6 space-y-4">
                  <h2 className="font-serif text-xl font-semibold">
                    Authorized Admin Records (`adminUsers`)
                  </h2>
                  <div className="divide-y divide-[#F3EDE2] border border-[#E6DEC8]">
                    {adminUsers.map((au) => (
                      <div key={au.uid} className="p-3 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-medium text-[#0E0E0E]">{au.email}</p>
                          <p className="text-[#78716C]">
                            Role: {au.role} · UID: {au.uid}
                          </p>
                        </div>
                        {au.uid !== user?.uid && (
                          <button
                            type="button"
                            onClick={() => handleRemoveAdminUser(au.uid)}
                            className="text-red-700 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={handleAddAdminUser}
                    className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2"
                  >
                    <input
                      type="text"
                      placeholder="Firebase Auth UID"
                      value={newAdminUid}
                      onChange={(e) => setNewAdminUid(e.target.value)}
                      className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                    />
                    <input
                      type="email"
                      placeholder="Admin Email"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                    />
                    <select
                      value={newAdminRole}
                      onChange={(e) => setNewAdminRole(e.target.value as 'admin' | 'owner')}
                      className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                    >
                      <option value="admin">Admin</option>
                      <option value="owner">Owner</option>
                    </select>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-[#0E0E0E] text-white text-xs font-semibold cursor-pointer"
                    >
                      Authorize Admin
                    </button>
                  </form>
                </div>
              )}

              <div className="bg-[#F3EDE2] border border-[#E6DEC8] p-6 text-xs text-[#44403C] space-y-2 leading-relaxed">
                <p className="font-semibold text-[#0E0E0E] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#A6823D]" />
                  Manual Owner UID Bootstrap Checklist (Spark Plan)
                </p>
                <p>
                  1. In Firebase Console → Authentication → Sign-in method, enable <strong>Email/Password</strong> and create your owner account under Users.
                </p>
                <p>
                  2. Copy your owner UID above and replace <code>REPLACE_WITH_REAL_OWNER_UID</code> in <code>firestore.rules</code>, then deploy rules with <code>firebase deploy --only firestore:rules</code>.
                </p>
                <p>
                  3. Product images use static assets or HTTPS URLs (no Base64 binaries in Firestore, and no Cloud Storage required on the free Spark plan).
                </p>
              </div>
            </div>
          )}

          {/* 10. CUSTOMER REVIEWS MODERATION */}
          {section === 'reviews' && (
            <AdminCustomerReviewsPanel
              reviews={customerReviews}
              orders={orders}
              notify={notify}
            />
          )}

          {/* 11. COMPLAINTS & RETURN / EXCHANGE REQUESTS */}
          {section === 'support' && (
            <AdminSupportComplaintsPanel
              complaints={customerComplaints}
              returnRequests={returnRequests}
              brandName={publicSettings.brandName || 'POONCH COLLECTIONS'}
              notify={notify}
            />
          )}

          {/* 12. CENTRAL MEDIA LIBRARY */}
          {section === 'media' && <AdminMediaLibraryPanel items={mediaItems} />}

          {/* 13. WEBSITE PAGES & FAQ CMS */}
          {section === 'pages' && (
            <AdminPagesBuilderPanel pages={websitePages} mediaItems={mediaItems} />
          )}

          {/* 14. ADMINISTRATIVE ACTIVITY LOGS */}
          {section === 'audit' && <AdminAuditLogPanel logs={auditLogs} />}
        </main>
      </div>

      {/* Product Create / Edit Modal */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setIsProductModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white border border-[#E6DEC8] p-5 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#F3EDE2]">
              <h3 className="font-serif text-2xl font-semibold">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                className="p-1 text-[#78716C] hover:text-[#0E0E0E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-5 space-y-5">
              {/* 1. Product Image Gallery (Multiple Photos, Primary Selection, Media Library, Gallery & Camera) */}
              <div className="bg-[#FAF7F2] border border-[#E6DEC8] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-bold uppercase tracking-wide text-[#0E0E0E]">
                    1. Product Images * (Primary + Multi-Photo Gallery)
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setMediaPickerTarget({
                          open: true,
                          folder: 'products',
                          onSelect: (url) =>
                            setProductForm((f) => ({
                              ...f,
                              imageUrl: f.imageUrl || url,
                              images: Array.from(new Set([...f.images.filter(Boolean), url])).slice(
                                0,
                                8
                              ),
                            })),
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A6823D] hover:underline cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Choose from Media Library
                    </button>
                    {productForm.imageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setProductForm((f) => ({ ...f, imageUrl: '', images: [] }));
                          setProductImageStats('');
                        }}
                        className="text-[11px] text-red-700 hover:underline cursor-pointer"
                      >
                        Clear All
                      </button>
                    )}
                  </div>
                </div>

                {/* Hidden Android / iPhone Gallery & Camera Inputs */}
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleProductImageUpload}
                  className="hidden"
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleProductImageUpload}
                  className="hidden"
                />

                <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                  <div className="w-32 aspect-[4/3] bg-white border border-[#D6CFC2] overflow-hidden shrink-0 flex items-center justify-center relative">
                    {productForm.imageUrl ? (
                      <>
                        <SafeImage
                          src={productForm.imageUrl}
                          alt="Primary product preview"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-[#0E0E0E]/85 text-[#FAF7F2] text-[9px] uppercase tracking-wider font-semibold">
                          Primary
                        </span>
                      </>
                    ) : (
                      <ImageIcon className="w-7 h-7 text-[#A8A29E]" />
                    )}
                  </div>

                  <div className="flex-1 space-y-2 w-full">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={uploadingProductImage}
                        onClick={() => galleryInputRef.current?.click()}
                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Upload className="w-4 h-4 shrink-0" />
                        {uploadingProductImage ? 'Optimizing & Uploading...' : 'Upload Photo(s)'}
                      </button>
                      <button
                        type="button"
                        disabled={uploadingProductImage}
                        onClick={() => cameraInputRef.current?.click()}
                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] border border-[#0E0E0E] bg-white text-[#0E0E0E] text-xs font-semibold hover:bg-[#F3EDE2] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Camera className="w-4 h-4 shrink-0" />
                        Take Photo (Camera)
                      </button>
                    </div>
                    {productImageStats && (
                      <p className="text-[11px] font-medium text-emerald-800">
                        {productImageStats}
                      </p>
                    )}
                    <input
                      type="text"
                      value={productForm.imageUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setProductForm((f) => ({
                          ...f,
                          imageUrl: val,
                          images: val
                            ? Array.from(new Set([val, ...f.images.filter((img) => img !== f.imageUrl)]))
                            : f.images,
                        }));
                      }}
                      placeholder="Primary image HTTPS URL / /src/assets/images/..."
                      className="w-full px-3 py-2 bg-white border border-[#D6CFC2] text-xs"
                    />
                  </div>
                </div>

                {/* Multi-Image Gallery Strip */}
                {productForm.images.filter(Boolean).length > 0 && (
                  <div className="pt-2 border-t border-[#E6DEC8] space-y-2">
                    <p className="text-[11px] font-medium text-[#57534E]">
                      Gallery Images ({productForm.images.filter(Boolean).length}/8) — click any thumbnail to set as Primary Photo
                    </p>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {productForm.images.filter(Boolean).map((imgUrl, idx) => {
                        const isPrimary = imgUrl === productForm.imageUrl;
                        return (
                          <div
                            key={`${imgUrl}-${idx}`}
                            className={`relative border bg-white overflow-hidden ${
                              isPrimary ? 'border-[#C5A059] ring-1 ring-[#C5A059]' : 'border-[#D6CFC2]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setProductForm((f) => ({ ...f, imageUrl: imgUrl }))}
                              className="w-full aspect-square block cursor-pointer"
                              title={isPrimary ? 'Primary Image' : 'Set as Primary Image'}
                            >
                              <SafeImage
                                src={imgUrl}
                                alt={`Gallery ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setProductForm((f) => {
                                  const nextImgs = f.images.filter((u) => u !== imgUrl);
                                  const nextPrimary =
                                    f.imageUrl === imgUrl ? nextImgs[0] || '' : f.imageUrl;
                                  return { ...f, imageUrl: nextPrimary, images: nextImgs };
                                })
                              }
                              aria-label="Remove gallery photo"
                              className="absolute top-1 right-1 w-5 h-5 bg-white/90 text-red-700 flex items-center justify-center hover:bg-red-700 hover:text-white cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {LOCAL_ASSET_PRESETS.slice(0, 7).map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() =>
                        setProductForm((f) => ({
                          ...f,
                          imageUrl: preset.url,
                          images: Array.from(new Set([preset.url, ...f.images])).slice(0, 8),
                        }))
                      }
                      className="px-2 py-1 bg-white border border-[#E6DEC8] text-[11px] hover:border-[#0E0E0E] cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Product Name & 3. Company / Brand Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={productForm.name}
                    onChange={(e) => setProductForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Royal Oud Extrait"
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Company / Brand Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={productForm.brand}
                    onChange={(e) => setProductForm((f) => ({ ...f, brand: e.target.value }))}
                    placeholder="e.g. J. Fragrances, Poonch Signature"
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>
              </div>

              {/* 4. Selling Price & 5. Original Price & 10. Available Stock */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Selling Price (PKR) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={productForm.sellingPrice}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, sellingPrice: e.target.value }))
                    }
                    placeholder="e.g. 2450"
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Original Price (Optional PKR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={productForm.originalPrice}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, originalPrice: e.target.value }))
                    }
                    placeholder="For strikethrough discount"
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Available Stock (Optional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={productForm.stock}
                    onChange={(e) => setProductForm((f) => ({ ...f, stock: e.target.value }))}
                    placeholder="0 = Out of Stock"
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* 7. Category & 8. Subcategory & 9. SKU */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Product Category *</label>
                  <select
                    value={productForm.categoryId}
                    onChange={(e) => {
                      const nextCatId = e.target.value;
                      const nextCat = effectiveCategories.find((c) => c.id === nextCatId);
                      const nextSubs = getCategorySubcategories(nextCat);
                      setCustomSubcategoryMode(false);
                      setProductForm((f) => ({
                        ...f,
                        categoryId: nextCatId,
                        subcategory: nextSubs[0] || '',
                      }));
                    }}
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  >
                    {effectiveCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium">Subcategory (Optional)</label>
                    <button
                      type="button"
                      onClick={() => setCustomSubcategoryMode((v) => !v)}
                      className="text-[11px] text-[#A6823D] hover:underline cursor-pointer"
                    >
                      {customSubcategoryMode ? 'Use List' : 'Type Custom'}
                    </button>
                  </div>
                  {customSubcategoryMode || productModalSubcategoryOptions.length === 0 ? (
                    <input
                      type="text"
                      value={productForm.subcategory}
                      onChange={(e) =>
                        setProductForm((f) => ({ ...f, subcategory: e.target.value }))
                      }
                      placeholder="Optional subcategory"
                      className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                    />
                  ) : (
                    <select
                      value={productForm.subcategory}
                      onChange={(e) =>
                        setProductForm((f) => ({ ...f, subcategory: e.target.value }))
                      }
                      className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                    >
                      <option value="">None / General</option>
                      {productModalSubcategoryOptions.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Product SKU (Optional)
                  </label>
                  <input
                    type="text"
                    value={productForm.sku}
                    onChange={(e) => setProductForm((f) => ({ ...f, sku: e.target.value }))}
                    placeholder="e.g. PC-PRF-012"
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>
              </div>

              {/* 6. Product Description (Optional) */}
              <div>
                <label className="block text-xs font-medium mb-1">
                  Product Description (Optional)
                </label>
                <textarea
                  rows={3}
                  value={productForm.description}
                  onChange={(e) =>
                    setProductForm((f) => ({ ...f, description: e.target.value }))
                  }
                  placeholder="Optional notes, fragrance accord, finish, or sizing details..."
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                />
              </div>

              {/* Specifications & Variations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Specifications (One per line)
                  </label>
                  <textarea
                    rows={3}
                    value={productForm.specificationsText}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, specificationsText: e.target.value }))
                    }
                    placeholder={'Extrait de Parfum 25% Oil\nLong-lasting 10–12 Hours\nGift Box Included'}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Variations / Sizes / Shades (Comma-separated)
                  </label>
                  <textarea
                    rows={3}
                    value={productForm.variationsText}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, variationsText: e.target.value }))
                    }
                    placeholder="e.g. 50ml, 100ml, Gift Edition"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                  />
                </div>
              </div>

              {/* 11. Product Status & 12. Featured Product & Flags */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-medium mb-1">Product Status</label>
                  <select
                    value={productForm.isAvailable ? 'active' : 'inactive'}
                    onChange={(e) =>
                      setProductForm((f) => ({
                        ...f,
                        isAvailable: e.target.value === 'active',
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  >
                    <option value="active">Active (Visible)</option>
                    <option value="inactive">Inactive (Hidden)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Featured Product</label>
                  <select
                    value={productForm.isFeatured ? 'yes' : 'no'}
                    onChange={(e) =>
                      setProductForm((f) => ({
                        ...f,
                        isFeatured: e.target.value === 'yes',
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  >
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Display Order</label>
                  <input
                    type="number"
                    min="0"
                    value={productForm.sortOrder}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, sortOrder: e.target.value }))
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* Offer & Showcase Metadata */}
              <div className="p-3.5 bg-[#FAF7F2] border border-[#E6DEC8] space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                  Optional Badges &amp; Offer Window
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Offer Label</label>
                    <input
                      type="text"
                      value={productForm.offerLabel}
                      onChange={(e) =>
                        setProductForm((f) => ({ ...f, offerLabel: e.target.value }))
                      }
                      placeholder="e.g. Eid Special"
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D6CFC2] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Offer Start</label>
                    <input
                      type="date"
                      value={productForm.offerStartDate}
                      onChange={(e) =>
                        setProductForm((f) => ({ ...f, offerStartDate: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D6CFC2] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Offer End</label>
                    <input
                      type="date"
                      value={productForm.offerEndDate}
                      onChange={(e) =>
                        setProductForm((f) => ({ ...f, offerEndDate: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D6CFC2] text-xs"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-5 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={productForm.onSale}
                      onChange={(e) =>
                        setProductForm((f) => ({ ...f, onSale: e.target.checked }))
                      }
                    />
                    On Sale Badge
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={productForm.offerEnabled}
                      onChange={(e) =>
                        setProductForm((f) => ({ ...f, offerEnabled: e.target.checked }))
                      }
                    />
                    Offer Enabled
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={productForm.isNewArrival}
                      onChange={(e) =>
                        setProductForm((f) => ({ ...f, isNewArrival: e.target.checked }))
                      }
                    />
                    New Arrival
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={productForm.isBestSeller}
                      onChange={(e) =>
                        setProductForm((f) => ({ ...f, isBestSeller: e.target.checked }))
                      }
                    />
                    Best Seller
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-[#F3EDE2] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-5 py-2.5 border border-[#D6CFC2] text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || uploadingProductImage}
                  className="px-6 py-2.5 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] cursor-pointer disabled:opacity-50"
                >
                  {savingProduct ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Images Manager Modal */}
      {isImageManagerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setIsImageManagerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white border border-[#E6DEC8] p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-[#F3EDE2]">
              <div>
                <h3 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
                  Manage Product Images
                </h3>
                <p className="text-xs text-[#57534E] mt-0.5">
                  Replace any product photo directly from your mobile gallery or camera. Images are compressed automatically before uploading to Firebase Storage.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsImageManagerOpen(false)}
                className="p-1.5 text-[#78716C] hover:text-[#0E0E0E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {products.length === 0 ? (
              <p className="text-sm text-[#57534E] py-8 text-center">
                No products found in Firestore yet. Add products first to manage their photos.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {products.map((p) => {
                  const isBusy = imageManagerUploadingId === p.id;
                  return (
                    <div
                      key={p.id}
                      className="bg-[#FAF7F2] border border-[#E6DEC8] p-3 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="aspect-[4/3] bg-white border border-[#E6DEC8] overflow-hidden mb-2.5">
                          <SafeImage
                            src={p.imageUrl}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <p className="font-serif text-base font-semibold text-[#0E0E0E] line-clamp-1">
                          {p.name}
                        </p>
                        <p className="text-[11px] font-bold uppercase text-[#57534E] line-clamp-1">
                          {p.brand || 'POONCH COLLECTIONS'}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 bg-[#0E0E0E] text-white text-[11px] font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer text-center">
                          <Upload className="w-3.5 h-3.5 shrink-0" />
                          <span>{isBusy ? 'Uploading...' : 'Gallery'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={isBusy}
                            onChange={(e) => void handleQuickImageReplace(p, e)}
                            className="hidden"
                          />
                        </label>
                        <label className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 border border-[#0E0E0E] bg-white text-[#0E0E0E] text-[11px] font-semibold hover:bg-[#F3EDE2] transition-colors cursor-pointer text-center">
                          <Camera className="w-3.5 h-3.5 shrink-0" />
                          <span>Camera</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            disabled={isBusy}
                            onChange={(e) => void handleQuickImageReplace(p, e)}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Product Confirmation Modal */}
      {deleteProductTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setDeleteProductTarget(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-w-sm w-full bg-white border border-[#E6DEC8] p-6 space-y-4 shadow-2xl">
            <h3 className="font-serif text-xl font-semibold text-[#0E0E0E]">
              Delete Product?
            </h3>
            <p className="text-sm text-[#57534E]">
              Are you sure you want to permanently delete{' '}
              <strong>{deleteProductTarget.name}</strong>?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteProductTarget(null)}
                className="px-4 py-2 border border-[#D6CFC2] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteProduct}
                className="px-4 py-2 bg-red-700 text-white text-xs font-semibold hover:bg-red-800 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setIsCategoryModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-[#E6DEC8] p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#F3EDE2]">
              <h3 className="font-serif text-2xl font-semibold">
                {editingCategory ? `Edit ${editingCategory.name}` : 'New Category'}
              </h3>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="p-1 text-[#78716C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="mt-4 space-y-4">
              {!editingCategory && (
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Category Slug ID * (e.g. perfumes, jewellery, cosmetics)
                  </label>
                  <input
                    type="text"
                    required
                    value={categoryForm.id}
                    onChange={(e) => setCategoryForm((f) => ({ ...f, id: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">Category Name *</label>
                  <input
                    type="text"
                    required
                    value={categoryForm.name}
                    onChange={(e) => setCategoryForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Display Order</label>
                  <input
                    type="number"
                    min="0"
                    value={categoryForm.sortOrder}
                    onChange={(e) =>
                      setCategoryForm((f) => ({ ...f, sortOrder: e.target.value }))
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Description</label>
                <textarea
                  rows={3}
                  value={categoryForm.description}
                  onChange={(e) =>
                    setCategoryForm((f) => ({ ...f, description: e.target.value }))
                  }
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium">Category Card Image</label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setMediaPickerTarget({
                            open: true,
                            folder: 'categories',
                            onSelect: (url) =>
                              setCategoryForm((f) => ({ ...f, imageUrl: url })),
                          })
                        }
                        className="text-[11px] font-semibold text-[#57534E] hover:underline cursor-pointer"
                      >
                        Library
                      </button>
                      <button
                        type="button"
                        disabled={uploadingCategoryImage}
                        onClick={() => categoryImageInputRef.current?.click()}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A6823D] hover:underline cursor-pointer"
                      >
                        <Upload className="w-3 h-3" />
                        {uploadingCategoryImage ? 'Uploading...' : 'Upload'}
                      </button>
                    </div>
                    <input
                      ref={categoryImageInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleCategoryImageUpload(e, 'imageUrl')}
                      className="hidden"
                    />
                  </div>
                  <input
                    type="text"
                    value={categoryForm.imageUrl}
                    onChange={(e) =>
                      setCategoryForm((f) => ({ ...f, imageUrl: e.target.value }))
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                  />
                  <div className="mt-2 w-28 aspect-[4/3] bg-[#F3EDE2] border border-[#E6DEC8] overflow-hidden">
                    <SafeImage
                      src={categoryForm.imageUrl}
                      alt="Category card preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium">Category Hero Banner</label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setMediaPickerTarget({
                            open: true,
                            folder: 'categories',
                            onSelect: (url) =>
                              setCategoryForm((f) => ({ ...f, bannerUrl: url })),
                          })
                        }
                        className="text-[11px] font-semibold text-[#57534E] hover:underline cursor-pointer"
                      >
                        Library
                      </button>
                      <button
                        type="button"
                        disabled={uploadingCategoryBanner}
                        onClick={() => categoryBannerInputRef.current?.click()}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A6823D] hover:underline cursor-pointer"
                      >
                        <Upload className="w-3 h-3" />
                        {uploadingCategoryBanner ? 'Uploading...' : 'Upload'}
                      </button>
                    </div>
                    <input
                      ref={categoryBannerInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleCategoryImageUpload(e, 'bannerUrl')}
                      className="hidden"
                    />
                  </div>
                  <input
                    type="text"
                    value={categoryForm.bannerUrl}
                    onChange={(e) =>
                      setCategoryForm((f) => ({ ...f, bannerUrl: e.target.value }))
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                  />
                  <div className="mt-2 w-28 aspect-[4/3] bg-[#F3EDE2] border border-[#E6DEC8] overflow-hidden">
                    <SafeImage
                      src={categoryForm.bannerUrl || categoryForm.imageUrl}
                      alt="Category banner preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>

              {/* Custom Category Icon */}
              <div>
                <label className="block text-xs font-medium mb-1.5">Category Icon</label>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_ICON_OPTIONS.map((iconOpt) => {
                    const selected = categoryForm.iconName === iconOpt;
                    return (
                      <button
                        key={iconOpt}
                        type="button"
                        onClick={() => setCategoryForm((f) => ({ ...f, iconName: iconOpt }))}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border cursor-pointer ${
                          selected
                            ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                            : 'bg-[#FAF7F2] text-[#0E0E0E] border-[#D6CFC2] hover:border-[#0E0E0E]'
                        }`}
                      >
                        <CategoryIcon name={iconOpt} className="w-3.5 h-3.5" />
                        <span>{iconOpt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">
                  Subcategories ({categoryForm.subcategories.length})
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {categoryForm.subcategories.map((sub) => (
                    <span
                      key={sub}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FAF7F2] border border-[#E6DEC8] text-xs"
                    >
                      <span>{sub}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCategoryForm((f) => ({
                            ...f,
                            subcategories: f.subcategories.filter((s) => s !== sub),
                          }))
                        }
                        className="text-[#78716C] hover:text-red-700 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={modalNewSubcat}
                    onChange={(e) => setModalNewSubcat(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const clean = modalNewSubcat.trim();
                        if (clean && !categoryForm.subcategories.includes(clean)) {
                          setCategoryForm((f) => ({
                            ...f,
                            subcategories: [...f.subcategories, clean],
                          }));
                          setModalNewSubcat('');
                        }
                      }
                    }}
                    placeholder="Add subcategory name..."
                    className="flex-1 px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = modalNewSubcat.trim();
                      if (clean && !categoryForm.subcategories.includes(clean)) {
                        setCategoryForm((f) => ({
                          ...f,
                          subcategories: [...f.subcategories, clean],
                        }));
                        setModalNewSubcat('');
                      }
                    }}
                    className="px-3 py-1.5 bg-[#0E0E0E] text-white text-xs font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-5">
                <label className="inline-flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={categoryForm.isActive}
                    onChange={(e) =>
                      setCategoryForm((f) => ({ ...f, isActive: e.target.checked }))
                    }
                  />
                  Active (Visible on Storefront)
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={categoryForm.isFeatured}
                    onChange={(e) =>
                      setCategoryForm((f) => ({ ...f, isFeatured: e.target.checked }))
                    }
                  />
                  Featured on Homepage
                </label>
              </div>

              <div className="pt-3 border-t border-[#F3EDE2] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-4 py-2 border border-[#D6CFC2] text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCategory || uploadingCategoryImage || uploadingCategoryBanner}
                  className="px-5 py-2 bg-[#0E0E0E] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingCategory ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Category Confirmation Modal */}
      {deleteCategoryTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setDeleteCategoryTarget(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-w-sm w-full bg-white border border-[#E6DEC8] p-6 space-y-4 shadow-2xl">
            <h3 className="font-serif text-xl font-semibold text-[#0E0E0E]">
              Delete Category?
            </h3>
            <p className="text-sm text-[#57534E]">
              {products.some((p) => p.categoryId === deleteCategoryTarget.id)
                ? `Category "${deleteCategoryTarget.name}" still contains products. Reassign those products before deleting this category.`
                : `Are you sure you want to delete "${deleteCategoryTarget.name}"?`}
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteCategoryTarget(null)}
                className="px-4 py-2 border border-[#D6CFC2] text-xs font-medium cursor-pointer"
              >
                Close
              </button>
              {!products.some((p) => p.categoryId === deleteCategoryTarget.id) && (
                <button
                  type="button"
                  onClick={handleDeleteCategory}
                  className="px-4 py-2 bg-red-700 text-white text-xs font-semibold hover:bg-red-800 cursor-pointer"
                >
                  Confirm Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Order & Invoice Modal */}
      {isOrderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setIsOrderModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-w-2xl w-full bg-white border border-[#E6DEC8] max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E6DEC8] flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold">
                {editingOrder
                  ? `Update Order ${editingOrder.orderId}`
                  : 'Create Order & Generate Invoice'}
              </h2>
              <button
                type="button"
                onClick={() => setIsOrderModalOpen(false)}
                className="p-1.5 text-[#57534E] hover:text-[#0E0E0E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOrder} className="p-6 space-y-4">
              {!editingOrder && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Order ID *</label>
                      <input
                        type="text"
                        required
                        value={orderForm.orderId}
                        onChange={(e) =>
                          setOrderForm((f) => ({ ...f, orderId: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Customer Name *</label>
                      <input
                        type="text"
                        required
                        value={orderForm.customerName}
                        onChange={(e) =>
                          setOrderForm((f) => ({ ...f, customerName: e.target.value }))
                        }
                        placeholder="Ayesha Khan"
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Phone *</label>
                      <input
                        type="tel"
                        required
                        value={orderForm.customerPhone}
                        onChange={(e) =>
                          setOrderForm((f) => ({ ...f, customerPhone: e.target.value }))
                        }
                        placeholder="0300 1234567"
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">City *</label>
                      <input
                        type="text"
                        required
                        value={orderForm.city}
                        onChange={(e) =>
                          setOrderForm((f) => ({ ...f, city: e.target.value }))
                        }
                        placeholder="Islamabad"
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Area</label>
                      <input
                        type="text"
                        value={orderForm.area}
                        onChange={(e) =>
                          setOrderForm((f) => ({ ...f, area: e.target.value }))
                        }
                        placeholder="Sector F-7"
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">Delivery Address *</label>
                    <input
                      type="text"
                      required
                      value={orderForm.deliveryAddress}
                      onChange={(e) =>
                        setOrderForm((f) => ({ ...f, deliveryAddress: e.target.value }))
                      }
                      placeholder="House #, street, landmark"
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                    />
                  </div>

                  <div className="p-4 bg-[#FAF7F2] border border-[#E6DEC8] space-y-3">
                    <p className="text-xs font-semibold text-[#0E0E0E]">Order Line Items</p>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={manualSelectedProductId}
                        onChange={(e) => setManualSelectedProductId(e.target.value)}
                        className="flex-1 min-w-[180px] px-3 py-2 bg-white border border-[#D6CFC2] text-xs"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({formatPKR(getEffectiveProductPrice(p))})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={addCatalogProductToManualOrder}
                        className="px-3 py-2 bg-[#0E0E0E] text-white text-xs font-medium cursor-pointer"
                      >
                        + Add Catalog Item
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        value={manualCustomName}
                        onChange={(e) => setManualCustomName(e.target.value)}
                        placeholder="Or custom item name"
                        className="sm:col-span-6 px-2.5 py-1.5 bg-white border border-[#D6CFC2] text-xs"
                      />
                      <input
                        type="number"
                        min="0"
                        value={manualCustomPrice}
                        onChange={(e) => setManualCustomPrice(e.target.value)}
                        placeholder="Price PKR"
                        className="sm:col-span-3 px-2.5 py-1.5 bg-white border border-[#D6CFC2] text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        min="1"
                        max="99"
                        value={manualCustomQty}
                        onChange={(e) => setManualCustomQty(e.target.value)}
                        className="sm:col-span-1 px-2 py-1.5 bg-white border border-[#D6CFC2] text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={addCustomLineToManualOrder}
                        className="sm:col-span-2 px-2 py-1.5 border border-[#0E0E0E] text-xs font-medium cursor-pointer"
                      >
                        + Custom
                      </button>
                    </div>

                    <div className="divide-y divide-[#E6DEC8] bg-white border border-[#E6DEC8]">
                      {manualItems.map((item) => (
                        <div
                          key={item.productId}
                          className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-medium truncate">{item.name}</p>
                            <p className="text-[11px] text-[#78716C] tabular-nums">
                              {formatPKR(item.discountPrice ?? item.price)} × {item.quantity}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min="1"
                              max="99"
                              value={item.quantity}
                              onChange={(e) => {
                                const q = Math.max(1, Math.min(99, Number(e.target.value) || 1));
                                setManualItems((prev) =>
                                  prev.map((m) =>
                                    m.productId === item.productId ? { ...m, quantity: q } : m
                                  )
                                );
                              }}
                              className="w-14 px-2 py-1 bg-[#FAF7F2] border border-[#D6CFC2] text-xs tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setManualItems((prev) =>
                                  prev.filter((m) => m.productId !== item.productId)
                                )
                              }
                              className="text-red-700 text-xs cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                      {manualItems.length === 0 && (
                        <p className="p-3 text-xs text-[#78716C]">No items added yet.</p>
                      )}
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Order Status *</label>
                  <select
                    value={orderForm.orderStatus}
                    onChange={(e) =>
                      setOrderForm((f) => ({
                        ...f,
                        orderStatus: e.target.value as OrderStatus,
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  >
                    <option value="pending">Pending WhatsApp Confirmation</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="packed">Packed &amp; Ready</option>
                    <option value="dispatched">Dispatched</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Payment Status *</label>
                  <select
                    value={orderForm.paymentStatus}
                    onChange={(e) =>
                      setOrderForm((f) => ({
                        ...f,
                        paymentStatus: e.target.value as PaymentStatus,
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  >
                    <option value="unpaid">Unpaid</option>
                    <option value="paid">Paid</option>
                    <option value="cod_due">COD Due</option>
                    <option value="pending">Pending</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
                {!editingOrder && (
                  <div>
                    <label className="block text-xs font-medium mb-1">Payment Method</label>
                    <select
                      value={orderForm.paymentMethod}
                      onChange={(e) =>
                        setOrderForm((f) => ({
                          ...f,
                          paymentMethod: e.target.value as PaymentMethod,
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                    >
                      <option value="WhatsApp Confirmation">WhatsApp Confirmation</option>
                      <option value="Cash on Delivery">Cash on Delivery</option>
                      <option value="Bank Transfer / Advance">Bank Transfer / Advance</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Discount (PKR)</label>
                  <input
                    type="number"
                    min="0"
                    value={orderForm.discount}
                    onChange={(e) =>
                      setOrderForm((f) => ({ ...f, discount: e.target.value }))
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Delivery Charges (PKR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={orderForm.deliveryCharges}
                    onChange={(e) =>
                      setOrderForm((f) => ({ ...f, deliveryCharges: e.target.value }))
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                  />
                </div>
                <div className="bg-[#FAF7F2] border border-[#E6DEC8] px-3 py-2 flex flex-col justify-center tabular-nums">
                  <span className="text-[11px] text-[#78716C]">Calculated Grand Total</span>
                  <span className="text-sm font-semibold text-[#0E0E0E]">
                    {editingOrder
                      ? formatPKR(
                          Math.max(
                            0,
                            editingOrder.subtotal -
                              Math.min(
                                editingOrder.subtotal,
                                Math.max(0, Number(orderForm.discount) || 0)
                              ) +
                              Math.max(0, Number(orderForm.deliveryCharges) || 0)
                          )
                        )
                      : formatPKR(
                          calculateOrderBreakdown(
                            manualItems,
                            Math.max(0, Number(orderForm.discount) || 0),
                            Math.max(0, Number(orderForm.deliveryCharges) || 0)
                          ).grandTotal
                        )}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Courier Service</label>
                  <input
                    type="text"
                    maxLength={80}
                    value={orderForm.courierName}
                    onChange={(e) =>
                      setOrderForm((f) => ({ ...f, courierName: e.target.value }))
                    }
                    placeholder="TCS / Leopards / PostEx"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Tracking Number</label>
                  <input
                    type="text"
                    maxLength={80}
                    value={orderForm.trackingNumber}
                    onChange={(e) =>
                      setOrderForm((f) => ({ ...f, trackingNumber: e.target.value }))
                    }
                    placeholder="Optional tracking code"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Customer Status Note</label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={orderForm.statusNote}
                  onChange={(e) =>
                    setOrderForm((f) => ({ ...f, statusNote: e.target.value }))
                  }
                  placeholder="Internal status note or update to share with customer on WhatsApp."
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                />
              </div>

              <div className="pt-3 border-t border-[#F3EDE2] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsOrderModalOpen(false)}
                  className="px-4 py-2 border border-[#D6CFC2] text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOrder}
                  className="px-5 py-2 bg-[#0E0E0E] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingOrder ? 'Saving...' : editingOrder ? 'Save Changes' : 'Create Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin View Invoice Modal */}
      {viewingInvoiceOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:static print:block print:p-0">
          <div
            className="fixed inset-0 bg-black/60 print:hidden"
            onClick={() => setViewingInvoiceOrder(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-w-4xl w-full max-h-[92vh] overflow-y-auto bg-[#FAF7F2] border border-[#C5A059] shadow-2xl print:max-w-none print:max-h-none print:overflow-visible print:border-0 print:shadow-none print:bg-white">
            <div className="sticky top-0 z-10 bg-white border-b border-[#E6DEC8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div>
                <p className="text-xs font-semibold text-[#0E0E0E]">
                  {viewingInvoiceOrder.invoiceNumber} · {viewingInvoiceOrder.orderId}
                </p>
                <p className="text-[11px] text-[#78716C]">
                  Customer: {viewingInvoiceOrder.customerDetails.customerName}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex border border-[#0E0E0E] bg-[#FAF7F2]">
                  <button
                    type="button"
                    onClick={() => setInvoicePreviewMode('invoice')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                      invoicePreviewMode === 'invoice'
                        ? 'bg-[#0E0E0E] text-white'
                        : 'text-[#0E0E0E] hover:bg-white'
                    }`}
                  >
                    <FileText className="w-3 h-3" />
                    A4 Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvoicePreviewMode('label')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                      invoicePreviewMode === 'label'
                        ? 'bg-[#0E0E0E] text-white'
                        : 'text-[#0E0E0E] hover:bg-white'
                    }`}
                  >
                    <PackageCheck className="w-3 h-3" />
                    PostEx / Daraz Slip
                  </button>
                </div>
                <button
                  type="button"
                  disabled={downloadingOrderId === viewingInvoiceOrder.orderId}
                  onClick={() =>
                    invoicePreviewMode === 'label'
                      ? handleDownloadOrderLabelPdf(viewingInvoiceOrder)
                      : handleDownloadOrderPdf(viewingInvoiceOrder)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0E0E0E] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  {invoicePreviewMode === 'label' ? 'Download Slip PDF' : 'Download PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#0E0E0E] text-xs font-medium cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {invoicePreviewMode === 'label' ? 'Print Courier Slip' : 'Print A4'}
                </button>
                <a
                  href={getCustomerWhatsAppShareUrl(viewingInvoiceOrder)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#C5A059] text-[#0E0E0E] text-xs font-semibold"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  {invoicePreviewMode === 'label' ? 'WhatsApp Print Slip' : 'WhatsApp'}
                </a>
                <button
                  type="button"
                  disabled={regeneratingOrderId === viewingInvoiceOrder.orderId}
                  onClick={() => handleRegenerateInvoice(viewingInvoiceOrder)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D6CFC2] text-xs font-medium cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      regeneratingOrderId === viewingInvoiceOrder.orderId ? 'animate-spin' : ''
                    }`}
                  />
                  Re-generate
                </button>
                <button
                  type="button"
                  onClick={() => setViewingInvoiceOrder(null)}
                  className="p-1.5 text-[#57534E] hover:text-[#0E0E0E] cursor-pointer"
                  aria-label="Close invoice preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-4 sm:p-6">
              {invoicePreviewMode === 'label' ? (
                <CourierShippingLabel
                  invoice={toPrintableInvoice(viewingInvoiceOrder)}
                  courierName={viewingInvoiceOrder.courierName}
                  trackingNumber={viewingInvoiceOrder.trackingNumber}
                  shipperAddress={publicSettings.businessAddress}
                />
              ) : (
                <InvoiceDocument invoice={toPrintableInvoice(viewingInvoiceOrder)} />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin View Customer & Order Details Modal */}
      {viewingCustomerOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setViewingCustomerOrder(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-w-lg w-full bg-white border border-[#E6DEC8] max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E6DEC8] flex items-center justify-between">
              <div>
                <h3 className="font-serif text-2xl font-semibold">
                  Order {viewingCustomerOrder.orderId}
                </h3>
                <p className="text-xs text-[#A6823D]">{viewingCustomerOrder.invoiceNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewingCustomerOrder(null)}
                className="p-1.5 text-[#57534E] hover:text-[#0E0E0E] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <div className="p-4 bg-[#FAF7F2] border border-[#E6DEC8] space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A6823D]">
                  Customer Information
                </p>
                <p className="text-sm font-semibold text-[#0E0E0E]">
                  {viewingCustomerOrder.customerDetails.customerName}
                </p>
                <p className="text-[#44403C]">
                  <strong>Phone:</strong> {viewingCustomerOrder.customerDetails.customerPhone}
                </p>
                <p className="text-[#44403C]">
                  <strong>City / Area:</strong> {viewingCustomerOrder.customerDetails.city}
                  {viewingCustomerOrder.customerDetails.area
                    ? ` — ${viewingCustomerOrder.customerDetails.area}`
                    : ''}
                </p>
                <p className="text-[#44403C]">
                  <strong>Address:</strong> {viewingCustomerOrder.customerDetails.deliveryAddress}
                </p>
                {viewingCustomerOrder.customerDetails.notes && (
                  <p className="text-[#57534E] pt-1 border-t border-[#E6DEC8]">
                    <strong>Instructions:</strong> {viewingCustomerOrder.customerDetails.notes}
                  </p>
                )}
              </div>

              <div className="border border-[#E6DEC8] divide-y divide-[#F3EDE2]">
                {viewingCustomerOrder.products.map((item, i) => (
                  <div key={`${item.productId}-${i}`} className="p-3 flex justify-between gap-3">
                    <div>
                      <p className="font-medium text-[#0E0E0E]">{item.name}</p>
                      <p className="text-[11px] text-[#78716C] tabular-nums">
                        {formatPKR(item.effectiveUnitPrice)} × {item.quantity}
                      </p>
                    </div>
                    <p className="font-semibold tabular-nums">{formatPKR(item.lineTotal)}</p>
                  </div>
                ))}
              </div>

              <div className="p-4 bg-[#FAF7F2] border border-[#E6DEC8] space-y-1.5 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Subtotal ({viewingCustomerOrder.totalQuantity} items)</span>
                  <span>{formatPKR(viewingCustomerOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#A6823D]">
                  <span>Discount</span>
                  <span>− {formatPKR(viewingCustomerOrder.discount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Delivery Charges</span>
                  <span>{formatPKR(viewingCustomerOrder.deliveryCharges)}</span>
                </div>
                <div className="flex justify-between font-semibold text-sm pt-2 border-t border-[#E6DEC8]">
                  <span>Grand Total</span>
                  <span>{formatPKR(viewingCustomerOrder.grandTotal)}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const o = viewingCustomerOrder;
                    setViewingCustomerOrder(null);
                    setInvoicePreviewMode('invoice');
                    setViewingInvoiceOrder(o);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0E0E0E] text-white text-xs font-semibold cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  View Invoice
                </button>
                {buildTrackOrderWhatsAppUrl(
                  publicSettings.whatsappNumber,
                  viewingCustomerOrder.orderId
                ) && (
                  <a
                    href={
                      buildTrackOrderWhatsAppUrl(
                        publicSettings.whatsappNumber,
                        viewingCustomerOrder.orderId
                      ) || '#'
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#16A34A] text-white text-xs font-semibold hover:bg-[#15803D]"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Track Order on WhatsApp
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Order Confirmation Modal */}
      {deleteOrderTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setDeleteOrderTarget(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-w-sm w-full bg-white border border-[#E6DEC8] p-6 space-y-4 shadow-2xl">
            <h3 className="font-serif text-xl font-semibold text-[#0E0E0E]">Delete Order?</h3>
            <p className="text-sm text-[#57534E]">
              Permanently remove order <strong>{deleteOrderTarget.orderId}</strong> and its invoice link?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteOrderTarget(null)}
                className="px-4 py-2 border border-[#D6CFC2] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteOrder}
                className="px-4 py-2 bg-red-700 text-white text-xs font-semibold hover:bg-red-800 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {mediaPickerTarget && (
        <MediaPickerModal
          open={mediaPickerTarget.open}
          items={mediaItems}
          defaultFolder={mediaPickerTarget.folder}
          onClose={() => setMediaPickerTarget(null)}
          onSelect={(url) => {
            mediaPickerTarget.onSelect(url);
            setMediaPickerTarget(null);
          }}
        />
      )}
    </div>
  );
}
