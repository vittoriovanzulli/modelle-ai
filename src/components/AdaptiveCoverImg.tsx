import type { ImgHTMLAttributes } from 'react';
import { getUniformCoverFitClass, useImageOrientation } from '../lib/imageOrientation';

interface Props extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'onLoad'> {
  src?: string;
  onLoad?: ImgHTMLAttributes<HTMLImageElement>['onLoad'];
}

/**
 * Drop-in <img> for uniform vertical card frames (e.g. aspect-[3/4] or portrait thumbnails).
 * Portrait & square photos fill with object-cover; landscape photos switch automatically to
 * object-contain bg-neutral-100 so they are never cropped on the sides.
 */
export default function AdaptiveCoverImg({
  src,
  alt = '',
  className = '',
  onLoad,
  ...rest
}: Props) {
  const { isLandscape, onLoad: detectLoad } = useImageOrientation(src);

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onLoad={(e) => {
        detectLoad(e);
        onLoad?.(e);
      }}
      className={`${className} ${getUniformCoverFitClass(isLandscape)}`}
      {...rest}
    />
  );
}
