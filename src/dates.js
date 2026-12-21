const DAY_MS = 86400000;

const toUtc = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const toYmd = (ms) => new Date(ms).toISOString().slice(0, 10);

export function dateInTimezone(now, timezone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export const weekday = (ymd) => new Date(toUtc(ymd)).getUTCDay();

export function isWorkingDay(ymd, schedule) {
  return schedule.workingDays.includes(weekday(ymd)) && !schedule.holidays.includes(ymd);
}

export function previousWorkingDay(ymd, schedule) {
  let t = toUtc(ymd);
  for (let i = 0; i < 366; i++) {
    t -= DAY_MS;
    const d = toYmd(t);
    if (isWorkingDay(d, schedule)) return d;
  }
  throw new Error('no working day in the previous 366 days: check schedule.workingDays and holidays');
}

const offsetMs = (ms, tz) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(ms)
      .map((x) => [x.type, x.value]),
  );
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
};

export function startOfDayEpoch(ymd, timezone) {
  const local = toUtc(ymd);
  const guess = local - offsetMs(local, timezone);
  return Math.floor((local - offsetMs(guess, timezone)) / 1000);
}

export const addDays = (ymd, n) => toYmd(toUtc(ymd) + n * DAY_MS);

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const previousDayLabel = (reportDate, previousWorkday, yesterdayLabel) =>
  addDays(reportDate, -1) === previousWorkday ? yesterdayLabel : `Last ${WEEKDAYS[weekday(previousWorkday)]}`;

export const isYmd = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toYmd(toUtc(s)) === s;

export function dayWindow(ymd, timezone) {
  return { oldest: startOfDayEpoch(ymd, timezone), latest: startOfDayEpoch(addDays(ymd, 1), timezone) };
}
