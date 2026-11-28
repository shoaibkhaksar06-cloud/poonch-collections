import type {
  Category,
  HomepageBanner,
  HomepageConfigDocument,
  HomepageDesignConfig,
  HomepageSectionBlock,
  Product,
  PublicSettings,
  WebsitePage,
} from '../types/store';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'shoaibkhaksar06@gmail.com';

export const HERO_IMAGE_PATH = '/src/assets/images/hero_poonch_atelier_1795592163704.jpg';

export const DEFAULT_CATEGORY_SUBCATEGORIES: Record<string, string[]> = {
  perfumes: [
    "Men's Perfumes",
    "Women's Perfumes",
    'Unisex Perfumes',
    'Attar',
    'Body Sprays',
    'Gift Sets',
  ],
  jewellery: [
    'Earrings',
    'Necklaces',
    'Rings',
    'Bracelets',
    'Bangles',
    'Jewellery Sets',
    'Artificial Jewellery',
  ],
  cosmetics: [
    'Lipsticks',
    'Foundations',
    'Face Powders',
    'Mascara',
    'Eyeliners',
    'Skincare',
    'Beauty Accessories',
  ],
};

export function getCategorySubcategories(
  category?: Pick<Category, 'id' | 'subcategories'> | null
): string[] {
  if (!category) return [];
  if (Array.isArray(category.subcategories) && category.subcategories.length > 0) {
    return category.subcategories.filter((s) => typeof s === 'string' && s.trim().length > 0);
  }
  return DEFAULT_CATEGORY_SUBCATEGORIES[category.id] || [];
}

export const CATEGORY_ICON_OPTIONS = [
  'Sparkles',
  'Gem',
  'Droplets',
  'Crown',
  'Flower2',
  'Gift',
  'Star',
  'Tag',
  'Palette',
  'Heart',
] as const;

export const STARTER_CATEGORIES: Category[] = [
  {
    id: 'perfumes',
    name: 'PERFUMES',
    description:
      'Long-wearing extrait de parfum blends uniting Kashmiri saffron, Damascus rose, aged oud, attar, and warm amber.',
    imageUrl: '/src/assets/images/cat_perfumes_1795592164552.jpg',
    bannerUrl: '/src/assets/images/cat_perfumes_1795592164552.jpg',
    iconName: 'Droplets',
    isFeatured: true,
    isActive: true,
    sortOrder: 1,
    subcategories: DEFAULT_CATEGORY_SUBCATEGORIES.perfumes,
  },
  {
    id: 'jewellery',
    name: 'JEWELLERY',
    description:
      'Handcrafted kundan chokers, champagne-pearl earrings, bangles, bridal sets, and artificial jewellery pieces.',
    imageUrl: '/src/assets/images/cat_jewellery_1795592164751.jpg',
    bannerUrl: '/src/assets/images/cat_jewellery_1795592164751.jpg',
    iconName: 'Gem',
    isFeatured: true,
    isActive: true,
    sortOrder: 2,
    subcategories: DEFAULT_CATEGORY_SUBCATEGORIES.jewellery,
  },
  {
    id: 'cosmetics',
    name: 'MAKEUP & COSMETICS',
    description:
      'Rich lipsticks, foundations, face powders, eye makeup, botanical skincare, and beauty accessories curated for Pakistani skin tones.',
    imageUrl: '/src/assets/images/cat_cosmetics_1795592163702.jpg',
    bannerUrl: '/src/assets/images/cat_cosmetics_1795592163702.jpg',
    iconName: 'Palette',
    isFeatured: true,
    isActive: true,
    sortOrder: 3,
    subcategories: DEFAULT_CATEGORY_SUBCATEGORIES.cosmetics,
  },
];

