import { getDailyPanchang } from 'panchang-ts';

const delhi = { latitude: 28.6139, longitude: 77.2090 };

export function calculateMonthPanchang(monthDate) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  return Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const localNoon = new Date(Date.UTC(year, month, day, 6, 30));
    const data = getDailyPanchang(localNoon, delhi, {
      language: 'hi',
      sections: ['moonTimes'],
      timezone: 330,
    });

    return data ? { date, data } : null;
  }).filter(Boolean);
}

export function formatHindiNumber(value) {
  return new Intl.NumberFormat('hi-IN-u-nu-deva').format(value);
}
