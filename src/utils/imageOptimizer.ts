/**
 * Image processing utilities for Lokshahi Live News
 * Automatically optimizes images to ~1200x630 pixels for WhatsApp / Open Graph / Facebook link previews,
 * and compresses them for fast mobile loading.
 */

export interface OptimizedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
}

/**
 * Resizes and crops an image to standard 1200x630 social preview aspect ratio,
 * compressing as high quality JPEG.
 */
export async function optimizeForSocialPreview(
  fileOrBase64: File | string,
  targetWidth = 1200,
  targetHeight = 630,
  quality = 0.88
): Promise<OptimizedImageResult> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (typeof fileOrBase64 === 'string' && /^https?:\/\//i.test(fileOrBase64)) {
      img.crossOrigin = 'anonymous';
    }

    let sourceDataUrl = typeof fileOrBase64 === 'string' ? fileOrBase64 : '';

    const handleLoadedImage = () => {
      try {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        if (!srcW || !srcH) {
          throw new Error('Invalid image dimensions');
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          if (sourceDataUrl) {
            resolve({
              dataUrl: sourceDataUrl,
              width: srcW,
              height: srcH,
              sizeBytes: sourceDataUrl.length,
            });
          } else {
            reject(new Error('Canvas 2D context not available'));
          }
          return;
        }

        // Fill background with neutral dark tone so transparent PNGs or letterboxes look great
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, targetWidth, targetHeight);

        // Calculate aspect fill (cover) to avoid distortion
        const srcAspect = srcW / srcH;
        const targetAspect = targetWidth / targetHeight;

        let renderWidth = targetWidth;
        let renderHeight = targetHeight;
        let offsetX = 0;
        let offsetY = 0;

        if (srcAspect > targetAspect) {
          // Source is wider than 1200:630 -> scale height to targetHeight and crop sides
          renderHeight = targetHeight;
          renderWidth = targetHeight * srcAspect;
          offsetX = (targetWidth - renderWidth) / 2;
        } else {
          // Source is taller than 1200:630 -> scale width to targetWidth and crop top/bottom
          renderWidth = targetWidth;
          renderHeight = targetWidth / srcAspect;
          offsetY = (targetHeight - renderHeight) / 2;
        }

        // Enable high-quality image smoothing
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        ctx.drawImage(img, offsetX, offsetY, renderWidth, renderHeight);

        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        let base64Content = dataUrl.split(',')[1] || '';
        let sizeBytes = Math.round((base64Content.length * 3) / 4);

        if (sizeBytes > 2 * 1024 * 1024) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.72);
          base64Content = dataUrl.split(',')[1] || '';
          sizeBytes = Math.round((base64Content.length * 3) / 4);
        }
        if (sizeBytes > 2.5 * 1024 * 1024) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.56);
          base64Content = dataUrl.split(',')[1] || '';
          sizeBytes = Math.round((base64Content.length * 3) / 4);
        }

        resolve({
          dataUrl,
          width: targetWidth,
          height: targetHeight,
          sizeBytes,
        });
      } catch (err) {
        if (sourceDataUrl && /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(sourceDataUrl)) {
          const base64Content = sourceDataUrl.split(',')[1] || '';
          resolve({
            dataUrl: sourceDataUrl,
            width: img.naturalWidth || targetWidth,
            height: img.naturalHeight || targetHeight,
            sizeBytes: Math.round((base64Content.length * 3) / 4),
          });
        } else {
          reject(err);
        }
      }
    };

    img.onload = handleLoadedImage;
    img.onerror = () => {
      if (sourceDataUrl && /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(sourceDataUrl)) {
        const base64Content = sourceDataUrl.split(',')[1] || '';
        resolve({
          dataUrl: sourceDataUrl,
          width: targetWidth,
          height: targetHeight,
          sizeBytes: Math.round((base64Content.length * 3) / 4),
        });
      } else {
        reject(new Error('Failed to load image for optimization'));
      }
    };

    if (typeof fileOrBase64 === 'string') {
      img.src = fileOrBase64;
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        sourceDataUrl = (e.target?.result as string) || '';
        if (!sourceDataUrl) {
          reject(new Error('Failed to read selected image file'));
          return;
        }
        img.src = sourceDataUrl;
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(fileOrBase64);
    }
  });
}
