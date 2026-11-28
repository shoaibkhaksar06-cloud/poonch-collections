import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_BANNERS,
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_PUBLIC_SETTINGS,
  DEFAULT_WEBSITE_PAGES,
  STARTER_CATEGORIES,
  STARTER_PRODUCTS,
} from '../data/seedCatalog';
import { categoryService } from '../services/categoryService';
import {
  bannerService,
  homepageBuilderService,
  websitePageService,
} from '../services/cmsService';
import { productService } from '../services/productService';
import { settingsService } from '../services/settingsService';
import { getEffectivePrice, isOfferActive } from '../lib/whatsapp';
import type {
  CartItem,
  Category,
  HomepageBanner,
  HomepageConfigDocument,
  Product,
  PublicSettings,
  WebsitePage,
} from '../types/store';

const CART_STORAGE_KEY = 'poonch_collections_cart_v1';
const NOTES_STORAGE_KEY = 'poonch_collections_order_notes_v1';

interface StoreContextValue {
  categories: Category[];
  products: Product[];
  settings: PublicSettings;
  banners: HomepageBanner[];
  homepageConfig: HomepageConfigDocument;
  websitePages: WebsitePage[];
  loadingCatalog: boolean;
  isUsingStarterCatalog: boolean;
  hasLiveCategories: boolean;
  hasLiveProducts: boolean;
  cartItems: CartItem[];
  cartCount: number;
  subtotal: number;
  totalSavings: number;
  orderNotes: string;
  setOrderNotes: (notes: string) => void;
  isCartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  addToCart: (product: Product, quantity?: number, variation?: string) => void;
  removeFromCart: (productId: string) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  getCategoryName: (categoryId: string) => string;
  refreshingCatalog: boolean;
  refreshCatalog: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialNotes(): string {
  try {
    return localStorage.getItem(NOTES_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [liveCategories, setLiveCategories] = useState<Category[]>([]);
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [liveSettings, setLiveSettings] = useState<PublicSettings | null>(null);
  const [liveBanners, setLiveBanners] = useState<HomepageBanner[]>([]);
  const [liveHomepageConfig, setLiveHomepageConfig] =
    useState<HomepageConfigDocument | null>(null);
  const [liveWebsitePages, setLiveWebsitePages] = useState<WebsitePage[]>([]);
  const [catsLoaded, setCatsLoaded] = useState(false);
  const [prodsLoaded, setProdsLoaded] = useState(false);
  const [listenerError, setListenerError] = useState<Error | null>(null);

  const [cartItems, setCartItems] = useState<CartItem[]>(loadInitialCart);
  const [orderNotes, setOrderNotesState] = useState<string>(loadInitialNotes);
  const [isCartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [refreshingCatalog, setRefreshingCatalog] = useState(false);

  useEffect(() => {
    const unsubCats = categoryService.subscribePublic(
      (docs) => {
        setLiveCategories(docs);
        setCatsLoaded(true);
        setRefreshingCatalog(false);
      },
      (err) => {
        setRefreshingCatalog(false);
        setListenerError(err);
      }
    );

    const unsubProds = productService.subscribePublic(
      (docs) => {
        setLiveProducts(docs);
        setProdsLoaded(true);
        setRefreshingCatalog(false);
      },
      (err) => {
        setRefreshingCatalog(false);
        setListenerError(err);
      }
    );

    const unsubSettings = settingsService.subscribePublic(
      (docSettings) => {
        setLiveSettings(docSettings);
      },
      (err) => setListenerError(err)
    );

    const unsubBanners = bannerService.subscribePublic(
      (docs) => setLiveBanners(docs),
      () => {
        // Fallback smoothly to default banners if index/permissions are initializing
      }
    );

    const unsubHomepage = homepageBuilderService.subscribePublished(
      (docConfig) => setLiveHomepageConfig(docConfig),
      () => {
        // Fallback smoothly to default homepage layout if unpublished
      }
    );

    const unsubPages = websitePageService.subscribePublic(
      (docs) => setLiveWebsitePages(docs),
      () => {
        // Fallback smoothly to built-in system pages
      }
    );

    return () => {
      unsubCats();
      unsubProds();
      unsubSettings();
      unsubBanners();
      unsubHomepage();
      unsubPages();
    };
  }, [refreshNonce]);

  const refreshCatalog = () => {
    setRefreshingCatalog(true);
    setRefreshNonce((n) => n + 1);
  };

  if (listenerError) {
    throw listenerError;
  }

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartItems]);

  const setOrderNotes = (notes: string) => {
    setOrderNotesState(notes);
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, notes);
    } catch {
      // Ignore storage quota errors
    }
  };

