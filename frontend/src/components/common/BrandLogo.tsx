import { Link } from 'react-router-dom';

interface BrandLogoProps {
  variant?: 'full' | 'icon' | 'compact';
  size?: 'sm' | 'md' | 'lg';
  to?: string;
  className?: string;
}

const ICON_SIZES = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-11 w-11',
};

const TEXT_SIZES = {
  sm: 'text-base',
  md: 'text-lg',
  lg: 'text-xl',
};

export function BrandLogo({
  variant = 'full',
  size = 'md',
  to,
  className = '',
}: BrandLogoProps) {
  const effectiveSize = variant === 'compact' ? 'sm' : size;

  const content = (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={`${ICON_SIZES[effectiveSize]} shrink-0`}
      >
        <path
          d="M32 5L53 14V31C53 44.5 44 54.5 32 59C20 54.5 11 44.5 11 31V14L32 5Z"
          fill="#291923"
          stroke="#FF7FA8"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <rect
          x="21"
          y="18"
          width="22"
          height="26"
          rx="3.5"
          fill="#382131"
          stroke="#FFF0F4"
          strokeWidth="2"
        />
        <path d="M26 24H35" stroke="#C4AAB7" strokeWidth="2" strokeLinecap="round" />
        <path
          d="M26 32.5L30.2 36.5L38.5 27.5"
          stroke="#FF7FA8"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M47 10.5L48.4 13.8L51.8 15.2L48.4 16.6L47 20L45.6 16.6L42.2 15.2L45.6 13.8L47 10.5Z"
          fill="#FFC16E"
        />
      </svg>
      {variant !== 'icon' && (
        <span
          className={`font-display font-bold tracking-tight text-[#FFF0F4] ${TEXT_SIZES[effectiveSize]}`}
        >
          BriefReady
        </span>
      )}
    </span>
  );

  if (to) {
    return (
      <Link
        to={to}
        aria-label="BriefReady home"
        className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7FA8] rounded-lg"
      >
        {content}
      </Link>
    );
  }

  return (
    <span aria-label="BriefReady" className="inline-flex items-center">
      {content}
    </span>
  );
}
