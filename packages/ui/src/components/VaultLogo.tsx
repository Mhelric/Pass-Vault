import { useId } from 'react';

export interface VaultLogoProps {
  className?: string;
}

/**
 * Pass-Vault machined padlock-shield emblem (clean vector, zero neon bloom).
 */
export function VaultLogo({ className = 'w-8 h-8' }: VaultLogoProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `vault-brass-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="122 86 268 334"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="256" y1="104" x2="256" y2="404" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="oklch(0.86 0.1 80)" />
          <stop offset="55%" stopColor="oklch(0.755 0.122 76)" />
          <stop offset="100%" stopColor="oklch(0.62 0.11 68)" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${gradId})`} strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M 198 197 V 164 C 198 130, 224 106, 256 106 C 288 106, 314 130, 314 164 V 168"
          strokeWidth="22"
        />
        <path
          d="M 256 174 C 228 194, 194 206, 160 210 C 160 302, 192 366, 256 400 C 320 366, 352 302, 352 210 C 318 206, 284 194, 256 174 Z"
          strokeWidth="22"
        />
        <circle cx="256" cy="272" r="19" strokeWidth="18" />
        <path d="M 256 292 V 326" strokeWidth="18" />
      </g>
    </svg>
  );
}
