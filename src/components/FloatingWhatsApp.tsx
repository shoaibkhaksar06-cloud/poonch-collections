import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppUrl } from '../lib/whatsapp';
import { analyticsService } from '../services/analyticsService';

const CATALOG_ROUTES = new Set(['/products', '/cosmetics', '/makeup', '/jewellery', '/perfumes']);
const CATALOG_PULSE_DELAY_MS = 30_000;

export function FloatingWhatsApp() {
  const { settings, isCartDrawerOpen, cartCount } = useStore();
  const location = useLocation();
  const [shouldPulse, setShouldPulse] = useState(false);

  const showStickyCart =
    cartCount > 0 &&
    !location.pathname.startsWith('/cart') &&
    !location.pathname.startsWith('/admin') &&
    !location.pathname.startsWith('/product/');
  const bottomOffsetClass = showStickyCart ? 'bottom-20' : 'bottom-5';

  const isCatalogPage = CATALOG_ROUTES.has(location.pathname);

  useEffect(() => {
    setShouldPulse(false);
    if (!isCatalogPage) {
      return;
    }

    const timer = window.setTimeout(() => {
      setShouldPulse(true);
    }, CATALOG_PULSE_DELAY_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isCatalogPage, location.pathname]);

  if (
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/product/') ||
    isCartDrawerOpen
  ) {
    return null;
  }

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    settings.welcomeMessage || 'Assalam-o-Alaikum! I would like to inquire about POONCH COLLECTIONS.'
  );

  const handleWhatsAppClick = () => {
    void analyticsService
      .logWhatsAppClick({
        source: 'floating_whatsapp',
        path: location.pathname || '/',
        isCatalogPage,
        pulseActive: shouldPulse,
      })
      .catch(() => {
        // Structured FirestoreErrorInfo is already logged by handleFirestoreError;
        // do not block opening the WhatsApp chat link for the customer.
      });
  };

  const pulseGlow = shouldPulse ? (
    <span
      aria-hidden="true"
      className="absolute -inset-1.5 rounded-full bg-[#C5A059]/35 animate-pulse pointer-events-none"
    />
  ) : null;

  const pulseDot = shouldPulse ? (
    <span
      aria-hidden="true"
      className="w-2 h-2 rounded-full bg-[#C5A059] animate-ping shrink-0"
    />
  ) : null;

  if (!whatsappUrl) {
    return (
      <div className={`fixed ${bottomOffsetClass} right-5 z-30 print:hidden`}>
        {pulseGlow}
        <Link
          to="/contact"
          aria-label="Contact store concierge"
          className={`relative inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#0E0E0E] text-[#FAF7F2] border border-[#C5A059]/60 shadow-lg hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors text-xs font-medium ${
            shouldPulse ? 'ring-2 ring-[#C5A059]/70 animate-pulse' : ''
          }`}
        >
          {pulseDot}
          <MessageCircle className="w-4 h-4" />
          <span className="hidden sm:inline">Concierge</span>
        </Link>
      </div>
    );
  }

  return (
    <div className={`fixed ${bottomOffsetClass} right-5 z-30 print:hidden`}>
      {pulseGlow}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleWhatsAppClick}
        aria-label="Order or inquire on WhatsApp"
        className={`relative inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#0E0E0E] text-[#FAF7F2] border border-[#C5A059] shadow-lg hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors text-xs font-semibold tracking-wide ${
          shouldPulse ? 'ring-2 ring-[#C5A059]/70 animate-pulse' : ''
        }`}
      >
        {pulseDot}
        <MessageCircle className="w-4 h-4" />
        <span className="hidden sm:inline">WhatsApp Order</span>
      </a>
    </div>
  );
}
