import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export type OfflineStatus = 'ready' | 'preparing' | 'unavailable';

/**
 * Comprueba de verdad que la aplicación puede abrirse sin red: service worker activo
 * y página, scripts y estilos presentes en la caché.
 */
export async function checkOfflineReady(): Promise<boolean> {
  if (!('serviceWorker' in navigator) || !('caches' in window)) return false;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration?.active) return false;
  const urls = [
    new URL('index.html', document.baseURI).href,
    ...[...document.querySelectorAll<HTMLScriptElement>('script[src]')].map((s) => s.src),
    ...[...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((l) => l.href),
  ];
  const hits = await Promise.all(urls.map((url) => caches.match(url, { ignoreSearch: true })));
  return hits.every(Boolean);
}

export function usePwa() {
  const [offline, setOffline] = useState<OfflineStatus>(() =>
    'serviceWorker' in navigator && !import.meta.env.DEV ? 'preparing' : 'unavailable',
  );
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      // Una app instalada puede seguir abierta días: buscar versión nueva al volver a ella.
      let last = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.hidden || !navigator.onLine || Date.now() - last < 3_600_000) return;
        last = Date.now();
        registration.update().catch(() => undefined);
      });
    },
    onRegisterError: () => setOffline('unavailable'),
  });

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let alive = true;
    navigator.serviceWorker.ready
      .then(checkOfflineReady)
      .then((ready) => {
        if (alive && ready) setOffline('ready');
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [offlineReady]);

  return {
    offline,
    needRefresh,
    dismissUpdate: () => setNeedRefresh(false),
    applyUpdate: () => void updateServiceWorker(true),
  };
}

const subscribeOnline = (cb: () => void) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
};

export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine);
