import React, { useState } from 'react';
import { useI18n } from '../../i18n';

const Forecast = ({ days }) => {
  const { t, lang } = useI18n();
  const [hovered, setHovered] = useState(null);
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const fmt = (iso) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(lang, { month: 'short', day: 'numeric' });

  if (!days.length) return null;

  return (
    <div>
      <p className="mb-2 min-h-5 text-xs text-muted" aria-live="polite">
        {hovered
          ? t('progress.forecastDay', { date: fmt(hovered.date), count: hovered.count })
          : t('progress.forecastSummary', { count: total, days: days.length })}
      </p>
      <div
        role="img"
        aria-label={t('progress.forecastSummary', { count: total, days: days.length })}
        className="flex h-32 items-end gap-[2px] border-b border-line"
        onMouseLeave={() => setHovered(null)}
      >
        {days.map((day) => (
          // Full-height hit target; the visible bar sits at its bottom.
          <div
            key={day.date}
            className="flex h-full flex-1 items-end"
            onMouseEnter={() => setHovered(day)}
          >
            <div
              className={`w-full rounded-t-[4px] ${hovered?.date === day.date ? 'bg-accent' : 'bg-accent/70'}`}
              style={{ height: day.count ? `${Math.max(2, (day.count / max) * 100)}%` : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted" aria-hidden="true">
        <span>{t('progress.today')}</span>
        <span>{fmt(days[days.length - 1].date)}</span>
      </div>
      <details className="mt-3 text-xs">
        <summary className="cursor-pointer text-muted hover:text-fg">
          {t('progress.showTable')}
        </summary>
        <table className="mt-2 w-full max-w-xs">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 font-normal">{t('progress.date')}</th>
              <th className="py-1 text-right font-normal">{t('progress.cardsDue')}</th>
            </tr>
          </thead>
          <tbody>
            {days
              .filter((d) => d.count > 0)
              .map((d) => (
                <tr key={d.date} className="border-t border-line">
                  <td className="py-1">{fmt(d.date)}</td>
                  <td className="py-1 text-right tabular-nums">{d.count}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </div>
  );
};

export default Forecast;
