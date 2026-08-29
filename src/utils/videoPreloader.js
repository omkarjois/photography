// Internal Video Blob / Object URL Cache
export const globalVideoBlobCache = new Map();
export const globalVideoLoadingPromises = new Map();

/**
 * Preload a single video in the background.
 * Attempts to fetch as a Blob for instant zero-latency memory playback;
 * falls back to HTML5 Video element preloading if fetch/CORS is restricted.
 * 
 * @param {string} rawUrl - Video URL
 * @returns {Promise<string>} - Blob URL or cached Video URL
 */
export async function preloadVideo(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  const url = rawUrl.trim();

  if (globalVideoBlobCache.has(url)) {
    return globalVideoBlobCache.get(url);
  }
  if (globalVideoLoadingPromises.has(url)) {
    return globalVideoLoadingPromises.get(url);
  }

  const promise = (async () => {
    try {
      // 1. Try parallel streaming fetch to construct an in-memory Blob URL
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      globalVideoBlobCache.set(url, blobUrl);
      return blobUrl;
    } catch {
      // 2. Fallback: Preload through headless HTML5 video element with preload="auto"
      return new Promise((resolve) => {
        if (typeof document === 'undefined') {
          globalVideoBlobCache.set(url, url);
          return resolve(url);
        }

        const vid = document.createElement('video');
        vid.preload = 'auto';
        vid.muted = true;
        vid.playsInline = true;

        const onDone = () => {
          cleanup();
          globalVideoBlobCache.set(url, url);
          resolve(url);
        };

        const cleanup = () => {
          vid.removeEventListener('canplaythrough', onDone);
          vid.removeEventListener('loadeddata', onDone);
          vid.removeEventListener('error', onDone);
        };

        vid.addEventListener('canplaythrough', onDone, { once: true });
        vid.addEventListener('loadeddata', onDone, { once: true });
        vid.addEventListener('error', onDone, { once: true });

        vid.src = url;
        vid.load();
      });
    } finally {
      globalVideoLoadingPromises.delete(url);
    }
  })();

  globalVideoLoadingPromises.set(url, promise);
  return promise;
}

/**
 * Preload all video URLs concurrently in parallel.
 * 
 * @param {Array<string|Object>} videosList - Array of video URLs or video objects
 * @returns {Promise<Array>}
 */
export function preloadAllVideosInParallel(videosList = []) {
  if (!Array.isArray(videosList) || videosList.length === 0) return Promise.resolve([]);

  const urls = Array.from(
    new Set(
      videosList
        .map((item) => (typeof item === 'string' ? item : item?.videoUrl || item?.videoSrc || ''))
        .filter((url) => Boolean(url && typeof url === 'string' && url.trim()))
    )
  );

  return Promise.allSettled(urls.map((url) => preloadVideo(url)));
}
