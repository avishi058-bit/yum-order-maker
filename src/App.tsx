import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PageTransition from "@/components/PageTransition";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { lazy, Suspense } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import CookieBanner from "@/components/CookieBanner";
import AccessibilityWidgetGlobal from "@/components/AccessibilityWidgetGlobal";
import PostInstallPermissionModal from "@/components/PostInstallPermissionModal";
import GeoGate from "@/components/GeoGate";
import FrameGuard from "@/components/FrameGuard";
import Seo from "@/components/Seo";
import { SEO_PAGES } from "@/seo/pages";
import OfflineBanner from "@/components/OfflineBanner";
import { CustomerAuthProvider } from "@/contexts/CustomerAuthContext";
import { FlyToCartProvider } from "@/contexts/FlyToCartContext";
import { SkibidiGuardProvider } from "@/components/SkibidiGuard";

import NotFound from "./pages/NotFound";
import Login from "./pages/Login";
import Install from "./pages/Install";
import KitchenInstall from "./pages/KitchenInstall";

// Lazy load route pages
const Index = lazy(() => import("./pages/Index"));
const ArticlePage = lazy(() => import("./pages/ArticlePage"));
const Kitchen = lazy(() => import("./pages/Kitchen"));
const Pos = lazy(() => import("./pages/Pos"));
const BackOffice = lazy(() => import("./pages/BackOffice"));
const OrderTracking = lazy(() => import("./pages/OrderTracking"));
const OrderConfirmation = lazy(() => import("./pages/OrderConfirmation"));
const AdminAvailability = lazy(() => import("./pages/AdminAvailability"));
const AdminSettings = lazy(() => import("./pages/AdminSettings"));
const AdminConsents = lazy(() => import("./pages/AdminConsents"));
const StationSetup = lazy(() => import("./pages/StationSetup"));
const Kiosk = lazy(() => import("./pages/Kiosk"));
const Inventory = lazy(() => import("./pages/Inventory"));
const InventoryHome = lazy(() => import("./pages/InventoryHome"));
const Games = lazy(() => import("./pages/Games"));
const Pay = lazy(() => import("./pages/Pay"));
const GroupOrder = lazy(() => import("./pages/GroupOrder"));
const InventoryFridge = lazy(() => import("./pages/InventoryFridge"));
const EventBooking = lazy(() => import("./pages/EventBooking"));
const EventsAdmin = lazy(() => import("./pages/EventsAdmin"));
const EventsKitchen = lazy(() => import("./pages/EventsKitchen"));
const Groups = lazy(() => import("./pages/Groups"));
const AdminLeads = lazy(() => import("./pages/AdminLeads"));
const Jobs = lazy(() => import("./pages/Jobs"));
const AdminJobs = lazy(() => import("./pages/AdminJobs"));
const Staff = lazy(() => import("./pages/Staff"));
const AdminShifts = lazy(() => import("./pages/AdminShifts"));

// Lazy load legal pages
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const About = lazy(() => import("./pages/About"));
const OtefAza = lazy(() => import("./pages/OtefAza"));
const OtefTourLunch = lazy(() => import("./pages/OtefTourLunch"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const GameRules = lazy(() => import("./pages/GameRules"));
const CookiePolicy = lazy(() => import("./pages/CookiePolicy"));
const AccessibilityStatement = lazy(() => import("./pages/AccessibilityStatement"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));

const Courier = lazy(() => import("./pages/Courier"));
const AdminCouriers = lazy(() => import("./pages/AdminCouriers"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000, // 1 minute - avoid refetching on every remount
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false, // don't refetch on every tab switch
      retry: 1,
    },
  },
});

