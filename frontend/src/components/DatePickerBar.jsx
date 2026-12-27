import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { shiftDate, todayISO } from '../utils/format';

export default function DatePickerBar({ date, onChange }) {
  const { t } = useLanguage();
  const today = todayISO();
  const yesterday = shiftDate(today, -1);

  return (
    <div className="date-bar no-print">
      <button
        type="button"
        className="btn-icon"
        title={t.common.prevDay}
        aria-label={t.common.prevDay}
        onClick={() => onChange(shiftDate(date, -1))}
      >
        <ChevronLeft size={18} />
      </button>

      <input
        type="date"
        className="date-input"
        value={date}
        aria-label={t.common.date}
        onChange={(e) => {
          if (e.target.value) onChange(e.target.value);
        }}
      />

      <button
        type="button"
        className="btn-icon"
        title={t.common.nextDay}
        aria-label={t.common.nextDay}
        onClick={() => onChange(shiftDate(date, 1))}
      >
        <ChevronRight size={18} />
      </button>

      <button
        type="button"
        className={`btn btn-sm ${date === yesterday ? 'btn-primary' : 'btn-secondary'}`}
        onClick={() => onChange(yesterday)}
      >
        {t.common.yesterday}
      </button>

      <button
        type="button"
        className={`btn btn-sm ${date === today ? 'btn-primary' : 'btn-secondary'}`}
        onClick={() => onChange(today)}
      >
        {t.common.today}
      </button>
    </div>
  );
}
