import { useCallback, useEffect, useState } from 'react';

export interface ImageDimensions {
  width: number;
  height: number;
  ratio: number;
  isLandscape: boolean;
}

const dimensionCache = new Map<string, ImageDimensions>();
const inflightProbes = new Map<string, Promise<ImageDimensions | null>>();
const listeners = new Map<string, Set<(dims: ImageDimensions) => void>>();

function toDimensions(width: number, height: number): ImageDimensions | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }
  const ratio = width / height;
  return {
    width,
    height,
    ratio,
    isLandscape: width > height,
  };
}

export function getCachedImageOrientation(src?: string | null): ImageDimensions | null {
  if (!src) return null;
  return dimensionCache.get(src) ?? null;
}

export function recordImageDimensions(
  src: string | undefined | null,
  width: number,
  height: number,
): ImageDimensions | null {
  if (!src) return null;
  const dims = toDimensions(width, height);
  if (!dims) return null;
  const prev = dimensionCache.get(src);
  if (prev && prev.width === dims.width && prev.height === dims.height) {
    return prev;
  }
  dimensionCache.set(src, dims);
  const subs = listeners.get(src);
  if (subs) {
    subs.forEach((cb) => cb(dims));
  }
  return dims;
}

function probeImageOrientation(src: string): Promise<ImageDimensions | null> {
  const existing = dimensionCache.get(src);
  if (existing) return Promise.resolve(existing);

  const inflight = inflightProbes.get(src);
  if (inflight) return inflight;

  const promise = new Promise<ImageDimensions | null>((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      const dims = recordImageDimensions(src, img.naturalWidth, img.naturalHeight);
      inflightProbes.delete(src);
      resolve(dims);
    };
    img.onerror = () => {
      inflightProbes.delete(src);
      resolve(null);
    };
    img.src = src;
  });

  inflightProbes.set(src, promise);
  return promise;
}

/**
 * Automatically detects whether an image URL is landscape (naturalWidth > naturalHeight)
 * using a shared module-level cache so detection happens only once per image URL.
 */
export function useImageOrientation(src?: string | null) {
  const [dims, setDims] = useState<ImageDimensions | null>(() =>
    getCachedImageOrientation(src),
  );

  useEffect(() => {
    if (!src) {
      setDims(null);
      return;
    }

    const cached = dimensionCache.get(src);
    if (cached) {
      setDims(cached);
      return;
    }

    setDims(null);

    let active = true;
    const handleUpdate = (next: ImageDimensions) => {
      if (active) setDims(next);
    };

    let subs = listeners.get(src);
    if (!subs) {
      subs = new Set();
      listeners.set(src, subs);
    }
    subs.add(handleUpdate);

    void probeImageOrientation(src);

    return () => {
      active = false;
      const current = listeners.get(src);
      if (current) {
        current.delete(handleUpdate);
        if (current.size === 0) listeners.delete(src);
      }
    };
  }, [src]);

  const onLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      if (!src) return;
      const el = e.currentTarget;
      const next = recordImageDimensions(src, el.naturalWidth, el.naturalHeight);
      if (next) setDims(next);
    },
    [src],
  );

  return {
    dims,
    isLandscape: Boolean(dims?.isLandscape),
    onLoad,
  };
}

/**
 * Returns the closest Tailwind aspect-ratio utility for a landscape image
 * so it displays cleanly without cropping or oversized side bars.
 */
export function getLandscapeAspectClass(dims: ImageDimensions | null | undefined): string {
  if (!dims || !dims.isLandscape) return 'aspect-[3/4]';
  if (dims.ratio >= 1.65) return 'aspect-[16/9]';
  if (dims.ratio >= 1.4) return 'aspect-[3/2]';
  return 'aspect-[4/3]';
}

/**
 * Class helper for uniform vertical card frames (e.g. Models Browser, Package Main Grid).
 * Keeps portrait/square covers filling edge-to-edge while preserving landscape covers uncropped.
 */
export function getUniformCoverFitClass(isLandscape: boolean): string {
  return isLandscape ? 'object-contain bg-neutral-100' : 'object-cover';
}
