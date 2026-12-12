const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isNeg = safe < 0;
  const abs = Math.abs(safe);
  const formatted = Number.isInteger(abs)
    ? inrFormatter.format(abs)
    : inrDecimalFormatter.format(abs);
  return `${isNeg ? '-' : ''}₹${formatted}`;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return toDateKey(d);
}

export function formatTodayHeading(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function formatDaySheetDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatMonthHeading(year: number, monthIndex: number): string {
  const d = new Date(year, monthIndex, 1);
  return d.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export interface CalendarCell {
  dateKey: string | null;
  dayNumber: number | null;
}

/**
 * Generates a Monday-first calendar grid for a given year and 0-indexed month.
 */
export function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstDay.getDay() + 6) % 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push({ dateKey: null, dayNumber: null });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      dateKey: `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`,
      dayNumber: day,
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ dateKey: null, dayNumber: null });
  }
  return cells;
}
