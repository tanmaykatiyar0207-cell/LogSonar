export function Logo() {
  return (
    <div className="inline-flex items-center gap-3.5 select-none">
      <svg
        viewBox="0 0 32 32"
        className="h-11 w-11 shrink-0"
        aria-hidden="true"
        fill="none"
      >
        <rect width="32" height="32" rx="9" fill="#0b2545" />
        <circle cx="11" cy="21" r="2.75" fill="#2dd4bf" />
        <path
          d="M11 14.5A6.5 6.5 0 0 1 17.5 21"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M11 9.5A11.5 11.5 0 0 1 22.5 21"
          stroke="#2dd4bf"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>

      <span className="font-display text-3xl sm:text-[2rem] font-extrabold tracking-[-0.03em] leading-none text-[#0b2545]">
        Log<span className="text-teal-700 font-bold">Sonar</span>
      </span>
    </div>
  );
}
