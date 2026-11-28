import type { Timestamp } from 'firebase/firestore';

export interface Product {
  id: string;
  name: string;
  brand?: string;
  sku?: string;
  description: string;
  categoryId: string;
  subcategory: string;
  price: number;
  discountPrice: number | null;
  stock?: number | null;
  offerLabel?: string;
  offerEnabled?: boolean;
  offerStartDate?: string;
  offerEndDate?: string;
  imageUrl: string;
  images?: string[];
  specifications?: string[];
  variations?: string[];
  onSale?: boolean;
  isAvailable: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller?: boolean;
  sortOrder: number;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  bannerUrl?: string;
  iconName?: string;
  isFeatured?: boolean;
  isActive: boolean;
  sortOrder: number;
  subcategories?: string[];
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface SocialLinks {
  instagram: string;
  facebook: string;
  tiktok: string;
}

export interface HeroBannerConfig {
  heading: string;
  description: string;
  imageUrl: string;
  ctaText: string;
}

export interface HomepageSectionsConfig {
  promotionalBannerText: string;
  promotionalBannerEnabled: boolean;
  customRequestTitle: string;
  customRequestDescription: string;
  showFeatured: boolean;
  showNewArrivals: boolean;
  showBestSellers: boolean;
}

export interface PublicSettings {
  brandName: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
  businessDescription: string;
  contactNumber: string;
  businessEmail: string;
  businessAddress: string;
  whatsappCountryCode: string;
  whatsappNumber: string;
  welcomeMessage: string;
  orderMessageTemplate: string;
  customRequestTemplate: string;
  socialLinks: SocialLinks;
  heroBanner: HeroBannerConfig;
  homepageSections: HomepageSectionsConfig;
  updatedAt?: Timestamp | Date | string;
}

export interface AdminSettings {
  adminNotes: string;
  requireConfirmationNotice: boolean;
  appCheckSiteKey: string;
  updatedAt?: Timestamp | Date | string;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  role: 'owner' | 'admin';
  createdAt?: Timestamp | Date | string;
}

export interface CartItem {
  productId: string;
  name: string;
  brand?: string;
  categoryName: string;
  price: number;
  discountPrice: number | null;
  imageUrl: string;
  quantity: number;
}

export interface OrderCustomerDetails {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  city?: string;
  area?: string;
  notes: string;
}

export interface AnalyticsEvent {
  id: string;
  eventType: 'whatsapp_click';
  source: string;
  path: string;
  isCatalogPage: boolean;
  pulseActive: boolean;
  createdAt?: Timestamp | Date | string;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'packed'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod =
  | 'Cash on Delivery'
  | 'Bank Transfer / Advance'
  | 'WhatsApp Confirmation';

export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'cod_due' | 'refunded';

export interface OrderProductItem {
  productId: string;
  name: string;
  brand?: string;
  categoryName: string;
  imageUrl: string;
  unitPrice: number;
  discountPrice: number | null;
  effectiveUnitPrice: number;
  quantity: number;
  lineSubtotal: number;
  lineTotal: number;
}

export interface OrderStatusRecord {
  orderId: string;
  customerFirstName: string;
  status: OrderStatus;
  itemsSummary: string;
  totalAmountPkr: number;
  courierName: string;
  trackingNumber: string;
  statusNote: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface OrderRecord {
  orderId: string;
  invoiceNumber: string;
  customerDetails: Required<OrderCustomerDetails>;
  products: OrderProductItem[];
  quantities: Record<string, number>;
  totalQuantity: number;
  subtotal: number;
  discount: number;
  deliveryCharges: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  invoicePdfUrl: string;
  orderStatus: OrderStatus;
  accessToken: string;
  courierName: string;
  trackingNumber: string;
  statusNote: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface PublicInvoiceRecord {
  accessToken: string;
  orderId: string;
  invoiceNumber: string;
  brandName: string;
  customerDetails: Required<OrderCustomerDetails>;
  products: OrderProductItem[];
  totalQuantity: number;
  subtotal: number;
  discount: number;
  deliveryCharges: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  invoicePdfUrl: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface ProductReview {
  id: string;
  productId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  createdAt?: Timestamp | Date | string;
}

export type CustomerReviewStatus = 'pending' | 'approved' | 'rejected';

export interface CustomerReview {
  id: string;
  customerName: string;
  rating: number;
  productName: string;
  productId: string;
  categoryId: string;
  comment: string;
  imageUrl: string;
  status: CustomerReviewStatus;
  isVerifiedPurchase: boolean;
  adminNote: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export type ComplaintCategory =
  | 'Order inquiry'
  | 'Product info'
  | 'Delivery complaint'
  | 'Damaged product'
  | 'Wrong product'
  | 'Return & exchange'
  | 'General feedback';

export type ComplaintStatus =
  | 'new'
  | 'under_review'
  | 'in_progress'
  | 'resolved'
  | 'rejected';

export interface CustomerComplaint {
  id: string;
  referenceId: string;
  customerName: string;
  customerPhone: string;
  orderNumber: string;
  category: ComplaintCategory;
  productName: string;
  description: string;
  imageUrl: string;
  status: ComplaintStatus;
  adminNotes: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export type ReturnExchangeRequestType = 'return' | 'exchange';

export type ReturnExchangeIssueCategory =
  | 'damaged_defective'
  | 'incorrect_product'
  | 'missing_item'
  | 'exchange_variant'
  | 'other';

export type ReturnExchangeStatus =
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'completed'
  | 'rejected';

export interface ReturnExchangeRequest {
  id: string;
  referenceId: string;
  requestType: ReturnExchangeRequestType;
  customerName: string;
  customerPhone: string;
  orderNumber: string;
  productName: string;
  issueCategory: ReturnExchangeIssueCategory;
  issueDescription: string;
  imageUrl: string;
  status: ReturnExchangeStatus;
  adminNotes: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface HomepageBanner {
  id: string;
  heading: string;
  description: string;
  buttonText: string;
  buttonDestination: string;
  desktopImageUrl: string;
  mobileImageUrl: string;
  backgroundColor: string;
  isActive: boolean;
  sortOrder: number;
  startDate: string;
  endDate: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export type HomepageSectionType =
  | 'banner_slider'
  | 'brand_promises'
  | 'featured_categories'
  | 'product_showcase'
  | 'custom_request'
  | 'whatsapp_support'
  | 'image_text'
  | 'promo_announcement'
  | 'brand_intro'
  | 'special_offer'
  | 'testimonials'
  | 'social_showcase'
  | 'custom_content';

export type HomepageProductMode =
  | 'featured'
  | 'arrivals'
  | 'bestsellers'
  | 'offers'
  | 'manual'
  | 'category';

export interface HomepageSectionBlock {
  id: string;
  type: HomepageSectionType;
  title: string;
  subtitle: string;
  body: string;
  imageUrl: string;
  ctaText: string;
  ctaLink: string;
  badgeText: string;
  visible: boolean;
  order: number;
  layout: 'grid' | 'carousel' | 'split' | 'centered';
  productMode: HomepageProductMode;
  selectedProductIds: string[];
  selectedCategoryIds: string[];
  maxItems: number;
  showAddToCart: boolean;
}

export interface HomepageDesignConfig {
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  headingStyle: 'serif' | 'sans';
  buttonStyle: 'sharp' | 'rounded';
  sectionSpacing: 'compact' | 'comfortable' | 'spacious';
  cardLayout: 'editorial' | 'minimal' | 'bordered';
  imageAspectRatio: '4/3' | '1/1' | '3/4';
  headerStyle: 'light' | 'dark';
  footerStyle: 'dark' | 'cream';
}

export interface HomepageConfigDocument {
  id: string;
  sections: HomepageSectionBlock[];
  design: HomepageDesignConfig;
  versionNote: string;
  publishedAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
  updatedByEmail: string;
}

export interface HomepageVersionSnapshot {
  id: string;
  sections: HomepageSectionBlock[];
  design: HomepageDesignConfig;
  versionNote: string;
  updatedByEmail: string;
  createdAt?: Timestamp | Date | string;
}

export interface WebsiteFaqItem {
  question: string;
  answer: string;
}

export interface WebsitePage {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  heroHeading: string;
  heroDescription: string;
  heroImageUrl: string;
  bodyContent: string;
  faqItems: WebsiteFaqItem[];
  isVisible: boolean;
  showInNav: boolean;
  showInFooter: boolean;
  sortOrder: number;
  isSystemPage: boolean;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export type MediaFolder =
  | 'products'
  | 'categories'
  | 'banners'
  | 'sections'
  | 'pages'
  | 'general';

export interface MediaLibraryItem {
  id: string;
  name: string;
  url: string;
  storagePath: string;
  folder: MediaFolder;
  linkedEntityType: string;
  linkedEntityId: string;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  actorUid: string;
  actorEmail: string;
  createdAt?: Timestamp | Date | string;
}
