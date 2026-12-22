import { useId } from 'react';

interface AppLogoProps {
  size?: number;
  className?: string;
}

/**
 * ExileHUD "Passive Node" brand mark.
 */
export function AppLogo({ size = 18, className }: AppLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `exilehud-bg-${uid}`;
  const nodeId = `exilehud-node-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="12" y1="12" x2="116" y2="116" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#161C22" />
          <stop offset="100%" stopColor="#0B0E12" />
        </linearGradient>
        <linearGradient id={nodeId} x1="42" y1="42" x2="86" y2="86" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5CE3D0" />
          <stop offset="100%" stopColor="#2EB8A6" />
        </linearGradient>
      </defs>

      <rect x="6" y="6" width="116" height="116" rx="28" fill={`url(#${bgId})`} stroke="#262E39" strokeWidth="2" />

      <circle cx="64" cy="64" r="36" stroke="#2D3642" strokeWidth="3" />
      <path d="M64 28A36 36 0 0 1 100 64" stroke="#2EB8A6" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M64 100A36 36 0 0 1 28 64" stroke="#D6B656" strokeWidth="3.5" strokeLinecap="round" />

      <line x1="64" y1="64" x2="64" y2="28" stroke="#2EB8A6" strokeWidth="3" />
      <line x1="64" y1="64" x2="95" y2="82" stroke="#D6B656" strokeWidth="3" />
      <line x1="64" y1="64" x2="33" y2="82" stroke="#9BA3B0" strokeOpacity="0.55" strokeWidth="3" />

      <circle cx="64" cy="28" r="6.5" fill="#111418" stroke="#5CE3D0" strokeWidth="3" />
      <circle cx="95" cy="82" r="6.5" fill="#111418" stroke="#D6B656" strokeWidth="3" />
      <circle cx="33" cy="82" r="5.5" fill="#111418" stroke="#6C7482" strokeWidth="2.5" />

      <circle cx="64" cy="64" r="17" fill="#0E1318" stroke={`url(#${nodeId})`} strokeWidth="3.5" />
      <polygon points="64,53 75,64 64,75 53,64" fill={`url(#${nodeId})`} />
      <circle cx="64" cy="64" r="3.5" fill="#0B0E12" />
    </svg>
  );
}
