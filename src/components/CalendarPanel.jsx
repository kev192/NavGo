import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { buildMonthGrid, getFullLunarString } from '../utils/calendar';

const WEEK_HEADERS = ['一', '二', '三', '四', '五', '六', '日'];

export default function CalendarPanel({ today, onClose }) {
  const [viewDate, setViewDate] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const cells = buildMonthGrid(year, month);

  const isSameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const shiftMonth = (delta) => {
    setViewDate(new Date(year, month + delta, 1));
  };

  const resetToday = () => {
    setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
  };

  return (
    <div className="calendar-panel" onClick={(e) => e.stopPropagation()}>
      <div className="cal-head">
        <span className="cal-title">
          {year}年{month + 1}月
        </span>
        <div className="cal-nav">
          <button type="button" onClick={() => shiftMonth(-1)} aria-label="上个月">
            <ChevronLeft size={16} />
          </button>
          <button type="button" onClick={resetToday}>
            今天
          </button>
          <button type="button" onClick={() => shiftMonth(1)} aria-label="下个月">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="cal-weekdays">
        {WEEK_HEADERS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      <div className="cal-grid">
        {cells.map((cell) => {
          const isToday = isSameDay(cell.date, today);
          return (
            <div
              key={cell.date.toISOString()}
              className={`cal-cell${cell.inMonth ? '' : ' muted'}${isToday ? ' today' : ''}`}
            >
              <span>{cell.day}</span>
              <span
                className="lunar"
                style={
                  cell.isSpecial && !isToday
                    ? { color: 'var(--blue)', opacity: 1, fontWeight: 500 }
                    : undefined
                }
              >
                {cell.subLabel}
              </span>
              {cell.badge && (
                <span className={`badge ${cell.badge === '休' ? 'rest' : 'work'}`}>
                  {cell.badge}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="cal-foot">
        <span>{getFullLunarString(today)}</span>
        <button
          type="button"
          style={{ color: 'var(--blue)', fontWeight: 500 }}
          onClick={() => {
            resetToday();
            onClose();
          }}
        >
          关闭
        </button>
      </div>
    </div>
  );
}
