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
