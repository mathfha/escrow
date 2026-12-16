import escrowBgDark from "../assets/escrow-bg-dark.webp";
import escrowBgLight from "../assets/escrow-bg-light.webp";
import type { ThemeMode } from "../hooks/useTheme";

interface EscrowBackdropProps {
  theme: ThemeMode;
  prominent?: boolean;
}

/**
 * Purely visual Y2K pixel-art backdrop depicting how escrow works
 * (buyer sends star-coin -> padlock vault guardian with hourglass refund ->
 * seller delivers parcel) with zero text. Adapts to dark/light mode and
 * dials back opacity when foreground content fills the viewport.
 */
export function EscrowBackdrop({
  theme,
  prominent = false,
}: EscrowBackdropProps) {
  const isDark = theme === "dark";
  const opacityClass = isDark
    ? prominent
      ? "opacity-[0.62]"
      : "opacity-[0.22]"
    : prominent
      ? "opacity-[0.52]"
      : "opacity-[0.18]";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-0 flex justify-center overflow-hidden px-2 pb-2 select-none sm:px-6 sm:pb-5"
    >
      <img
        src={isDark ? escrowBgDark : escrowBgLight}
        alt=""
        width={1280}
        height={560}
        decoding="async"
        draggable={false}
        className={`escrow-backdrop-mask escrow-backdrop-float h-auto w-[min(96vw,1040px)] max-h-[56vh] object-contain transition-opacity duration-300 ease-out ${
          isDark ? "mix-blend-lighten" : "mix-blend-multiply"
        } ${opacityClass}`}
      />
    </div>
  );
}
