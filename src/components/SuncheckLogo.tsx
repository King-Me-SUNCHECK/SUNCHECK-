import React from 'react';

interface SuncheckLogoProps {
  compact?: boolean;
  siteName?: string;
  accentColor?: string;
}

export const SuncheckLogo: React.FC<SuncheckLogoProps> = ({
  compact = false,
  siteName = 'SUNCHECK',
  accentColor = 'var(--suncheck-accent)',
}) => {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 36 36"
        className="w-8 h-8 shrink-0"
        fill="none"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="10" fill={accentColor} />
        <circle cx="18" cy="18" r="8.5" stroke="white" strokeWidth="2.4" />
        <path
          d="M14.2 18.2L16.9 20.8L22.2 15.2"
          stroke="white"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <span className="font-display font-extrabold text-xl tracking-tight text-slate-900 dark:text-white truncate max-w-[160px]">
          {siteName || 'SUNCHECK'}
        </span>
      )}
    </span>
  );
};
