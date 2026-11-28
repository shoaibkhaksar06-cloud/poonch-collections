import { Link, useLocation } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isSafeExternalUrl } from '../data/seedCatalog';
import { getCategoryRoute } from '../lib/categoryIcons';
import { buildTrackOrderWhatsAppUrl, buildWhatsAppUrl } from '../lib/whatsapp';

export function Footer() {
  const { settings, categories, websitePages, homepageConfig } = useStore();
  const location = useLocation();

  if (location.pathname.startsWith('/admin')) {
    return null;
  }

  const isCreamFooter = homepageConfig.design.footerStyle === 'cream';
  const whatsappHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    settings.welcomeMessage || 'Assalam-o-Alaikum! I have a question about POONCH COLLECTIONS.'
  );
  const trackOrderWhatsappHref = buildTrackOrderWhatsAppUrl(settings.whatsappNumber);

  const customFooterPages = websitePages.filter(
    (p) =>
      p.isVisible &&
      p.showInFooter &&
      !['home', 'about', 'contact', 'return-policy', 'reviews'].includes(p.slug)
  );

  return (
    <footer
      className={`border-t print:hidden ${
        isCreamFooter
          ? 'bg-[#F3EDE2] text-[#0E0E0E] border-[#E6DEC8]'
          : 'bg-[#0E0E0E] text-[#FAF7F2] border-[#262626]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2">
            <Link to="/" className="font-serif text-2xl font-semibold tracking-[0.06em]">
              {settings.brandName || 'POONCH COLLECTIONS'}
            </Link>
            <p className="mt-2 text-sm text-[#C5A059] font-medium">{settings.tagline}</p>
            <p
              className={`mt-4 text-sm max-w-md leading-relaxed ${
                isCreamFooter ? 'text-[#57534E]' : 'text-[#A8A29E]'
              }`}
            >
              {settings.businessDescription}
            </p>
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 bg-[#C5A059] text-[#0E0E0E] text-xs font-semibold tracking-wide hover:bg-[#D6B46E] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Chat on WhatsApp
              </a>
            )}
          </div>

          <div>
            <h3
              className={`font-serif text-lg font-semibold mb-4 ${
                isCreamFooter ? 'text-[#0E0E0E]' : 'text-white'
              }`}
            >
              Collections
            </h3>
            <ul
              className={`space-y-2.5 text-sm ${
                isCreamFooter ? 'text-[#57534E]' : 'text-[#A8A29E]'
              }`}
            >
              <li>
                <Link
                  to="/products"
                  className={isCreamFooter ? 'hover:text-[#0E0E0E]' : 'hover:text-white transition-colors'}
                >
                  All Products
                </Link>
              </li>
              {categories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={getCategoryRoute(cat.id)}
                    className={
                      isCreamFooter ? 'hover:text-[#0E0E0E]' : 'hover:text-white transition-colors'
                    }
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/request-product"
                  className={isCreamFooter ? 'hover:text-[#0E0E0E]' : 'hover:text-white transition-colors'}
                >
                  Request Any Product
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3
              className={`font-serif text-lg font-semibold mb-4 ${
                isCreamFooter ? 'text-[#0E0E0E]' : 'text-white'
              }`}
            >
              Atelier &amp; Care
            </h3>
            <ul
              className={`space-y-2.5 text-sm ${
                isCreamFooter ? 'text-[#57534E]' : 'text-[#A8A29E]'
              }`}
            >
              <li>
                <Link
                  to="/cart"
                  className={isCreamFooter ? 'hover:text-[#0E0E0E]' : 'hover:text-white transition-colors'}
                >
                  Shopping Bag
                </Link>
              </li>
              {trackOrderWhatsappHref && (
                <li>
                  <a
                    href={trackOrderWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={
                      isCreamFooter ? 'hover:text-[#0E0E0E]' : 'hover:text-white transition-colors'
                    }
                  >
                    Track Order on WhatsApp
                  </a>
                </li>
              )}
              <li>
                <Link
                  to="/reviews"
                  className={isCreamFooter ? 'hover:text-[#0E0E0E]' : 'hover:text-white transition-colors'}
                >
                  Customer Reviews &amp; Ratings
                </Link>
              </li>
              <li>
                <Link
                  to="/return-policy"
                  className={isCreamFooter ? 'hover:text-[#0E0E0E]' : 'hover:text-white transition-colors'}
                >
                  Return &amp; Exchange Policy
                </Link>
              </li>
              <li>
                <Link
                  to="/about"
                  className={isCreamFooter ? 'hover:text-[#0E0E0E]' : 'hover:text-white transition-colors'}
                >
                  About Us
                </Link>
              </li>
              <li>
                <Link
                  to="/contact"
                  className={isCreamFooter ? 'hover:text-[#0E0E0E]' : 'hover:text-white transition-colors'}
                >
                  Contact Us &amp; Support
                </Link>
              </li>
              {customFooterPages.map((page) => (
                <li key={page.id}>
                  <Link
                    to={page.slug === 'faq' ? '/faq' : `/page/${page.slug}`}
                    className={
                      isCreamFooter ? 'hover:text-[#0E0E0E]' : 'hover:text-white transition-colors'
                    }
                  >
                    {page.title}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/admin"
                  className={isCreamFooter ? 'hover:text-[#0E0E0E]' : 'hover:text-white transition-colors'}
                >
                  Store Owner Portal
                </Link>
              </li>
            </ul>

            <div className="mt-5 flex items-center gap-4 text-xs text-[#A8A29E]">
              {isSafeExternalUrl(settings.socialLinks?.instagram) && (
                <a
                  href={settings.socialLinks.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#C5A059] transition-colors"
                >
                  Instagram
                </a>
              )}
              {isSafeExternalUrl(settings.socialLinks?.facebook) && (
                <a
                  href={settings.socialLinks.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#C5A059] transition-colors"
                >
                  Facebook
                </a>
              )}
              {isSafeExternalUrl(settings.socialLinks?.tiktok) && (
                <a
                  href={settings.socialLinks.tiktok}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#C5A059] transition-colors"
                >
                  TikTok
                </a>
              )}
            </div>
          </div>
        </div>

        <div
          className={`mt-12 pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 text-xs ${
            isCreamFooter ? 'border-[#E6DEC8] text-[#57534E]' : 'border-[#262626] text-[#78716C]'
          }`}
        >
          <p>
            &copy; {new Date().getFullYear()} {settings.brandName || 'POONCH COLLECTIONS'}. All rights reserved.
          </p>
          <p>Prices listed in Pakistani Rupees (PKR). Orders confirmed personally via WhatsApp.</p>
        </div>
      </div>
    </footer>
  );
}
