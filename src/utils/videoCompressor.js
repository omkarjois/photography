/**
 * Client-Side Video Compression to 720p & Thumbnail Generator
 * Transcodes video to 720p HD with web-optimized bitrate (~1.5 Mbps) for instant streaming.
 */

// Helper to format bytes to human-readable size
export const formatBytes = (bytes, decimals = 1) => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

/**
 * Extract a high-quality thumbnail frame from a video file
 * @param {File|Blob|string} source - Video file, Blob, or URL
 * @param {number} timeOffset - Seek timestamp in seconds (default: 1.0s)
 * @returns {Promise<string>} - Base64 Data URL of the thumbnail
 */
export const extractVideoThumbnail = (source, timeOffset = 1.0) => {
  return new Promise((resolve) => {
    try {
      const video = document.createElement('video');
      const isFile = source instanceof Blob || source instanceof File;
      const url = isFile ? URL.createObjectURL(source) : source;

      video.src = url;
      video.crossOrigin = 'anonymous';
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';

      let resolved = false;

      const cleanup = () => {
        if (isFile) {
          try { URL.revokeObjectURL(url); } catch (_) {}
        }
        try { video.remove(); } catch (_) {}
      };

      const timeout = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          cleanup();
          resolve('');
        }
      }, 4000);

      video.onloadedmetadata = () => {
        const targetTime = Math.min(timeOffset, Math.max(0, (video.duration || 1) - 0.1));
        video.currentTime = targetTime;
      };

      video.onseeked = () => {
        if (resolved) return;
        try {
          const canvas = document.createElement('canvas');
          let width = video.videoWidth || 1280;
          let height = video.videoHeight || 720;

          // Cap maximum thumbnail dimensions to 1280 (720p HD)
          const maxDim = 1280;
          if (width >= height && width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else if (height > width && height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          ctx.drawImage(video, 0, 0, width, height);

          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          resolved = true;
          clearTimeout(timeout);
          cleanup();
          resolve(dataUrl);
        } catch (err) {
          resolved = true;
          clearTimeout(timeout);
          cleanup();
          resolve('');
        }
      };

      video.onerror = () => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timeout);
          cleanup();
          resolve('');
        }
      };
    } catch (_) {
      resolve('');
    }
  });
};

/**
 * Compress and downscale video to 720p resolution with web-optimized bitrate (~1.5 Mbps)
 * and trim duration to a maximum of 15 seconds for ultra-fast web streaming.
 * 
 * @param {File} file - Original video file
 * @param {Object} options
 * @param {number} options.maxDimension - Max dimension (default: 1280 for 720p)
 * @param {number} options.maxDuration - Max duration in seconds (default: 15)
 * @param {number} options.targetBitrate - Target bitrate (default: 1500000 = 1.5 Mbps)
 * @param {Function} options.onProgress - Progress callback ({ percent, currentTime, duration })
 * @returns {Promise<{ blob: Blob, mimeType: string, originalSize: number, compressedSize: number, compressionRatio: number }>}
 */
