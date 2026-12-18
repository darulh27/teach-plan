export function BotanicalSprig({ className = 'h-6 w-14' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 44"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M10 30C34 28 56 18 106 16"
        stroke="#315C46"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M32 25C29 17 34 11 41 13C40 20 36 24 32 25Z"
        fill="#E0ECE5"
        stroke="#315C46"
        strokeWidth="1.2"
      />
      <path
        d="M58 21C62 28 69 30 74 25C69 20 63 19 58 21Z"
        fill="#E0ECE5"
        stroke="#315C46"
        strokeWidth="1.2"
      />
      <path
        d="M78 18C77 10 83 6 89 9C87 15 82 18 78 18Z"
        fill="#E0ECE5"
        stroke="#315C46"
        strokeWidth="1.2"
      />
      <path
        d="M102 16C104 10 111 9 113 14C114 19 108 22 102 16Z"
        fill="#F7E2E7"
        stroke="#8F2945"
        strokeWidth="1.3"
      />
      <circle cx="96" cy="24" r="2.2" fill="#C65D78" />
      <circle cx="48" cy="12" r="1.6" fill="#E0AD42" />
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
      <circle cx="80" cy="60" r="46" fill="#F7E2E7" fillOpacity="0.65" />
      <circle cx="80" cy="60" r="36" stroke="#E0AD42" strokeOpacity="0.7" strokeDasharray="3 4" />
      <path
        d="M80 98C80 76 76 58 64 38"
        stroke="#315C46"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M80 98C82 74 90 55 102 36"
        stroke="#315C46"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M78 78C64 76 58 68 62 60C71 62 77 70 78 78Z"
        fill="#E0ECE5"
        stroke="#315C46"
        strokeWidth="1.3"
      />
      <path
        d="M82 72C96 70 104 62 100 54C91 56 84 64 82 72Z"
        fill="#E0ECE5"
        stroke="#315C46"
        strokeWidth="1.3"
      />
      <circle cx="62" cy="36" r="10" fill="#F7E2E7" stroke="#8F2945" strokeWidth="1.5" />
      <circle cx="62" cy="36" r="4" fill="#C65D78" />
      <circle cx="102" cy="36" r="8" fill="#FAF0D2" stroke="#E0AD42" strokeWidth="1.4" />
      <circle cx="102" cy="36" r="3" fill="#E0AD42" />
      <circle cx="82" cy="24" r="5" fill="#F7E2E7" stroke="#8F2945" strokeWidth="1.3" />
    </svg>
  );
}

export function BotanicalDivider() {
  return (
    <div className="flex items-center justify-center gap-3 py-1" aria-hidden="true">
      <span className="h-px flex-1 bg-[#C8BBAA]" />
      <svg viewBox="0 0 28 16" fill="none" className="h-3.5 w-6">
        <circle cx="14" cy="8" r="2.5" fill="#C65D78" />
        <path d="M2 8C7 8 9 5 11 8C9 11 7 8 2 8Z" fill="#315C46" />
        <path d="M26 8C21 8 19 5 17 8C19 11 21 8 26 8Z" fill="#315C46" />
      </svg>
      <span className="h-px flex-1 bg-[#C8BBAA]" />
    </div>
  );
}
