interface CloudCornerProps {
  flip?: boolean;
  className?: string;
}

/**
 * Hand-crafted Toraja highland cloud & subtle spiral filigree ornament.
 * Mirrors the iconic storybook dialogue corner flourishes of Reference Image 3
 * while honoring Tana Toraja's highland mist & Pa'kapu' Baka visual heritage.
 */
export function TorajaCloudCorner({ flip = false, className = '' }: CloudCornerProps) {
  return (
    <svg
      viewBox="0 0 148 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`${flip ? '-scale-x-100' : ''} ${className}`}
    >
      <path
        d="M8 48C4.5 48 2 45.2 2 41.8C2 38.1 5.1 35.4 8.8 35.4C10.1 35.4 11.4 35.8 12.5 36.4C13.6 30.8 18.7 26.6 24.8 26.6C26.9 26.6 28.9 27.1 30.6 28C33.4 20.6 40.7 15.4 49.3 15.4C56.7 15.4 63.1 19.3 66.5 25.1C68.9 23.7 71.7 22.9 74.8 22.9C81.8 22.9 87.7 27.5 89.6 33.9C91.7 32.8 94.2 32.2 96.8 32.2C103.2 32.2 108.5 36.1 110.2 41.5C112.1 40.5 114.3 40 116.7 40C121.4 40 125.6 42.3 128 45.9C130.8 44.7 134.1 44.7 137.1 46.2C140.4 47.9 143 48.2 145 48.2H8V48Z"
        fill="#F4E9D6"
        stroke="#463325"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Delicate inner cloud curl */}
      <path
        d="M25 39C25 35.5 28.1 32.8 31.8 32.8C35.2 32.8 37.8 35.1 37.8 38C37.8 40.3 35.9 42 33.6 42C31.9 42 30.6 40.8 30.6 39.4"
        stroke="#8B6849"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M48 33C49.4 27.6 54.6 24.4 60.1 25.7C64.5 26.8 67.2 30.7 66.2 34.8C65.4 38 62.3 39.8 59.3 39.1"
        stroke="#8B6849"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M84 42.5C85.6 38.8 89.8 37.3 93.4 39.1C96.1 40.4 97.4 43.3 96.5 45.8"
        stroke="#8B6849"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      {/* Subtle carved gold accent diamond */}
      <path
        d="M49 42L52.5 38.5L56 42L52.5 45.5L49 42Z"
        fill="#C99247"
        fillOpacity="0.8"
      />
    </svg>
  );
}

/**
 * Miniature cloud/scroll continue glyph displayed at the end of completed dialogue text.
 */
export function DialogueEndGlyph({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 14"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`inline-block align-middle ${className}`}
    >
      <path
        d="M3 10.5C1.9 10.5 1 9.6 1 8.5C1 7.4 1.9 6.6 3 6.6C3.5 6.6 4 6.8 4.4 7.1C5.2 4.7 7.6 3 10.4 3C12.7 3 14.7 4.2 15.8 6C16.7 5.5 17.8 5.2 19 5.2C21.5 5.2 23.6 6.8 24.3 9C25.6 9.1 26.7 9.8 27 10.5H3Z"
        fill="#F4E9D6"
        fillOpacity="0.92"
        stroke="#4D3928"
        strokeWidth="1.1"
      />
      <circle cx="11" cy="7.5" r="1.1" fill="#C99247" />
    </svg>
  );
}

/**
 * Minimalist carved Toraja hairline divider with central diamond emblem.
 */
export function TorajaHairlineDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`} aria-hidden="true">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#e8d5b5]/35 to-[#e8d5b5]/45" />
      <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
        <path
          d="M5 0.5L9.5 5L5 9.5L0.5 5L5 0.5Z"
          stroke="#DFAF63"
          strokeWidth="1"
          fill="#DFAF63"
          fillOpacity="0.22"
        />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#e8d5b5]/35 to-[#e8d5b5]/45" />
    </div>
  );
}
