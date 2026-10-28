import React from 'react';

const radiusMap = {
  sm: 'rounded-md',
  md: 'rounded-lg',
  lg: 'rounded-xl',
};

const sizeMap = {
  sm: { width: '190px', spineTranslation: '162px' },
  md: { width: '190px', spineTranslation: '162px' },
  lg: { width: '190px', spineTranslation: '162px' },
};

const colorMap = {
  slate: { from: 'from-slate-900', to: 'to-slate-700' },
  gray: { from: 'from-gray-900', to: 'to-gray-700' },
  zinc: { from: 'from-zinc-900', to: 'to-zinc-700' },
  neutral: { from: 'from-neutral-900', to: 'to-neutral-800' },
  stone: { from: 'from-stone-900', to: 'to-stone-700' },
  red: { from: 'from-red-900', to: 'to-red-700' },
  orange: { from: 'from-orange-900', to: 'to-orange-700' },
  amber: { from: 'from-amber-950', to: 'to-amber-600' },
  yellow: { from: 'from-yellow-900', to: 'to-yellow-700' },
  lime: { from: 'from-lime-900', to: 'to-lime-700' },
  green: { from: 'from-green-900', to: 'to-green-700' },
  emerald: { from: 'from-emerald-950', to: 'to-emerald-600' },
  teal: { from: 'from-teal-900', to: 'to-teal-700' },
  cyan: { from: 'from-cyan-900', to: 'to-cyan-700' },
  sky: { from: 'from-sky-900', to: 'to-sky-700' },
  blue: { from: 'from-blue-950', to: 'to-blue-600' },
  indigo: { from: 'from-indigo-950', to: 'to-indigo-600' },
  violet: { from: 'from-violet-950', to: 'to-violet-600' },
  purple: { from: 'from-purple-950', to: 'to-purple-600' },
  fuchsia: { from: 'from-fuchsia-900', to: 'to-fuchsia-700' },
  pink: { from: 'from-pink-900', to: 'to-pink-700' },
  rose: { from: 'from-rose-900', to: 'to-rose-700' },
  coral: { from: 'from-[#932721]', to: 'to-[#ee6963]' },
  primary: { from: 'from-[#963732]', to: 'to-[#ee6963]' },
};

export const ModernBookCover = ({
  radius = 'sm',
  size = 'md',
  color = 'zinc',
  isStatic = false,
  className = '',
  children,
}) => {
  const gradient = colorMap[color] || colorMap.zinc;
  const currentSize = sizeMap[size] || sizeMap.md;
  const currentRadius = radiusMap[radius] || radiusMap.sm;

  return (
    <div
      className={`z-10 group [perspective:800px] w-min ${className}`}
    >
      <div
        style={{
          width: currentSize.width,
          transition: 'transform 1000ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className={`relative [transform-style:preserve-3d] ${
          isStatic
            ? '[transform:rotateY(-30deg)]'
            : '[transform:rotateY(0deg)] group-hover:[transform:rotateY(-30deg)]'
        } aspect-[3/4] ${currentRadius}`}
      >
        {/* Front Cover */}
        <div
          className={`absolute inset-y-0 overflow-hidden size-full left-0 text-white flex flex-col justify-end p-5 bg-gradient-to-tr ${gradient.from} ${gradient.to} ${currentRadius}`}
          style={{
            transform: 'translateZ(25px)',
            boxShadow: '0 4px 14px -2px rgba(0, 0, 0, 0.12)',
          }}
        >
          {/* Subtle Spine Texture / Highlight */}
          <div
            className="absolute left-0 top-0 h-full pointer-events-none"
            style={{
              minWidth: '8.2%',
              background:
                'linear-gradient(90deg, hsla(0, 0%, 100%, 0), hsla(0, 0%, 100%, 0) 12%, hsla(0, 0%, 100%, .25) 29.25%, hsla(0, 0%, 100%, 0) 50.5%, hsla(0, 0%, 100%, 0) 75.25%, hsla(0, 0%, 100%, .25) 91%, hsla(0, 0%, 100%, 0)), linear-gradient(90deg, rgba(0, 0, 0, .03), rgba(0, 0, 0, .1) 12%, transparent 30%, rgba(0, 0, 0, .02) 50%, rgba(0, 0, 0, .2) 73.5%, rgba(0, 0, 0, .5) 75.25%, rgba(0, 0, 0, .15) 85.25%, transparent)',
              opacity: 0.2,
            }}
          />
          <div className="pl-1 relative z-10">{children}</div>
        </div>

        {/* 3D Spine / Page Edges */}
        <div
          className="absolute left-0 pointer-events-none"
          style={{
            top: '3px',
            bottom: '3px',
            width: '48px',
            transform: `translateX(${currentSize.spineTranslation}) rotateY(90deg)`,
            background:
              'linear-gradient(90deg, rgba(255,255,255,1) 50%, rgba(245,245,245,1) 50%)',
          }}
        />

        {/* Back Cover */}
        <div
          className={`absolute inset-y-0 overflow-hidden size-full left-0 text-white flex flex-col justify-end p-5 bg-gradient-to-tr ${gradient.from} ${gradient.to} ${currentRadius} pointer-events-none`}
          style={{
            transform: 'translateZ(-25px)',
            boxShadow: '-4px 4px 14px -2px rgba(0, 0, 0, 0.08)',
          }}
        />
      </div>
    </div>
  );
};

export const BookHeader = ({ children, className = '' }) => (
  <div className={`flex gap-2 items-center flex-wrap ${className}`}>{children}</div>
);

export const BookTitle = ({ children, className = '' }) => (
  <h1 className={`font-bold select-none mt-2.5 mb-1 text-balance leading-tight text-white ${className}`}>
    {children}
  </h1>
);

export const BookDescription = ({ children, className = '' }) => (
  <p className={`opacity-85 select-none text-[11px] leading-relaxed text-slate-100 ${className}`}>
    {children}
  </p>
);

export default ModernBookCover;
