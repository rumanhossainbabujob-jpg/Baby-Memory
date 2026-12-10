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
  UserCouponItem,
  UserProfile,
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
import { AccountPage } from './pages/AccountPage';
import { CouponsPage } from './pages/CouponsPage';
import { getBrowserSupabase } from './lib/supabase';
import { loadLocalAvatar } from './lib/localAvatar';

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
  '/account': 'account',
  '/login': 'account',
  '/register': 'account',
  '/order-history': 'order-history',
  '/coupons': 'coupons',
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
  account: '/account',
  'order-history': '/order-history',
  coupons: '/coupons',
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

  const [accessToken, setAccessToken] = useState('');
  const [memberUser, setMemberUser] = useState<{ id: string; email: string; fullName?: string } | null>(null);
  const [memberProfile, setMemberProfile] = useState<UserProfile | null>(null);
  const [memberAvatarUrl, setMemberAvatarUrl] = useState('');
  const [memberCoupons, setMemberCoupons] = useState<UserCouponItem[]>([]);
  const [preselectedCouponCode, setPreselectedCouponCode] = useState('');
  const [exploredShop, setExploredShop] = useState(() => {
    const initial = getRouteFromLocation();
    return initial === 'shop' || initial === 'product';
  });
  const [designedCustom, setDesignedCustom] = useState(() => getRouteFromLocation() === 'custom');

  const navigate = useCallback((nextRoute: PageRoute) => {
    setRoute(nextRoute);
    if (nextRoute === 'shop' || nextRoute === 'product') setExploredShop(true);
    if (nextRoute === 'custom') setDesignedCustom(true);
    const nextPath = ROUTE_TO_PATH[nextRoute] || '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const next = getRouteFromLocation();
      setRoute(next);
      if (next === 'shop' || next === 'product') setExploredShop(true);
      if (next === 'custom') setDesignedCustom(true);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshMemberSession = useCallback(async () => {
    const sb = getBrowserSupabase();
    if (!sb) {
      setAccessToken('');
      setMemberUser(null);
      setMemberProfile(null);
      setMemberCoupons([]);
      return;
    }

    const { data } = await sb.auth.getSession();
    const session = data.session;
    if (!session?.access_token || !session.user) {
      setAccessToken('');
      setMemberUser(null);
      setMemberProfile(null);
      setMemberCoupons([]);
      return;
    }

    const token = session.access_token;
    setAccessToken(token);
    const metaName =
      typeof session.user.user_metadata?.full_name === 'string'
        ? session.user.user_metadata.full_name
        : '';
    setMemberUser({
      id: session.user.id,
      email: session.user.email || '',
      fullName: metaName,
    });

    try {
      const [profRes, rewardRes] = await Promise.all([
        fetch('/api/account/profile', {
          headers: { Authorization: `Bearer ${token}` },
        }).then((r) => r.json()),
        fetch('/api/rewards/tasks', {
          headers: { Authorization: `Bearer ${token}` },
        }).then((r) => r.json()),
      ]);
      if (profRes?.profile) {
        setMemberProfile(profRes.profile);
        if (profRes.profile.full_name) {
          setMemberUser({
            id: session.user.id,
            email: session.user.email || '',
            fullName: profRes.profile.full_name,
          });
        }
      }
      if (Array.isArray(rewardRes?.wallet)) {
        setMemberCoupons(rewardRes.wallet);
      }
    } catch {
      // Non-fatal fallback
    }
  }, []);

  useEffect(() => {
    setMemberAvatarUrl(loadLocalAvatar(memberUser?.id));
  }, [memberUser?.id]);

  const handleMemberSignOut = useCallback(async () => {
    const sb = getBrowserSupabase();
    if (sb) {
      await sb.auth.signOut();
    }
    setAccessToken('');
    setMemberUser(null);
    setMemberProfile(null);
    setMemberAvatarUrl('');
    setMemberCoupons([]);
    setPreselectedCouponCode('');
    if (route === 'account' || route === 'order-history') {
      navigate('home');
    }
  }, [navigate, route]);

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
        }
      }
    } catch {
      // Fallback to showcase structure with honest unconfigured banner
    }
  }, []);

  useEffect(() => {
    const origin = window.location.origin;
    const canonicalUrl = `${origin}${window.location.pathname}`;
    const defaultDesc =
      settings.seo_description ||
      "Turn your baby's precious outfits into a handmade heirloom memory blanket. Custom quilts stitched from real baby clothes with delivery across Bangladesh.";
    const homeTitle = settings.seo_title || 'Baby Memory — Handmade Keepsake Blankets & Quilts';
    const noIndexRoutes = new Set<PageRoute>([
      'cart',
      'checkout',
      'confirmation',
      'account',
      'order-history',
      'admin',
      'admin-quick-order',
      'setup',
    ]);

    const routeMetaMap: Record<PageRoute, { title: string; description: string }> = {
      home: { title: homeTitle, description: defaultDesc },
      shop: {
        title: 'Shop Memory Blankets — Baby Memory',
        description: 'Browse handmade baby memory blankets and quilted keepsakes in Small, Medium, Large, and Extra Large sizes.',
      },
      product: {
        title: `${selectedProduct?.title || 'Memory Blanket'} — Baby Memory`,
        description: selectedProduct?.subtitle || defaultDesc,
      },
      custom: {
        title: 'Design Custom Memory Blanket — Baby Memory',
        description: 'Customize colors, layout, and name embroidery for a bespoke quilt sewn from your baby’s clothes.',
      },
      'how-it-works': {
        title: 'How Baby Memory Works — 10-Step Studio Process',
        description: 'Learn how we receive your baby’s outfits, inspect fabrics, hand-quilt your keepsake, and deliver it safely.',
      },
      'fabric-guide': {
        title: 'Baby Clothes Packing & Fabric Guide — Baby Memory',
        description: 'Find out which baby clothes work best for memory blankets and how to pack your courier parcel safely.',
      },
      gallery: {
        title: 'Before & After Blanket Gallery — Baby Memory',
        description: 'See real transformations from newborn onesies and rompers into heirloom keepsake blankets.',
      },
      about: {
        title: 'About Baby Memory Atelier',
        description: 'Discover the artisan craftsmanship behind Baby Memory keepsake quilts.',
      },
      contact: {
        title: 'Contact Baby Memory Studio',
        description: 'Reach Baby Memory studio support via WhatsApp, Messenger, email, or our receiving desk.',
      },
      faq: {
        title: 'Frequently Asked Questions — Baby Memory',
        description: 'Answers about outfit requirements, washing, custom embroidery, payment verification, and delivery.',
      },
      'track-order': {
        title: 'Track Your Memory Blanket Order — Baby Memory',
        description: 'Track your parcel receipt, crafting stage, and courier dispatch live with your Order ID and phone number.',
      },
      coupons: {
        title: 'Coupon Rewards & Tasks — Baby Memory',
        description: 'Complete daily, weekly, and monthly keepsake tasks to unlock personal discount coupons.',
      },
      privacy: { title: 'Privacy Policy — Baby Memory', description: defaultDesc },
      terms: { title: 'Terms & Conditions — Baby Memory', description: defaultDesc },
      cart: { title: 'Shopping Bag — Baby Memory', description: defaultDesc },
      checkout: { title: 'Checkout — Baby Memory', description: defaultDesc },
      confirmation: { title: 'Order Confirmed — Baby Memory', description: defaultDesc },
      account: { title: 'Member Account — Baby Memory', description: defaultDesc },
      'order-history': { title: 'Order History — Baby Memory', description: defaultDesc },
      admin: { title: 'Studio Admin — Baby Memory', description: defaultDesc },
      'admin-quick-order': { title: 'Studio Quick Order — Baby Memory', description: defaultDesc },
      setup: { title: 'Setup Guide — Baby Memory', description: defaultDesc },
    };

    const meta = routeMetaMap[route] || routeMetaMap.home;
    const isPrivate = noIndexRoutes.has(route);
    const fallbackOgImg = `${origin}/src/assets/images/hero_memory_blanket_1796405723790.jpg`;
    const productImg =
      route === 'product'
        ? selectedProduct?.product_images?.find((i) => i.is_primary)?.image_url ||
          selectedProduct?.product_images?.[0]?.image_url ||
          fallbackOgImg
        : fallbackOgImg;
    const absoluteOgImg = productImg.startsWith('http') ? productImg : `${origin}${productImg.startsWith('/') ? '' : '/'}${productImg}`;

    document.title = meta.title;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    upsertMeta('name', 'description', meta.description);
    upsertMeta('name', 'robots', isPrivate ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:title', meta.title);
    upsertMeta('property', 'og:description', meta.description);
    upsertMeta('property', 'og:image', absoluteOgImg);
    upsertMeta('name', 'twitter:title', meta.title);
    upsertMeta('name', 'twitter:description', meta.description);
    upsertMeta('name', 'twitter:image', absoluteOgImg);
  }, [route, settings, selectedProduct]);

  useEffect(() => {
    loadStorefront();
    refreshMemberSession();
    const sb = getBrowserSupabase();
    if (!sb) return;
    const { data: sub } = sb.auth.onAuthStateChange(() => {
      refreshMemberSession();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadStorefront, refreshMemberSession]);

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
        memberUser={memberUser}
        memberAvatarUrl={memberAvatarUrl}
        onMemberSignOut={handleMemberSignOut}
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
            memberUser={memberUser}
            memberProfile={memberProfile}
            accessToken={accessToken}
            memberCoupons={memberCoupons}
            preselectedCouponCode={preselectedCouponCode}
            onAuthChanged={refreshMemberSession}
            onNavigate={navigate}
            onOrderConfirmed={(payload) => {
              setConfirmedOrder(payload);
              setCartItems([]);
              setPreselectedCouponCode('');
              refreshMemberSession();
              navigate('confirmation');
            }}
          />
        )}

        {route === 'confirmation' && (
          <OrderConfirmationPage
            confirmation={confirmedOrder}
            settings={settings}
            isMember={Boolean(memberUser)}
            onNavigate={navigate}
          />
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

        {(route === 'account' || route === 'order-history') && (
          <AccountPage
            initialSection={route === 'order-history' ? 'orders' : 'profile'}
            health={health}
            settings={settings}
            accessToken={accessToken}
            memberUser={memberUser}
            avatarUrl={memberAvatarUrl}
            onAvatarChange={setMemberAvatarUrl}
            onAuthChanged={refreshMemberSession}
            onProfileUpdated={setMemberProfile}
            onNavigate={navigate}
          />
        )}

        {route === 'coupons' && (
          <CouponsPage
            health={health}
            settings={settings}
            accessToken={accessToken}
            memberUser={memberUser}
            exploredShop={exploredShop}
            designedCustom={designedCustom}
            hasCartItems={cartItems.length > 0}
            onSelectCouponForCheckout={(code, goCheckout) => {
              setPreselectedCouponCode(code);
              navigate(goCheckout ? 'checkout' : 'shop');
            }}
            onWalletUpdated={setMemberCoupons}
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
