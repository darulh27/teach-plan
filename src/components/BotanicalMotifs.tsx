export function BotanicalSprig({ className = 'h-6 w-14' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 44"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M8 28C32 22 64 20 112 18"
        stroke="#7BB9FA"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeDasharray="2 4"
      />
      <path
        d="M28 12C29.2 17.5 31 19.3 36.5 20.5C31 21.7 29.2 23.5 28 29C26.8 23.5 25 21.7 19.5 20.5C25 19.3 26.8 17.5 28 12Z"
        fill="#CFE6FF"
        stroke="#4B9FF8"
        strokeWidth="1.1"
      />
      <path
        d="M68 10C68.9 14 70.1 15.2 74 16C70.1 16.8 68.9 18 68 22C67.1 18 65.9 16.8 62 16C65.9 15.2 67.1 14 68 10Z"
        fill="#DDE8FF"
        stroke="#6390EC"
        strokeWidth="1.0"
      />
      <path
        d="M98 15C98.7 18.2 99.7 19.2 103 20C99.7 20.8 98.7 21.8 98 25C97.3 21.8 96.3 20.8 93 20C96.3 19.2 97.3 18.2 98 15Z"
        fill="#5AA8F9"
      />
      <circle cx="48" cy="27" r="2.2" fill="#8BC4FD" />
      <circle cx="112" cy="12" r="1.6" fill="#9BB4FF" />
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
      <circle cx="80" cy="60" r="46" fill="#E1F0FF" fillOpacity="0.85" />
      <circle cx="80" cy="60" r="36" stroke="#7BB9FA" strokeWidth="1.2" strokeDasharray="3 4" />
      <circle cx="106" cy="36" r="18" fill="#B6C7FF" fillOpacity="0.35" />
      <circle cx="52" cy="78" r="14" fill="#5AA8F9" fillOpacity="0.22" />
      <path
        d="M80 28C82.4 42.5 87.5 47.6 102 50C87.5 52.4 82.4 57.5 80 72C77.6 57.5 72.5 52.4 58 50C72.5 47.6 77.6 42.5 80 28Z"
        fill="#FFFFFF"
        stroke="#4B9FF8"
        strokeWidth="1.5"
      />
      <path
        d="M114 58C115.2 64 117 65.8 123 67C117 68.2 115.2 70 114 76C112.8 70 111 68.2 105 67C111 65.8 112.8 64 114 58Z"
        fill="#FFFFFF"
        stroke="#6390EC"
        strokeWidth="1.2"
      />
      <path
        d="M46 36C47 41 48.5 42.5 53.5 43.5C48.5 44.5 47 46 46 51C45 46 43.5 44.5 38.5 43.5C43.5 42.5 45 41 46 36Z"
        fill="#4B9FF8"
        fillOpacity="0.85"
      />
      <circle cx="64" cy="84" r="3.5" fill="#90C7FF" />
      <circle cx="96" cy="86" r="2.2" fill="#4B9FF8" />
    </svg>
  );
}

export function BotanicalDivider() {
  return (
    <div className="flex items-center justify-center gap-3 py-1" aria-hidden="true">
      <span className="h-px flex-1 bg-[#C7DAEE]" />
      <svg viewBox="0 0 28 16" fill="none" className="h-3.5 w-6">
        <path
          d="M14 1C15 5.2 16.3 6.5 20.5 7.5C16.3 8.5 15 9.8 14 14C13 9.8 11.7 8.5 7.5 7.5C11.7 6.5 13 5.2 14 1Z"
          fill="#4B9FF8"
        />
        <circle cx="4" cy="7.5" r="1.4" fill="#A7C4FF" />
        <circle cx="24" cy="7.5" r="1.4" fill="#A7C4FF" />
      </svg>
      <span className="h-px flex-1 bg-[#C7DAEE]" />
    </div>
  );
}