export const STARTER_PRODUCTS: Product[] = [
  {
    id: 'poonch-royal-oud-amber',
    name: 'Royal Oud & Amber Extrait',
    brand: 'POONCH SIGNATURE',
    sku: 'PC-PRF-001',
    description:
      'A rich, long-lasting extrait de parfum crafted with smoky agarwood, golden amber resin, and warm spiced cardamom. Designed to linger gracefully from evening gatherings through late-night celebrations.',
    categoryId: 'perfumes',
    subcategory: 'Unisex Perfumes',
    price: 7800,
    discountPrice: 6450,
    stock: 18,
    offerLabel: 'Signature Offer',
    offerEnabled: true,
    offerStartDate: '',
    offerEndDate: '',
    imageUrl: '/src/assets/images/prod_oud_parfum_1795592166466.jpg',
    isAvailable: true,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    sortOrder: 1,
  },
  {
    id: 'poonch-chandbali-pearl-drops',
    name: 'Noor Champagne Pearl Chandbali',
    brand: 'NOOR HERITAGE',
    sku: 'PC-JWL-001',
    description:
      'Intricately sculpted 22k gold-plated filigree chandbali earrings finished with lustrous champagne freshwater pearls. Featherweight on the ear for weddings, Eid soirées, and festive formal wear.',
    categoryId: 'jewellery',
    subcategory: 'Earrings',
    price: 5400,
    discountPrice: 4590,
    stock: 12,
    offerLabel: 'Festive Edit',
    offerEnabled: true,
    offerStartDate: '',
    offerEndDate: '',
    imageUrl: '/src/assets/images/prod_kundan_set_1795592166366.jpg',
    isAvailable: true,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    sortOrder: 2,
  },
  {
    id: 'poonch-radiance-vitc-serum',
    name: 'Botanical Radiance Vitamin C Serum',
    brand: 'AURA BOTANICALS',
    sku: 'PC-COS-001',
    description:
      'Fast-absorbing 30ml brightening serum blending stabilized Vitamin C, multi-weight hyaluronic acid, and rosehip botanicals for glass-skin hydration under humid and dry Pakistani climates.',
    categoryId: 'cosmetics',
    subcategory: 'Skincare',
    price: 3600,
    discountPrice: 2950,
    stock: 24,
    offerLabel: 'Glow Deal',
    offerEnabled: true,
    offerStartDate: '',
    offerEndDate: '',
    imageUrl: '/src/assets/images/prod_serum_glow_1795592165994.jpg',
    isAvailable: true,
    isFeatured: true,
    isNewArrival: false,
    isBestSeller: true,
    sortOrder: 3,
  },
  {
    id: 'poonch-velvet-rosewood-lip',
    name: 'Velvet Matte Lipstick – Rosewood Crimson',
    brand: 'KASHMIR VELVET',
    sku: 'PC-COS-002',
    description:
      'One-stroke high-pigment velvet matte lip color enriched with sweet almond oil and Vitamin E. Glides effortlessly without feathering or drying for up to 10 hours of comfortable wear.',
    categoryId: 'cosmetics',
    subcategory: 'Lipsticks',
    price: 2450,
    discountPrice: null,
    stock: 30,
    offerLabel: '',
    offerEnabled: false,
    offerStartDate: '',
    offerEndDate: '',
    imageUrl: '/src/assets/images/prod_velvet_lip_1795592166768.jpg',
    isAvailable: true,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
    sortOrder: 4,
  },
  {
    id: 'poonch-kundan-bridal-choker',
    name: 'Maharani Kundan & Pearl Choker Set',
    brand: 'MAHARANI ATELIER',
    sku: 'PC-JWL-002',
    description:
      'Signature heirloom choker set featuring hand-set polki-cut stones, braided freshwater pearl borders, and matching dome jhumkas with adjustable dori tassel tie.',
    categoryId: 'jewellery',
    subcategory: 'Jewellery Sets',
    price: 12500,
    discountPrice: 10800,
    stock: 6,
    offerLabel: 'Bridal Preview',
    offerEnabled: true,
    offerStartDate: '',
    offerEndDate: '',
    imageUrl: '/src/assets/images/cat_jewellery_1795592164751.jpg',
    isAvailable: true,
    isFeatured: true,
    isNewArrival: false,
    isBestSeller: true,
    sortOrder: 5,
  },
  {
    id: 'poonch-saffron-rose-edp',
    name: 'Saffron & Damask Rose Eau de Parfum',
    brand: 'J. FRAGRANCE HOUSE',
    sku: 'PC-PRF-002',
    description:
      'Luminous floral-oriental fragrance opening with Kashmiri saffron threads and crisp bergamot over velvety Damascus rose petals and golden sandalwood.',
    categoryId: 'perfumes',
    subcategory: "Women's Perfumes",
    price: 6900,
    discountPrice: null,
    stock: 15,
    offerLabel: '',
    offerEnabled: false,
    offerStartDate: '',
    offerEndDate: '',
    imageUrl: '/src/assets/images/cat_perfumes_1795592164552.jpg',
    isAvailable: true,
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: false,
    sortOrder: 6,
  },
  {
    id: 'poonch-silk-complexion-trio',
    name: 'Silk Hydration & Pressed Glow Compact',
    brand: 'LUMIERE STUDIO',
    sku: 'PC-COS-003',
    description:
      'Complete radiant complexion edit pairing our Rose & Camellia Silk Moisturizer with the Champagne Pressed Illuminating Compact for a refined soft-focus finish.',
    categoryId: 'cosmetics',
    subcategory: 'Face Powders',
    price: 6200,
    discountPrice: 5250,
    stock: 14,
    offerLabel: 'Bundle Save',
    offerEnabled: true,
    offerStartDate: '',
    offerEndDate: '',
    imageUrl: '/src/assets/images/cat_cosmetics_1795592163702.jpg',
    isAvailable: true,
    isFeatured: false,
    isNewArrival: false,
    isBestSeller: false,
    sortOrder: 7,
  },
];

