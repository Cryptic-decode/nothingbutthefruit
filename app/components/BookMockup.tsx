'use client';

import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import { useId } from 'react';
import type { BookDisplayVariant } from '../lib/books';

const blankMockupSrc = '/book-covers/Blank%20Hardcover%20Book%20Mockup.png';

const coverProjection =
  'matrix3d(1.03856953,-0.06186323,0,0.00002331,0.00610026,1.00542315,0,0.00000694,0,0,1,0,334,126,0,1)';

const frontFacePath = 'M334 126 L1018 83 L1017 1129 L338 1188 Z';
const spineFacePath =
  'M227 110 L334 126 L338 1188 L244 1176 Q228 1160 228 1118 L228 176 Q228 130 227 110 Z';

interface BookMockupProps {
  src: string;
  alt: string;
  variant?: BookDisplayVariant;
  priority?: boolean;
  sizes?: string;
  className?: string;
}

export default function BookMockup({
  src,
  alt,
  variant = 'constructed',
  priority,
  sizes,
  className = '',
}: BookMockupProps) {
  const reduceMotion = useReducedMotion();
  const isRemoteImage = /^https?:\/\//.test(src);
  const instanceId = useId().replace(/:/g, '');
  const frontClipId = `book-front-clip-${instanceId}`;
  const frontShadeId = `book-front-shade-${instanceId}`;
  const spineClipId = `book-spine-clip-${instanceId}`;
  const spineShadeId = `book-spine-shade-${instanceId}`;

  if (variant === 'rendered' || variant === 'landscape') {
    return (
      <motion.div
        className={`relative w-full h-full ${className}`}
        whileHover={reduceMotion ? undefined : { scale: 1.02 }}
        transition={{ type: 'spring', stiffness: 250, damping: 18 }}
      >
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized={isRemoteImage}
          className="object-contain drop-shadow-2xl"
          priority={priority}
          sizes={sizes || '(max-width: 768px) 100vw, 50vw'}
        />
      </motion.div>
    );
  }

  return (
    <motion.div
      className={`group relative ${className}`}
      whileHover={reduceMotion ? undefined : { scale: 1.02 }}
      transition={{ type: 'spring', stiffness: 250, damping: 18 }}
    >
      <svg
        viewBox="0 0 1254 1254"
        preserveAspectRatio="xMidYMid meet"
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className="h-full w-full overflow-visible drop-shadow-2xl"
      >
        {alt && <title>{alt}</title>}
        <defs>
          <clipPath id={frontClipId}>
            <path d={frontFacePath} />
          </clipPath>
          <clipPath id={spineClipId}>
            <path d={spineFacePath} />
          </clipPath>
          <linearGradient id={spineShadeId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0.48" />
            <stop offset="0.28" stopColor="#000" stopOpacity="0.12" />
            <stop offset="0.58" stopColor="#fff" stopOpacity="0.18" />
            <stop offset="1" stopColor="#000" stopOpacity="0.32" />
          </linearGradient>
          <linearGradient id={frontShadeId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0.24" />
            <stop offset="0.06" stopColor="#fff" stopOpacity="0.12" />
            <stop offset="0.16" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.82" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.08" />
          </linearGradient>
        </defs>

        <image
          href={blankMockupSrc}
          width="1254"
          height="1254"
          aria-hidden="true"
          preserveAspectRatio="xMidYMid meet"
        />

        <g clipPath={`url(#${spineClipId})`}>
          <image
            href={src}
            x="220"
            y="108"
            width="1500"
            height="1080"
            aria-hidden="true"
            preserveAspectRatio="none"
            opacity="0.92"
            style={{ mixBlendMode: 'multiply' }}
          />
          <path
            d={spineFacePath}
            fill={`url(#${spineShadeId})`}
          />
        </g>

        <foreignObject
          x="0"
          y="0"
          width="1254"
          height="1254"
          overflow="visible"
          pointerEvents="none"
          clipPath={`url(#${frontClipId})`}
        >
          <Image
            src={src}
            alt=""
            draggable={false}
            width={674}
            height={1065}
            priority={priority}
            unoptimized={isRemoteImage}
            sizes={sizes || '(max-width: 768px) 100vw, 50vw'}
            className="block h-[1065px] w-[674px] max-w-none object-fill"
            style={{
              transform: coverProjection,
              transformOrigin: '0 0',
            }}
          />
        </foreignObject>

        <path d={frontFacePath} fill={`url(#${frontShadeId})`} />
        <path
          d={frontFacePath}
          fill="none"
          stroke="#fff"
          strokeOpacity="0.18"
          strokeWidth="3"
        />

        <path
          aria-hidden="true"
          d="M334 126 L338 1188"
          fill="none"
          stroke="#111"
          strokeOpacity="0.24"
          strokeWidth="5"
        />
        <path
          aria-hidden="true"
          d="M341 126 L345 1187"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.20"
          strokeWidth="2"
        />
      </svg>
    </motion.div>
  );
}
