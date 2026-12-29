/**
 * Client-side image compression utility so uploaded model photos
 * can be stored safely in localStorage as compact JPEG DataURLs.
 */
export function compressImageFileToDataUrl(
  file: File,
  maxWidth = 720,
  quality = 0.72,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Errore durante la lettura del file immagine.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Formato immagine non valido.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Impossibile decodificare l’immagine.'));
      img.onload = () => {
        const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || `model-${Date.now()}`;
}

/**
 * Compresses an uploaded agency logo while preserving transparency (PNG/WebP/SVG)
 * so it can be stored safely in localStorage and rendered crisply on headers and invoices.
 */
export function compressLogoFileToDataUrl(file: File, maxDim = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    if (file.type && !allowedTypes.includes(file.type)) {
      reject(new Error('Formato non supportato. Carica un file PNG, JPG, WebP o SVG.'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error('File troppo grande (massimo 5 MB).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Errore durante la lettura del file logo.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Formato file non valido.'));
        return;
      }

      if (file.type === 'image/svg+xml') {
        if (file.size > 250 * 1024) {
          reject(new Error('File SVG troppo grande (massimo 250 KB).'));
          return;
        }
        resolve(result);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Impossibile decodificare l’immagine del logo.'));
      img.onload = () => {
        const largest = Math.max(img.width, img.height);
        const ratio = largest > maxDim ? maxDim / largest : 1;
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/png'));
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Generates a white/negative PNG DataURL from an uploaded agency logo via HTML5 Canvas.
 * - Transparent logos (PNG/WebP/SVG): turns all visible pixels pure white (#FFFFFF) preserving alpha.
 * - Opaque light-background logos (JPG/PNG): removes the light background to transparent with smooth
 *   anti-aliased edges and turns the foreground mark pure white (#FFFFFF).
 * - Opaque dark-background logos: cleanly inverts RGB channels keeping opacity intact.
 */
export function generateNegativeLogoDataUrl(sourceDataUrl: string, maxDim = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => reject(new Error('Impossibile elaborare la versione negativa del logo.'));
    img.onload = () => {
      let srcW = img.naturalWidth || img.width;
      let srcH = img.naturalHeight || img.height;

      // Fallback for SVGs lacking explicit intrinsic dimensions
      if ((!srcW || !srcH) && sourceDataUrl.startsWith('data:image/svg+xml')) {
        srcW = maxDim;
        srcH = Math.round(maxDim * 0.5);
        try {
          const commaIdx = sourceDataUrl.indexOf(',');
          const rawMeta = sourceDataUrl.slice(0, commaIdx);
          const rawBody = sourceDataUrl.slice(commaIdx + 1);
          const decoded = rawMeta.includes(';base64') ? atob(rawBody) : decodeURIComponent(rawBody);
          const vb = decoded.match(/viewBox\s*=\s*["'][\d.\-]+\s+[\d.\-]+\s+([\d.]+)\s+([\d.]+)["']/i);
          if (vb) {
            const vw = parseFloat(vb[1]);
            const vh = parseFloat(vb[2]);
            if (vw > 0 && vh > 0) {
              srcW = vw;
              srcH = vh;
            }
          }
        } catch {
          // keep default dimensions
        }
      }

      if (!srcW || !srcH) {
        reject(new Error('Dimensioni del logo non valide.'));
        return;
      }

      const largest = Math.max(srcW, srcH);
      const ratio = largest > maxDim ? maxDim / largest : 1;
      const w = Math.max(1, Math.round(srcW * ratio));
      const h = Math.max(1, Math.round(srcH * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        reject(new Error('Contesto Canvas non disponibile.'));
        return;
      }

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      let imgData: ImageData;
      try {
        imgData = ctx.getImageData(0, 0, w, h);
      } catch {
        reject(new Error('Impossibile leggere i pixel del logo.'));
        return;
      }

      const data = imgData.data;
      const totalPixels = w * h;
      let transparentCount = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] < 245) transparentCount += 1;
      }

      const sampleCoords: Array<[number, number]> = [
        [0, 0],
        [w - 1, 0],
        [0, h - 1],
        [w - 1, h - 1],
        [Math.floor(w / 2), 0],
        [Math.floor(w / 2), h - 1],
        [0, Math.floor(h / 2)],
        [w - 1, Math.floor(h / 2)],
      ];
      let transparentEdgeSamples = 0;
      let bgRSum = 0;
      let bgGSum = 0;
      let bgBSum = 0;
      let opaqueEdgeSamples = 0;
      for (const [sx, sy] of sampleCoords) {
        const idx = (sy * w + sx) * 4;
        const a = data[idx + 3];
        if (a < 200) {
          transparentEdgeSamples += 1;
        } else {
          bgRSum += data[idx];
          bgGSum += data[idx + 1];
          bgBSum += data[idx + 2];
          opaqueEdgeSamples += 1;
        }
      }

      const hasTransparency =
        transparentCount / totalPixels > 0.02 || transparentEdgeSamples >= 3;

      if (hasTransparency) {
        // Case 1: Transparent PNG/WebP/SVG -> pure white mark, preserve original alpha channel
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] > 0) {
            data[i] = 255;
            data[i + 1] = 255;
            data[i + 2] = 255;
          }
        }
      } else {
        const bgR = opaqueEdgeSamples > 0 ? bgRSum / opaqueEdgeSamples : 255;
        const bgG = opaqueEdgeSamples > 0 ? bgGSum / opaqueEdgeSamples : 255;
        const bgB = opaqueEdgeSamples > 0 ? bgBSum / opaqueEdgeSamples : 255;
        const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;

        if (bgLum >= 175) {
          // Case 2: Opaque light background -> key out light background smoothly to transparent, mark -> pure white
          const lowThreshold = 26;
          const highThreshold = 110;
          for (let i = 0; i < data.length; i += 4) {
            const dr = data[i] - bgR;
            const dg = data[i + 1] - bgG;
            const db = data[i + 2] - bgB;
            const dist = Math.sqrt(dr * dr + dg * dg + db * db);
            const lumDiff = Math.max(0, bgLum - (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]));
            const strength = Math.max(dist, lumDiff * 1.15);

            if (strength <= lowThreshold) {
              data[i] = 255;
              data[i + 1] = 255;
              data[i + 2] = 255;
              data[i + 3] = 0;
            } else if (strength >= highThreshold) {
              data[i] = 255;
              data[i + 1] = 255;
              data[i + 2] = 255;
              data[i + 3] = 255;
            } else {
              const alphaNorm = (strength - lowThreshold) / (highThreshold - lowThreshold);
              data[i] = 255;
              data[i + 1] = 255;
              data[i + 2] = 255;
              data[i + 3] = Math.round(alphaNorm * 255);
            }
          }
        } else {
          // Case 3: Opaque dark background -> clean color inversion
          for (let i = 0; i < data.length; i += 4) {
            data[i] = 255 - data[i];
            data[i + 1] = 255 - data[i + 1];
            data[i + 2] = 255 - data[i + 2];
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      try {
        resolve(canvas.toDataURL('image/png'));
      } catch {
        reject(new Error('Errore durante il salvataggio del logo negativo.'));
      }
    };
    img.src = sourceDataUrl;
  });
}
