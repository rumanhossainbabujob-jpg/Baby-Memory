import { useCallback, useEffect, useState } from 'react';
import type {
  BlanketSize,
  CartItem,
  Category,
  CustomDesignInput,
  HealthStatus,
  HomepageSlide,
  PageRoute,
  Product,
  ReviewItem,
  SiteSettings,
} from './types';
import {
  DEFAULT_REVIEWS,
  DEFAULT_SITE_SETTINGS,
  EDITORIAL_SLIDES,
  SHOWCASE_PRODUCTS,
} from './data/editorialDefaults';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ProductDetailsPage, ShopPage } from './pages/ShopAndProductPages';
import { CustomBlanketPage } from './pages/CustomBlanketPage';
import {
  CartDrawer,
  CartPage,
  CheckoutPage,
  OrderConfirmationPage,
  type ConfirmedOrderPayload,
} from './pages/CartAndCheckoutPages';
import { TrackOrderPage } from './pages/TrackOrderPage';
import {
  AboutPage,
  ContactPage,
  FabricGuidePage,
  FaqPage,
  GalleryPage,
  HowItWorksPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/EditorialPages';
import { AdminPage } from './pages/AdminPage';
import { SetupGuidePage } from './pages/SetupGuidePage';

const PATH_TO_ROUTE: Record<string, PageRoute> = {
  '/': 'home',
  '/shop': 'shop',
  '/product': 'product',
  '/custom': 'custom',
  '/custom-blanket': 'custom',
  '/how-it-works': 'how-it-works',
  '/fabric-guide': 'fabric-guide',
  '/gallery': 'gallery',
  '/about': 'about',
  '/contact': 'contact',
  '/faq': 'faq',
  '/cart': 'cart',
  '/checkout': 'checkout',
  '/order-confirmation': 'confirmation',
  '/track-order': 'track-order',
  '/privacy-policy': 'privacy',
  '/terms-and-conditions': 'terms',
  '/admin': 'admin',
  '/admin/quick-order': 'admin-quick-order',
  '/setup': 'setup',
};

const ROUTE_TO_PATH: Record<PageRoute, string> = {
  home: '/',
  shop: '/shop',
  product: '/product',
  custom: '/custom-blanket',
  'how-it-works': '/how-it-works',
  'fabric-guide': '/fabric-guide',
  gallery: '/gallery',
  about: '/about',
  contact: '/contact',
  faq: '/faq',
  cart: '/cart',
  checkout: '/checkout',
  confirmation: '/order-confirmation',
  'track-order': '/track-order',
  privacy: '/privacy-policy',
  terms: '/terms-and-conditions',
  admin: '/admin',
  'admin-quick-order': '/admin/quick-order',
  setup: '/setup',
};

function getRouteFromLocation(): PageRoute {
  const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_ROUTE[cleanPath] || 'home';
}

export default function App() {
  const [route, setRoute] = useState<PageRoute>(getRouteFromLocation);
  const [health, setHealth] = useState<HealthStatus>({
    configured: false,
    hasPublicClient: false,
    missingKeys: [],
  });

  const [slides, setSlides] = useState<HomepageSlide[]>(EDITORIAL_SLIDES);
  const [categories, setCategories] = useState<Category[]>([
    { id: 'cat-1', name: 'Classic Memory Quilts', slug: 'classic-quilts', sort_order: 1, is_active: true },
    { id: 'cat-2', name: 'Embroidered Heirlooms', slug: 'embroidered-heirlooms', sort_order: 2, is_active: true },
    { id: 'cat-3', name: 'Milestone Editions', slug: 'milestone-editions', sort_order: 3, is_active: true },
  ]);
  const [products, setProducts] = useState<Product[]>(SHOWCASE_PRODUCTS);
  const [reviews, setReviews] = useState<ReviewItem[]>(DEFAULT_REVIEWS);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(SHOWCASE_PRODUCTS[0]);
  const [customSeedProduct, setCustomSeedProduct] = useState<Product | null>(null);
  const [customSeedSize, setCustomSeedSize] = useState<BlanketSize | null>(null);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrderPayload | null>(null);

  const navigate = useCallback((nextRoute: PageRoute) => {
    setRoute(nextRoute);
    const nextPath = ROUTE_TO_PATH[nextRoute] || '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(getRouteFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadStorefront = useCallback(async () => {
    try {
      const [healthRes, storeRes] = await Promise.all([
        fetch('/api/health').then((r) => r.json()),
        fetch('/api/storefront').then((r) => r.json()),
      ]);

      setHealth(healthRes);

      if (storeRes?.configured) {
        if (Array.isArray(storeRes.slides) && storeRes.slides.length > 0) setSlides(storeRes.slides);
        if (Array.isArray(storeRes.categories) && storeRes.categories.length > 0) setCategories(storeRes.categories);
        if (Array.isArray(storeRes.products) && storeRes.products.length > 0) {
          setProducts(storeRes.products);
          setSelectedProduct((prev) => storeRes.products.find((p: Product) => p.id === prev?.id) || storeRes.products[0]);
        }
        if (Array.isArray(storeRes.reviews) && storeRes.reviews.length > 0) setReviews(storeRes.reviews);
        if (storeRes.settings) {
          setSettings({ ...DEFAULT_SITE_SETTINGS, ...storeRes.settings });
          if (storeRes.settings.seo_title) {
            document.title = storeRes.settings.seo_title;
          }
        }
      }
    } catch {
      // Fallback to showcase structure with honest unconfigured banner
    }
  }, []);

  useEffect(() => {
    loadStorefront();
  }, [loadStorefront]);

  const handleAddToCart = (
    product: Product,
    size: BlanketSize,
    includeEmbroidery: boolean,
    quantity: number,
    customDesign?: CustomDesignInput
  ) => {
    const primaryImg =
      product.product_images?.find((i) => i.is_primary)?.image_url ||
      product.product_images?.[0]?.image_url ||
      '';

    const newItem: CartItem = {
      cartItemId: `${product.id}-${size.id}-${Date.now()}`,
      productId: product.id,
      productTitle: product.title,
      productImage: primaryImg,
      blanketSizeId: size.id,
      sizeLabel: size.label,
      dimensions: size.dimensions,
      minClothesQty: size.min_clothes_qty,
      unitPrice: Number(size.price || 0),
      includeEmbroidery,
      embroideryFee: Number(product.base_embroidery_fee || 0),
      quantity,
      customDesign,
    };

    setCartItems((prev) => [...prev, newItem]);
    setCartDrawerOpen(true);
  };

  const cartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <>
      <Layout
        currentRoute={route}
        onNavigate={navigate}
        cartCount={cartCount}
        onOpenCartDrawer={() => setCartDrawerOpen(true)}
        settings={settings}
        health={health}
      >
        {route === 'home' && (
          <HomePage
            slides={slides}
            products={products}
            reviews={reviews}
            settings={settings}
            onNavigate={navigate}
            onSelectProduct={(prod) => {
              setSelectedProduct(prod);
              navigate('product');
            }}
          />
        )}

        {route === 'shop' && (
          <ShopPage
            products={products}
            categories={categories}
            settings={settings}
            onNavigate={navigate}
            onSelectProduct={(prod) => {
              setSelectedProduct(prod);
              navigate('product');
            }}
          />
        )}

        {route === 'product' && (
          <ProductDetailsPage
            product={selectedProduct}
            settings={settings}
            onBack={() => navigate('shop')}
            onAddToCart={(prod, size, emb, qty) => handleAddToCart(prod, size, emb, qty)}
            onCustomizeProduct={(prod, size) => {
              setCustomSeedProduct(prod);
              setCustomSeedSize(size);
              navigate('custom');
            }}
          />
        )}

        {route === 'custom' && (
          <CustomBlanketPage
            products={products}
            settings={settings}
            health={health}
            initialProduct={customSeedProduct}
            initialSize={customSeedSize}
            onAddCustomToCart={(prod, size, emb, design) =>
              handleAddToCart(prod, size, emb, 1, design)
            }
            onNavigate={navigate}
          />
        )}

        {route === 'how-it-works' && <HowItWorksPage settings={settings} onNavigate={navigate} />}
        {route === 'fabric-guide' && <FabricGuidePage settings={settings} onNavigate={navigate} />}
        {route === 'gallery' && <GalleryPage settings={settings} reviews={reviews} />}
        {route === 'about' && <AboutPage settings={settings} onNavigate={navigate} />}
        {route === 'contact' && <ContactPage settings={settings} />}
        {route === 'faq' && <FaqPage settings={settings} />}
        {route === 'privacy' && <PrivacyPolicyPage settings={settings} />}
        {route === 'terms' && <TermsPage />}

        {route === 'cart' && (
          <CartPage
            items={cartItems}
            settings={settings}
            onUpdateQty={(id, qty) =>
              setCartItems((prev) => prev.map((i) => (i.cartItemId === id ? { ...i, quantity: qty } : i)))
            }
            onRemoveItem={(id) => setCartItems((prev) => prev.filter((i) => i.cartItemId !== id))}
            onNavigate={navigate}
          />
        )}

        {route === 'checkout' && (
          <CheckoutPage
            items={cartItems}
            settings={settings}
            health={health}
            onNavigate={navigate}
            onOrderConfirmed={(payload) => {
              setConfirmedOrder(payload);
              setCartItems([]);
              navigate('confirmation');
            }}
          />
        )}

        {route === 'confirmation' && (
          <OrderConfirmationPage confirmation={confirmedOrder} settings={settings} onNavigate={navigate} />
        )}

        {route === 'track-order' && (
          <TrackOrderPage
            settings={settings}
            health={health}
            initialOrderCode={confirmedOrder?.orderCode || ''}
            initialPhone={confirmedOrder?.customerPhone || ''}
            onNavigate={navigate}
          />
        )}

        {(route === 'admin' || route === 'admin-quick-order') && (
          <AdminPage
            health={health}
            initialTab={route === 'admin-quick-order' ? 'quick-order' : 'dashboard'}
            onNavigate={navigate}
            onRefreshStorefront={loadStorefront}
          />
        )}

        {route === 'setup' && <SetupGuidePage health={health} onNavigate={navigate} />}
      </Layout>

      <CartDrawer
        open={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        items={cartItems}
        settings={settings}
        onUpdateQty={(id, qty) =>
          setCartItems((prev) => prev.map((i) => (i.cartItemId === id ? { ...i, quantity: qty } : i)))
        }
        onRemoveItem={(id) => setCartItems((prev) => prev.filter((i) => i.cartItemId !== id))}
        onGoCheckout={() => {
          setCartDrawerOpen(false);
          navigate('checkout');
        }}
        onGoCart={() => {
          setCartDrawerOpen(false);
          navigate('cart');
        }}
      />
    </>
  );
}
