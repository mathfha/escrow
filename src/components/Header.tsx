import { useEffect, useRef, useState } from "react";
import type { ThemeMode } from "../hooks/useTheme";
import { truncateAddress } from "../lib/format";

export type ActiveNavRoute = "dashboard" | "create";

interface HeaderProps {
  activeRoute: ActiveNavRoute;
  address: string | null;
  isWrongNetwork: boolean;
  isConnecting: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onNavigate: (route: ActiveNavRoute) => void;
}

export function Header({
  activeRoute,
  address,
  isWrongNetwork,
  isConnecting,
  theme,
  onToggleTheme,
  onConnect,
  onDisconnect,
  onNavigate,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleCopyWallet() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 1500);
    } catch {
      // Clipboard API dapat tidak tersedia pada beberapa browser.
    }
  }

  return (
    <header className="sticky top-0 z-30 w-full border-b-[1.5px] border-primary/70 bg-bg/92 backdrop-blur-[6px]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-3 focus:py-2 focus:text-[12px] focus:font-bold focus:uppercase focus:text-primary-ink"
      >
        Skip to main content
      </a>

      <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-3.5 lg:px-10">
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          <div className="flex items-center gap-2.5">
            <a
              href="/"
              onClick={(event) => {
                event.preventDefault();
                onNavigate("dashboard");
              }}
              className="pixel-display rounded-[4px] text-[20px] leading-none font-bold uppercase tracking-[0.04em] text-text hover:text-primary-hover transition-colors duration-[150ms] ease-out sm:text-[22px]"
            >
              Escrow
            </a>

            {isWrongNetwork ? (
              <span className="inline-flex shrink-0 items-center rounded-full border border-danger bg-danger px-2.5 py-0.5 font-mono text-[11px] leading-[14px] font-bold uppercase tracking-[0.08em] text-white">
                Wrong network
              </span>
            ) : (
              <span className="y2k-pill-white shrink-0">Testnet</span>
            )}
          </div>

          <span
            aria-hidden="true"
            className="hidden h-4 w-[1.5px] bg-primary/45 sm:block"
          />

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1.5 sm:flex"
          >
            <a
              href="/"
              onClick={(event) => {
                event.preventDefault();
                onNavigate("dashboard");
              }}
              aria-current={activeRoute === "dashboard" ? "page" : undefined}
              className={`inline-flex h-9 items-center rounded-full px-3.5 font-mono text-[12px] leading-none font-bold uppercase tracking-[0.06em] transition-colors duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] ${
                activeRoute === "dashboard"
                  ? "bg-primary text-primary-ink"
                  : "text-muted hover:bg-primary/15 hover:text-text"
              }`}
            >
              Escrows
            </a>
            <a
              href="/create"
              onClick={(event) => {
                event.preventDefault();
                onNavigate("create");
              }}
              aria-current={activeRoute === "create" ? "page" : undefined}
              className={`inline-flex h-9 items-center rounded-full px-3.5 font-mono text-[12px] leading-none font-bold uppercase tracking-[0.06em] transition-colors duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] ${
                activeRoute === "create"
                  ? "bg-primary text-primary-ink"
                  : "text-muted hover:bg-primary/15 hover:text-text"
              }`}
            >
              New escrow
            </a>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={theme === "dark"}
            title={
              theme === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            aria-label={
              theme === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-primary/65 bg-surface text-text hover:border-primary-hover hover:bg-primary/15 hover:shadow-[0_0_14px_rgba(255,77,166,0.28)] active:scale-[0.96] transition-[background-color,border-color,box-shadow,transform] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] sm:h-9 sm:w-9"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              className={`h-4 w-4 transition-[opacity,transform,filter] duration-[220ms] ease-[cubic-bezier(0.2,0,0,1)] ${
                theme === "dark"
                  ? "scale-100 opacity-100 blur-0"
                  : "pointer-events-none absolute scale-[0.25] opacity-0 blur-[4px]"
              }`}
            >
              <circle
                cx="8"
                cy="8"
                r="3"
                stroke="currentColor"
                strokeWidth="1.75"
              />
              <path
                d="M8 1.5V3M8 13V14.5M1.5 8H3M13 8H14.5M3.4 3.4L4.45 4.45M11.55 11.55L12.6 12.6M12.6 3.4L11.55 4.45M4.45 11.55L3.4 12.6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              className={`h-4 w-4 transition-[opacity,transform,filter] duration-[220ms] ease-[cubic-bezier(0.2,0,0,1)] ${
                theme === "light"
                  ? "scale-100 opacity-100 blur-0"
                  : "pointer-events-none absolute scale-[0.25] opacity-0 blur-[4px]"
              }`}
            >
              <path
                d="M13.2 9.9A5.5 5.5 0 0 1 6.1 2.8a5.5 5.5 0 1 0 7.1 7.1Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <div className="relative" ref={menuRef}>
            {address ? (
              <>
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  title={address}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-[1.5px] border-primary bg-surface px-3.5 font-mono text-[12px] leading-none font-bold text-text hover:bg-primary/15 hover:shadow-[0_0_16px_rgba(255,77,166,0.3)] active:scale-[0.96] transition-[background-color,box-shadow,transform] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] sm:h-9 sm:min-h-0"
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      isWrongNetwork ? "bg-danger" : "bg-primary"
                    }`}
                  />
                  <span>{truncateAddress(address)}</span>
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="y2k-card absolute right-0 z-40 mt-2 w-[250px] max-w-[calc(100vw-32px)] p-1.5 shadow-[0_12px_32px_-4px_rgba(0,0,0,0.6),0_0_24px_rgba(255,77,166,0.22)]"
                  >
                    <div className="border-b border-border px-2.5 py-2">
                      <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-muted">
                        Connected wallet
                      </p>
                      <p
                        title={address}
                        className="mt-0.5 truncate font-mono text-[12px] font-bold text-text"
                      >
                        {truncateAddress(address, 6, 6)}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleCopyWallet}
                      className="mt-1 flex min-h-[44px] w-full items-center justify-between rounded-xl px-2.5 py-2 text-left font-mono text-[12px] text-text hover:bg-primary/15 transition-colors duration-[150ms] ease-out sm:min-h-[38px]"
                    >
                      <span>Copy address</span>
                      {copied && (
                        <span className="font-bold text-accent">Copied</span>
                      )}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onDisconnect();
                      }}
                      className="flex min-h-[44px] w-full items-center rounded-xl px-2.5 py-2 text-left font-mono text-[12px] text-muted hover:bg-primary/15 hover:text-text transition-colors duration-[150ms] ease-out sm:min-h-[38px]"
                    >
                      Disconnect wallet
                    </button>
                  </div>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={onConnect}
                disabled={isConnecting}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-[1.5px] border-primary bg-primary px-4 py-1.5 font-mono text-[12px] leading-[18px] font-bold uppercase tracking-[0.06em] text-primary-ink hover:bg-primary-hover hover:shadow-[0_0_18px_rgba(255,77,166,0.45)] active:scale-[0.96] disabled:border-border disabled:bg-surface-alt disabled:text-muted disabled:active:scale-100 transition-[background-color,box-shadow,transform] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] sm:min-h-[36px]"
              >
                {isConnecting ? "Connecting…" : "Connect wallet"}
              </button>
            )}
          </div>
        </div>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="flex gap-1.5 border-t border-border px-4 py-2 sm:hidden"
      >
        <a
          href="/"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("dashboard");
          }}
          aria-current={activeRoute === "dashboard" ? "page" : undefined}
          className={`inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full font-mono text-[12px] font-bold uppercase tracking-[0.06em] transition-colors duration-[150ms] ease-out ${
            activeRoute === "dashboard"
              ? "bg-primary text-primary-ink"
              : "text-muted hover:text-text"
          }`}
        >
          Escrows
        </a>
        <a
          href="/create"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("create");
          }}
          aria-current={activeRoute === "create" ? "page" : undefined}
          className={`inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full font-mono text-[12px] font-bold uppercase tracking-[0.06em] transition-colors duration-[150ms] ease-out ${
            activeRoute === "create"
              ? "bg-primary text-primary-ink"
              : "text-muted hover:text-text"
          }`}
        >
          New escrow
        </a>
      </nav>
    </header>
  );
}
