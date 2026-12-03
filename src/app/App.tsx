import { Suspense, useEffect, useRef, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { useSelector, useDispatch } from 'react-redux'
import { I18nProvider } from '../_metronic/i18n/i18nProvider'
import { LayoutProvider, LayoutSplashScreen } from '../_metronic/layout/core'
import { MasterInit } from '../_metronic/layout/MasterInit'
import { ThemeModeProvider } from '../_metronic/partials'
import { RootState, AppDispatch } from '@redux/store'
import { setUserId, loadTimerStateThunk } from '@redux/slices/timer'
import GlobalTimerModal from '../components/GlobalTimerModal';
import { IdleLogoutGuard } from './components/IdleLogoutGuard';
import { SecurityPinHost } from '@app/modules/common/components/SecurityPin';
import { PlatformSupportBanner } from '@app/modules/platform/PlatformSupportBanner'
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { ensureCurrentCompanyLoaded, fetchColorAndStoreInSlice } from '@utils/file';
import { usePushSubscription } from '../hooks/usePushSubscription';
import { Toaster } from '@/ds/ui/sonner';
import { ColorModeProvider } from '@app/theme/ColorMode';
import { GlassToastProvider } from '@app/modules/common/components/ui';
import { DialogServiceHost } from '@app/modules/common/components/ui/dialogService';
import { UnsavedChangesProvider } from '@app/modules/common/components/ui/UnsavedChangesProvider';
import { useTimeFormat } from '@hooks/useTimeFormat';
import { useCurrencyCode, useCountryDirectoryReady } from '@hooks/useCurrency';
import { getCurrencyLocale } from '@utils/currency';
import { KitProvider } from '@/ds/provider';
import { HOUR_CYCLE_BY_TIME_FORMAT } from '@/lib/constants/common';
import { PwaHost } from './pwa/PwaHost';
import { useScrollLockGuard } from './hooks/useScrollLockGuard';
// import { MaintenancePage } from './modules/errors/MaintenancePage';
// import { NoInternetPage } from './modules/errors/NoInternetPage';

// // Checks real internet connectivity by loading an external image (no CORS issues).
// // navigator.onLine is unreliable — it returns true when on WiFi with no internet.
// const checkInternetConnectivity = (): Promise<boolean> => {
//   if (!navigator.onLine) return Promise.resolve(false);
//   return new Promise((resolve) => {
//     const timer = setTimeout(() => resolve(false), 5000);
//     const img = new Image();
//     img.onload = () => { clearTimeout(timer); resolve(true); };
//     img.onerror = () => { clearTimeout(timer); resolve(false); };
//     img.src = `https://www.google.com/favicon.ico?_=${Date.now()}`;
//   });
// };

// const checkBackendHealth = async (): Promise<boolean> => {
//   try {
//     const controller = new AbortController();
//     const tid = setTimeout(() => controller.abort(), 5000);
//     const res = await fetch('/api/health', { method: 'GET', cache: 'no-cache', signal: controller.signal });
//     clearTimeout(tid);
//     return res.ok;
//   } catch {
//     return false;
//   }
// };

const App = () => {
  // App-wide: a scroll lock left behind by overlapping modals would freeze scrolling until reload.
  useScrollLockGuard();
  const dispatch = useDispatch<AppDispatch>();

  // // Global Error States
  // const [isOffline, setIsOffline] = useState(!navigator.onLine);
  // const [isMaintenance, setIsMaintenance] = useState(false);
  // // Prevent concurrent connectivity checks from racing
  // const isCheckingRef = useRef(false);

  // Get authentication state
  const currentUser  = useSelector((state: RootState) => state.auth.currentUser);
  const employeeId   = useSelector((state: RootState) => state.employee.currentEmployee.id);
  const isAuthenticated = !!currentUser?.id;

  // Keys the routed tree, so switching between 12h and 24h rebuilds it.
  //
  // Times are formatted by plain calls to `getTimeTokens()` inside memoised column
  // definitions across ~15 screens. A context or a re-render would not reach those:
  // a `useMemo` whose deps didn't change keeps its stale columns. Threading the
  // format into fifteen dependency arrays is fifteen chances to miss one; remounting
  // is one line that cannot be wrong.
  //
  // Affordable because the format is changed from a settings screen, by hand, almost
  // never — the cost is the same as navigating, and the only screen whose state is
  // discarded is the one holding the switch, which re-reads it on mount anyway.
  const timeFormat = useTimeFormat();

  // Currency keys the tree for the same reason, and one more.
  //
  // Money is formatted by plain `formatCurrency()` calls inside the same kind of memoised
  // column definitions, so a resolved currency would not reach them either. But unlike the
  // time format, this one is not a settings toggle — it ARRIVES, once, when the geo directory
  // lands a moment after login. Without the key the first paint's rupees would simply stay on
  // screen. Mounting the hook here is also what publishes the currency to `utils/currency`
  // for every non-React formatter in the app.
  const currency = useCurrencyCode();

  // …which is why the routed tree must not mount until both inputs of that key are known. They arrive just after
  // startup (the org record carries the 12/24h setting; the country directory resolves the currency), and each arrival
  // used to change the key and REMOUNT everything — shell, routes, page — so the app visibly loaded twice. Mounting
  // once they're in means one load, behind the splash. Latched: once mounted it never unmounts (e.g. on login).
  const [companyReady, setCompanyReady] = useState(false);
  useEffect(() => {
    if (!isAuthenticated) return;
    let live = true;
    ensureCurrentCompanyLoaded()
      .catch(() => undefined) // a failed fetch keeps the default format; it must not block the app
      .finally(() => { if (live) setCompanyReady(true); });
    return () => { live = false; };
  }, [isAuthenticated]);
  const countriesReady = useCountryDirectoryReady();
  const treeMounted = useRef(false);
  if (!isAuthenticated || (companyReady && countriesReady)) treeMounted.current = true;

  // // Listen for online/offline and backend-down events
  // useEffect(() => {
  //   const handleOnline = async () => {
  //     setIsOffline(false);
  //     // Re-check backend when internet comes back
  //     const backendOk = await checkBackendHealth();
  //     setIsMaintenance(!backendOk);
  //   };

  //   // Internet is definitively gone — clear maintenance (internet takes priority)
  //   const handleOffline = () => {
  //     setIsOffline(true);
  //     setIsMaintenance(false);
  //   };

  //   const handleBackendDown = async () => {
  //     // Guard against multiple simultaneous checks from rapid API failures
  //     if (isCheckingRef.current) return;
  //     isCheckingRef.current = true;
  //     try {
  //       // Do a real internet check — navigator.onLine is unreliable on WiFi with no internet
  //       const hasInternet = await checkInternetConnectivity();
  //       if (hasInternet) {
  //         // Internet works but our backend/frontend is unreachable → maintenance
  //         setIsMaintenance(true);
  //         setIsOffline(false);
  //       } else {
  //         // Can't reach anything → no internet (takes priority over maintenance)
  //         setIsOffline(true);
  //         setIsMaintenance(false);
  //       }
  //     } finally {
  //       isCheckingRef.current = false;
  //     }
  //   };

  //   window.addEventListener('online', handleOnline);
  //   window.addEventListener('offline', handleOffline);
  //   window.addEventListener('backend-down', handleBackendDown);

  //   return () => {
  //     window.removeEventListener('online', handleOnline);
  //     window.removeEventListener('offline', handleOffline);
  //     window.removeEventListener('backend-down', handleBackendDown);
  //   };
  // }, []);

  // // Auto-poll to recover from error states without requiring a page refresh
  // useEffect(() => {
  //   if (!isOffline && !isMaintenance) return;

  //   const poll = async () => {
  //     if (isOffline) {
  //       const hasInternet = await checkInternetConnectivity();
  //       if (hasInternet) {
  //         setIsOffline(false);
  //         const backendOk = await checkBackendHealth();
  //         setIsMaintenance(!backendOk);
  //       }
  //     } else if (isMaintenance) {
  //       const backendOk = await checkBackendHealth();
  //       if (backendOk) setIsMaintenance(false);
  //     }
  //   };

  //   const interval = setInterval(poll, 15000);
  //   return () => clearInterval(interval);
  // }, [isOffline, isMaintenance]);

  // Initialize timer with user ID when user is authenticated
  useEffect(() => {
    if (isAuthenticated && currentUser?.id) {
      dispatch(setUserId(currentUser.id));
      dispatch(loadTimerStateThunk(currentUser.id));
    } else {
      dispatch(setUserId(null));
    }
  }, [isAuthenticated, currentUser?.id, dispatch]);

  /**
   * Load the company's appearance colours ONCE, on login.
   *
   * These were fetched lazily by whichever screen happened to remember to ask —
   * fourteen call sites, and the attendance Overview tab was not one of them.
   * Land there directly and the store still held the shipped defaults, so the
   * calendar painted a configured magenta as the default teal and no saved
   * colour reached the screen at all until you visited some other page that did
   * ask. That is not a caching problem to tune; it is company-wide config that
   * every themed surface reads, so it belongs here with the other things the
   * app loads once it knows who you are.
   *
   * The existing call sites are left in place: after this they find the store
   * already populated and return without a request.
   */
  useEffect(() => {
    if (isAuthenticated) void fetchColorAndStoreInSlice();
  }, [isAuthenticated]);

  // Global real-time sync: backend socket events → eventBus → component refetches.
  // BOTH ids: broadcast events are addressed by user, but every personal notification the server
  // pushes (`newNotification`) is addressed by EMPLOYEE id — see useRealtimeSync.
  useRealtimeSync(isAuthenticated ? currentUser?.id : null, isAuthenticated ? employeeId : null);

  // Browser push notifications: register SW + subscribe when employee is loaded
  usePushSubscription(isAuthenticated ? employeeId : null);

  // if (isOffline) {
  //   return <NoInternetPage />;
  // }

  // if (isMaintenance) {
  //   return <MaintenancePage />;
  // }

  return (
    <>
      <Suspense fallback={<LayoutSplashScreen />}>
        <I18nProvider>
          <LayoutProvider>
            <ThemeModeProvider>
              {/* Branded MUI theme via the reusable color-mode system (light default, dark-capable
                  glass). GlassToastProvider makes useGlassToast() available app-wide.
                  No CssBaseline so Metronic/Bootstrap global styles stay intact. */}
              <ColorModeProvider>
                {/* The design system's context (src/ds/provider.tsx) — React Aria's locale for date, time
                    and number fields, Motion's reduced-motion setting, tooltip timing. Without it every kit
                    field formatted by the BROWSER's language. Locale follows the org currency's grouping
                    (en-IN: 1,00,000) and is otherwise en-GB: day-first dates, which en-US would get wrong
                    for every non-US branch. */}
                <KitProvider
                  locale={getCurrencyLocale(currency) === 'en-IN' ? 'en-IN' : 'en-GB'}
                  hourCycle={HOUR_CYCLE_BY_TIME_FORMAT[timeFormat]}
                >
                <GlassToastProvider>
                  <UnsavedChangesProvider>
                    {treeMounted.current ? <Outlet key={`${timeFormat}:${currency}`} /> : <LayoutSplashScreen />}
                  </UnsavedChangesProvider>
                  <MasterInit />
                  {/* KAIZNOVA support view-as banner (cookie-driven; works without tenant JWT). */}
                  <PlatformSupportBanner />
                  <Toaster />
                  <PwaHost />
                  {/* The one imperative dialog (showDialog / confirmDialog / utils/modal helpers).
                      Mounted for signed-out screens too — login errors use it. */}
                  <DialogServiceHost />

                  {/* Global Timer Modal - only render when authenticated */}
                  {isAuthenticated && <GlobalTimerModal />}

                  {/* Idle logout guard - monitors inactivity and exit dates */}
                  {isAuthenticated && <IdleLogoutGuard />}

                  {/* Security PIN: fallback unlock dialog for protected calls made outside a
                      protected page, and idle re-lock. */}
                  {isAuthenticated && <SecurityPinHost />}
                </GlassToastProvider>
                </KitProvider>
              </ColorModeProvider>
            </ThemeModeProvider>
          </LayoutProvider>
        </I18nProvider>
      </Suspense>
    </>
  )
}

export { App }
