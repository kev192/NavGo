const LUNAR_DAYS = [
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
];

const LUNAR_MONTHS = [
  '正月', '二月', '三月', '四月', '五月', '六月',
  '七月', '八月', '九月', '十月', '冬月', '腊月',
];

const SOLAR_TERMS = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分',
  '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分',
  '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
];

const SOLAR_TERM_INFO = [
  0, 21208, 42467, 63836, 85337, 107014,
  128867, 150921, 173149, 195551, 218072, 240693,
  263343, 285989, 308563, 331033, 353350, 375494,
  397447, 419210, 440795, 462224, 483532, 504758,
];

/**
 * 计算指定公历日期是否为二十四节气
 */
export function getSolarTerm(date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();

  const getTermDay = (y, n) => {
    const base = Date.UTC(1900, 0, 6, 2, 5);
    const ms = 31556925974.7 * (y - 1900) + SOLAR_TERM_INFO[n] * 60000;
    const d = new Date(base + ms);
    return { m: d.getUTCMonth(), d: d.getUTCDate() };
  };

  for (let i = month * 2; i <= month * 2 + 1; i++) {
    const term = getTermDay(year, i);
    if (term.m === month && term.d === day) {
      return SOLAR_TERMS[i];
    }
  }
  return '';
}

const SOLAR_FESTIVALS = {
  '01-01': '元旦',
  '02-14': '情人节',
  '03-08': '妇女节',
  '03-12': '植树节',
  '05-01': '劳动节',
  '05-04': '青年节',
  '06-01': '儿童节',
  '09-10': '教师节',
  '10-01': '国庆节',
  '12-25': '圣诞节',
};

const LUNAR_FESTIVALS = {
  '1-1': '春节',
  '1-15': '元宵',
  '5-5': '端午',
  '7-7': '七夕',
  '8-15': '中秋',
  '9-9': '重阳',
  '12-8': '腊八',
};

/**
 * 2025 & 2026 年中国大陆国务院公布的法定节假日与调休安排
 */
const HOLIDAY_MAP = {
  // 2025 年
  '2025-01-01': '休',
  '2025-01-26': '班',
  '2025-01-28': '休',
  '2025-01-29': '休',
  '2025-01-30': '休',
  '2025-01-31': '休',
  '2025-02-01': '休',
  '2025-02-02': '休',
  '2025-02-03': '休',
  '2025-02-04': '休',
  '2025-02-08': '班',
  '2025-04-04': '休',
  '2025-04-05': '休',
  '2025-04-06': '休',
  '2025-04-27': '班',
  '2025-05-01': '休',
  '2025-05-02': '休',
  '2025-05-03': '休',
  '2025-05-04': '休',
  '2025-05-05': '休',
  '2025-05-31': '休',
  '2025-06-01': '休',
  '2025-06-02': '休',
  '2025-09-28': '班',
  '2025-10-01': '休',
  '2025-10-02': '休',
  '2025-10-03': '休',
  '2025-10-04': '休',
  '2025-10-05': '休',
  '2025-10-06': '休',
  '2025-10-07': '休',
  '2025-10-08': '休',
  '2025-10-11': '班',

  // 2026 年
  '2026-01-01': '休',
  '2026-01-02': '休',
  '2026-01-03': '休',
  '2026-01-04': '班',
  '2026-02-14': '班',
  '2026-02-15': '休',
  '2026-02-16': '休',
  '2026-02-17': '休',
  '2026-02-18': '休',
  '2026-02-19': '休',
  '2026-02-20': '休',
  '2026-02-21': '休',
  '2026-02-22': '休',
  '2026-02-23': '休',
  '2026-02-28': '班',
  '2026-04-04': '休',
  '2026-04-05': '休',
  '2026-04-06': '休',
  '2026-05-01': '休',
  '2026-05-02': '休',
  '2026-05-03': '休',
  '2026-05-04': '休',
  '2026-05-05': '休',
  '2026-05-09': '班',
  '2026-06-19': '休',
  '2026-06-20': '休',
  '2026-06-21': '休',
  '2026-09-20': '班',
  '2026-09-25': '休',
  '2026-09-26': '休',
  '2026-09-27': '休',
  '2026-10-01': '休',
  '2026-10-02': '休',
  '2026-10-03': '休',
  '2026-10-04': '休',
  '2026-10-05': '休',
  '2026-10-06': '休',
  '2026-10-07': '休',
  '2026-10-10': '班',
};

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

export function formatTime(date) {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatDateLabel(date) {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const weekday = WEEKDAYS[date.getDay()];
  return `${month}月${day}日${weekday}`;
}

function getLunarParts(date) {
  try {
    const parts = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(date);
    const monthPart = parts.find((p) => p.type === 'month')?.value || '';
    const dayPart = parts.find((p) => p.type === 'day')?.value || '';
    const mNum = parseInt(monthPart, 10);
    const dNum = parseInt(dayPart, 10);
    return { mNum, dNum, monthPart, dayPart };
  } catch {
    return { mNum: NaN, dNum: NaN, monthPart: '', dayPart: '' };
  }
}

export function getLunarText(date) {
  const { mNum, dNum, monthPart, dayPart } = getLunarParts(date);
  if (!Number.isNaN(dNum) && !Number.isNaN(mNum)) {
    if (dNum === 1) {
      return LUNAR_MONTHS[(mNum - 1) % 12] || monthPart;
    }
    return LUNAR_DAYS[dNum - 1] || dayPart;
  }
  return dayPart;
}

export function getSpecialLabel(date) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const solarFest = SOLAR_FESTIVALS[`${m}-${d}`];
  if (solarFest) return solarFest;

  const { mNum, dNum } = getLunarParts(date);
  if (!Number.isNaN(mNum) && !Number.isNaN(dNum)) {
    // 除夕判断：明天是否为正月初一
    const tomorrow = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    const tParts = getLunarParts(tomorrow);
    if (tParts.mNum === 1 && tParts.dNum === 1) {
      return '除夕';
    }
    const lunarFest = LUNAR_FESTIVALS[`${mNum}-${dNum}`];
    if (lunarFest) return lunarFest;
  }

  return getSolarTerm(date);
}

export function getFullLunarString(date) {
  const { mNum, dNum, monthPart, dayPart } = getLunarParts(date);
  const mStr = !Number.isNaN(mNum) ? LUNAR_MONTHS[(mNum - 1) % 12] : monthPart;
  const dStr = !Number.isNaN(dNum) ? LUNAR_DAYS[dNum - 1] : dayPart;
  const special = getSpecialLabel(date);
  return special ? `农历${mStr}${dStr} · ${special}` : `农历${mStr}${dStr}`;
}

export function getHolidayBadge(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return HOLIDAY_MAP[`${y}-${m}-${d}`] || null;
}

export function buildMonthGrid(year, month) {
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const startDate = new Date(year, month, 1 - startOffset);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    const special = getSpecialLabel(d);
    cells.push({
      date: d,
      inMonth: d.getMonth() === month,
      day: d.getDate(),
      subLabel: special || getLunarText(d),
      isSpecial: Boolean(special),
      badge: getHolidayBadge(d),
    });
  }
  return cells;
}