  const loadingCatalog = !catsLoaded || !prodsLoaded;
  const hasLiveCatalog = liveCategories.length > 0 || liveProducts.length > 0;
  const isUsingStarterCatalog = !loadingCatalog && !hasLiveCatalog;

  const categories = useMemo(
    () => (hasLiveCatalog ? liveCategories : STARTER_CATEGORIES),
    [hasLiveCatalog, liveCategories]
  );

  const products = useMemo(
    () => (hasLiveCatalog ? liveProducts : STARTER_PRODUCTS),
    [hasLiveCatalog, liveProducts]
  );

  const settings = useMemo(
    () => liveSettings ?? DEFAULT_PUBLIC_SETTINGS,
    [liveSettings]
  );

  const banners = useMemo(() => {
    if (liveBanners.length > 0) return liveBanners;
    return [
      {
        ...DEFAULT_BANNERS[0],
        heading: settings.heroBanner.heading || DEFAULT_BANNERS[0].heading,
        description: settings.heroBanner.description || DEFAULT_BANNERS[0].description,
        buttonText: settings.heroBanner.ctaText || DEFAULT_BANNERS[0].buttonText,
        desktopImageUrl: settings.heroBanner.imageUrl || DEFAULT_BANNERS[0].desktopImageUrl,
        mobileImageUrl: settings.heroBanner.imageUrl || DEFAULT_BANNERS[0].mobileImageUrl,
      },
    ];
  }, [liveBanners, settings.heroBanner]);

  const homepageConfig = useMemo(
    () => liveHomepageConfig ?? DEFAULT_HOMEPAGE_CONFIG,
    [liveHomepageConfig]
  );

  const websitePages = useMemo(
    () => (liveWebsitePages.length > 0 ? liveWebsitePages : DEFAULT_WEBSITE_PAGES),
    [liveWebsitePages]
  );

  // Sync dynamic favicon if configured by store owner
  useEffect(() => {
    if (!settings.faviconUrl) return;
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = settings.faviconUrl;
  }, [settings.faviconUrl]);

  const getCategoryName = (categoryId: string) => {
    const found = categories.find((c) => c.id === categoryId);
    return found ? found.name : categoryId;
  };

  const addToCart = (product: Product, quantity = 1, variation?: string) => {
    if (!product.isAvailable || product.stock === 0 || quantity <= 0) return;
    const validDiscountPrice = isOfferActive(product) ? product.discountPrice : null;
    const displayName = variation?.trim()
      ? `${product.name} (${variation.trim()})`
      : product.name;

    setCartItems((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                name: variation?.trim() ? displayName : item.name,
                brand: product.brand || item.brand || '',
                price: product.price,
                discountPrice: validDiscountPrice,
                quantity: Math.min(99, item.quantity + quantity),
              }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: displayName,
          brand: product.brand || '',
          categoryName: getCategoryName(product.categoryId),
          price: product.price,
          discountPrice: validDiscountPrice,
          imageUrl: product.imageUrl,
          quantity: Math.min(99, quantity),
        },
      ];
    });
    setCartDrawerOpen(true);
  };

  const removeFromCart = (productId: string) => {
    setCartItems((prev) => prev.filter((item) => item.productId !== productId));
  };

  const updateCartQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCartItems((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, quantity: Math.min(99, quantity) } : item
      )
    );
  };

  const clearCart = () => {
    setCartItems([]);
  };

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const subtotal = useMemo(
    () =>
      cartItems.reduce(
        (sum, item) => sum + getEffectivePrice(item.price, item.discountPrice) * item.quantity,
        0
      ),
    [cartItems]
  );

  const totalSavings = useMemo(
    () =>
      cartItems.reduce((sum, item) => {
        const effective = getEffectivePrice(item.price, item.discountPrice);
        return sum + (item.price - effective) * item.quantity;
      }, 0),
    [cartItems]
  );

  return (
    <StoreContext.Provider
      value={{
        categories,
        products,
        settings,
        banners,
        homepageConfig,
        websitePages,
        loadingCatalog,
        isUsingStarterCatalog,
        hasLiveCategories: liveCategories.length > 0,
        hasLiveProducts: liveProducts.length > 0,
        cartItems,
        cartCount,
        subtotal,
        totalSavings,
        orderNotes,
        setOrderNotes,
        isCartDrawerOpen,
        setCartDrawerOpen,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        getCategoryName,
        refreshingCatalog,
        refreshCatalog,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return ctx;
}
