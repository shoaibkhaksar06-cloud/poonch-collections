import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { HERO_IMAGE_PATH } from '../data/seedCatalog';
import { SafeImage } from '../components/SafeImage';

export function AboutPage() {
  const { settings, websitePages } = useStore();
  const cmsAbout = websitePages.find((p) => p.id === 'about' || p.slug === 'about');

  const pageTitle = cmsAbout?.title || `About ${settings.brandName}`;
  const subtitle = cmsAbout?.subtitle || 'Our House';
  const heroHeading =
    cmsAbout?.heroHeading || 'Crafted for Confidence, Celebration & Everyday Grace';
  const heroDescription = cmsAbout?.heroDescription || settings.businessDescription;
  const heroImageUrl = cmsAbout?.heroImageUrl || HERO_IMAGE_PATH;
  const bodyParagraphs = (
    cmsAbout?.bodyContent ||
    'Whether you are selecting a long-wear oud extrait for a winter nikah, pairing champagne-pearl chandbalis for festive evenings, or refreshing your daily skincare ritual, every item in our catalog is ordered personally with our team via WhatsApp so you receive honest guidance before confirmation.'
  )
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  usePageMeta(
    `${pageTitle} – ${settings.brandName}`,
    heroDescription || `Learn about ${settings.brandName}: ${settings.tagline}`
  );

  return (
    <main>
      <section className="bg-[#0E0E0E] text-[#FAF7F2] py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-xs tracking-[0.2em] uppercase text-[#C5A059] font-medium mb-3">
            {subtitle}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-white">
            {pageTitle}
          </h1>
          <p className="mt-4 font-serif italic text-xl text-[#E5D3B3]">
            {settings.tagline}
          </p>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 aspect-[4/3] bg-[#F3EDE2] border border-[#E6DEC8] overflow-hidden">
          <SafeImage
            src={heroImageUrl}
            alt={`${settings.brandName} curated showcase`}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="lg:col-span-6 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#A6823D] uppercase tracking-[0.18em]">
            <Sparkles className="w-4 h-4" />
            <span>Curated Pakistani Luxury</span>
          </div>
          <h2 className="font-serif text-3xl font-semibold text-[#0E0E0E]">
            {heroHeading}
          </h2>
          {heroDescription && (
            <p className="text-sm sm:text-base text-[#44403C] leading-relaxed">
              {heroDescription}
            </p>
          )}
          {bodyParagraphs.map((para, idx) => (
            <p key={idx} className="text-sm sm:text-base text-[#44403C] leading-relaxed whitespace-pre-line">
              {para}
            </p>
          ))}
          <div className="pt-3 flex flex-wrap gap-3">
            <Link
              to="/products"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors"
            >
              Explore Collections
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/request-product"
              className="inline-flex items-center gap-2 px-6 py-3 border border-[#0E0E0E] text-[#0E0E0E] text-xs font-medium hover:bg-white transition-colors"
            >
              Request Custom Item
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
