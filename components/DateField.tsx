'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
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

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const parse = (value: string) => {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

const format = (value: string) => {
  const date = parse(value);
  if (!date) return '';
  return date.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const formatTime = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  if (Number.isNaN(hours)) return '';
  const suffix = hours >= 12 ? 'PM' : 'AM';
  return `${hours % 12 || 12}:${String(minutes || 0).padStart(2, '0')} ${suffix}`;
};

const formatDateTime = (value: string) => {
  const [datePart, timePart] = value.split('T');
  const date = format(datePart ?? '');
  if (!date) return '';
  return timePart ? `${date}, ${formatTime(timePart)}` : date;
};

function useEscape(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);
}

/** Shared Material 3 calendar surface used by the date and date-time pickers. */
function CalendarDialog({
  label,
  value,
  onSelect,
  children,
}: {
  label: string;
  value: string;
  onSelect: (date: string) => void;
  children: ReactNode;
}) {
  const [view, setView] = useState(() => {
    const date = parse(value) ?? new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });

  const days = useMemo(() => {
    const year = view.getFullYear();
    const month = view.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const count = new Date(year, month + 1, 0).getDate();
    const cells: Array<number | null> = Array(firstWeekday).fill(null);
    for (let day = 1; day <= count; day += 1) cells.push(day);
    return cells;
  }, [view]);

  const today = iso(new Date());
  const shift = (months: number) =>
    setView(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + months, 1),
    );

  return (
    <>
      <div className="date-dialog-head">
        <button
          type="button"
          className="btn btn-outline btn-icon"
          onClick={() => shift(-1)}
          aria-label="Previous month"
        >
          <ChevronLeft size={18} strokeWidth={1.75} />
        </button>
        <div className="date-month">
          {MONTHS[view.getMonth()]} {view.getFullYear()}
        </div>
        <button
          type="button"
          className="btn btn-outline btn-icon"
          onClick={() => shift(1)}
          aria-label="Next month"
        >
          <ChevronRight size={18} strokeWidth={1.75} />
        </button>
      </div>
      <div className="date-weekdays">
        {WEEKDAYS.map((day, index) => (
          <span key={index}>{day}</span>
        ))}
      </div>
      <div className="date-grid" role="grid" aria-label={label}>
        {days.map((day, index) => {
          if (day === null) return <span key={`blank-${index}`} />;
          const date = iso(new Date(view.getFullYear(), view.getMonth(), day));
          const isSelected = date === value;
          const isToday = date === today;
          return (
            <button
              key={date}
              type="button"
              className={`date-day ${isSelected ? 'date-day-selected' : ''} ${isToday ? 'date-day-today' : ''}`}
              aria-pressed={isSelected}
              onClick={() => onSelect(date)}
            >
              {day}
            </button>
          );
        })}
      </div>
      {children}
    </>
  );
}

export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  useEscape(open, () => setOpen(false));
  const today = iso(new Date());

  return (
    <div className="block">
      <button
        type="button"
        className="m3-field date-trigger"
        data-filled={Boolean(value)}
        data-label="true"
        onClick={() => setOpen(true)}
        aria-label={label}
      >
        <CalendarDays size={18} strokeWidth={1.75} />
        <span className="field-label-float">{label}</span>
        <span className="country-value">
          {value ? format(value) : 'Pick a date'}
        </span>
      </button>

      {open && (
        <div className="date-backdrop" onMouseDown={() => setOpen(false)}>
          <div
            className="date-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={`Choose ${label}`}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <CalendarDialog
              label={label}
              value={value}
              onSelect={(date) => {
                onChange(date);
                setOpen(false);
              }}
            >
              <div className="date-actions">
                <button
                  type="button"
                  className="btn btn-outline btn-small"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-small"
                  onClick={() => {
                    onChange(today);
                    setOpen(false);
                  }}
                >
                  Today
                </button>
              </div>
            </CalendarDialog>
          </div>
        </div>
      )}
    </div>
  );
}

/** Material 3 date + time picker. Value format: YYYY-MM-DDTHH:mm. */
export function DateTimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [datePart = '', timePart = ''] = value ? value.split('T') : [];
  const [draftDate, setDraftDate] = useState(() => datePart || iso(new Date()));
  const [hour, setHour] = useState(() =>
    timePart ? timePart.slice(0, 2) : '12',
  );
  const [minute, setMinute] = useState(() =>
    timePart ? timePart.slice(3, 5) : '00',
  );
  useEscape(open, () => setOpen(false));

  const openPicker = () => {
    setDraftDate(datePart || iso(new Date()));
    setHour(timePart ? timePart.slice(0, 2) : '12');
    setMinute(timePart ? timePart.slice(3, 5) : '00');
    setOpen(true);
  };

  const commit = () => {
    const hh = String(Math.min(23, Number(hour) || 0)).padStart(2, '0');
    const mm = String(Math.min(59, Number(minute) || 0)).padStart(2, '0');
    onChange(`${draftDate}T${hh}:${mm}`);
    setOpen(false);
  };

  const numeric = (raw: string) => raw.replace(/\D/g, '').slice(0, 2);

  return (
    <div className="block">
      <button
        type="button"
        className="m3-field date-trigger"
        data-filled={Boolean(value)}
        data-label="true"
        onClick={openPicker}
        aria-label={label}
      >
        <Clock size={18} strokeWidth={1.75} />
        <span className="field-label-float">{label}</span>
        <span className="country-value">
          {value ? formatDateTime(value) : 'Pick date & time'}
        </span>
      </button>

      {open && (
        <div className="date-backdrop" onMouseDown={() => setOpen(false)}>
          <div
            className="date-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={`Choose ${label}`}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <CalendarDialog
              label={label}
              value={draftDate}
              onSelect={setDraftDate}
            >
              <div className="dt-time">
                <label className="dt-time-box">
                  <span>Hour</span>
                  <input
                    className="dt-time-input num"
                    inputMode="numeric"
                    value={hour}
                    onChange={(event) => setHour(numeric(event.target.value))}
                    onBlur={() =>
                      setHour((current) =>
                        String(Math.min(23, Number(current) || 0)).padStart(
                          2,
                          '0',
                        ),
                      )
                    }
                    aria-label={`${label} hour`}
                  />
                </label>
                <span className="dt-time-sep" aria-hidden="true">
                  :
                </span>
                <label className="dt-time-box">
                  <span>Minute</span>
                  <input
                    className="dt-time-input num"
                    inputMode="numeric"
                    value={minute}
                    onChange={(event) => setMinute(numeric(event.target.value))}
                    onBlur={() =>
                      setMinute((current) =>
                        String(Math.min(59, Number(current) || 0)).padStart(
                          2,
                          '0',
                        ),
                      )
                    }
                    aria-label={`${label} minute`}
                  />
                </label>
              </div>
              <div className="date-actions">
                <button
                  type="button"
                  className="btn btn-outline btn-small"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-small"
                  onClick={commit}
                >
                  Set
                </button>
              </div>
            </CalendarDialog>
          </div>
        </div>
      )}
    </div>
  );
}
