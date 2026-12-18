import type { GoalPeriod } from '@/lib/supabase/supabase.types';

export const toDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const parseDateKey = (key: string) => {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year || 1970, (month || 1) - 1, day || 1);
};

export const addDaysToKey = (key: string, amount: number) => {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
};

export const getDefaultDueDate = (period: GoalPeriod, todayKey: string) => {
  const date = parseDateKey(todayKey);

  if (period === 'daily') return todayKey;

  if (period === 'weekly') {
    // End of the current week (Sunday).
    const daysUntilSunday = (7 - date.getDay()) % 7;
    date.setDate(date.getDate() + daysUntilSunday);
    return toDateKey(date);
  }

  // Last day of the current month.
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  return toDateKey(lastDay);
};

export const formatDateKeyLong = (key: string) =>
  parseDateKey(key).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

export const formatDateKeyFull = (key: string) =>
  parseDateKey(key).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

export const formatDateKeyShort = (key: string, todayKey?: string) => {
  if (todayKey) {
    if (key === todayKey) return 'Today';
    if (key === addDaysToKey(todayKey, 1)) return 'Tomorrow';
    if (key === addDaysToKey(todayKey, -1)) return 'Yesterday';
  }

  const date = parseDateKey(key);
  const reference = todayKey ? parseDateKey(todayKey) : new Date();
  const sameYear = date.getFullYear() === reference.getFullYear();

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
};
