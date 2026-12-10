// CrossView Studio mark: two overlapping phone screens (dual preview),
// drawn as inline SVG so it scales crisply and needs no emoji.

interface LogoProps {
  size?: number;
  className?: string;
}

export function Logo({ size = 22, className }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="6" width="14" height="22" rx="3.5" fill="#3279f9" />
      <rect x="5" y="10" width="8" height="1.8" rx="0.9" fill="#070709" />
      <rect x="5" y="14" width="8" height="1.8" rx="0.9" fill="#070709" opacity="0.7" />
      <rect x="5" y="18" width="5" height="1.8" rx="0.9" fill="#070709" opacity="0.5" />
      <rect x="16" y="3" width="14" height="22" rx="3.5" fill="#f2f2f4" />
      <rect x="22.5" y="4.5" width="1" height="1" rx="0.5" fill="#070709" />
      <rect x="19" y="7.5" width="8" height="1.8" rx="0.9" fill="#070709" />
      <rect x="19" y="11.5" width="8" height="1.8" rx="0.9" fill="#070709" opacity="0.7" />
      <rect x="19" y="15.5" width="5" height="1.8" rx="0.9" fill="#070709" opacity="0.5" />
      <path d="M2 28h28" stroke="#3279f9" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
