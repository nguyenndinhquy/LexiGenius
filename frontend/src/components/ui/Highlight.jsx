import React from 'react';
import { highlightParts } from '../../lib/vocab';

/** Text with the learner's words marked. */
const Highlight = ({ text, words }) =>
  highlightParts(text, words).map((part, i) =>
    part.hit ? (
      <mark key={i} className="rounded-sm bg-accent/15 px-0.5 text-fg">
        {part.text}
      </mark>
    ) : (
      <React.Fragment key={i}>{part.text}</React.Fragment>
    )
  );

export default Highlight;
