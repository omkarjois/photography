// Client-side image resizing and compression utility
export const compressAndResizeImage = (file, maxWidth = 2560, quality = 0.88) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("No file provided for compression."));
      return;
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          // Resize logic keeping aspect ratio
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            // Fallback to original data URL if canvas context unavailable
            resolve(event.target.result);
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);

          // Compress and output as JPEG base64 data URL
          const outputMime = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
          const dataUrl = canvas.toDataURL(outputMime, quality);
          resolve(dataUrl);
        } catch (err) {
          console.warn("Canvas compression fallback to raw data URI:", err);
          resolve(event.target.result);
        }
      };
      img.onerror = (err) => reject(new Error("Failed to load image for compression."));
    };
    reader.onerror = (err) => reject(new Error("Failed to read image file."));
  });
};