export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  brandName: 'POONCH COLLECTIONS',
  tagline: 'Beauty, Style & Fragrance – All in One Place.',
  logoUrl: '',
  faviconUrl: '',
  businessDescription:
    'POONCH COLLECTIONS curates refined cosmetics, handcrafted Pakistani & contemporary jewellery, and artisanal long-wear fragrances delivered nationwide with personal WhatsApp concierge care.',
  contactNumber: '+92 346 6726207',
  businessEmail: 'care@poonchcollections.pk',
  businessAddress: 'Pakistan · Nationwide Delivery',
  whatsappCountryCode: '92',
  whatsappNumber: '923466726207',
  welcomeMessage:
    'Assalam-o-Alaikum! I would like to inquire about products from POONCH COLLECTIONS.',
  orderMessageTemplate: 'POONCH COLLECTIONS – NEW ORDER',
  customRequestTemplate: 'POONCH COLLECTIONS – CUSTOM PRODUCT REQUEST',
  socialLinks: {
    instagram: 'https://instagram.com',
    facebook: 'https://facebook.com',
    tiktok: 'https://tiktok.com',
  },
  heroBanner: {
    heading: 'Timeless Beauty, Handcrafted Jewellery & Signature Fragrances',
    description:
      'Discover curated cosmetics, luminous gold-finish jewellery, and long-wear oriental perfumes — ordered effortlessly via WhatsApp.',
    imageUrl: HERO_IMAGE_PATH,
    ctaText: 'Explore Collection',
  },
  homepageSections: {
    promotionalBannerText:
      'Nationwide Delivery Across Pakistan · Personal WhatsApp Ordering Concierge',
    promotionalBannerEnabled: true,
    customRequestTitle: 'REQUEST ANY PRODUCT',
    customRequestDescription:
      "Can't find your desired product? Send us a picture and our team will help you find it.",
    showFeatured: true,
    showNewArrivals: true,
    showBestSellers: true,
  },
};

