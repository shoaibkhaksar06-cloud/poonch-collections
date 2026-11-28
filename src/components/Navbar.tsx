import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, MessageCircle, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isSafeImageUrl } from '../data/seedCatalog';
import { getCategoryRoute } from '../lib/categoryIcons';
import { buildTrackOrderWhatsAppUrl } from '../lib/whatsapp';

function getPageRoute(slug: string): string {
  if (['home', 'about', 'contact', 'return-policy', 'reviews', 'faq'].includes(slug)) {
    return slug === 'home' ? '/' : `/${slug}`;
  }
  return `/page/${slug}`;
}

export function Navbar() {
  const { settings, categories, websitePages, homepageConfig, cartCount, setCartDrawerOpen } =
    useStore();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();

  if (location.pathname.startsWith('/admin')) {
    return null;
  }

  const trackOrderWhatsappUrl = buildTrackOrderWhatsAppUrl(settings.whatsappNumber);
  const isDarkHeader = homepageConfig.design.headerStyle === 'dark';

  const primaryCategories = categories.slice(0, 3);
  const extraCategories = categories.slice(3);

  const customNavPages = websitePages.filter(
    (p) =>
      p.isVisible &&
      p.showInNav &&
      !['home', 'contact', 'return-policy', 'reviews'].includes(p.slug)
  );

  const primaryNavLinks = [
    { to: '/products', label: 'All Products' },
    ...primaryCategories.map((c) => ({
      to: getCategoryRoute(c.id),
      label: c.name === 'MAKEUP & COSMETICS' ? 'Makeup & Cosmetics' : c.name === 'PERFUMES' ? 'Perfumes' : c.name === 'JEWELLERY' ? 'Jewellery' : c.name,
    })),
    { to: '/reviews', label: 'Reviews' },
    { to: '/return-policy', label: 'Return Policy' },
    { to: '/contact', label: 'Contact Us' },
  ];

  const mobileAllLinks = [
    { to: '/products', label: 'All Products' },
    ...categories.map((c) => ({
      to: getCategoryRoute(c.id),
      label: c.name,
    })),
    { to: '/reviews', label: 'Reviews' },
    { to: '/return-policy', label: 'Return Policy' },
    { to: '/contact', label: 'Contact Us' },
    ...customNavPages.map((p) => ({
      to: getPageRoute(p.slug),
      label: p.title,
    })),
  ];

  const showPromoBanner =
    !bannerDismissed &&
    settings.homepageSections.promotionalBannerEnabled &&
    Boolean(settings.homepageSections.promotionalBannerText);

  const accentColor = homepageConfig.design.primaryColor || '#C5A059';

  return (
    <>
      {showPromoBanner && (
        <div className="bg-[#0E0E0E] text-[#FAF7F2] px-4 h-9 flex items-center justify-center relative text-xs tracking-wide print:hidden">
          <p className="truncate max-w-[85%] text-center">
            {settings.homepageSections.promotionalBannerText}
          </p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-[#A8A29E] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header
        className={`sticky top-0 z-40 backdrop-blur-md border-b print:hidden transition-colors ${
          isDarkHeader
            ? 'bg-[#0E0E0E]/95 border-[#262626] text-[#FAF7F2]'
            : 'bg-[#FAF7F2]/95 border-[#E6DEC8] text-[#0E0E0E]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className={`lg:hidden inline-flex items-center justify-center w-10 h-10 -ml-2 cursor-pointer ${
                isDarkHeader ? 'text-[#FAF7F2] hover:text-[#C5A059]' : 'text-[#0E0E0E] hover:text-[#A6823D]'
              }`}
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link
              to="/"
              className={`inline-flex items-center gap-2.5 font-serif text-xl sm:text-2xl font-semibold tracking-[0.06em] whitespace-nowrap shrink-0 ${
                isDarkHeader ? 'text-[#FAF7F2]' : 'text-[#0E0E0E]'
              }`}
            >
              {isSafeImageUrl(settings.logoUrl) && (
                <img
                  src={settings.logoUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 object-contain"
                />
              )}
              <span>{settings.brandName || 'POONCH COLLECTIONS'}</span>
            </Link>
          </div>

          {/* Zone 2: Single-line desktop nav */}
          <nav
            aria-label="Primary navigation"
            className={`hidden lg:flex items-center gap-4 text-[13px] font-medium ${
              isDarkHeader ? 'text-[#D6D3D1]' : 'text-[#44403C]'
            }`}
          >
            {primaryNavLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                    isActive
                      ? isDarkHeader
                        ? 'text-white border-[#C5A059]'
                        : 'text-[#0E0E0E] border-[#C5A059]'
                      : isDarkHeader
                        ? 'border-transparent hover:text-white hover:border-[#44403C]'
                        : 'border-transparent hover:text-[#0E0E0E] hover:border-[#D6CFC2]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            {(extraCategories.length > 0 || customNavPages.length > 0) && (
              <div
                className="relative"
                onMouseEnter={() => setMoreOpen(true)}
                onMouseLeave={() => setMoreOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setMoreOpen((v) => !v)}
                  className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 cursor-pointer ${
                    isDarkHeader ? 'hover:text-white' : 'hover:text-[#0E0E0E]'
                  }`}
                >
                  More <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {moreOpen && (
                  <div className="absolute right-0 top-full pt-1.5 w-52 z-50">
                    <div className="bg-white text-[#0E0E0E] border border-[#E6DEC8] shadow-xl py-1.5">
                      {extraCategories.length > 0 && (
                        <>
                          <p className="px-3.5 py-1 text-[10px] uppercase tracking-wider text-[#78716C] font-semibold">
                            More Categories
                          </p>
                          {extraCategories.map((c) => (
                            <Link
                              key={c.id}
                              to={getCategoryRoute(c.id)}
                              onClick={() => setMoreOpen(false)}
                              className="block px-3.5 py-2 text-xs font-medium hover:bg-[#FAF7F2] hover:text-[#A6823D]"
                            >
                              {c.name}
                            </Link>
                          ))}
                        </>
                      )}
                      {customNavPages.length > 0 && (
                        <>
                          <p className="px-3.5 py-1 text-[10px] uppercase tracking-wider text-[#78716C] font-semibold border-t border-[#F3EDE2] mt-1 pt-2">
                            Pages
                          </p>
                          {customNavPages.map((p) => (
                            <Link
                              key={p.id}
                              to={getPageRoute(p.slug)}
                              onClick={() => setMoreOpen(false)}
                              className="block px-3.5 py-2 text-xs font-medium hover:bg-[#FAF7F2] hover:text-[#A6823D]"
                            >
                              {p.title}
                            </Link>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {trackOrderWhatsappUrl && (
              <a
                href={trackOrderWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1 border-b border-transparent text-[#16A34A] font-semibold hover:text-[#15803D] hover:border-[#16A34A] transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Track Order
              </a>
            )}
          </nav>

          {/* Zone 3: Bag Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              style={
                isDarkHeader
                  ? { backgroundColor: accentColor, color: '#0E0E0E' }
                  : undefined
              }
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
                isDarkHeader
                  ? 'hover:opacity-90'
                  : 'bg-[#0E0E0E] text-[#FAF7F2] hover:bg-[#C5A059] hover:text-[#0E0E0E]'
              }`}
              aria-label={`View cart with ${cartCount} items`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">View Cart ({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[82vw] bg-[#FAF7F2] h-full flex flex-col justify-between p-6 shadow-2xl border-r border-[#E6DEC8] overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-[#E6DEC8]">
                <span className="font-serif text-lg font-semibold tracking-wider text-[#0E0E0E]">
                  {settings.brandName || 'POONCH COLLECTIONS'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 text-[#44403C] hover:text-[#0E0E0E] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="mt-6 flex flex-col gap-1">
                <NavLink
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-3 px-2 text-base font-medium text-[#0E0E0E] border-b border-[#EFE9DC]"
                >
                  Home
                </NavLink>
                {mobileAllLinks.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-3 px-2 text-base font-medium text-[#0E0E0E] border-b border-[#EFE9DC]"
                  >
                    {item.label}
                  </NavLink>
                ))}
                {trackOrderWhatsappUrl && (
                  <a
                    href={trackOrderWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-3 px-2 text-base font-semibold text-[#15803D] border-b border-[#EFE9DC] inline-flex items-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Track Order on WhatsApp
                  </a>
                )}
                <NavLink
                  to="/request-product"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-3 px-2 text-base font-medium text-[#0E0E0E] border-b border-[#EFE9DC]"
                >
                  Request Any Product
                </NavLink>
                <NavLink
                  to="/cart"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-3 px-2 text-base font-medium text-[#0E0E0E] border-b border-[#EFE9DC]"
                >
                  View Cart ({cartCount})
                </NavLink>
                <NavLink
                  to="/faq"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-3 px-2 text-base font-medium text-[#0E0E0E] border-b border-[#EFE9DC]"
                >
                  FAQ
                </NavLink>
                <NavLink
                  to="/about"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-3 px-2 text-base font-medium text-[#0E0E0E] border-b border-[#EFE9DC]"
                >
                  About Us
                </NavLink>
              </nav>
            </div>

            <div className="pt-4 border-t border-[#E6DEC8] flex items-center justify-between text-xs text-[#78716C]">
              <span>{settings.tagline}</span>
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="underline hover:text-[#0E0E0E] shrink-0 ml-2"
              >
                Admin
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
