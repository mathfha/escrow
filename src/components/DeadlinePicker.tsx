import { useEffect, useMemo, useRef, useState } from "react";
import { formatDeadline, parseDatetimeLocalToUnixSec } from "../lib/format";

interface DeadlinePickerProps {
  id: string;
  value: string;
  tzLabel: string;
  disabled?: boolean;
  hasError?: boolean;
  describedBy?: string;
  initialOpen?: boolean;
  onChange: (nextValue: string) => void;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const DAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const QUICK_PRESETS = [
  { label: "+24h", hours: 24 },
  { label: "+3d", hours: 72 },
  { label: "+7d", hours: 168 },
  { label: "+14d", hours: 336 },
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toDatetimeLocalString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate()
  )}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function parseParts(value: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day, hour, minute };
}

function isSameDate(
  a: { year: number; month: number; day: number },
  b: { year: number; month: number; day: number }
): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

function isBeforeToday(
  year: number,
  month: number,
  day: number,
  today: { year: number; month: number; day: number }
): boolean {
  if (year !== today.year) return year < today.year;
  if (month !== today.month) return month < today.month;
  return day < today.day;
}

export function DeadlinePicker({
  id,
  value,
  tzLabel,
  disabled = false,
  hasError = false,
  describedBy,
  initialOpen = false,
  onChange,
}: DeadlinePickerProps) {
  const [open, setOpen] = useState(initialOpen);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const selected = useMemo(() => parseParts(value), [value]);
  const now = new Date();
  const today = {
    year: now.getFullYear(),
    month: now.getMonth(),
    day: now.getDate(),
  };

  const [viewYear, setViewYear] = useState(
    () => selected?.year ?? today.year
  );
  const [viewMonth, setViewMonth] = useState(
    () => selected?.month ?? today.month
  );

  useEffect(() => {
    if (!open) return;

    function handleMouseDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleToggleOpen() {
    if (disabled) return;
    if (!open) {
      const base = selected ?? today;
      setViewYear(base.year);
      setViewMonth(base.month);
    }
    setOpen((prev) => !prev);
  }

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function applyDateTime(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number
  ) {
    onChange(
      `${year}-${pad2(month + 1)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}`
    );
  }

  function handlePickDay(day: number) {
    const defaultHour = selected?.hour ?? (now.getHours() + 1) % 24;
    const defaultMinute = selected?.minute ?? 0;
    applyDateTime(viewYear, viewMonth, day, defaultHour, defaultMinute);
  }

  function handlePickPreset(hours: number) {
    const target = new Date(Date.now() + hours * 3_600_000);
    target.setSeconds(0, 0);
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
    onChange(toDatetimeLocalString(target));
  }

  function handleHourChange(nextHour: number) {
    const base = selected ?? {
      year: today.year,
      month: today.month,
      day: today.day,
      hour: nextHour,
      minute: 0,
    };
    applyDateTime(base.year, base.month, base.day, nextHour, base.minute);
  }

  function handleMinuteChange(nextMinute: number) {
    const base = selected ?? {
      year: today.year,
      month: today.month,
      day: today.day,
      hour: (now.getHours() + 1) % 24,
      minute: nextMinute,
    };
    applyDateTime(base.year, base.month, base.day, base.hour, nextMinute);
  }

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOffset = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
  const calendarCells: (number | null)[] = [
    ...Array.from<null>({ length: firstDayOffset }).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const unixSec = parseDatetimeLocalToUnixSec(value);
  const displayLabel =
    unixSec !== null ? formatDeadline(unixSec) : "Select date and time";

  const activeHour = selected?.hour ?? (now.getHours() + 1) % 24;
  const activeMinute = selected?.minute ?? 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={hasError}
        aria-describedby={describedBy}
        onClick={handleToggleOpen}
        className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border-[1.5px] px-3.5 py-2.5 text-left font-mono text-[16px] leading-[22px] tabular-nums transition-[background-color,border-color,color,box-shadow] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] sm:min-h-[42px] sm:py-2 sm:text-[13px] sm:leading-[20px] ${
          hasError
            ? "border-danger bg-bg/90"
            : open
              ? "border-primary bg-bg/90 shadow-[0_0_16px_rgba(255,77,166,0.28)]"
              : "border-primary/65 bg-bg/90 hover:border-primary-hover"
        } ${unixSec !== null ? "text-text" : "text-muted/70"} disabled:bg-surface-alt disabled:text-muted`}
      >
        <span className="truncate">{displayLabel}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className="h-4 w-4 shrink-0 text-muted"
        >
          <rect
            x="2"
            y="3"
            width="12"
            height="11"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            d="M2 6.5H14M5.25 1.75V4M10.75 1.75V4"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Select deadline"
          className="y2k-card absolute bottom-full left-0 z-40 mb-2 w-full p-4 shadow-[0_14px_36px_-4px_rgba(0,0,0,0.7),0_0_24px_rgba(255,77,166,0.25)] sm:w-[332px]"
        >
          <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handlePickPreset(preset.hours)}
                className="inline-flex min-h-[32px] items-center rounded-full border border-primary/60 bg-surface-alt px-3 py-1 font-mono text-[11px] leading-none font-bold uppercase text-text hover:bg-primary hover:text-primary-ink transition-colors duration-[150ms] ease-out"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-muted hover:bg-surface-alt hover:text-text transition-colors duration-[150ms] ease-out"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="none"
                className="h-4 w-4"
              >
                <path
                  d="M10 12L6 8L10 4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <span className="font-serif text-[16px] leading-none font-medium text-text">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-muted hover:bg-surface-alt hover:text-text transition-colors duration-[150ms] ease-out"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="none"
                className="h-4 w-4"
              >
                <path
                  d="M6 12L10 8L6 4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1 text-center">
            {DAY_HEADERS.map((dayName) => (
              <span
                key={dayName}
                className="py-1 text-[11px] leading-[14px] font-medium text-muted"
              >
                {dayName}
              </span>
            ))}

            {calendarCells.map((day, idx) => {
              if (day === null) {
                return <span key={`empty-${idx}`} aria-hidden="true" />;
              }

              const cellDate = { year: viewYear, month: viewMonth, day };
              const isPast = isBeforeToday(viewYear, viewMonth, day, today);
              const isSelected =
                selected !== null && isSameDate(selected, cellDate);
              const isToday = isSameDate(today, cellDate);

              return (
                <button
                  key={`${viewYear}-${viewMonth}-${day}`}
                  type="button"
                  disabled={isPast}
                  aria-pressed={isSelected}
                  aria-label={`${day} ${MONTH_NAMES[viewMonth]} ${viewYear}`}
                  onClick={() => handlePickDay(day)}
                  className={`inline-flex h-9 w-full items-center justify-center rounded-[8px] font-mono text-[13px] leading-none tabular-nums transition-colors duration-[150ms] ease-out ${
                    isSelected
                      ? "bg-primary font-medium text-primary-ink"
                      : isPast
                        ? "text-muted/40"
                        : isToday
                          ? "border border-border-strong text-text hover:bg-surface-alt"
                          : "text-text hover:bg-surface-alt"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
            <div className="flex items-center gap-1.5">
              <label
                htmlFor={`${id}-hour`}
                className="text-[12px] font-medium text-muted"
              >
                Time
              </label>
              <select
                id={`${id}-hour`}
                aria-label="Deadline hour"
                value={activeHour}
                onChange={(event) =>
                  handleHourChange(Number(event.target.value))
                }
                className="h-8 rounded-[8px] border border-border-strong bg-surface px-2 font-mono text-[13px] tabular-nums text-text"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h} className="bg-surface text-text">
                    {pad2(h)}
                  </option>
                ))}
              </select>
              <span aria-hidden="true" className="font-mono text-muted">
                :
              </span>
              <select
                id={`${id}-minute`}
                aria-label="Deadline minute"
                value={activeMinute}
                onChange={(event) =>
                  handleMinuteChange(Number(event.target.value))
                }
                className="h-8 rounded-[8px] border border-border-strong bg-surface px-2 font-mono text-[13px] tabular-nums text-text"
              >
                {Array.from({ length: 60 }, (_, m) => (
                  <option key={m} value={m} className="bg-surface text-text">
                    {pad2(m)}
                  </option>
                ))}
              </select>
              <span className="font-mono text-[11px] text-muted">
                {tzLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              className="inline-flex h-8 items-center rounded-xl bg-primary px-3 font-mono text-[11px] leading-none font-bold uppercase text-primary-ink hover:bg-primary-hover active:scale-[0.96] transition-[background-color,transform] duration-[150ms] ease-out"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
