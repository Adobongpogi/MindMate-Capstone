import React, { useMemo, useState } from 'react';

/** Same logo as the MindMate mobile app (`MindMate/assets/logo.png`). */
export function getMindMateLogoSrc() {
  if (typeof window !== 'undefined' && window.location?.protocol === 'file:') {
    try {
      return new URL('../MindMate/assets/logo.png', window.location.href).href;
    } catch {
      /* fall through */
    }
  }
  return '/logo.png';
}

const FALLBACK_SVG = '/mindmate-logo.svg';

/**
 * @param {object} props
 * @param {number} [props.size=44]
 * @param {string} [props.className]
 * @param {'full'|'xl'|'2xl'|'none'} [props.rounded='full']
 * @param {boolean} [props.ring]
 * @param {boolean} [props.contain=true]  use contain like app login; cover for small sidebar
 */
export default function MindMateLogo({
  size = 44,
  className = '',
  rounded = 'full',
  ring = false,
  contain = true,
}) {
  const initial = useMemo(() => getMindMateLogoSrc(), []);
  const [src, setSrc] = useState(initial);

  const roundedClass =
    rounded === 'full'
      ? 'rounded-full'
      : rounded === 'xl'
        ? 'rounded-xl'
        : rounded === '2xl'
          ? 'rounded-2xl'
          : '';

  return (
    <img
      src={src}
      alt="MindMate"
      width={size}
      height={size}
      className={`shrink-0 bg-white object-${contain ? 'contain' : 'cover'} ${roundedClass} ${
        ring ? 'ring-4 ring-white/50' : ''
      } ${className}`}
      onError={() => {
        if (src !== FALLBACK_SVG) setSrc(FALLBACK_SVG);
      }}
    />
  );
}
