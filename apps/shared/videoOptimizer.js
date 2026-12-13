/**
 * Client-side video optimization for the Watch channel:
 * - Auto-picks a bright, high-contrast thumbnail frame (skipping black fade-ins).
 * - Compresses full-length videos (NO trimming) to 720p or 1080p web-friendly bitrate.
 */

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDurationFromSeconds(seconds) {
  const secs = Math.floor(seconds || 0);
  if (!secs || Number.isNaN(secs)) return '';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function getVideoMetadata(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = document.createElement('video');
    el.preload = 'metadata';
    el.muted = true;
    el.playsInline = true;

    const finish = (meta) => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
      resolve(meta);
    };

    el.onloadedmetadata = () => {
      finish({
        duration: el.duration || 0,
        durationFormatted: formatDurationFromSeconds(el.duration || 0),
        width: el.videoWidth || 0,
        height: el.videoHeight || 0,
      });
    };

    el.onerror = () =>
      finish({ duration: 0, durationFormatted: '', width: 0, height: 0 });

    el.src = url;
  });
}

function scoreFrame(ctx, w, h) {
  const sampleW = 64;
  const sampleH = Math.max(1, Math.round((h * sampleW) / Math.max(1, w)));
  const temp = document.createElement('canvas');
  temp.width = sampleW;
  temp.height = sampleH;
  const tctx = temp.getContext('2d');
  tctx.drawImage(ctx.canvas, 0, 0, sampleW, sampleH);
  const data = tctx.getImageData(0, 0, sampleW, sampleH).data;

  let sum = 0;
  let sumSq = 0;
  const count = sampleW * sampleH;

  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += lum;
    sumSq += lum * lum;
  }

  const mean = sum / count;
  const variance = Math.max(0, sumSq / count - mean * mean);
  const stdDev = Math.sqrt(variance);

  // Penalize very dark (<25) or blown-out (>235) frames; reward contrast
  let brightnessFactor = 1;
  if (mean < 25) brightnessFactor = mean / 25;
  else if (mean > 235) brightnessFactor = (255 - mean) / 20;

  return stdDev * brightnessFactor;
}

function seekTo(video, time) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    const onSeeked = () => finish();
    video.addEventListener('seeked', onSeeked);
    setTimeout(finish, 2500);
    video.currentTime = Math.max(0, time);
  });
}

/**
 * Sample candidate frames across the video and return the best JPEG Blob thumbnail.
 */
export async function extractBestThumbnail(file, maxDimension = 1280) {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl;

  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Metadata timeout')), 5000);
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Video load error'));
      };
    });

    const duration = video.duration || 1;
    let width = video.videoWidth || 1280;
    let height = video.videoHeight || 720;

    if (width >= height && width > maxDimension) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else if (height > width && height > maxDimension) {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const candidateRatios = [0.15, 0.35, 0.55];
    let bestScore = -1;
    let bestBlob = null;

    for (const ratio of candidateRatios) {
      const t = Math.min(Math.max(0.2, duration * ratio), Math.max(0, duration - 0.2));
      await seekTo(video, t);
      ctx.drawImage(video, 0, 0, width, height);
      const score = scoreFrame(ctx, width, height);

      if (score > bestScore || !bestBlob) {
        bestScore = score;
        bestBlob = await new Promise((res) =>
          canvas.toBlob(res, 'image/jpeg', 0.85)
        );
      }
    }

    if (!bestBlob) return null;
    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]/g, '_');
    return new File([bestBlob], `${baseName}_thumb.jpg`, { type: 'image/jpeg' });
  } catch {
    return null;
  } finally {
    try {
      URL.revokeObjectURL(objectUrl);
    } catch {
      // ignore
    }
    video.removeAttribute('src');
    video.load();
  }
}

