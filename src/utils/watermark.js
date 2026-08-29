import { overwriteStorageImage } from '../services/storage';

let cachedWhiteLogo = null;

/**
 * Loads /images/logo.png and returns an offscreen canvas containing a pure solid-white version
 * of the logo while preserving its alpha transparency.
 */
export async function getWhiteLogoCanvas() {
  if (cachedWhiteLogo) return cachedWhiteLogo;

  return new Promise((resolve, reject) => {
    const logoImg = new Image();
    logoImg.crossOrigin = 'anonymous';
    logoImg.onload = () => {
      try {
        const logoCanvas = document.createElement('canvas');
        logoCanvas.width = logoImg.naturalWidth || logoImg.width || 200;
        logoCanvas.height = logoImg.naturalHeight || logoImg.height || 200;
        const lCtx = logoCanvas.getContext('2d');

        // Draw original logo
        lCtx.drawImage(logoImg, 0, 0);

        // Turn all non-transparent pixels pure white (#ffffff)
        lCtx.globalCompositeOperation = 'source-in';
        lCtx.fillStyle = '#ffffff';
        lCtx.fillRect(0, 0, logoCanvas.width, logoCanvas.height);

        cachedWhiteLogo = logoCanvas;
        resolve(logoCanvas);
      } catch (err) {
        reject(err);
      }
    };
    logoImg.onerror = (e) => reject(new Error('Failed to load /images/logo.png for watermark: ' + e));
    logoImg.src = '/images/logo.png';
  });
}

/**
 * Safely loads an image URL into an HTMLImageElement with CORS support and fetch fallback.
 */
export async function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = async () => {
      // Fallback: Fetch as Blob and create object URL to bypass cross-origin canvas tainting
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const blobImg = new Image();
        blobImg.onload = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(blobImg);
        };
        blobImg.onerror = (e) => reject(new Error('Blob image load failed: ' + e));
        blobImg.src = objectUrl;
      } catch (err) {
        reject(new Error(`Failed to load image from URL: ${err.message}`));
      }
    };
    img.src = url;
  });
}

/**
 * Applies a small white version of the logo at the bottom right of the image with 60% opacity and padding.
 * PRESERVES EXACT ORIGINAL IMAGE DIMENSIONS (naturalWidth × naturalHeight).
 *
 * @param {HTMLImageElement} originalImg - The loaded image element
 * @param {HTMLCanvasElement|HTMLImageElement} whiteLogo - The pure white logo canvas
 * @param {Object} options - Customization options
 * @returns {Promise<{ blob: Blob, width: number, height: number, dataUrl: string }>}
 */
export async function applyWatermarkToImage(originalImg, whiteLogo, options = {}) {
  const {
    format = 'image/webp',
    quality = 0.92,
    opacity = 0.60,
    scalePercent = 0.14, // ~14% of image width (clean & clearly visible)
    minWatermarkWidth = 90,
    paddingPercent = 0.025, // ~2.5% padding from bottom-right edges
    minPadding = 24,
  } = options;

  const width = originalImg.naturalWidth || originalImg.width;
  const height = originalImg.naturalHeight || originalImg.height;

  if (!width || !height) {
    throw new Error('Invalid image dimensions.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Draw full-resolution original image at exact 1:1 scale
  ctx.drawImage(originalImg, 0, 0, width, height);

  // 2. Compute proportional watermark dimensions while preserving logo aspect ratio
  const logoW = whiteLogo.width || 100;
  const logoH = whiteLogo.height || 100;
  const logoAspect = logoW / logoH;

  const targetW = Math.max(minWatermarkWidth, Math.round(width * scalePercent));
  const targetH = Math.round(targetW / logoAspect);

  // 3. Compute proportional bottom-right padding
  const padX = Math.max(minPadding, Math.round(width * paddingPercent));
  const padY = Math.max(minPadding, Math.round(height * paddingPercent));

  const destX = width - targetW - padX;
  const destY = height - targetH - padY;

  // 4. Draw the white logo with 60% opacity
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.drawImage(whiteLogo, destX, destY, targetW, targetH);
  ctx.restore();

  // 5. Convert to Blob
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Canvas to Blob conversion failed.'));
    }, format, quality);
  });

  return {
    blob,
    width,
    height,
    dataUrl: canvas.toDataURL(format, quality),
  };
}

/**
 * End-to-end function to load a Firebase Storage image, apply the watermark,
 * and overwrite it in Firebase Storage while preserving dimensions.
 *
 * @param {Object} item - Storage item { fullPath, url, name, contentType }
 * @param {Object} options - Custom options (format, quality, opacity, etc.)
 * @returns {Promise<string>} - Fresh download URL with timestamp
 */
export async function watermarkAndUploadStorageItem(item, options = {}) {
  const whiteLogo = await getWhiteLogoCanvas();
  const originalImg = await loadImageElement(item.url);

  // Determine output format (prefer WebP or match original image format)
  const ext = item.name.split('.').pop()?.toLowerCase();
  const defaultFormat = ext === 'png' ? 'image/png' : 'image/webp';
  const targetFormat = options.format || defaultFormat;

  const { blob } = await applyWatermarkToImage(originalImg, whiteLogo, {
    ...options,
    format: targetFormat,
    quality: options.quality || 0.92,
    opacity: 0.60,
  });

  // Overwrite in Firebase Storage at the exact same location
  const updatedUrl = await overwriteStorageImage(item.fullPath, blob, targetFormat);
  return updatedUrl;
}
