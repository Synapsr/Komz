import { useId } from 'react';

export interface KomzLogoProps {
  /** 'badge' renders the rounded Breton sea-glass app icon; 'bars' renders bare 5 bars */
  variant?: 'badge' | 'bars';
  size?: number;
  className?: string;
}

/**
 * Komz 5-bar sound-wave mark derived verbatim from design/icon/komz-icon.svg.
 */
export function KomzMark({ variant = 'badge', size = 28, className = '' }: KomzLogoProps) {
  const uid = useId().replace(/:/g, '');
  const seaId = `komz-sea-${uid}`;
  const sunId = `komz-sun-${uid}`;
  const tideId = `komz-tide-${uid}`;

  if (variant === 'bars') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 1024 1024"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <g fill="currentColor">
          <rect x="254" y="438" width="64" height="148" rx="32" />
          <rect x="366" y="358" width="64" height="308" rx="32" />
          <rect x="480" y="294" width="64" height="436" rx="32" />
          <rect x="594" y="358" width="64" height="308" rx="32" />
          <rect x="706" y="438" width="64" height="148" rx="32" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 rounded-[24%] ${className}`}
    >
      <defs>
        <linearGradient id={seaId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0B4F4C" />
          <stop offset="52%" stopColor="#118A80" />
          <stop offset="100%" stopColor="#5FD4C4" />
        </linearGradient>
        <radialGradient id={sunId} cx="82%" cy="18%" r="62%">
          <stop offset="0%" stopColor="#F6DEC0" stopOpacity="0.92" />
          <stop offset="45%" stopColor="#9BE7DA" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#118A80" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={tideId} cx="16%" cy="86%" r="65%">
          <stop offset="0%" stopColor="#073436" stopOpacity="0.88" />
          <stop offset="55%" stopColor="#0B5350" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#0B5350" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1024" height="1024" rx="224" fill={`url(#${seaId})`} />
      <rect width="1024" height="1024" rx="224" fill={`url(#${sunId})`} />
      <rect width="1024" height="1024" rx="224" fill={`url(#${tideId})`} />
      <g fill="#FFFFFF">
        <rect x="254" y="438" width="64" height="148" rx="32" />
        <rect x="366" y="358" width="64" height="308" rx="32" />
        <rect x="480" y="294" width="64" height="436" rx="32" />
        <rect x="594" y="358" width="64" height="308" rx="32" />
        <rect x="706" y="438" width="64" height="148" rx="32" />
      </g>
    </svg>
  );
}
