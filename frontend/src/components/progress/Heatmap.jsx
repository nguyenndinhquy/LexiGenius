import React, { useMemo, useState } from 'react';
import { useI18n } from '../../i18n';
import { buildHeatmapWeeks, intensityLevel, localTodayIso } from './charts';

// Single-hue sequential ramp: the accent at increasing strength over the surface.
const LEVEL_CLASS = ['bg-line/60', 'bg-accent/25', 'bg-accent/45', 'bg-accent/70', 'bg-accent'];

const Heatmap = ({ entries }) => {
  const { t, lang } = useI18n();
  const [hovered, setHovered] = useState(null);
  const weeks = useMemo(() => buildHeatmapWeeks(entries, localTodayIso()), [entries]);
  const max = Math.max(0, ...(entries || []).map((e) => e.count));
  const total = (entries || []).reduce((sum, e) => sum + e.count, 0);
  const activeDays = (entries || []).filter((e) => e.count > 0).length;
  const fmt = (iso) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(lang, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  const describe = (cell) =>
    cell.count
      ? t('progress.dayReviews', { date: fmt(cell.date), count: cell.count, passed: cell.passed })
      : t('progress.dayNone', { date: fmt(cell.date) });

  return (
    <div>
      <p className="mb-2 min-h-5 text-xs text-muted" aria-live="polite">
        {hovered
          ? describe(hovered)
          : t('progress.heatmapSummary', { count: total, days: activeDays })}
      </p>
      <div className="overflow-x-auto pb-1">
        <div
          role="img"
          aria-label={t('progress.heatmapSummary', { count: total, days: activeDays })}
          className="grid w-max grid-flow-col grid-rows-7 gap-[3px]"
          onMouseLeave={() => setHovered(null)}
        >
          {weeks.flat().map((cell) => (
            <span
              key={cell.date}
              onMouseEnter={() => !cell.future && setHovered(cell)}
              className={`h-[11px] w-[11px] rounded-[2px] ${
                cell.future ? 'bg-transparent' : LEVEL_CLASS[intensityLevel(cell.count, max)]
              }`}
            />
          ))}
        </div>
      </div>
      <div
        className="mt-2 flex items-center justify-end gap-1 text-[11px] text-muted"
        aria-hidden="true"
      >
        {t('progress.less')}
        {LEVEL_CLASS.map((cls) => (
          <span key={cls} className={`h-[11px] w-[11px] rounded-[2px] ${cls}`} />
        ))}
        {t('progress.more')}
      </div>
    </div>
  );
};

export default Heatmap;
