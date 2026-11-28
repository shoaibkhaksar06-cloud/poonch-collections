import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { HERO_IMAGE_PATH } from '../data/seedCatalog';
import { CategoryIcon, getCategoryRoute } from '../lib/categoryIcons';
import { customerReviewService } from '../services/supportService';
import {
  buildTrackOrderWhatsAppUrl,
  buildWhatsAppUrl,
  isOfferActive,
} from '../lib/whatsapp';
import type {
  Category,
  CustomerReview,
  HomepageBanner,
  HomepageConfigDocument,
  HomepageSectionBlock,
  Product,
  PublicSettings,
} from '../types/store';
import { ProductCard } from './ProductCard';
import { SafeImage } from './SafeImage';

type ShowcaseTab = 'featured' | 'arrivals' | 'offers' | 'bestsellers';

interface HomepageRendererProps {
  config: HomepageConfigDocument;
  banners: HomepageBanner[];
  categories: Category[];
  products: Product[];
  settings: PublicSettings;
  loadingCatalog?: boolean;
  isPreview?: boolean;
  previewDevice?: 'desktop' | 'tablet' | 'mobile';
}

function isBannerScheduledActive(banner: HomepageBanner): boolean {
  if (!banner.isActive) return false;
  const today = new Date().toISOString().slice(0, 10);
  if (banner.startDate && today < banner.startDate) return false;
  if (banner.endDate && today > banner.endDate) return false;
  return true;
}

