import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, ChevronDown, HelpCircle, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { buildWhatsAppUrl } from '../lib/whatsapp';
import { SafeImage } from '../components/SafeImage';

export function DynamicPage({ fixedSlug }: { fixedSlug?: string }) {
  const { slug: routeSlug } = useParams<{ slug: string }>();
  const targetSlug = (fixedSlug || routeSlug || '').trim().toLowerCase();
  const { websitePages, settings } = useStore();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const page = websitePages.find((p) => p.slug.toLowerCase() === targetSlug && p.isVisible);

  usePageMeta(
    page ? `${page.title} – ${settings.brandName}` : `Page Not Found – ${settings.brandName}`,
    page?.heroDescription || settings.tagline
  );

  const whatsappHref = buildWhatsAppUrl(
    settings.whatsappNumber,
    settings.welcomeMessage || `Assalam-o-Alaikum! I have a question regarding ${page?.title || 'your store'}.`
  );

  if (!page) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-24 text-center">
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0E0E0E]">
          Page Not Found
        </h1>
        <p className="mt-3 text-sm text-[#57534E]">
          This page does not exist or has been hidden by the store owner.
        </p>
        <div className="mt-7 flex justify-center gap-3">
          <Link
            to="/"
            className="px-6 py-3 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors"
          >
            Back to Home
          </Link>
          <Link
            to="/products"
            className="px-6 py-3 border border-[#0E0E0E] text-[#0E0E0E] text-xs font-medium hover:bg-white transition-colors"
          >
            Browse Catalog
          </Link>
        </div>
      </main>
    );
  }

  const paragraphs = (page.bodyContent || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <main className="pb-16">
      <section className="bg-[#0E0E0E] text-[#FAF7F2] py-14 sm:py-18">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          {page.subtitle && (
            <p className="text-xs tracking-[0.2em] uppercase text-[#C5A059] font-medium mb-3">
              {page.subtitle}
            </p>
          )}
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-white">
            {page.heroHeading || page.title}
          </h1>
          {page.heroDescription && (
            <p className="mt-4 text-sm sm:text-base text-[#D6D3D1] max-w-2xl mx-auto leading-relaxed">
              {page.heroDescription}
            </p>
          )}
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 space-y-10">
        {page.heroImageUrl && (
          <div className="aspect-[16/7] w-full overflow-hidden border border-[#E6DEC8] bg-[#F3EDE2]">
            <SafeImage
              src={page.heroImageUrl}
              alt={page.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {paragraphs.length > 0 && (
          <article className="bg-white border border-[#E6DEC8] p-6 sm:p-10 space-y-5">
            {paragraphs.map((block, idx) => (
              <p key={idx} className="text-sm sm:text-base text-[#44403C] leading-relaxed whitespace-pre-line">
                {block}
              </p>
            ))}
          </article>
        )}

        {Array.isArray(page.faqItems) && page.faqItems.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#A6823D] font-semibold">
              <HelpCircle className="w-4 h-4" />
              <span>Frequently Asked Questions</span>
            </div>
            <div className="divide-y divide-[#E6DEC8] border border-[#E6DEC8] bg-white">
              {page.faqItems.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={`${item.question}-${idx}`} className="p-5 sm:p-6">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="font-serif text-lg sm:text-xl font-semibold text-[#0E0E0E]">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#78716C] shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-[#0E0E0E]' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-sm text-[#44403C] leading-relaxed whitespace-pre-line">
                        {item.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="bg-[#F3EDE2] border border-[#E6DEC8] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              Need personal help?
            </h2>
            <p className="text-sm text-[#57534E] mt-1">
              Message {settings.brandName} directly on WhatsApp or explore our catalog.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Chat on WhatsApp
              </a>
            )}
            <Link
              to="/products"
              className="inline-flex items-center gap-2 px-5 py-3 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors"
            >
              Browse Catalog
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
