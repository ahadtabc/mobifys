// React Component: MobifysDatePicker â€” Branded Mobifys calendar & date/datetime picker

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronDown, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import '@/styles/components/common/MobifysDatePicker.css';

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS = [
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
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad2 = (n) => String(n).padStart(2, '0');

const toDateKey = (year, monthIndex, day) => `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;

const parseValue = (value, mode) => {
  if (!value || typeof value !== 'string') return null;
  const [datePart, timePart] = value.split('T');
  const [y, m, d] = (datePart || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  let hour24 = 0;
  let minute = 0;
  if (mode === 'datetime' && timePart) {
    const [hh, mm] = timePart.split(':').map(Number);
    if (!Number.isNaN(hh)) hour24 = hh;
    if (!Number.isNaN(mm)) minute = mm;
  }
  return { year: y, monthIndex: m - 1, day: d, hour24, minute };
};

const formatDisplayValue = (value, mode) => {
  const parsed = parseValue(value, mode);
  if (!parsed) return '';
  const dateText = `${pad2(parsed.day)} ${MONTHS_SHORT[parsed.monthIndex]} ${parsed.year}`;
  if (mode !== 'datetime') return dateText;
  const ampm = parsed.hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = parsed.hour24 % 12 || 12;
  return `${dateText}, ${pad2(hour12)}:${pad2(parsed.minute)} ${ampm}`;
};

export default function MobifysDatePicker({
  id,
  value = '',
  onChange,
  mode = 'date',
  placeholder,
  variant = 'field',
  align = 'left',
  min,
  max,
  required = false,
  disabled = false,
  hasError = false,
  ariaLabel,
  className = '',
  triggerStyle = undefined,
}) {
  const parsed = useMemo(() => parseValue(value, mode), [value, mode]);
  const today = useMemo(() => new Date(), []);
  const todayKey = toDateKey(today.getFullYear(), today.getMonth(), today.getDate());

  const [isOpen, setIsOpen] = useState(false);
  const [viewMode, setViewMode] = useState('days'); // 'days' | 'months'
  const [viewYear, setViewYear] = useState(() => parsed?.year ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => parsed?.monthIndex ?? today.getMonth());
  const [portalStyle, setPortalStyle] = useState(null);

  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const updatePortalPosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popWidth = 296;
    const popHeight = mode === 'datetime' ? 390 : 340;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < popHeight && rect.top > popHeight;

    const style = {
      position: 'fixed',
      width: `${popWidth}px`,
      zIndex: 1300,
    };

    if (openUpward) {
      style.bottom = `${Math.max(8, window.innerHeight - rect.top + 6)}px`;
    } else {
      style.top = `${Math.min(window.innerHeight - popHeight - 8, rect.bottom + 6)}px`;
    }

    if (align === 'right') {
      style.right = `${Math.max(8, window.innerWidth - rect.right)}px`;
    } else {
      style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - popWidth - 8))}px`;
    }

    setPortalStyle(style);
  }, [align, mode]);

  useEffect(() => {
    if (!isOpen) return undefined;

    updatePortalPosition();
    window.addEventListener('scroll', updatePortalPosition, true);
    window.addEventListener('resize', updatePortalPosition);

    const handlePointerDown = (event) => {
      const insideTrigger = containerRef.current?.contains(event.target);
      const insidePopover = popoverRef.current?.contains(event.target);
      if (!insideTrigger && !insidePopover) {
        setIsOpen(false);
        setViewMode('days');
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        setViewMode('days');
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', updatePortalPosition, true);
      window.removeEventListener('resize', updatePortalPosition);
    };
  }, [isOpen, updatePortalPosition]);

  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen) {
      const base = parsed ?? { year: today.getFullYear(), monthIndex: today.getMonth() };
      setViewYear(base.year);
      setViewMonth(base.monthIndex);
      setViewMode('days');
    }
    setIsOpen((prev) => !prev);
  };

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    // Monday-first offset (Mon=0 ... Sun=6)
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells = [];
    for (let i = startOffset - 1; i >= 0; i -= 1) {
      const day = daysInPrevMonth - i;
      const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
      const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
      cells.push({
        year: prevYear,
        monthIndex: prevMonth,
        day,
        isOutside: true,
        key: toDateKey(prevYear, prevMonth, day),
      });
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        year: viewYear,
        monthIndex: viewMonth,
        day: d,
        isOutside: false,
        key: toDateKey(viewYear, viewMonth, d),
      });
    }

    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d += 1) {
      const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
      cells.push({
        year: nextYear,
        monthIndex: nextMonth,
        day: d,
        isOutside: true,
        key: toDateKey(nextYear, nextMonth, d),
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const minDateKey = min ? min.split('T')[0] : null;
  const maxDateKey = max ? max.split('T')[0] : null;
  const selectedDateKey = parsed ? toDateKey(parsed.year, parsed.monthIndex, parsed.day) : null;

  const commitDate = (dateKey, hour24 = parsed?.hour24 ?? 0, minute = parsed?.minute ?? 0) => {
    if (mode === 'datetime') {
      onChange?.(`${dateKey}T${pad2(hour24)}:${pad2(minute)}`);
    } else {
      onChange?.(dateKey);
      setIsOpen(false);
    }
  };

  const handleSelectDay = (cell) => {
    commitDate(cell.key);
    if (cell.isOutside) {
      setViewYear(cell.year);
      setViewMonth(cell.monthIndex);
    }
  };

  const handlePrev = () => {
    if (viewMode === 'months') {
      setViewYear((y) => y - 1);
      return;
    }
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNext = () => {
    if (viewMode === 'months') {
      setViewYear((y) => y + 1);
      return;
    }
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    const now = new Date();
    const key = toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setViewMode('days');
    commitDate(key, now.getHours(), now.getMinutes());
  };

  const handleClear = () => {
    onChange?.('');
    setIsOpen(false);
  };

  const currentHour24 = parsed?.hour24 ?? 0;
  const currentMinute = parsed?.minute ?? 0;
  const currentAmPm = currentHour24 >= 12 ? 'PM' : 'AM';
  const currentHour12 = currentHour24 % 12 || 12;

  const updateTime = (nextHour12, nextMinute, nextAmPm) => {
    const baseKey = selectedDateKey || todayKey;
    let h24 = nextHour12 % 12;
    if (nextAmPm === 'PM') h24 += 12;
    onChange?.(`${baseKey}T${pad2(h24)}:${pad2(nextMinute)}`);
  };

  const displayValue = formatDisplayValue(value, mode);
  const resolvedPlaceholder =
    placeholder || (mode === 'datetime' ? 'Select date & time' : 'dd/mm/yyyy');

  return (
    <div
      ref={containerRef}
      className={`mobifys-datepicker is-${variant} ${className}`.trim()}
    >
      {required && (
        <input
          type="text"
          value={value || ''}
          onChange={() => {}}
          required
          tabIndex={-1}
          aria-hidden="true"
          style={{
            position: 'absolute',
            opacity: 0,
            pointerEvents: 'none',
            width: '1px',
            height: '1px',
            bottom: 0,
            left: '50%',
          }}
        />
      )}

      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || resolvedPlaceholder}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={handleToggle}
        style={triggerStyle}
        className={`mobifys-datepicker-trigger ${isOpen ? 'is-open' : ''} ${
          hasError ? 'has-error' : ''
        }`.trim()}
      >
        <span className="mobifys-datepicker-trigger-left">
          <CalendarIcon size={15} className="mobifys-datepicker-icon" />
          <span className={`mobifys-datepicker-value ${displayValue ? '' : 'is-placeholder'}`}>
            {displayValue || resolvedPlaceholder}
          </span>
        </span>
        <ChevronDown size={14} className="mobifys-datepicker-chevron" />
      </button>

      {isOpen &&
        portalStyle &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Mobifys calendar picker"
            className="mobifys-datepicker-popover"
            style={portalStyle}
          >
            <div className="mobifys-cal-header">
              <button
                type="button"
                className="mobifys-cal-month-btn"
                onClick={() => setViewMode((m) => (m === 'days' ? 'months' : 'days'))}
              >
                <span>
                  {viewMode === 'months' ? viewYear : `${MONTHS[viewMonth]} ${viewYear}`}
                </span>
                <ChevronDown size={13} />
              </button>

              <div className="mobifys-cal-nav">
                <button
                  type="button"
                  className="mobifys-cal-nav-btn"
                  onClick={handlePrev}
                  aria-label={viewMode === 'months' ? 'Previous year' : 'Previous month'}
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  className="mobifys-cal-nav-btn"
                  onClick={handleNext}
                  aria-label={viewMode === 'months' ? 'Next year' : 'Next month'}
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>

            {viewMode === 'months' ? (
              <div className="mobifys-cal-months-grid">
                {MONTHS_SHORT.map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    className={`mobifys-cal-month-cell ${idx === viewMonth ? 'is-active' : ''}`}
                    onClick={() => {
                      setViewMonth(idx);
                      setViewMode('days');
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="mobifys-cal-weekdays">
                  {WEEKDAYS.map((day) => (
                    <span key={day} className="mobifys-cal-weekday">
                      {day}
                    </span>
                  ))}
                </div>

                <div className="mobifys-cal-grid">
                  {calendarDays.map((cell) => {
                    const isSelected = selectedDateKey === cell.key;
                    const isToday = todayKey === cell.key;
                    const isDisabled =
                      (minDateKey && cell.key < minDateKey) ||
                      (maxDateKey && cell.key > maxDateKey);

                    return (
                      <button
                        key={cell.key}
                        type="button"
                        disabled={Boolean(isDisabled)}
                        onClick={() => handleSelectDay(cell)}
                        className={`mobifys-cal-day ${cell.isOutside ? 'is-outside' : ''} ${
                          isToday ? 'is-today' : ''
                        } ${isSelected ? 'is-selected' : ''}`.trim()}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {mode === 'datetime' && (
              <div className="mobifys-cal-time">
                <span className="mobifys-cal-time-label">
                  <Clock size={13} />
                  Time
                </span>
                <div className="mobifys-cal-time-controls">
                  <select
                    aria-label="Hour"
                    className="mobifys-cal-time-select"
                    value={currentHour12}
                    onChange={(e) => updateTime(Number(e.target.value), currentMinute, currentAmPm)}
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                      <option key={h} value={h}>
                        {pad2(h)}
                      </option>
                    ))}
                  </select>
                  <span style={{ fontWeight: 700, color: '#6b7280' }}>:</span>
                  <select
                    aria-label="Minute"
                    className="mobifys-cal-time-select"
                    value={currentMinute}
                    onChange={(e) => updateTime(currentHour12, Number(e.target.value), currentAmPm)}
                  >
                    {Array.from({ length: 60 }, (_, m) => m).map((m) => (
                      <option key={m} value={m}>
                        {pad2(m)}
                      </option>
                    ))}
                  </select>
                  <div className="mobifys-cal-ampm">
                    {['AM', 'PM'].map((period) => (
                      <button
                        key={period}
                        type="button"
                        className={`mobifys-cal-ampm-btn ${
                          currentAmPm === period ? 'is-active' : ''
                        }`}
                        onClick={() => updateTime(currentHour12, currentMinute, period)}
                      >
                        {period}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="mobifys-cal-footer">
              {!required ? (
                <button type="button" className="mobifys-cal-clear-btn" onClick={handleClear}>
                  Clear
                </button>
              ) : (
                <span />
              )}
              <div className="mobifys-cal-footer-actions">
                <button type="button" className="mobifys-cal-today-btn" onClick={handleToday}>
                  {mode === 'datetime' ? 'Now' : 'Today'}
                </button>
                {mode === 'datetime' && (
                  <button
                    type="button"
                    className="mobifys-cal-done-btn"
                    onClick={() => setIsOpen(false)}
                  >
                    Done
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
