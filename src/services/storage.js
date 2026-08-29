import { ref, uploadBytes, uploadBytesResumable, getDownloadURL, listAll, getMetadata, deleteObject } from 'firebase/storage';
import { storage } from './firebase';
import { compressAndResizeImage } from '../utils/imageCompressor';
import { compressVideoTo720p } from '../utils/videoCompressor';

// Synchronous Base64 data URL to Blob helper
export const dataURItoBlob = (dataURI) => {
  try {
    const byteString = atob(dataURI.split(',')[1]);
    const mimeString = dataURI.split(',')[0].split(':')[1].split(';')[0];
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }
    return new Blob([ab], { type: mimeString });
  } catch (e) {
    console.error("Error converting base64 data URI to Blob:", e);
    throw new Error("Failed to parse image data.");
  }
};

/**
 * Compress and upload an image to Firebase Storage with granular progress reporting
 * 
 * @param {File} file - Original image file
 * @param {string} folderPath - e.g. 'albums/ladakh-2026'
 * @param {string} fileName - e.g. 'cover' or 'photo-1'
 * @param {Function} onProgress - Callback for UI progress updates { stage, percent, bytesTransferred, totalBytes, originalSize, compressedSize }
 * @returns {Promise<string>} - Firebase Storage download URL
 */
export const uploadImage = async (file, folderPath, fileName, onProgress = null) => {
  try {
    const originalSize = file.size || 0;
    if (typeof onProgress === 'function') {
      onProgress({ 
        stage: 'compressing', 
        percent: 0, 
        originalSize, 
        compressedSize: 0, 
        bytesTransferred: 0,
        totalBytes: originalSize
      });
    }

    // 1. Compress image to web format (max width 2560px for razor sharpness, quality 0.88)
    const compressedBase64 = await compressAndResizeImage(file, 2560, 0.88);
    
    // 2. Convert base64 dataUrl back to a binary Blob synchronously
    const blob = dataURItoBlob(compressedBase64);
    const compressedSize = blob.size;

    if (typeof onProgress === 'function') {
      onProgress({ 
        stage: 'uploading', 
        percent: 0, 
        originalSize, 
        compressedSize, 
        bytesTransferred: 0,
        totalBytes: compressedSize
      });
    }
    
    // 3. Define storage filename path using provided parameters
    const fileExtension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const finalExt = ['jpg', 'jpeg', 'png', 'webp', 'avif'].includes(fileExtension) ? fileExtension : 'jpg';
    const storagePath = `${folderPath}/${fileName}.${finalExt}`;
    
    // 4. Create storage reference and upload bytes with resumable progress tracking
    const storageRef = ref(storage, storagePath);
    const metadata = {
      contentType: blob.type || 'image/jpeg',
      customMetadata: {
        originalName: file.name,
        originalSize: String(originalSize),
        compressedSize: String(compressedSize),
        uploadedAt: new Date().toISOString()
      }
    };

    const uploadTask = uploadBytesResumable(storageRef, blob, metadata);

    const downloadUrl = await new Promise((resolve, reject) => {
      uploadTask.on(
        'state_changed',
        (snapshot) => {
          const progressPercent = snapshot.totalBytes > 0 
            ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100) 
            : 0;

          if (typeof onProgress === 'function') {
            onProgress({
              stage: 'uploading',
              percent: progressPercent,
              bytesTransferred: snapshot.bytesTransferred,
              totalBytes: snapshot.totalBytes,
              originalSize,
              compressedSize
            });
          }
        },
        (error) => reject(error),
        async () => {
          try {
            const url = await getDownloadURL(uploadTask.snapshot.ref);
            resolve(url);
          } catch (err) {
            reject(err);
          }
        }
      );
    });

    if (typeof onProgress === 'function') {
      onProgress({
        stage: 'done',
        percent: 100,
        originalSize,
        compressedSize,
        bytesTransferred: compressedSize,
        totalBytes: compressedSize
      });
    }

    return downloadUrl;
  } catch (error) {
    console.error("Storage upload helper error:", error);
    throw error;
  }
};

/**
 * Compress video to 720p HD resolution and upload to Firebase Storage with progress reporting
 * 
 * @param {File} file - Original video file
 * @param {string} folderPath - e.g. 'videos/wildlife-2026'
 * @param {string} fileName - e.g. 'video'
 * @param {Function} onProgress - Callback for UI progress updates
 * @returns {Promise<{ downloadUrl: string, originalSize: number, compressedSize: number, compressionRatio: number }>}
 */