export const compressVideoTo720p = async (file, options = {}) => {
  const {
    maxDimension = 1280,
    maxDuration = 15, // Cap video to 15 seconds maximum
    targetBitrate = 1500000, // 1.5 Mbps for smooth web streaming
    onProgress = null,
  } = options;

  const originalSize = file.size;

  // Fallback helper in case compression is unsupported or fails
  const fallback = () => ({
    blob: file,
    mimeType: file.type || 'video/mp4',
    originalSize,
    compressedSize: originalSize,
    compressionRatio: 0,
  });

  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') {
    return fallback();
  }

  // Find best supported codec
  const candidateMimeTypes = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
  ];

  let selectedMimeType = '';
  for (const mime of candidateMimeTypes) {
    if (MediaRecorder.isTypeSupported(mime)) {
      selectedMimeType = mime;
      break;
    }
  }

  if (!selectedMimeType) {
    return fallback();
  }

  return new Promise((resolve) => {
    let isFinished = false;
    const objectUrl = URL.createObjectURL(file);

    // Create offscreen container attached to DOM so browser doesn't throttle decoding clock
    const container = document.createElement('div');
    container.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;z-index:-1;';
    document.body.appendChild(container);

    const video = document.createElement('video');
    video.src = objectUrl;
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.autoplay = false;
    container.appendChild(video);

    let mediaRecorder = null;
    let audioContext = null;
    let audioSource = null;
    let audioDest = null;
    const chunks = [];
    let animationFrameId = null;
    let safetyTimeout = null;

    const cleanup = () => {
      if (safetyTimeout) clearTimeout(safetyTimeout);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      try { URL.revokeObjectURL(objectUrl); } catch (_) {}
      if (audioContext && audioContext.state !== 'closed') {
        try { audioContext.close(); } catch (_) {}
      }
      try { video.pause(); } catch (_) {}
      try { container.remove(); } catch (_) {}
    };

    const finish = (resultBlob, mime) => {
      if (isFinished) return;
      isFinished = true;
      cleanup();

      const finalBlob = resultBlob || file;
      const finalMime = mime || file.type || 'video/mp4';
      const compressedSize = finalBlob.size;
      const compressionRatio = originalSize > 0 
        ? Math.max(0, Math.round(((originalSize - compressedSize) / originalSize) * 100))
        : 0;

      resolve({
        blob: finalBlob,
        mimeType: finalMime,
        originalSize,
        compressedSize,
        compressionRatio,
      });
    };

    // Safety timeout: max 35s total
    safetyTimeout = setTimeout(() => {
      console.warn('Video compression reached safety limit, completing with available data.');
      if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
      } else {
        finish(null);
      }
    }, 35000);

    video.onloadedmetadata = () => {
      try {
        const origWidth = video.videoWidth || 1280;
        const origHeight = video.videoHeight || 720;
        const rawDuration = video.duration || 1;
        // Trim to 15 seconds if longer
        const targetDuration = Math.min(rawDuration, maxDuration);

        // Calculate 720p dimensions (max 1280 on long edge, even numbers)
        let width = origWidth;
        let height = origHeight;

        if (width >= height && width > maxDimension) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else if (height > width && height > maxDimension) {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }

        // Must be even integers for video codecs
        width = Math.floor(width / 2) * 2;
        height = Math.floor(height / 2) * 2;

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { alpha: false });

        // Capture 30fps canvas stream
        const canvasStream = canvas.captureStream(30);

        // Capture audio track if present
        try {
          const AudioContextClass = window.AudioContext || window.webkitAudioContext;
          if (AudioContextClass) {
            audioContext = new AudioContextClass();
            audioSource = audioContext.createMediaElementSource(video);
            audioDest = audioContext.createMediaStreamDestination();
            audioSource.connect(audioDest);
            const tracks = audioDest.stream.getAudioTracks();
            if (tracks.length > 0) {
              canvasStream.addTrack(tracks[0]);
            }
          }
        } catch (audioErr) {
          console.warn('Audio capture bypassed:', audioErr);
        }

        // Initialize MediaRecorder
        mediaRecorder = new MediaRecorder(canvasStream, {
          mimeType: selectedMimeType,
          videoBitsPerSecond: targetBitrate,
        });

        mediaRecorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            chunks.push(e.data);
          }
        };

        mediaRecorder.onstop = () => {
          if (chunks.length > 0) {
            const outputBlob = new Blob(chunks, { type: selectedMimeType });
            finish(outputBlob, selectedMimeType);
          } else {
            finish(null);
          }
        };

        mediaRecorder.onerror = () => {
          finish(null);
        };

        // Start recording
        mediaRecorder.start(200);

        // Keep 1.0x natural playback rate so output framerate and speed match original video
        video.playbackRate = 1.0;
        video.defaultPlaybackRate = 1.0;

        let lastReport = 0;
        const renderLoop = () => {
          if (isFinished || video.paused || video.ended) return;

          ctx.drawImage(video, 0, 0, width, height);

          const now = Date.now();
          if (now - lastReport > 100 && typeof onProgress === 'function') {
            lastReport = now;
            const pct = Math.min(99, Math.round((video.currentTime / targetDuration) * 100));
            onProgress({
              percent: pct,
              currentTime: video.currentTime,
              duration: targetDuration,
            });
          }

          // Cut at 15 seconds targetDuration or end of video
          if (video.currentTime >= targetDuration - 0.08 || video.ended) {
            if (typeof onProgress === 'function') {
              onProgress({ percent: 100, currentTime: targetDuration, duration: targetDuration });
            }
            video.pause();
            setTimeout(() => {
              if (mediaRecorder && mediaRecorder.state === 'recording') {
                mediaRecorder.stop();
              }
            }, 100);
            return;
          }

          if ('requestVideoFrameCallback' in video) {
            video.requestVideoFrameCallback(renderLoop);
          } else {
            animationFrameId = requestAnimationFrame(renderLoop);
          }
        };

        video.onended = () => {
          if (typeof onProgress === 'function') {
            onProgress({ percent: 100, currentTime: targetDuration, duration: targetDuration });
          }
          setTimeout(() => {
            if (mediaRecorder && mediaRecorder.state === 'recording') {
              mediaRecorder.stop();
            }
          }, 100);
        };

        video.play().then(() => {
          renderLoop();
        }).catch((err) => {
          console.warn('Playback could not start, uploading original:', err);
          finish(null);
        });

      } catch (err) {
        console.error('Video setup error:', err);
        finish(null);
      }
    };

    video.onerror = () => {
      finish(null);
    };
  });
};
