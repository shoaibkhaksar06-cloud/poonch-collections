import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { StoreProvider } from './context/StoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { StickyCartBar } from './components/StickyCartBar';
import { HomePage } from './pages/HomePage';
import { CatalogPage } from './pages/CatalogPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { RequestProductPage } from './pages/RequestProductPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { ReturnPolicyPage } from './pages/ReturnPolicyPage';
import { CustomerReviewsPage } from './pages/CustomerReviewsPage';
import { DynamicPage } from './pages/DynamicPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { AdminLogin } from './pages/admin/AdminLogin';
import { AdminDashboard } from './pages/admin/AdminDashboard';

function AdminGate() {
  const { user, isAdmin, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
        <p className="text-sm text-[#57534E]">Verifying administrator session...</p>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }

  return <AdminDashboard />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <StoreProvider>
          <BrowserRouter>
            <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#0E0E0E]">
              <Navbar />
              <CartDrawer />
              <div className="flex-1">
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/products" element={<CatalogPage />} />
                  <Route
                    path="/perfumes"
                    element={<CatalogPage fixedCategoryId="perfumes" />}
                  />
                  <Route
                    path="/jewellery"
                    element={<CatalogPage fixedCategoryId="jewellery" />}
                  />
                  <Route
                    path="/cosmetics"
                    element={<CatalogPage fixedCategoryId="cosmetics" />}
                  />
                  <Route
                    path="/makeup"
                    element={<CatalogPage fixedCategoryId="cosmetics" />}
                  />
                  <Route path="/product/:id" element={<ProductDetailPage />} />
                  <Route path="/cart" element={<CartPage />} />
                  <Route path="/request-product" element={<RequestProductPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/contact-us" element={<ContactPage />} />
                  <Route path="/return-policy" element={<ReturnPolicyPage />} />
                  <Route path="/reviews" element={<CustomerReviewsPage />} />
                  <Route path="/faq" element={<DynamicPage fixedSlug="faq" />} />
                  <Route path="/page/:slug" element={<DynamicPage />} />
                  <Route path="/admin/login" element={<AdminLogin />} />
                  <Route path="/admin/*" element={<AdminGate />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </div>
              <Footer />
              <StickyCartBar />
              <FloatingWhatsApp />
            </div>
          </BrowserRouter>
        </StoreProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
