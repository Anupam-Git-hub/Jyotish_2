import React from 'react';

interface OrbitLoaderProps {
  /** Pixel preset: xs (18px button), sm (28px inline), md (56px panel), lg (76px hero) */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Optional text label displayed alongside (xs/sm) or below (md/lg) the animation */
  label?: string;
  /** Optional override to stack vertically even for sm */
  stacked?: boolean;
  className?: string;
}

const SIZE_PX: Record<NonNullable<OrbitLoaderProps['size']>, number> = {
  xs: 18,
  sm: 28,
  md: 56,
  lg: 76,
};

/**
 * Lightweight pure-SVG + CSS GPU-composited solar orbit loader.
 * Zero extra dependencies, zero JS animation timers, respects prefers-reduced-motion.
 */
export const OrbitLoader: React.FC<OrbitLoaderProps> = ({
  size = 'md',
  label,
  stacked,
  className = '',
}) => {
  const px = SIZE_PX[size];
  const isStacked = stacked ?? (size === 'md' || size === 'lg');

  const svg = (
    <svg
      width={px}
      height={px}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0 overflow-visible"
    >
      {/* Orbital rings */}
      <circle cx="32" cy="32" r="13" stroke="#E2E8F0" strokeWidth={size === 'xs' ? 2.2 : 1.2} />
      <circle cx="32" cy="32" r="21" stroke="#FED7AA" strokeWidth={size === 'xs' ? 2.2 : 1.2} strokeDasharray={size === 'xs' ? undefined : '2.5 2.5'} />
      {size !== 'xs' && (
        <circle cx="32" cy="32" r="28.5" stroke="#E2E8F0" strokeWidth="1.1" />
      )}

      {/* Glowing Sun core */}
      <circle cx="32" cy="32" r={size === 'xs' ? 6 : 5.5} fill="#EA580C" />
      <circle cx="32" cy="32" r={size === 'xs' ? 3 : 2.8} fill="#FDE68A" />

      {/* Inner planet (Mercury/Chandra) */}
      <g className="orbit-spin-fast">
        <circle cx="32" cy="19" r={size === 'xs' ? 3.2 : 2.6} fill="#1E3A8A" />
      </g>

      {/* Middle planet (Earth/Shukra) */}
      <g className="orbit-spin-mid">
        <circle cx="53" cy="32" r={size === 'xs' ? 3.6 : 3.2} fill="#C2410C" />
      </g>

      {/* Outer planet (Brihaspati) — hidden at tiny xs button size for clarity */}
      {size !== 'xs' && (
        <g className="orbit-spin-slow">
          <circle cx="32" cy="60.5" r="3.4" fill="#D97706" />
          <circle cx="11.5" cy="11.5" r="2" fill="#475569" opacity="0.85" />
        </g>
      )}
    </svg>
  );

  if (!label) {
    return (
      <span
        role="status"
        aria-label="Loading"
        className={`inline-flex items-center justify-center ${className}`}
      >
        {svg}
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center justify-center ${
        isStacked ? 'flex-col gap-2.5 text-center' : 'flex-row gap-2'
      } ${className}`}
    >
      {svg}
      <span
        className={
          size === 'lg'
            ? 'text-sm font-medium text-slate-600'
            : size === 'md'
              ? 'text-xs font-medium text-slate-600'
              : 'text-xs text-slate-500'
        }
      >
        {label}
      </span>
    </span>
  );
};