export function isSafeImageUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.toLowerCase().startsWith('data:')) return false;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeExternalUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const DEFAULT_HOMEPAGE_DESIGN: HomepageDesignConfig = {
  primaryColor: '#0E0E0E',
  secondaryColor: '#C5A059',
  backgroundColor: '#FAF7F2',
  surfaceColor: '#FFFFFF',
  textColor: '#0E0E0E',
  headingStyle: 'serif',
  buttonStyle: 'sharp',
  sectionSpacing: 'comfortable',
  cardLayout: 'editorial',
  imageAspectRatio: '4/3',
  headerStyle: 'light',
  footerStyle: 'dark',
};

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionBlock[] = [
  {
    id: 'sec-hero-slider',
    type: 'banner_slider',
    title: 'Timeless Beauty, Handcrafted Jewellery & Signature Fragrances',
    subtitle: 'Beauty, Style & Fragrance – All in One Place.',
    body: 'Discover curated cosmetics, luminous gold-finish jewellery, and long-wear oriental perfumes — ordered effortlessly via WhatsApp.',
    imageUrl: HERO_IMAGE_PATH,
    ctaText: 'Explore Collection',
    ctaLink: '/products',
    badgeText: 'POONCH COLLECTIONS · Pakistan',
    visible: true,
    order: 1,
    layout: 'split',
    productMode: 'featured',
    selectedProductIds: [],
    selectedCategoryIds: [],
    maxItems: 6,
    showAddToCart: true,
  },
  {
    id: 'sec-brand-promises',
    type: 'brand_promises',
    title: 'The Poonch Promise',
    subtitle: 'Curated Authenticity · Personal WhatsApp Ordering · Nationwide Delivery (PKR)',
    body: '',
    imageUrl: '',
    ctaText: '',
    ctaLink: '',
    badgeText: '',
    visible: true,
    order: 2,
    layout: 'grid',
    productMode: 'featured',
    selectedProductIds: [],
    selectedCategoryIds: [],
    maxItems: 3,
    showAddToCart: false,
  },
  {
    id: 'sec-featured-categories',
    type: 'featured_categories',
    title: 'Shop by Category',
    subtitle: 'The Houses',
    body: 'Explore our curated collections across Pakistan.',
    imageUrl: '',
    ctaText: 'View All Products',
    ctaLink: '/products',
    badgeText: '',
    visible: true,
    order: 3,
    layout: 'grid',
    productMode: 'featured',
    selectedProductIds: [],
    selectedCategoryIds: [],
    maxItems: 6,
    showAddToCart: false,
  },
  {
    id: 'sec-signature-products',
    type: 'product_showcase',
    title: 'Signature Creations',
    subtitle: 'Curated Edit',
    body: '',
    imageUrl: '',
    ctaText: 'Browse Complete Catalog',
    ctaLink: '/products',
    badgeText: '',
    visible: true,
    order: 4,
    layout: 'grid',
    productMode: 'featured',
    selectedProductIds: [],
    selectedCategoryIds: [],
    maxItems: 6,
    showAddToCart: true,
  },
  {
    id: 'sec-custom-request',
    type: 'custom_request',
    title: 'REQUEST ANY PRODUCT',
    subtitle: 'Bespoke Sourcing Service',
    body: "Can't find your desired product? Send us a picture and our team will help you find it.",
    imageUrl: '',
    ctaText: 'Send Picture & Request',
    ctaLink: '/request-product',
    badgeText: '',
    visible: true,
    order: 5,
    layout: 'split',
    productMode: 'featured',
    selectedProductIds: [],
    selectedCategoryIds: [],
    maxItems: 1,
    showAddToCart: false,
  },
  {
    id: 'sec-whatsapp-support',
    type: 'whatsapp_support',
    title: 'Personal Shopping Assistance on WhatsApp',
    subtitle: 'WhatsApp Order Support',
    body: 'Need shade matching for cosmetics, bridal jewellery pairing advice, or fragrance note recommendations? Speak directly with our team before placing your order.',
    imageUrl: '',
    ctaText: 'Chat on WhatsApp',
    ctaLink: '/contact',
    badgeText: '',
    visible: true,
    order: 6,
    layout: 'centered',
    productMode: 'featured',
    selectedProductIds: [],
    selectedCategoryIds: [],
    maxItems: 1,
    showAddToCart: false,
  },
];

export const DEFAULT_HOMEPAGE_CONFIG: HomepageConfigDocument = {
  id: 'published',
  sections: DEFAULT_HOMEPAGE_SECTIONS,
  design: DEFAULT_HOMEPAGE_DESIGN,
  versionNote: 'Default Atelier Layout',
  updatedByEmail: BOOTSTRAPPED_ADMIN_EMAIL,
};

export const DEFAULT_BANNERS: HomepageBanner[] = [
  {
    id: 'default-hero-banner',
    heading: 'Timeless Beauty, Handcrafted Jewellery & Signature Fragrances',
    description:
      'Discover curated cosmetics, luminous gold-finish jewellery, and long-wear oriental perfumes — ordered effortlessly via WhatsApp.',
    buttonText: 'Explore Collection',
    buttonDestination: '/products',
    desktopImageUrl: HERO_IMAGE_PATH,
    mobileImageUrl: HERO_IMAGE_PATH,
    backgroundColor: '#0E0E0E',
    isActive: true,
    sortOrder: 1,
    startDate: '',
    endDate: '',
  },
];