function pickSupportedMimeType() {
  const candidates = [
    // Prefer MP4/H.264 when supported for best cross-device playback (iOS Safari, Chrome, etc.)
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

/**
 * Compress full-length video for web streaming (no duration trimming).
 */
export async function compressVideoForWeb(file, options = {}) {
  const {
    maxDimension = 1280,
    targetBitrate = 2_200_000, // ~2.2 Mbps for crisp 720p web streaming
    audioBitrate = 128_000,
    onProgress = null,
    signal = null,
  } = options;

  const originalSize = file.size;
  const fallback = (reason = '') => ({
    file,
    originalSize,
    compressedSize: originalSize,
    compressionRatio: 0,
    usedOriginal: true,
    reason,
  });

  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') {
    return fallback('Browser does not support MediaRecorder');
  }

  const mimeType = pickSupportedMimeType();
  if (!mimeType) {
    return fallback('No supported recording codec');
  }

  const extension = mimeType.includes('mp4') ? 'mp4' : 'webm';

  return new Promise((resolve) => {
    let finished = false;
    const objectUrl = URL.createObjectURL(file);

    const container = document.createElement('div');
    container.style.cssText =
      'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;';
    document.body.appendChild(container);

    const video = document.createElement('video');
    video.src = objectUrl;
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    container.appendChild(video);

    let recorder = null;
    let audioCtx = null;
    let rafId = null;
    let timeoutId = null;
    const chunks = [];

    const cleanup = () => {
      if (timeoutId) clearTimeout(timeoutId);
      if (rafId) cancelAnimationFrame(rafId);
      if (signal) signal.removeEventListener('abort', onAbort);
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
      try {
        video.pause();
        container.remove();
      } catch {
        // ignore
      }
    };

    const done = (blob) => {
      if (finished) return;
      finished = true;
      cleanup();

      if (!blob || blob.size === 0 || blob.size >= originalSize) {
        resolve(fallback('Original file was already smaller or empty'));
        return;
      }

      const baseName = file.name.replace(/\.[^.]+$/, '');
      const compressedFile = new File([blob], `${baseName}_web.${extension}`, {
        type: mimeType.split(';')[0],
      });
      const ratio = Math.max(
        0,
        Math.round(((originalSize - compressedFile.size) / originalSize) * 100)
      );

      resolve({
        file: compressedFile,
        originalSize,
        compressedSize: compressedFile.size,
        compressionRatio: ratio,
        usedOriginal: false,
        reason: '',
      });
    };

    const onAbort = () => {
      if (finished) return;
      finished = true;
      try {
        if (recorder && recorder.state === 'recording') recorder.stop();
      } catch {
        // ignore
      }
      cleanup();
      resolve({ aborted: true, file, originalSize, compressedSize: originalSize, compressionRatio: 0 });
    };

    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort);
    }

    video.onloadedmetadata = () => {
      try {
        const origW = video.videoWidth || 1280;
        const origH = video.videoHeight || 720;
        const duration = video.duration || 1;

        let width = origW;
        let height = origH;

        if (width >= height && width > maxDimension) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else if (height > width && height > maxDimension) {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }

        // Codecs require even dimensions
        width = Math.max(2, Math.floor(width / 2) * 2);
        height = Math.max(2, Math.floor(height / 2) * 2);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { alpha: false });
        const stream = canvas.captureStream(30);

        // Attach audio track
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            audioCtx = new AudioCtx();
            const source = audioCtx.createMediaElementSource(video);
            const dest = audioCtx.createMediaStreamDestination();
            source.connect(dest);
            const audioTrack = dest.stream.getAudioTracks()[0];
            if (audioTrack) stream.addTrack(audioTrack);
          }
        } catch {
          // Proceed without audio capture if blocked
        }

        recorder = new MediaRecorder(stream, {
          mimeType,
          videoBitsPerSecond: targetBitrate,
          audioBitsPerSecond: audioBitrate,
        });

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };

        recorder.onstop = () => {
          if (finished) return;
          if (chunks.length > 0) {
            done(new Blob(chunks, { type: mimeType.split(';')[0] }));
          } else {
            done(null);
          }
        };

        recorder.onerror = () => done(null);

        // Scale timeout based on duration (min 90s, up to 15 min)
        const maxWait = Math.min(15 * 60 * 1000, Math.max(90_000, duration * 2500));
        timeoutId = setTimeout(() => {
          if (recorder && recorder.state === 'recording') {
            recorder.stop();
          } else {
            done(null);
          }
        }, maxWait);

        recorder.start(250);
        video.playbackRate = 1.0;

        let lastReport = 0;
        const renderFrame = () => {
          if (finished || video.paused || video.ended) return;
          ctx.drawImage(video, 0, 0, width, height);

          const now = Date.now();
          if (onProgress && now - lastReport > 150) {
            lastReport = now;
            onProgress({
              pct: Math.min(99, Math.round((video.currentTime / duration) * 100)),
              currentTime: video.currentTime,
              duration,
            });
          }

          if ('requestVideoFrameCallback' in video) {
            video.requestVideoFrameCallback(renderFrame);
          } else {
            rafId = requestAnimationFrame(renderFrame);
          }
        };

        video.onended = () => {
          if (onProgress) onProgress({ pct: 100, currentTime: duration, duration });
          setTimeout(() => {
            if (recorder && recorder.state === 'recording') recorder.stop();
          }, 150);
        };

        video
          .play()
          .then(() => renderFrame())
          .catch(() => done(null));
      } catch {
        done(null);
      }
    };

    video.onerror = () => done(null);
  });
}
