import React, { useEffect, useState } from 'react';
import { sanitizeSafeImageSrc } from '../types/social';

interface AvatarProps {
  src?: string;
  name: string;
  initials: string;
  accentColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-16 h-16 text-xl',
  xl: 'w-20 h-20 text-2xl',
};

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  initials,
  accentColor = '#FF5A1F',
  size = 'md',
}) => {
  const [imgError, setImgError] = useState(false);
  const safeSrc = sanitizeSafeImageSrc(src || '');

  useEffect(() => {
    setImgError(false);
  }, [safeSrc]);

  if (safeSrc && !imgError) {
    return (
      <img
        src={safeSrc}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${SIZE_MAP[size]} rounded-full object-cover shrink-0 ring-1 ring-black/10 dark:ring-white/10`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      style={{ backgroundColor: accentColor }}
      className={`${SIZE_MAP[size]} rounded-full shrink-0 flex items-center justify-center font-display font-bold text-white select-none ring-1 ring-black/10 dark:ring-white/15`}
    >
      {initials}
    </div>
  );
};