const Loading = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary" />
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <CustomerAuthProvider>
      <FlyToCartProvider>
      <SkibidiGuardProvider>
        <Toaster />
        <Sonner />
        <OfflineBanner />
        <BrowserRouter>
          <FrameGuard>
          <GeoGate>
          <Suspense fallback={<Loading />}>
            <PageTransition>
            <Routes>
              <Route path="/" element={<><Seo page={SEO_PAGES.home} /><Index /></>} />
              <Route path="/index" element={<Index />} />
              <Route path="/login" element={<Login />} />
              <Route path="/install" element={<Install />} />
              <Route path="/kitchen/install" element={<KitchenInstall />} />
              <Route path="/track" element={<OrderTracking />} />
              <Route path="/order-confirmation/:orderId" element={<OrderConfirmation />} />
              <Route path="/group" element={<GroupOrder />} />
              <Route path="/group/:code" element={<GroupOrder />} />
              <Route path="/kiosk" element={<Kiosk />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/about" element={<About />} />
              <Route path="/jobs" element={<Jobs />} />
              <Route path="/admin/jobs" element={<ProtectedRoute requiredRole="admin"><AdminJobs /></ProtectedRoute>} />
              <Route path="/hamburger-kasher-netivot" element={<ArticlePage pageKey="hamburgerKasherNetivot" />} />
              <Route path="/eat-evening-otef" element={<ArticlePage pageKey="eatEveningOtef" />} />
              <Route path="/faq" element={<ArticlePage pageKey="faq" />} />
              <Route path="/our-story" element={<ArticlePage pageKey="ourStory" />} />
              <Route path="/otef-aza" element={<OtefAza />} />
              <Route path="/otef-tour-lunch" element={<OtefTourLunch />} />
              <Route path="/en/otef-tour-lunch" element={<OtefTourLunch lang="en" />} />
              <Route path="/terms" element={<TermsOfService />} />
              <Route path="/cookie-policy" element={<CookiePolicy />} />
              <Route path="/game-rules" element={<GameRules />} />
              <Route path="/accessibility-statement" element={<AccessibilityStatement />} />
              <Route path="/unsubscribe" element={<Unsubscribe />} />
              
              <Route path="/courier" element={<Courier />} />
              <Route
                path="/admin/couriers"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminCouriers />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/kitchen"
                element={
                  <ProtectedRoute requiredRole={["kitchen", "admin"]}>
                    <Kitchen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/pos"
                element={
                  <ProtectedRoute requiredRole={["kitchen", "admin"]}>
                    <Pos />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/pos/office"
                element={
                  <ProtectedRoute requiredRole={["kitchen", "admin"]}>
                    <BackOffice />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/availability"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminAvailability />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminSettings />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/consents"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminConsents />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/station-setup"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <StationSetup />
                  </ProtectedRoute>
                }
              />
              <Route path="/games" element={<Games />} />
              <Route path="/tractor" element={<><Seo page={SEO_PAGES.tractor} /><Games /></>} />
              <Route path="/service" element={<><Seo page={SEO_PAGES.service} /><Games /></>} />
              <Route path="/pay/:token" element={<Pay />} />
              <Route path="/inventory" element={<InventoryHome />} />
              <Route path="/inventory/:token" element={<Inventory />} />
              <Route path="/inventory/:token/fridge" element={<InventoryFridge />} />
              <Route path="/events" element={<EventBooking />} />
              <Route path="/groups" element={<Groups />} />
              <Route path="/staff" element={<Staff />} />
              <Route path="/staff/:token" element={<Staff />} />
              <Route
                path="/admin/shifts"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminShifts />
                  </ProtectedRoute>
                }
              />
              <Route path="/en/groups" element={<Groups lang="en" />} />
              <Route
                path="/admin/leads"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminLeads />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/events/admin"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <EventsAdmin />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/events/kitchen"
                element={
                  <ProtectedRoute requiredRole={["kitchen", "admin"]}>
                    <EventsKitchen />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </PageTransition>
          </Suspense>
          <CookieBanner />
          <AccessibilityWidgetGlobal />
          <PostInstallPermissionModal />
          </GeoGate>
          </FrameGuard>
        </BrowserRouter>
      </SkibidiGuardProvider>
      </FlyToCartProvider>
      </CustomerAuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
