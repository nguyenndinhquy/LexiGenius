import React from 'react';

/** ``lines`` shimmering bars standing in for content that is loading. */
const Skeleton = ({ lines = 3, label }) => (
  <div role="status" aria-label={label} className="space-y-2 py-2">
    {Array.from({ length: lines }, (_, i) => (
      <div key={i} className="skeleton h-3.5" style={{ width: `${92 - ((i * 17) % 40)}%` }} />
    ))}
  </div>
);

export default Skeleton;