export const DEFAULT_WEBSITE_PAGES: WebsitePage[] = [
  {
    id: 'home',
    slug: 'home',
    title: 'Home',
    subtitle: 'Beauty, Style & Fragrance – All in One Place.',
    heroHeading: 'Timeless Beauty, Handcrafted Jewellery & Signature Fragrances',
    heroDescription:
      'Discover curated cosmetics, luminous gold-finish jewellery, and long-wear oriental perfumes — ordered effortlessly via WhatsApp.',
    heroImageUrl: HERO_IMAGE_PATH,
    bodyContent: '',
    faqItems: [],
    isVisible: true,
    showInNav: false,
    showInFooter: false,
    sortOrder: 1,
    isSystemPage: true,
  },
  {
    id: 'about',
    slug: 'about',
    title: 'About Us',
    subtitle: 'Our House · Curated Pakistani Luxury',
    heroHeading: 'Crafted for Confidence, Celebration & Everyday Grace',
    heroDescription:
      'POONCH COLLECTIONS curates refined cosmetics, handcrafted Pakistani & contemporary jewellery, and artisanal long-wear fragrances delivered nationwide with personal WhatsApp concierge care.',
    heroImageUrl: HERO_IMAGE_PATH,
    bodyContent:
      'Whether you are selecting a long-wear oud extrait for a winter nikah, pairing champagne-pearl chandbalis for festive evenings, or refreshing your daily skincare ritual, every item in our catalog is ordered personally with our team via WhatsApp so you receive honest guidance before confirmation.',
    faqItems: [],
    isVisible: true,
    showInNav: false,
    showInFooter: true,
    sortOrder: 2,
    isSystemPage: true,
  },
  {
    id: 'contact',
    slug: 'contact',
    title: 'Contact Us',
    subtitle: 'Concierge & Customer Support',
    heroHeading: 'Contact Us',
    heroDescription:
      'Need assistance with an order, delivery update, product details, or a complaint? Reach us directly on WhatsApp or log a formal support ticket.',
    heroImageUrl: '',
    bodyContent: '',
    faqItems: [],
    isVisible: true,
    showInNav: true,
    showInFooter: true,
    sortOrder: 3,
    isSystemPage: true,
  },
  {
    id: 'return-policy',
    slug: 'return-policy',
    title: 'Return & Exchange Policy',
    subtitle: 'Customer Care & Policy',
    heroHeading: 'Return & Exchange Policy',
    heroDescription:
      'Clear, transparent guidelines for Perfumes, Jewellery, and Makeup & Cosmetics orders. Every request is reviewed carefully by our store administration.',
    heroImageUrl: '',
    bodyContent: '',
    faqItems: [],
    isVisible: true,
    showInNav: true,
    showInFooter: true,
    sortOrder: 4,
    isSystemPage: true,
  },
  {
    id: 'reviews',
    slug: 'reviews',
    title: 'Customer Reviews',
    subtitle: 'Authentic Feedback',
    heroHeading: 'Customer Reviews & Ratings',
    heroDescription:
      'Real reviews submitted by verified shoppers across Perfumes, Jewellery, and Makeup & Cosmetics.',
    heroImageUrl: '',
    bodyContent: '',
    faqItems: [],
    isVisible: true,
    showInNav: true,
    showInFooter: true,
    sortOrder: 5,
    isSystemPage: true,
  },
  {
    id: 'faq',
    slug: 'faq',
    title: 'Frequently Asked Questions',
    subtitle: 'Help & Ordering Guide',
    heroHeading: 'Frequently Asked Questions',
    heroDescription:
      'Answers about WhatsApp ordering, PKR pricing, nationwide shipping, custom sourcing requests, and return guidelines.',
    heroImageUrl: '',
    bodyContent:
      'Everything you need to know before ordering with POONCH COLLECTIONS across Pakistan.',
    faqItems: [
      {
        question: 'How do I place an order on Poonch Collections?',
        answer:
          'Add your chosen items to the cart (or tap Order on WhatsApp on any product), enter your valid Pakistani mobile number, and tap Order on WhatsApp. Your complete itemized order opens automatically in WhatsApp so you only press Send.',
      },
      {
        question: 'Do you deliver all across Pakistan?',
        answer:
          'Yes. We ship Perfumes, Jewellery, and Makeup & Cosmetics nationwide across Pakistan with prices clearly listed in PKR. Delivery timelines and courier charges are confirmed directly with you on WhatsApp.',
      },
      {
        question: 'Can I request an item not currently shown in the catalog?',
        answer:
          'Yes! Use our Request Any Product page to upload a photo or describe any perfume, cosmetic shade, or jewellery piece, and our sourcing concierge will reply on WhatsApp.',
      },
      {
        question: 'What if I receive a damaged, defective, or wrong item?',
        answer:
          'Please report damaged, defective, incorrect, or missing items within 24 hours of delivery via our Return & Exchange Policy page or WhatsApp Customer Support with photos for store administration review.',
      },
    ],
    isVisible: true,
    showInNav: false,
    showInFooter: true,
    sortOrder: 6,
    isSystemPage: true,
  },
];
