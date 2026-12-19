import React from 'react';

// A1-A2 green, B1-B2 accent, C1-C2 warm: easy to scan in long lists.
const TONE = {
  A: 'border-success/40 text-success',
  B: 'border-accent/40 text-accent',
  C: 'border-danger/40 text-danger',
};

const LevelBadge = ({ level, className = '' }) =>
  level ? (
    <span
      title={`CEFR ${level}`}
      className={`inline-flex h-5 items-center rounded border px-1.5 text-[10px] font-semibold tracking-wide tabular-nums ${TONE[level[0]] || ''} ${className}`}
    >
      {level}
    </span>
  ) : null;

export default LevelBadge;
