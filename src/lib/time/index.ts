export const APP_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const WARNING_THRESHOLD_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Server clock helper (kientruc_kythuat.pdf Section 5).
 * Keeps an offset relative to client wall clock so elapsed & remaining timers
 * are always derived from timestamps rather than drifting setInterval counters.
 */
class ServerClock {
  private offsetMs = 0;

  syncWithServerTime(serverIsoOrMs: string | number) {
    const serverMs =
      typeof serverIsoOrMs === 'number'
        ? serverIsoOrMs
        : Date.parse(serverIsoOrMs);
    if (Number.isFinite(serverMs)) {
      this.offsetMs = serverMs - Date.now();
    }
  }

  nowMs(): number {
    return Date.now() + this.offsetMs;
  }

  nowDate(): Date {
    return new Date(this.nowMs());
  }

  nowIso(): string {
    return this.nowDate().toISOString();
  }
}

export const serverClock = new ServerClock();

/**
 * Format milliseconds into HH:MM:SS (always >= 00:00:00).
 */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');
}

/**
 * Human-readable remaining time in Vietnamese, e.g., "Còn 12 phút" or "Còn 1 giờ 15 phút"
 */
export function formatRemainingLabel(remainingMs: number): string {
  if (remainingMs <= 0) return 'Đã hết giờ';
  const totalSeconds = Math.ceil(remainingMs / 1000);
  if (totalSeconds < 60) {
    return `Còn ${totalSeconds} giây`;
  }
  const totalMinutes = Math.ceil(remainingMs / 60000);
  if (totalMinutes < 60) {
    return `Còn ${totalMinutes} phút`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `Còn ${hours} giờ ${mins} phút` : `Còn ${hours} giờ`;
}

/**
 * Format HH:mm in Asia/Ho_Chi_Minh timezone.
 */
export function formatTimeHCM(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: APP_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Format HH:mm:ss in Asia/Ho_Chi_Minh timezone.
 */
export function formatTimeWithSecondsHCM(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: APP_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Format dd/MM/yyyy in Asia/Ho_Chi_Minh timezone.
 */
export function formatDateHCM(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: APP_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

/**
 * Format dd/MM/yyyy, HH:mm in Asia/Ho_Chi_Minh timezone (clean, no middle dots).
 */
export function formatDateTimeHCM(iso: string | Date): string {
  return `${formatDateHCM(iso)}, ${formatTimeHCM(iso)}`;
}

/**
 * Standardized Excel date/time format: dd/MM/yyyy HH:mm in Asia/Ho_Chi_Minh.
 */
export function formatExcelDateTimeHCM(iso: string | Date): string {
  return `${formatDateHCM(iso)} ${formatTimeHCM(iso)}`;
}

/**
 * Return YYYY-MM-DD key in Asia/Ho_Chi_Minh timezone.
 * Crucial so transactions around midnight / 7AM UTC boundary are grouped on the exact VN business day.
 */
export function getHCMDateKey(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Return YYYY-MM key in Asia/Ho_Chi_Minh timezone.
 */
export function getHCMMonthKey(iso: string | Date): string {
  return getHCMDateKey(iso).slice(0, 7);
}

/**
 * Convert YYYY-MM-DD (in Asia/Ho_Chi_Minh) to UTC start & end ISO boundaries.
 */
export function getHCMDayRangeIso(dateKey: string): { from: string; to: string } {
  return {
    from: `${dateKey}T00:00:00.000+07:00`,
    to: `${dateKey}T23:59:59.999+07:00`,
  };
}

/**
 * Convert YYYY-MM (in Asia/Ho_Chi_Minh) to UTC start & end ISO boundaries.
 */
export function getHCMMonthRangeIso(monthKey: string): { from: string; to: string } {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const lastDay = new Date(year, month, 0).getDate();
  const lastDayStr = String(lastDay).padStart(2, '0');
  return {
    from: `${monthKey}-01T00:00:00.000+07:00`,
    to: `${monthKey}-${lastDayStr}T23:59:59.999+07:00`,
  };
}

export function formatShortDateFromKey(dateKey: string): string {
  const [, month, day] = dateKey.split('-');
  return `${day}/${month}`;
}

export function getHCMYearKey(iso: string | Date): string {
  return getHCMDateKey(iso).slice(0, 4);
}

/**
 * Return weekday index 0..6 where 0 = Thứ 2 (Monday) .. 6 = Chủ nhật (Sunday) in Asia/Ho_Chi_Minh.
 */
export function getHCMWeekdayIndex(iso: string | Date): number {
  const dk = getHCMDateKey(iso);
  const [y, m, d] = dk.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
  return utcDay === 0 ? 6 : utcDay - 1;
}

/**
 * Return integer hour 0..23 in Asia/Ho_Chi_Minh timezone.
 */
export function getHCMHour(iso: string | Date): number {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIMEZONE,
    hour: '2-digit',
    hour12: false,
  }).format(date);
  const parsed = Number.parseInt(hourStr, 10);
  return parsed === 24 ? 0 : parsed;
}

export function getDaysInMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

function addOneCalendarDay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  const ny = next.getUTCFullYear();
  const nm = String(next.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(next.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

/**
 * Inclusive start, exclusive end [from, to) in Asia/Ho_Chi_Minh (+07:00).
 * Prevents boundary double-counting between periods.
 */
export function getHCMDayRangeExclusive(dateKey: string): { from: string; to: string } {
  const nextDay = addOneCalendarDay(dateKey);
  return {
    from: `${dateKey}T00:00:00.000+07:00`,
    to: `${nextDay}T00:00:00.000+07:00`,
  };
}

export function getHCMMonthRangeExclusive(monthKey: string): { from: string; to: string } {
  const [y, m] = monthKey.split('-').map(Number);
  const nextYear = m === 12 ? y + 1 : y;
  const nextMonth = m === 12 ? 1 : m + 1;
  return {
    from: `${y}-${String(m).padStart(2, '0')}-01T00:00:00.000+07:00`,
    to: `${nextYear}-${String(nextMonth).padStart(2, '0')}-01T00:00:00.000+07:00`,
  };
}

export function getHCMYearRangeExclusive(year: number): { from: string; to: string } {
  return {
    from: `${year}-01-01T00:00:00.000+07:00`,
    to: `${year + 1}-01-01T00:00:00.000+07:00`,
  };
}

export function getHCMCustomRangeExclusive(
  fromDateKey: string,
  toDateKey: string
): { from: string; to: string } {
  const safeFrom = fromDateKey <= toDateKey ? fromDateKey : toDateKey;
  const safeTo = toDateKey >= fromDateKey ? toDateKey : fromDateKey;
  const nextAfterTo = addOneCalendarDay(safeTo);
  return {
    from: `${safeFrom}T00:00:00.000+07:00`,
    to: `${nextAfterTo}T00:00:00.000+07:00`,
  };
}

export function listDateKeysInRange(fromDateKey: string, toDateKey: string): string[] {
  const safeFrom = fromDateKey <= toDateKey ? fromDateKey : toDateKey;
  const safeTo = toDateKey >= fromDateKey ? toDateKey : fromDateKey;
  const keys: string[] = [];
  let cursor = safeFrom;
  let guard = 0;
  while (cursor <= safeTo && guard < 1100) {
    keys.push(cursor);
    cursor = addOneCalendarDay(cursor);
    guard++;
  }
  return keys;
}