export const uploadVideo = async (file, folderPath, fileName, onProgress = null) => {
  try {
    const originalSize = file.size;

    if (typeof onProgress === 'function') {
      onProgress({ stage: 'compressing', percent: 0, originalSize, compressedSize: 0, compressionRatio: 0 });
    }

    // 1. Compress video to 720p (~1.5 Mbps bitrate for ultra fast streaming)
    let uploadBlob = file;
    let uploadMime = file.type || 'video/mp4';
    let compressedSize = originalSize;
    let compressionRatio = 0;

    try {
      const compResult = await compressVideoTo720p(file, {
        maxDimension: 1280, // 720p HD
        targetBitrate: 1500000, // 1.5 Mbps
        onProgress: (compProg) => {
          if (typeof onProgress === 'function') {
            onProgress({
              stage: 'compressing',
              percent: compProg.percent,
              originalSize,
              compressedSize: 0,
              compressionRatio: 0
            });
          }
        }
      });

      uploadBlob = compResult.blob;
      uploadMime = compResult.mimeType;
      compressedSize = compResult.compressedSize;
      compressionRatio = compResult.compressionRatio;
    } catch (compErr) {
      console.warn("720p compression fallback:", compErr);
    }

    if (typeof onProgress === 'function') {
      onProgress({
        stage: 'uploading',
        percent: 0,
        originalSize,
        compressedSize,
        compressionRatio
      });
    }

    // 2. Prepare storage path
    const ext = uploadMime.includes('webm') ? 'webm' : (file.name.split('.').pop() || 'mp4');
    const storagePath = `${folderPath}/${fileName}.${ext}`;
    const storageRef = ref(storage, storagePath);

    const metadata = {
      contentType: uploadMime,
      customMetadata: {
        originalName: file.name,
        resolution: '720p',
        originalSize: String(originalSize),
        compressedSize: String(compressedSize),
        compressionRatio: String(compressionRatio),
        uploadedAt: new Date().toISOString(),
      }
    };

    // 3. Upload to Firebase Storage with live progress
    const uploadTask = uploadBytesResumable(storageRef, uploadBlob, metadata);

    const downloadUrl = await new Promise((resolve, reject) => {
      uploadTask.on(
        'state_changed',
        (snapshot) => {
          const progressPercent = Math.round(
            (snapshot.bytesTransferred / snapshot.totalBytes) * 100
          );

          if (typeof onProgress === 'function') {
            onProgress({
              stage: 'uploading',
              percent: progressPercent,
              bytesTransferred: snapshot.bytesTransferred,
              totalBytes: snapshot.totalBytes,
              originalSize,
              compressedSize,
              compressionRatio
            });
          }
        },
        (error) => reject(error),
        async () => {
          try {
            const url = await getDownloadURL(uploadTask.snapshot.ref);
            resolve(url);
          } catch (err) {
            reject(err);
          }
        }
      );
    });

    if (typeof onProgress === 'function') {
      onProgress({
        stage: 'done',
        percent: 100,
        originalSize,
        compressedSize,
        compressionRatio
      });
    }

    return {
      downloadUrl,
      originalSize,
      compressedSize,
      compressionRatio
    };
  } catch (error) {
    console.error("Storage video upload error:", error);
    throw error;
  }
};

/**
 * Recursively list all images stored across Firebase Storage, streaming each image immediately as it resolves
 */
export const listAllStorageImages = async (folderPath = '', onItemLoaded = null) => {
  try {
    const baseRef = ref(storage, folderPath);
    const result = await listAll(baseRef);
    const fileList = [];

    // Process items in current directory in parallel and stream immediately
    const itemPromises = result.items.map(async (itemRef) => {
      try {
        const [url, meta] = await Promise.all([
          getDownloadURL(itemRef),
          getMetadata(itemRef).catch(() => ({}))
        ]);

        const ext = itemRef.name.split('.').pop()?.toLowerCase() || '';
        const isImage = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'avif'].includes(ext) ||
                        meta.contentType?.startsWith('image/');

        const fileData = {
          name: itemRef.name,
          fullPath: itemRef.fullPath,
          url,
          size: meta.size || 0,
          contentType: meta.contentType || (ext ? `image/${ext}` : 'image/jpeg'),
          updated: meta.updated || meta.timeCreated || new Date().toISOString(),
          isImage,
          folder: folderPath || 'root'
        };

        if (isImage) {
          fileList.push(fileData);
          if (typeof onItemLoaded === 'function') {
            onItemLoaded(fileData);
          }
        }
      } catch (err) {
        console.warn(`Could not load metadata for ${itemRef.fullPath}:`, err);
      }
    });

    await Promise.all(itemPromises);

    // Recursively process all subfolders concurrently
    const prefixPromises = result.prefixes.map(async (prefixRef) => {
      const subFolderFiles = await listAllStorageImages(prefixRef.fullPath, onItemLoaded);
      fileList.push(...subFolderFiles);
    });

    await Promise.all(prefixPromises);

    return fileList;
  } catch (error) {
    console.error("Error listing storage images:", error);
    throw error;
  }
};

export const fetchStorageImages = listAllStorageImages;

/**
 * Overwrite an existing image in Firebase Storage with a new resized binary blob
 */
export const overwriteStorageImage = async (fullPath, blob, contentType = 'image/jpeg') => {
  try {
    const storageRef = ref(storage, fullPath);
    await uploadBytes(storageRef, blob, {
      contentType,
      customMetadata: {
        lastResized: new Date().toISOString()
      }
    });

    // Fetch fresh URL and append timestamp to bust browser cache
    const freshUrl = await getDownloadURL(storageRef);
    const separator = freshUrl.includes('?') ? '&' : '?';
    return `${freshUrl}${separator}t=${Date.now()}`;
  } catch (error) {
    console.error(`Error overwriting ${fullPath}:`, error);
    throw error;
  }
};

/**
 * Delete an image from Firebase Storage
 */
export const deleteStorageImage = async (fullPath) => {
  try {
    const storageRef = ref(storage, fullPath);
    await deleteObject(storageRef);
    return true;
  } catch (error) {
    console.error(`Error deleting ${fullPath}:`, error);
    throw error;
  }
};
