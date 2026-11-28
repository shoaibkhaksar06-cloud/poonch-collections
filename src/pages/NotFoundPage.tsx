import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { usePageMeta } from '../hooks/usePageMeta';

export function NotFoundPage() {
  usePageMeta(
    'Page Not Found – POONCH COLLECTIONS',
    'The page you are looking for could not be found. Return to POONCH COLLECTIONS.'
  );

  return (
    <main className="max-w-2xl mx-auto px-4 py-24 text-center min-h-[65vh] flex flex-col items-center justify-center">
      <p className="text-xs tracking-[0.2em] uppercase text-[#A6823D] font-medium mb-3">
        404 · Page Not Found
      </p>
      <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#0E0E0E]">
        This page could not be found
      </h1>
      <p className="mt-3 text-sm sm:text-base text-[#57534E] max-w-md">
        The link may have moved or expired. Explore our latest cosmetics, jewellery, and fragrances from the homepage.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Return Home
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
