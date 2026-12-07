export function StockShieldLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ss-shield-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      <path
        d="M20 3L6 8.5V19.2C6 28.1 12 35.1 20 37.5C28 35.1 34 28.1 34 19.2V8.5L20 3Z"
        fill="#0B1220"
        stroke="url(#ss-shield-grad)"
        strokeWidth="2.5"
      />
      <path
        d="M14 16L20 12.5L26 16V23L20 26.5L14 23V16Z"
        fill="none"
        stroke="#06B6D4"
        strokeWidth="1.8"
      />
      <path d="M14 16L20 19.5L26 16M20 19.5V26.5" stroke="#F1F5F9" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="20" cy="12.5" r="1.8" fill="#10B981" />
      <circle cx="14" cy="23" r="1.6" fill="#4F46E5" />
      <circle cx="26" cy="23" r="1.6" fill="#4F46E5" />
    </svg>
  );
}
