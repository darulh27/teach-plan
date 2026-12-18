export function BotanicalSprig({ className = 'h-7 w-16' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 44"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Delicate curved stem */}
      <path
        d="M10 30C34 28 56 18 106 16"
        stroke="#A8B59A"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      {/* Leaves along stem */}
      <path
        d="M32 25C29 17 34 11 41 13C40 20 36 24 32 25Z"
        fill="#E3E9D9"
        stroke="#405C48"
        strokeWidth="1"
      />
      <path
        d="M58 21C62 28 69 30 74 25C69 20 63 19 58 21Z"
        fill="#E3E9D9"
        stroke="#405C48"
        strokeWidth="1"
      />
      <path
        d="M78 18C77 10 83 6 89 9C87 15 82 18 78 18Z"
        fill="#E3E9D9"
        stroke="#405C48"
        strokeWidth="1"
      />
      {/* Small vintage rosebud */}
      <path
        d="M102 16C104 10 111 9 113 14C114 19 108 22 102 16Z"
        fill="#F0D9D7"
        stroke="#923D52"
        strokeWidth="1.1"
      />
      <circle cx="96" cy="24" r="2.2" fill="#D99AA5" />
      <circle cx="48" cy="12" r="1.4" fill="#C4A36A" />
    </svg>
  );
}

export function BotanicalEmptyIllustration({ className = 'h-24 w-32' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 120"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Soft warm blush halo */}
      <circle cx="80" cy="60" r="46" fill="#F0D9D7" fillOpacity="0.45" />
      <circle cx="80" cy="60" r="36" stroke="#C4A36A" strokeOpacity="0.45" strokeDasharray="3 4" />
      {/* Stems */}
      <path
        d="M80 98C80 76 76 58 64 38"
        stroke="#405C48"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M80 98C82 74 90 55 102 36"
        stroke="#405C48"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Leaves */}
      <path
        d="M78 78C64 76 58 68 62 60C71 62 77 70 78 78Z"
        fill="#E3E9D9"
        stroke="#405C48"
        strokeWidth="1.2"
      />
      <path
        d="M82 72C96 70 104 62 100 54C91 56 84 64 82 72Z"
        fill="#E3E9D9"
        stroke="#405C48"
        strokeWidth="1.2"
      />
      {/* Blossoms */}
      <circle cx="62" cy="36" r="10" fill="#F0D9D7" stroke="#923D52" strokeWidth="1.3" />
      <circle cx="62" cy="36" r="4" fill="#D99AA5" />
      <circle cx="102" cy="36" r="8" fill="#F3E8CF" stroke="#C4A36A" strokeWidth="1.2" />
      <circle cx="102" cy="36" r="3" fill="#C4A36A" />
      <circle cx="82" cy="24" r="5" fill="#F0D9D7" stroke="#923D52" strokeWidth="1.1" />
      {/* Tiny editorial stars */}
      <path d="M40 44L41.5 47.5L45 49L41.5 50.5L40 54L38.5 50.5L35 49L38.5 47.5Z" fill="#C4A36A" />
      <path d="M122 66L123 68.5L125.5 69.5L123 70.5L122 73L121 70.5L118.5 69.5L121 68.5Z" fill="#C4A36A" />
    </svg>
  );
}

export function BotanicalDivider() {
  return (
    <div className="flex items-center justify-center gap-3 py-1" aria-hidden="true">
      <span className="h-px flex-1 bg-[#E6D9C8]" />
      <svg viewBox="0 0 28 16" fill="none" className="h-3.5 w-6 text-[#C4A36A]">
        <circle cx="14" cy="8" r="2.5" fill="#D99AA5" />
        <path d="M2 8C7 8 9 5 11 8C9 11 7 8 2 8Z" fill="#A8B59A" />
        <path d="M26 8C21 8 19 5 17 8C19 11 21 8 26 8Z" fill="#A8B59A" />
      </svg>
      <span className="h-px flex-1 bg-[#E6D9C8]" />
    </div>
  );
}
