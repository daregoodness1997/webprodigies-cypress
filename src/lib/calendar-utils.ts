import type { Weekday } from '@/lib/supabase/supabase.types';
import { parseDateKey, toDateKey } from '@/lib/date-utils';

export interface WeekdayInfo {
  value: Weekday;
  name: string;
  short: string;
}

/** Monday-first display order; values still follow JavaScript's getDay(). */
export const WEEKDAY_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export const WEEKDAYS: WeekdayInfo[] = [
  { value: 0, name: 'Sunday', short: 'Sun' },
  { value: 1, name: 'Monday', short: 'Mon' },
  { value: 2, name: 'Tuesday', short: 'Tue' },
  { value: 3, name: 'Wednesday', short: 'Wed' },
  { value: 4, name: 'Thursday', short: 'Thu' },
  { value: 5, name: 'Friday', short: 'Fri' },
  { value: 6, name: 'Saturday', short: 'Sat' },
];

/** Sunday-first headers for the month grid. */
export const CALENDAR_HEADER_WEEKDAYS: WeekdayInfo[] = [
  WEEKDAYS[0],
  WEEKDAYS[1],
  WEEKDAYS[2],
  WEEKDAYS[3],
  WEEKDAYS[4],
  WEEKDAYS[5],
  WEEKDAYS[6],
];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export interface DefaultDayTheme {
  weekday: Weekday;
  theme: string;
  focus: string;
}

/** Seed schedule: a weekly robotics learning rhythm. */
export const DEFAULT_WEEKLY_THEMES: DefaultDayTheme[] = [
  {
    weekday: 1,
    theme: 'Mathematics & Control Day',
    focus: 'Dynamics, nonlinear systems, control theory',
  },
  {
    weekday: 2,
    theme: 'Robotics Software Day',
    focus: 'ROS 2, C++, Python',
  },
  {
    weekday: 3,
    theme: 'Simulation Day',
    focus: 'MuJoCo, Gazebo, Isaac Sim',
  },
  {
    weekday: 4,
    theme: 'Embedded Systems Day',
    focus: 'PlatformIO, STM32, micro-ROS',
  },
  {
    weekday: 5,
    theme: 'Research & Academic Day',
    focus: 'Research papers, experiments, academic writing',
  },
  {
    weekday: 6,
    theme: 'Engineering & AI Day',
    focus: 'Unreal Engine, CAD, reinforcement learning',
  },
  {
    weekday: 0,
    theme: 'Review & Planning Day',
    focus: 'Revision, documentation and weekly planning',
  },
];

export const isWeekday = (value: unknown): value is Weekday =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= 6;

export const getWeekdayInfo = (weekday: number): WeekdayInfo =>
  WEEKDAYS[((weekday % 7) + 7) % 7] || WEEKDAYS[0];

export const getMonthLabel = (year: number, monthIndex: number) =>
  `${MONTH_NAMES[((monthIndex % 12) + 12) % 12]} ${year}`;

export interface MonthCell {
  dateKey: string;
  day: number;
  weekday: Weekday;
  inMonth: boolean;
  isToday: boolean;
}

/**
 * Build a 6-week (42 day) Sunday-first grid for a month. `year` and
 * `monthIndex` (0 = January) identify the month; `todayKey` is optional.
 */
export const getMonthGrid = (
  year: number,
  monthIndex: number,
  todayKey?: string
): MonthCell[] => {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const gridStart = new Date(
    firstOfMonth.getFullYear(),
    firstOfMonth.getMonth(),
    1 - firstOfMonth.getDay()
  );

  const cells: MonthCell[] = [];
  for (let offset = 0; offset < 42; offset += 1) {
    const date = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + offset
    );
    const dateKey = toDateKey(date);
    cells.push({
      dateKey,
      day: date.getDate(),
      weekday: date.getDay() as Weekday,
      inMonth:
        date.getFullYear() === firstOfMonth.getFullYear() &&
        date.getMonth() === firstOfMonth.getMonth(),
      isToday: Boolean(todayKey) && dateKey === todayKey,
    });
  }
  return cells;
};

export const shiftMonth = (
  year: number,
  monthIndex: number,
  delta: number
) => {
  const date = new Date(year, monthIndex + delta, 1);
  return { year: date.getFullYear(), monthIndex: date.getMonth() };
};

/** Weekday (0–6) for a YYYY-MM-DD key, using local calendar days. */
export const getWeekdayForDateKey = (dateKey: string): Weekday =>
  parseDateKey(dateKey).getDay() as Weekday;