function SmartActionLink({
  to,
  className,
  style,
  children,
}: {
  to: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const dest = (to || '/products').trim();
  if (dest.startsWith('http://') || dest.startsWith('https://')) {
    return (
      <a
        href={dest}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        style={style}
      >
        {children}
      </a>
    );
  }
  return (
    <Link to={dest} className={className} style={style}>
      {children}
    </Link>
  );
}

export function HomepageRenderer({
  config,
  banners,
  categories,
  products,
  settings,
  loadingCatalog = false,
  isPreview = false,
  previewDevice = 'desktop',
}: HomepageRendererProps) {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('featured');
  const [bannerIndex, setBannerIndex] = useState(0);
  const [approvedReviews, setApprovedReviews] = useState<CustomerReview[]>([]);

  const design = config.design;
  const primaryColor = design.primaryColor || '#C5A059';
  const secondaryColor = design.secondaryColor || '#0E0E0E';
  const backgroundColor = design.backgroundColor || '#FAF7F2';
  const surfaceColor = design.surfaceColor || '#FFFFFF';
  const textColor = design.textColor || '#0E0E0E';
  const headingClass = design.headingStyle === 'sans' ? 'font-sans' : 'font-serif';
  const radiusClass = design.buttonStyle === 'rounded' ? 'rounded-md' : '';

  const sectionPadY =
    design.sectionSpacing === 'compact'
      ? 'py-10'
      : design.sectionSpacing === 'spacious'
        ? 'py-20'
        : 'py-16';

  const activeBanners = useMemo(() => {
    const valid = banners.filter(isBannerScheduledActive);
    if (valid.length > 0) return valid;
    return [
      {
        id: 'fallback-hero',
        heading: settings.heroBanner.heading || 'Timeless Beauty, Handcrafted Jewellery & Signature Fragrances',
        description:
          settings.heroBanner.description ||
          'Discover curated cosmetics, luminous gold-finish jewellery, and long-wear oriental perfumes — ordered effortlessly via WhatsApp.',
        buttonText: settings.heroBanner.ctaText || 'Explore Collection',
        buttonDestination: '/products',
        desktopImageUrl: settings.heroBanner.imageUrl || HERO_IMAGE_PATH,
        mobileImageUrl: settings.heroBanner.imageUrl || HERO_IMAGE_PATH,
        backgroundColor: '#0E0E0E',
        isActive: true,
        sortOrder: 1,
        startDate: '',
        endDate: '',
      },
    ];
  }, [banners, settings.heroBanner]);

  useEffect(() => {
    setBannerIndex((prev) => (prev >= activeBanners.length ? 0 : prev));
  }, [activeBanners.length]);

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % activeBanners.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [activeBanners.length]);

  const hasTestimonialsSection = config.sections.some(
    (s) => s.visible && s.type === 'testimonials'
  );

  useEffect(() => {
    if (!hasTestimonialsSection) return;
    const unsub = customerReviewService.subscribeApproved(
      (list) => setApprovedReviews(list.slice(0, 6)),
      () => {}
    );
    return () => unsub();
  }, [hasTestimonialsSection]);

  const featuredProducts = useMemo(
    () => products.filter((p) => p.isFeatured),
    [products]
  );
  const newArrivals = useMemo(
    () => products.filter((p) => p.isNewArrival),
    [products]
  );
  const specialOffers = useMemo(
    () => products.filter((p) => isOfferActive(p) || p.onSale),
    [products]
  );
  const bestSellers = useMemo(
    () => products.filter((p) => p.isBestSeller || p.isFeatured),
    [products]
  );

  const whatsappContactUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    settings.welcomeMessage || 'Assalam-o-Alaikum! I would like to browse POONCH COLLECTIONS.'
  );
  const trackOrderWhatsappUrl = buildTrackOrderWhatsAppUrl(settings.whatsappNumber);

  const resolveSectionProducts = (section: HomepageSectionBlock): Product[] => {
    const cap = Math.max(1, Math.min(24, section.maxItems || 6));
    if (section.productMode === 'manual' && section.selectedProductIds.length > 0) {
      const picked = section.selectedProductIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p));
      return (picked.length > 0 ? picked : products).slice(0, cap);
    }
    if (section.productMode === 'category' && section.selectedCategoryIds.length > 0) {
      const catSet = new Set(section.selectedCategoryIds);
      return products.filter((p) => catSet.has(p.categoryId)).slice(0, cap);
    }
    if (section.productMode === 'arrivals') {
      return (newArrivals.length > 0 ? newArrivals : products).slice(0, cap);
    }
    if (section.productMode === 'bestsellers') {
      return (bestSellers.length > 0 ? bestSellers : products).slice(0, cap);
    }
    if (section.productMode === 'offers') {
      return (specialOffers.length > 0 ? specialOffers : products).slice(0, cap);
    }

    // Default interactive showcase tabs mode
    let list = featuredProducts;
    if (activeTab === 'arrivals') list = newArrivals;
    if (activeTab === 'offers') list = specialOffers;
    if (activeTab === 'bestsellers') list = bestSellers;
    return (list.length > 0 ? list : products).slice(0, cap);
  };

  const sortedSections = useMemo(
    () =>
      [...config.sections]
        .filter((s) => s.visible)
        .sort((a, b) => (a.order ?? 99) - (b.order ?? 99)),
    [config.sections]
  );

  const renderSection = (section: HomepageSectionBlock) => {
    switch (section.type) {
      case 'banner_slider': {
        const banner = activeBanners[bannerIndex] || activeBanners[0];
        const useMobileImg =
          previewDevice === 'mobile' && banner.mobileImageUrl
            ? banner.mobileImageUrl
            : banner.desktopImageUrl || HERO_IMAGE_PATH;
        return (
          <section
            key={section.id}
            style={{ backgroundColor: banner.backgroundColor || secondaryColor }}
            className="relative text-[#FAF7F2] overflow-hidden"
          >
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-6 px-4 sm:px-6 lg:px-10 py-14 lg:py-24 flex flex-col justify-center">
                <p
                  className="text-xs tracking-[0.2em] uppercase font-medium mb-4"
                  style={{ color: primaryColor }}
                >
                  {section.subtitle || `${settings.brandName} · Pakistan`}
                </p>
                <h1
                  className={`${headingClass} text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.08] tracking-tight text-white`}
                >
                  {banner.heading}
                </h1>
                <p className="mt-4 font-serif italic text-xl text-[#E5D3B3]">
                  {settings.tagline}
                </p>
                <p className="mt-4 text-sm sm:text-base text-[#D6D3D1] max-w-xl leading-relaxed">
                  {banner.description}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <SmartActionLink
                    to={banner.buttonDestination || '/products'}
                    style={{ backgroundColor: primaryColor, color: '#0E0E0E' }}
                    className={`inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold tracking-wide hover:opacity-90 transition-opacity whitespace-nowrap ${radiusClass}`}
                  >
                    {banner.buttonText || 'Explore Collection'}
                    <ArrowRight className="w-4 h-4" />
                  </SmartActionLink>
                  <Link
                    to="/request-product"
                    className={`inline-flex items-center gap-2 px-6 py-3.5 border border-[#44403C] text-[#FAF7F2] text-sm font-medium hover:border-[#C5A059] hover:text-[#C5A059] transition-colors whitespace-nowrap ${radiusClass}`}
                  >
                    Request Custom Product
                  </Link>
                </div>

                {activeBanners.length > 1 && (
                  <div className="mt-8 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setBannerIndex(
                          (prev) => (prev - 1 + activeBanners.length) % activeBanners.length
                        )
                      }
                      aria-label="Previous banner slide"
                      className="w-8 h-8 border border-[#44403C] flex items-center justify-center text-[#FAF7F2] hover:border-[#C5A059] cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="flex items-center gap-1.5">
                      {activeBanners.map((b, i) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setBannerIndex(i)}
                          aria-label={`Slide ${i + 1}`}
                          className={`h-2 transition-all cursor-pointer ${
                            i === bannerIndex ? 'w-6 bg-[#C5A059]' : 'w-2 bg-[#57534E]'
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setBannerIndex((prev) => (prev + 1) % activeBanners.length)}
                      aria-label="Next banner slide"
                      className="w-8 h-8 border border-[#44403C] flex items-center justify-center text-[#FAF7F2] hover:border-[#C5A059] cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="lg:col-span-6 relative min-h-[280px] sm:min-h-[380px] lg:min-h-[540px]">
                <picture className="w-full h-full block">
                  {banner.mobileImageUrl && previewDevice !== 'desktop' && (
                    <source media="(max-width: 767px)" srcSet={banner.mobileImageUrl} />
                  )}
                  <SafeImage
                    src={useMobileImg}
                    alt={banner.heading || `${settings.brandName} showcase`}
                    priority
                    className="w-full h-full object-cover lg:absolute lg:inset-0"
                  />
                </picture>
                <div
                  className="hidden lg:block absolute inset-y-0 left-0 w-24 pointer-events-none"
                  style={{
                    backgroundImage: `linear-gradient(to right, ${banner.backgroundColor || secondaryColor}, transparent)`,
                  }}
                />
              </div>
            </div>
          </section>
        );
      }

      case 'brand_promises':
        return (
          <section
            key={section.id}
            style={{ backgroundColor: surfaceColor }}
            className="border-b border-[#E6DEC8]"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="flex items-start gap-3.5">
                <Sparkles className="w-5 h-5 shrink-0 mt-0.5" style={{ color: primaryColor }} strokeWidth={1.6} />
                <div>
                  <h2 className={`${headingClass} text-lg font-semibold`}>Curated Authenticity</h2>
                  <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
                    Handpicked cosmetics, bridal &amp; daily jewellery, and long-lasting perfumes vetted for quality.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <MessageCircle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: primaryColor }} strokeWidth={1.6} />
                <div>
                  <h2 className={`${headingClass} text-lg font-semibold`}>Personal WhatsApp Ordering</h2>
                  <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
                    No complicated checkout or online card required — confirm every order directly with our team.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <Truck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: primaryColor }} strokeWidth={1.6} />
                <div>
                  <h2 className={`${headingClass} text-lg font-semibold`}>Nationwide Delivery (PKR)</h2>
                  <p className="text-sm text-[#57534E] mt-1 leading-relaxed">
                    Transparent pricing in Pakistani Rupees with careful packaging across all cities in Pakistan.
                  </p>
                </div>
              </div>
            </div>
          </section>
        );

      case 'featured_categories': {
        const pickedCats =
          section.selectedCategoryIds.length > 0
            ? section.selectedCategoryIds
                .map((id) => categories.find((c) => c.id === id))
                .filter((c): c is Category => Boolean(c))
            : categories.filter((c) => c.isFeatured !== false);
        const visibleCats = (pickedCats.length > 0 ? pickedCats : categories).slice(
          0,
          Math.max(1, section.maxItems || 6)
        );
        return (
          <section key={section.id} className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${sectionPadY}`}>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p
                  className="text-xs tracking-[0.18em] uppercase font-medium"
                  style={{ color: primaryColor }}
                >
                  {section.subtitle || 'The Houses'}
                </p>
                <h2 className={`${headingClass} text-3xl sm:text-4xl font-semibold mt-1`}>
                  {section.title || 'Shop by Category'}
                </h2>
                {section.body && (
                  <p className="mt-2 text-sm text-[#57534E] max-w-2xl">{section.body}</p>
                )}
              </div>
              <SmartActionLink
                to={section.ctaLink || '/products'}
                className="inline-flex items-center gap-1.5 text-sm font-medium hover:text-[#A6823D] transition-colors"
              >
                {section.ctaText || 'View All Products'}
                <ArrowRight className="w-4 h-4" />
              </SmartActionLink>
            </div>

            <div
              className={
                section.layout === 'carousel'
                  ? 'flex gap-6 overflow-x-auto pb-4 snap-x snap-mandatory'
                  : 'grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8'
              }
            >
              {visibleCats.map((cat) => (
                <Link
                  key={cat.id}
                  to={getCategoryRoute(cat.id)}
                  style={{ backgroundColor: surfaceColor }}
                  className={`group relative block border border-[#E6DEC8] overflow-hidden hover:shadow-[0_14px_34px_rgba(14,14,14,0.08)] transition-all duration-200 ${radiusClass} ${
                    section.layout === 'carousel' ? 'min-w-[280px] sm:min-w-[320px] snap-start' : ''
                  }`}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3EDE2] relative">
                    <SafeImage
                      src={cat.imageUrl}
                      alt={cat.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                    <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between text-white">
                      <div className="flex items-center gap-2">
                        <CategoryIcon name={cat.iconName} className="w-4 h-4 text-[#E5D3B3]" />
                        <h3 className={`${headingClass} text-2xl font-semibold`}>{cat.name}</h3>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#E5D3B3] group-hover:translate-x-1 transition-transform">
                        Explore <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                  <div className="p-5">
                    <p className="text-sm text-[#57534E] line-clamp-2 leading-relaxed">
                      {cat.description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );
      }

      case 'product_showcase': {
        const showcasedProducts = resolveSectionProducts(section);
        const showTabs = section.productMode === 'featured';
        return (
          <section
            key={section.id}
            style={{ backgroundColor: surfaceColor }}
            className={`border-y border-[#E6DEC8] ${sectionPadY}`}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
                <div>
                  <p
                    className="text-xs tracking-[0.18em] uppercase font-medium"
                    style={{ color: primaryColor }}
                  >
                    {section.subtitle || 'Curated Edit'}
                  </p>
                  <h2 className={`${headingClass} text-3xl sm:text-4xl font-semibold mt-1`}>
                    {section.title || 'Signature Creations'}
                  </h2>
                  {section.body && (
                    <p className="mt-2 text-sm text-[#57534E] max-w-xl">{section.body}</p>
                  )}
                </div>

                {showTabs && (
                  <div
                    role="tablist"
                    aria-label="Collection views"
                    style={{ backgroundColor }}
                    className="flex flex-wrap items-center gap-1.5 p-1 border border-[#E6DEC8]"
                  >
                    {settings.homepageSections.showFeatured && (
                      <button
                        role="tab"
                        aria-selected={activeTab === 'featured'}
                        type="button"
                        onClick={() => setActiveTab('featured')}
                        className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          activeTab === 'featured'
                            ? 'bg-[#0E0E0E] text-[#FAF7F2]'
                            : 'text-[#57534E] hover:text-[#0E0E0E]'
                        }`}
                      >
                        Featured
                      </button>
                    )}
                    {settings.homepageSections.showNewArrivals && (
                      <button
                        role="tab"
                        aria-selected={activeTab === 'arrivals'}
                        type="button"
                        onClick={() => setActiveTab('arrivals')}
                        className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          activeTab === 'arrivals'
                            ? 'bg-[#0E0E0E] text-[#FAF7F2]'
                            : 'text-[#57534E] hover:text-[#0E0E0E]'
                        }`}
                      >
                        Latest Arrivals
                      </button>
                    )}
                    {settings.homepageSections.showBestSellers && (
                      <button
                        role="tab"
                        aria-selected={activeTab === 'bestsellers'}
                        type="button"
                        onClick={() => setActiveTab('bestsellers')}
                        className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          activeTab === 'bestsellers'
                            ? 'bg-[#0E0E0E] text-[#FAF7F2]'
                            : 'text-[#57534E] hover:text-[#0E0E0E]'
                        }`}
                      >
                        Best Sellers
                      </button>
                    )}
                    <button
                      role="tab"
                      aria-selected={activeTab === 'offers'}
                      type="button"
                      onClick={() => setActiveTab('offers')}
                      className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeTab === 'offers'
                          ? 'bg-[#0E0E0E] text-[#FAF7F2]'
                          : 'text-[#57534E] hover:text-[#0E0E0E]'
                      }`}
                    >
                      Special Offers
                    </button>
                  </div>
                )}
              </div>

              {loadingCatalog ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="bg-[#FAF7F2] border border-[#E6DEC8] h-96 animate-pulse" />
                  ))}
                </div>
              ) : showcasedProducts.length === 0 ? (
                <div className="text-center py-14 bg-[#FAF7F2] border border-[#E6DEC8] p-8">
                  <p className={`${headingClass} text-2xl font-semibold`}>
                    No items currently listed in this section
                  </p>
                  <p className="text-sm text-[#57534E] mt-2">
                    Explore our full catalog or send us a picture of any product you are looking for.
                  </p>
                  <Link
                    to="/products"
                    className={`mt-5 inline-flex items-center gap-2 px-5 py-2.5 bg-[#0E0E0E] text-white text-xs font-medium ${radiusClass}`}
                  >
                    Browse All Products
                  </Link>
                </div>
              ) : (
                <div
                  className={
                    section.layout === 'carousel'
                      ? 'flex gap-6 overflow-x-auto pb-4 snap-x snap-mandatory'
                      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8'
                  }
                >
                  {showcasedProducts.map((product) => (
                    <div
                      key={product.id}
                      className={
                        section.layout === 'carousel'
                          ? 'min-w-[270px] sm:min-w-[320px] snap-start'
                          : ''
                      }
                    >
                      <ProductCard
                        product={product}
                        cardLayout={design.cardLayout}
                        imageAspectRatio={design.imageAspectRatio}
                        buttonStyle={design.buttonStyle}
                        showAddToCart={section.showAddToCart}
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-10 text-center">
                <SmartActionLink
                  to={section.ctaLink || '/products'}
                  className={`inline-flex items-center gap-2 px-7 py-3 border border-[#0E0E0E] text-[#0E0E0E] text-sm font-medium hover:bg-[#0E0E0E] hover:text-white transition-colors ${radiusClass}`}
                >
                  {section.ctaText || `Browse Complete Catalog (${products.length} Items)`}
                  <ArrowRight className="w-4 h-4" />
                </SmartActionLink>
              </div>
            </div>
          </section>
        );
      }

      case 'custom_request':
        return (
          <section key={section.id} className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${sectionPadY}`}>
            <div
              style={{ backgroundColor: secondaryColor }}
              className={`text-[#FAF7F2] p-8 sm:p-12 lg:p-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center ${radiusClass}`}
            >
              <div className="lg:col-span-8">
                <div
                  className="flex items-center gap-2 text-xs tracking-[0.18em] uppercase font-medium mb-3"
                  style={{ color: primaryColor }}
                >
                  <Camera className="w-4 h-4" />
                  <span>{section.subtitle || 'Bespoke Sourcing Service'}</span>
                </div>
                <h2 className={`${headingClass} text-3xl sm:text-4xl font-semibold text-white`}>
                  {section.title || settings.homepageSections.customRequestTitle || 'REQUEST ANY PRODUCT'}
                </h2>
                <p className="mt-3 text-base text-[#D6D3D1] max-w-2xl leading-relaxed">
                  {section.body || settings.homepageSections.customRequestDescription}
                </p>
              </div>
              <div className="lg:col-span-4 flex lg:justify-end">
                <SmartActionLink
                  to={section.ctaLink || '/request-product'}
                  style={{ backgroundColor: primaryColor, color: '#0E0E0E' }}
                  className={`inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold tracking-wide hover:opacity-90 transition-opacity whitespace-nowrap ${radiusClass}`}
                >
                  {section.ctaText || 'Send Picture & Request'}
                  <ArrowRight className="w-4 h-4" />
                </SmartActionLink>
              </div>
            </div>
          </section>
        );

      case 'whatsapp_support':
        return (
          <section key={section.id} className="bg-[#F3EDE2] border-t border-[#E6DEC8] py-14">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
              <div className={`bg-white border border-[#E6DEC8] p-6 sm:p-9 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6 ${radiusClass}`}>
                <div className="max-w-xl">
                  <p className="text-xs tracking-[0.18em] uppercase text-[#15803D] font-semibold">
                    {section.subtitle || 'WhatsApp Order Support'}
                  </p>
                  <h2 className={`${headingClass} text-2xl sm:text-3xl font-semibold text-[#0E0E0E] mt-1`}>
                    Track Your Order
                  </h2>
                  <p className="mt-2 text-sm sm:text-base text-[#57534E] leading-relaxed">
                    Need an update on your order? Contact us directly on WhatsApp.
                  </p>
                </div>
                <div className="w-full md:w-auto shrink-0">
                  {trackOrderWhatsappUrl ? (
                    <a
                      href={trackOrderWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`w-full md:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold tracking-wide transition-colors shadow-sm ${radiusClass}`}
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      Track Order on WhatsApp
                    </a>
                  ) : (
                    <Link
                      to="/contact"
                      className={`w-full md:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold tracking-wide transition-colors shadow-sm ${radiusClass}`}
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      Track Order on WhatsApp
                    </Link>
                  )}
                </div>
              </div>

              <div className="text-center">
                <ShieldCheck className="w-7 h-7 mx-auto mb-3" style={{ color: primaryColor }} strokeWidth={1.5} />
                <h2 className={`${headingClass} text-3xl font-semibold text-[#0E0E0E]`}>
                  {section.title || 'Personal Shopping Assistance on WhatsApp'}
                </h2>
                <p className="mt-3 text-sm sm:text-base text-[#57534E] max-w-xl mx-auto leading-relaxed">
                  {section.body ||
                    'Need shade matching for cosmetics, bridal jewellery pairing advice, or fragrance note recommendations? Speak directly with our team before placing your order.'}
                </p>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
                  {whatsappContactUrl ? (
                    <a
                      href={whatsappContactUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-2 px-6 py-3 bg-[#0E0E0E] text-white text-sm font-medium hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors ${radiusClass}`}
                    >
                      <MessageCircle className="w-4 h-4" />
                      {section.ctaText || 'Chat on WhatsApp'}
                    </a>
                  ) : (
                    <Link
                      to="/contact"
                      className={`inline-flex items-center gap-2 px-6 py-3 bg-[#0E0E0E] text-white text-sm font-medium hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors ${radiusClass}`}
                    >
                      <MessageCircle className="w-4 h-4" />
                      Contact Concierge
                    </Link>
                  )}
                  <Link
                    to="/reviews"
                    className={`inline-flex items-center gap-2 px-5 py-3 border border-[#0E0E0E] text-[#0E0E0E] text-sm font-medium hover:bg-white transition-colors ${radiusClass}`}
                  >
                    Customer Reviews
                  </Link>
                  <Link
                    to="/return-policy"
                    className={`inline-flex items-center gap-2 px-5 py-3 border border-[#0E0E0E] text-[#0E0E0E] text-sm font-medium hover:bg-white transition-colors ${radiusClass}`}
                  >
                    Return &amp; Exchange Policy
                  </Link>
                  <Link
                    to="/contact"
                    className={`inline-flex items-center gap-2 px-5 py-3 border border-[#0E0E0E] text-[#0E0E0E] text-sm font-medium hover:bg-white transition-colors ${radiusClass}`}
                  >
                    Contact &amp; Support
                  </Link>
                  <Link
                    to="/about"
                    className={`inline-flex items-center gap-2 px-5 py-3 border border-[#0E0E0E] text-[#0E0E0E] text-sm font-medium hover:bg-white transition-colors ${radiusClass}`}
                  >
                    Our Story
                  </Link>
                </div>
              </div>
            </div>
          </section>
        );

      case 'promo_announcement':
        return (
          <section key={section.id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div
              style={{ backgroundColor: secondaryColor }}
              className={`text-white px-6 py-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${radiusClass}`}
            >
              <div>
                {section.badgeText && (
                  <span
                    className="inline-block text-[11px] font-bold uppercase tracking-[0.16em] mb-1"
                    style={{ color: primaryColor }}
                  >
                    {section.badgeText}
                  </span>
                )}
                <h2 className={`${headingClass} text-xl sm:text-2xl font-semibold`}>
                  {section.title || 'Seasonal Collection Highlight'}
                </h2>
                {section.body && <p className="text-xs sm:text-sm text-[#D6D3D1] mt-1">{section.body}</p>}
              </div>
              {section.ctaText && (
                <SmartActionLink
                  to={section.ctaLink || '/products'}
                  style={{ backgroundColor: primaryColor, color: '#0E0E0E' }}
                  className={`inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold whitespace-nowrap ${radiusClass}`}
                >
                  {section.ctaText}
                  <ArrowRight className="w-3.5 h-3.5" />
                </SmartActionLink>
              )}
            </div>
          </section>
        );

      case 'testimonials':
        return (
          <section key={section.id} className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${sectionPadY}`}>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p
                  className="text-xs tracking-[0.18em] uppercase font-medium"
                  style={{ color: primaryColor }}
                >
                  {section.subtitle || 'Verified Words'}
                </p>
                <h2 className={`${headingClass} text-3xl sm:text-4xl font-semibold mt-1`}>
                  {section.title || 'Customer Reviews & Testimonials'}
                </h2>
                {section.body && <p className="mt-2 text-sm text-[#57534E]">{section.body}</p>}
              </div>
              <Link
                to={section.ctaLink || '/reviews'}
                className="inline-flex items-center gap-1.5 text-sm font-medium hover:text-[#A6823D]"
              >
                {section.ctaText || 'Read All Reviews'}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {approvedReviews.length === 0 ? (
              <div
                style={{ backgroundColor: surfaceColor }}
                className={`border border-[#E6DEC8] p-8 text-center ${radiusClass}`}
              >
                <p className="text-sm text-[#57534E]">
                  Verified customer reviews will appear here as shoppers share their feedback.
                </p>
                <Link
                  to="/reviews"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#A6823D] underline"
                >
                  Write or Browse Reviews
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {approvedReviews.slice(0, 3).map((rev) => (
                  <article
                    key={rev.id}
                    style={{ backgroundColor: surfaceColor }}
                    className={`border border-[#E6DEC8] p-6 space-y-3 ${radiusClass}`}
                  >
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            s <= rev.rating ? 'fill-[#C5A059] text-[#C5A059]' : 'text-[#D6CFC2]'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-sm text-[#44403C] leading-relaxed line-clamp-4">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                    <div className="pt-2 border-t border-[#F3EDE2] text-xs">
                      <p className="font-semibold text-[#0E0E0E]">{rev.customerName}</p>
                      <p className="text-[#78716C]">{rev.productName}</p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        );

      case 'social_showcase':
        return (
          <section
            key={section.id}
            style={{ backgroundColor: surfaceColor }}
            className={`border-y border-[#E6DEC8] ${sectionPadY}`}
          >
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
              <p
                className="text-xs tracking-[0.18em] uppercase font-medium"
                style={{ color: primaryColor }}
              >
                {section.subtitle || 'Follow Our Atelier'}
              </p>
              <h2 className={`${headingClass} text-3xl sm:text-4xl font-semibold mt-1`}>
                {section.title || 'Connect With Us on Social Media'}
              </h2>
              {section.body && (
                <p className="mt-3 text-sm sm:text-base text-[#57534E] max-w-2xl mx-auto">
                  {section.body}
                </p>
              )}
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {settings.socialLinks.instagram && (
                  <a
                    href={settings.socialLinks.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-5 py-2.5 border border-[#0E0E0E] text-xs font-semibold hover:bg-[#0E0E0E] hover:text-white transition-colors ${radiusClass}`}
                  >
                    Instagram
                  </a>
                )}
                {settings.socialLinks.facebook && (
                  <a
                    href={settings.socialLinks.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-5 py-2.5 border border-[#0E0E0E] text-xs font-semibold hover:bg-[#0E0E0E] hover:text-white transition-colors ${radiusClass}`}
                  >
                    Facebook
                  </a>
                )}
                {settings.socialLinks.tiktok && (
                  <a
                    href={settings.socialLinks.tiktok}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-5 py-2.5 border border-[#0E0E0E] text-xs font-semibold hover:bg-[#0E0E0E] hover:text-white transition-colors ${radiusClass}`}
                  >
                    TikTok
                  </a>
                )}
                {whatsappContactUrl && (
                  <a
                    href={whatsappContactUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`px-5 py-2.5 bg-[#16A34A] text-white text-xs font-bold hover:bg-[#15803D] transition-colors ${radiusClass}`}
                  >
                    WhatsApp Community
                  </a>
                )}
              </div>
            </div>
          </section>
        );

      case 'image_text':
      case 'brand_intro':
      case 'special_offer':
      case 'custom_content':
      default: {
        const hasImage = Boolean(section.imageUrl?.trim());
        const isCentered = section.layout === 'centered' || !hasImage;
        return (
          <section key={section.id} className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${sectionPadY}`}>
            {isCentered ? (
              <div
                style={{ backgroundColor: surfaceColor }}
                className={`border border-[#E6DEC8] p-8 sm:p-12 text-center max-w-4xl mx-auto space-y-4 ${radiusClass}`}
              >
                {section.badgeText && (
                  <span
                    className="inline-block text-[11px] font-bold uppercase tracking-[0.16em]"
                    style={{ color: primaryColor }}
                  >
                    {section.badgeText}
                  </span>
                )}
                {section.subtitle && (
                  <p className="text-xs uppercase tracking-[0.18em] text-[#78716C]">
                    {section.subtitle}
                  </p>
                )}
                <h2 className={`${headingClass} text-3xl sm:text-4xl font-semibold`}>
                  {section.title || 'Editorial Highlight'}
                </h2>
                {section.body && (
                  <p className="text-sm sm:text-base text-[#44403C] max-w-2xl mx-auto leading-relaxed whitespace-pre-line">
                    {section.body}
                  </p>
                )}
                {hasImage && (
                  <div className="pt-2 aspect-[16/7] w-full overflow-hidden border border-[#E6DEC8]">
                    <SafeImage
                      src={section.imageUrl}
                      alt={section.title || 'Editorial feature'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                {section.ctaText && (
                  <div className="pt-2">
                    <SmartActionLink
                      to={section.ctaLink || '/products'}
                      style={{ backgroundColor: secondaryColor }}
                      className={`inline-flex items-center gap-2 px-6 py-3 text-white text-xs font-semibold hover:opacity-90 transition-opacity ${radiusClass}`}
                    >
                      {section.ctaText}
                      <ArrowRight className="w-4 h-4" />
                    </SmartActionLink>
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{ backgroundColor: surfaceColor }}
                className={`border border-[#E6DEC8] grid grid-cols-1 lg:grid-cols-12 items-center overflow-hidden ${radiusClass}`}
              >
                <div className="lg:col-span-6 aspect-[4/3] w-full bg-[#F3EDE2] overflow-hidden">
                  <SafeImage
                    src={section.imageUrl}
                    alt={section.title || 'Featured highlight'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="lg:col-span-6 p-7 sm:p-10 space-y-4">
                  {section.badgeText && (
                    <span
                      className="inline-block text-[11px] font-bold uppercase tracking-[0.16em]"
                      style={{ color: primaryColor }}
                    >
                      {section.badgeText}
                    </span>
                  )}
                  {section.subtitle && (
                    <p className="text-xs uppercase tracking-[0.18em] text-[#78716C]">
                      {section.subtitle}
                    </p>
                  )}
                  <h2 className={`${headingClass} text-3xl font-semibold`}>
                    {section.title || 'Curated Highlight'}
                  </h2>
                  {section.body && (
                    <p className="text-sm sm:text-base text-[#44403C] leading-relaxed whitespace-pre-line">
                      {section.body}
                    </p>
                  )}
                  {section.ctaText && (
                    <div className="pt-2">
                      <SmartActionLink
                        to={section.ctaLink || '/products'}
                        style={{ backgroundColor: secondaryColor }}
                        className={`inline-flex items-center gap-2 px-6 py-3 text-white text-xs font-semibold hover:opacity-90 transition-opacity ${radiusClass}`}
                      >
                        {section.ctaText}
                        <ArrowRight className="w-4 h-4" />
                      </SmartActionLink>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        );
      }
    }
  };

  return (
    <main
      style={{ backgroundColor, color: textColor }}
      className={isPreview ? 'pointer-events-auto' : undefined}
    >
      {sortedSections.map((sec) => renderSection(sec))}
    </main>
  );
}
