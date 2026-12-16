interface PixelSparkleProps {
  className?: string;
}

/**
 * Aksen sudut pixel-art 4-titik halus untuk kartu sorotan Y2K Neo-Retro.
 * Selalu `aria-hidden` dan hanya dipakai sebagai marka sudut kartu sorotan.
 */
export function PixelSparkle({ className = "" }: PixelSparkleProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 12"
      fill="currentColor"
      className={`pointer-events-none h-3 w-3 shrink-0 ${className}`}
    >
      <rect x="5" y="0" width="2" height="4" />
      <rect x="5" y="8" width="2" height="4" />
      <rect x="0" y="5" width="4" height="2" />
      <rect x="8" y="5" width="4" height="2" />
      <rect x="4" y="4" width="4" height="4" />
    </svg>
  );
}
