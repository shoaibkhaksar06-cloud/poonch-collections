import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, RefreshCw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { getCategorySubcategories } from '../data/seedCatalog';
import { getEffectiveProductPrice, isOfferActive } from '../lib/whatsapp';
import { ProductCard } from '../components/ProductCard';
import { SafeImage } from '../components/SafeImage';
import { CategoryIcon } from '../lib/categoryIcons';

interface CatalogPageProps {
  fixedCategoryId?: string;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'newest';
type QuickFilter = 'all' | 'featured' | 'offers' | 'new';

export function CatalogPage({ fixedCategoryId }: CatalogPageProps) {
  const {
    categories,
    products,
    settings,
    loadingCatalog,
    refreshingCatalog,
    refreshCatalog,
  } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCat = fixedCategoryId || searchParams.get('category') || 'all';
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCat);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(
    searchParams.get('subcategory') || 'all'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');

  useEffect(() => {
    if (fixedCategoryId) {
      setSelectedCategory(fixedCategoryId);
    } else {
      setSelectedCategory(searchParams.get('category') || 'all');
    }
    setSelectedSubcategory(searchParams.get('subcategory') || 'all');
  }, [fixedCategoryId, searchParams]);

  const activeCategoryObj = useMemo(
    () => categories.find((c) => c.id === selectedCategory) || null,
    [categories, selectedCategory]
  );

  const availableSubcategories = useMemo(() => {
    const merged: string[] = [];
    const seen = new Set<string>();
    const addSub = (val?: string) => {
      const clean = (val || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(clean);
    };

    if (activeCategoryObj) {
      for (const s of getCategorySubcategories(activeCategoryObj)) {
        addSub(s);
      }
      for (const p of products) {
        if (p.categoryId === activeCategoryObj.id) {
          addSub(p.subcategory);
        }
      }
    } else {
      for (const c of categories) {
        for (const s of getCategorySubcategories(c)) {
          addSub(s);
        }
      }
      for (const p of products) {
        addSub(p.subcategory);
      }
    }

    return merged;
  }, [activeCategoryObj, categories, products]);

  const pageTitle = activeCategoryObj
    ? `${activeCategoryObj.name} – ${settings.brandName}`
    : `All Products – ${settings.brandName}`;

  const pageDesc = activeCategoryObj
    ? activeCategoryObj.description
    : `Browse all perfumes, bridal & everyday jewellery, and makeup & cosmetics priced in PKR at ${settings.brandName}.`;

  usePageMeta(pageTitle, pageDesc);

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    setSelectedSubcategory('all');
    if (!fixedCategoryId) {
      if (catId === 'all') {
        setSearchParams({});
      } else {
        setSearchParams({ category: catId });
      }
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minVal = minPrice.trim() ? Number(minPrice) : null;
    const maxVal = maxPrice.trim() ? Number(maxPrice) : null;

    const matches = products.filter((p) => {
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
      if (
        selectedSubcategory !== 'all' &&
        (p.subcategory || '').trim().toLowerCase() !== selectedSubcategory.toLowerCase()
      ) {
        return false;
      }
      if (quickFilter === 'featured' && !p.isFeatured) return false;
      if (quickFilter === 'offers' && !isOfferActive(p)) return false;
      if (quickFilter === 'new' && !p.isNewArrival) return false;

      const effective = getEffectiveProductPrice(p);
      if (minVal !== null && Number.isFinite(minVal) && effective < minVal) return false;
      if (maxVal !== null && Number.isFinite(maxVal) && effective > maxVal) return false;

      if (q) {
        const hay = `${p.name} ${p.brand || ''} ${p.sku || ''} ${p.subcategory} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...matches].sort((a, b) => {
      if (sortBy === 'price-asc') {
        return getEffectiveProductPrice(a) - getEffectiveProductPrice(b);
      }
      if (sortBy === 'price-desc') {
        return getEffectiveProductPrice(b) - getEffectiveProductPrice(a);
      }
      if (sortBy === 'newest') {
        return Number(b.isNewArrival) - Number(a.isNewArrival);
      }
      return Number(b.isFeatured) - Number(a.isFeatured);
    });
  }, [
    products,
    selectedCategory,
    selectedSubcategory,
    quickFilter,
    searchQuery,
    minPrice,
    maxPrice,
    sortBy,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery) ||
    Boolean(minPrice) ||
    Boolean(maxPrice) ||
    quickFilter !== 'all' ||
    selectedSubcategory !== 'all' ||
    (!fixedCategoryId && selectedCategory !== 'all');

  const resetAllFilters = () => {
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setQuickFilter('all');
    setSelectedSubcategory('all');
    if (!fixedCategoryId) handleCategoryChange('all');
  };

  return (
    <main className="min-h-[70vh]">
      {activeCategoryObj ? (
        <section className="bg-[#0E0E0E] text-[#FAF7F2]">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 px-4 sm:px-6 lg:px-10 py-12 lg:py-16 flex flex-col justify-center">
              <p className="inline-flex items-center gap-2 text-xs tracking-[0.2em] uppercase text-[#C5A059] font-medium mb-2">
                <CategoryIcon name={activeCategoryObj.iconName} className="w-4 h-4" />
                <span>{settings.brandName} Collection</span>
              </p>
              <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-white">
                {activeCategoryObj.name}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-[#D6D3D1] max-w-xl leading-relaxed">
                {activeCategoryObj.description}
              </p>
            </div>
            <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-[280px]">
              <SafeImage
                src={activeCategoryObj.bannerUrl || activeCategoryObj.imageUrl}
                alt={activeCategoryObj.name}
                priority
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-white border-b border-[#E6DEC8] py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <p className="text-xs tracking-[0.18em] uppercase text-[#A6823D] font-medium">
              Complete Catalog
            </p>
            <h1 className="font-serif text-4xl font-semibold text-[#0E0E0E] mt-1">
              All Collections
            </h1>
            <p className="mt-2 text-sm text-[#57534E] max-w-2xl">
              Explore perfumes, jewellery, and makeup &amp; cosmetics by brand, subcategory, and PKR price range.
            </p>
          </div>
        </section>
      )}

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white border border-[#E6DEC8] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by product name, brand, or subcategory..."
                aria-label="Search products by name or brand"
                className="w-full pl-10 pr-9 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm text-[#0E0E0E] placeholder:text-[#78716C] focus:outline-none focus:border-[#0E0E0E]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#0E0E0E] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1 p-1 bg-[#FAF7F2] border border-[#E6DEC8]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'featured', label: 'Featured' },
                    { id: 'offers', label: 'On Offer' },
                    { id: 'new', label: 'New Arrivals' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setQuickFilter(item.id)}
                    className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      quickFilter === item.id
                        ? 'bg-[#0E0E0E] text-white'
                        : 'text-[#57534E] hover:text-[#0E0E0E]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="Min PKR"
                  aria-label="Minimum price in PKR"
                  className="w-24 px-2.5 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs tabular-nums focus:outline-none focus:border-[#0E0E0E]"
                />
                <span className="text-xs text-[#78716C]">–</span>
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Max PKR"
                  aria-label="Maximum price in PKR"
                  className="w-24 px-2.5 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs tabular-nums focus:outline-none focus:border-[#0E0E0E]"
                />
              </div>

              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#78716C]" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Sort products"
                  className="bg-[#FAF7F2] border border-[#D6CFC2] px-3 py-2 text-xs font-medium text-[#0E0E0E] focus:outline-none focus:border-[#0E0E0E]"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="newest">Sort: Newest First</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
                <button
                  type="button"
                  onClick={refreshCatalog}
                  disabled={refreshingCatalog}
                  title="Refresh catalog"
                  aria-label="Refresh catalog"
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs font-medium text-[#0E0E0E] hover:border-[#0E0E0E] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingCatalog ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </div>
            </div>
          </div>

          {!fixedCategoryId && (
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F3EDE2]">
              <button
                type="button"
                onClick={() => handleCategoryChange('all')}
                className={`px-3.5 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                    : 'bg-white text-[#57534E] border-[#D6CFC2] hover:border-[#0E0E0E]'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                    selectedCategory === cat.id
                      ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                      : 'bg-white text-[#57534E] border-[#D6CFC2] hover:border-[#0E0E0E]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}

          {availableSubcategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#F3EDE2]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C] mr-1">
                Subcategories:
              </span>
              <button
                type="button"
                onClick={() => setSelectedSubcategory('all')}
                className={`px-3 py-1 text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                  selectedSubcategory === 'all'
                    ? 'bg-[#C5A059] text-[#0E0E0E] border-[#C5A059] font-semibold'
                    : 'bg-[#FAF7F2] text-[#57534E] border-[#E6DEC8] hover:border-[#0E0E0E]'
                }`}
              >
                All
              </button>
              {availableSubcategories.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSelectedSubcategory(sub)}
                  className={`px-3 py-1 text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                    selectedSubcategory.toLowerCase() === sub.toLowerCase()
                      ? 'bg-[#C5A059] text-[#0E0E0E] border-[#C5A059] font-semibold'
                      : 'bg-[#FAF7F2] text-[#57534E] border-[#E6DEC8] hover:border-[#0E0E0E]'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 mb-6 flex items-center justify-between text-xs text-[#57534E] tabular-nums">
          <span>
            Showing {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? 'product' : 'products'}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="underline hover:text-[#0E0E0E] cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {loadingCatalog ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="bg-white border border-[#E6DEC8] h-96 animate-pulse" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#E6DEC8] p-12 text-center">
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              No products match this selection
            </h2>
            <p className="mt-2 text-sm text-[#57534E] max-w-md mx-auto">
              {activeCategoryObj
                ? `We currently have no available items matching your filter in ${activeCategoryObj.name}.`
                : 'Try clearing your search or filters, or request a specific product directly from our team.'}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/products"
                onClick={resetAllFilters}
                className="px-5 py-2.5 border border-[#0E0E0E] text-xs font-medium text-[#0E0E0E] hover:bg-[#FAF7F2]"
              >
                View All Collections
              </Link>
              <Link
                to="/request-product"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#0E0E0E] text-white text-xs font-medium hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors"
              >
                Request Any Product
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
