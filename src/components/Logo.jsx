export default function Logo({ size = 40 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="logo-mark"
    >
      <defs>
        <linearGradient id="lucidGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6EE7F9" />
          <stop offset="0.5" stopColor="#8B7BF7" />
          <stop offset="1" stopColor="#F472B6" />
        </linearGradient>
        <linearGradient id="lucidGlass" x1="10" y1="6" x2="38" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.25" />
        </linearGradient>
      </defs>

      {/* Rounded gradient tile */}
      <rect width="48" height="48" rx="13" fill="url(#lucidGrad)" />

      {/* Prism / lens: muddled text goes in, clear text comes out */}
      <path
        d="M24 9.5 38.5 36.5H9.5L24 9.5Z"
        fill="url(#lucidGlass)"
        fillOpacity="0.35"
        stroke="#fff"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Incoming jagged line (rough draft) */}
      <path
        d="M2 24h6l2-3 2 6 2-3h3"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.95"
      />

      {/* Outgoing clean lines (polished text) */}
      <path d="M31 21h15" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.95" />
      <path d="M31 26h12" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
      <path d="M31 31h8" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}
