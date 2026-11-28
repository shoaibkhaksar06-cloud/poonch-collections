import { HomepageRenderer } from '../components/HomepageRenderer';
import { useStore } from '../context/StoreContext';
import { usePageMeta } from '../hooks/usePageMeta';

export function HomePage() {
  const { categories, products, settings, banners, homepageConfig, loadingCatalog } =
    useStore();

  usePageMeta(
    `${settings.brandName || 'POONCH COLLECTIONS'} – Cosmetics, Jewellery & Perfumes`,
    `${settings.tagline} Shop luxury cosmetics, bridal & everyday jewellery, and long-wear perfumes in Pakistan via WhatsApp.`
  );

  return (
    <HomepageRenderer
      config={homepageConfig}
      banners={banners}
      categories={categories}
      products={products}
      settings={settings}
      loadingCatalog={loadingCatalog}
    />
  );
}
