export function SnugSwirlSvg({ size = 42 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 148 148" aria-hidden="true">
      <path
        fill="#2563EB"
        d="M76 34 C96 34, 114 50, 108 68 C104 80, 92 82, 86 90 C80 98, 62 96, 56 80 C50 62, 58 34, 76 34 Z"
      />
      <path fill="none" stroke="#2563EB" strokeWidth="24" strokeLinecap="round" d="M 96 28 A 54 54 0 1 0 116 102" />
      <path fill="none" stroke="#F97316" strokeWidth="15" strokeLinecap="round" d="M 74 34 A 44 44 0 1 0 116 92" />
      <path fill="none" stroke="#FACC15" strokeWidth="14" strokeLinecap="round" d="M 74 47 A 33 33 0 1 0 107 88" />
      <path fill="none" stroke="#22C55E" strokeWidth="13" strokeLinecap="round" d="M 74 59 A 22 22 0 1 0 98 84" />
    </svg>
  );
}

export function FourPointStar({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" />
    </svg>
  );
}

export function PopupHeaderStars() {
  return (
    <>
      <svg
        className="snug-twinkle-star"
        style={{ top: 18, left: 26, width: 18, height: 18, animationDelay: '0s' }}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FACC15" />
      </svg>
      <svg
        className="snug-twinkle-star"
        style={{ top: 28, right: 28, width: 15, height: 15, animationDelay: '0.8s' }}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FEF08A" />
      </svg>
      <svg
        className="snug-twinkle-star"
        style={{ bottom: 20, left: 42, width: 12, height: 12, animationDelay: '1.4s' }}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M12 1 L14.8 9.2 L23 12 L14.8 14.8 L12 23 L9.2 14.8 L1 12 L9.2 9.2 Z" fill="#FFFFFF" />
      </svg>
    </>
  );
}

export function PopupRainbowBar() {
  return (
    <div className="flex w-full h-[6px] shrink-0" aria-hidden="true">
      <div className="flex-1 bg-[#FACC15]" />
      <div className="flex-1 bg-[#F97316]" />
      <div className="flex-1 bg-[#22C55E]" />
      <div className="flex-1 bg-[#38BDF8]" />
    </div>
  );
}
