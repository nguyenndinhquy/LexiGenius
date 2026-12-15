"""SM-2 spaced repetition, as described by SuperMemo.

Interval for a successful review uses the ease factor from before this
grade is applied. A grade below 3 resets the card to the first step.
"""

from datetime import timedelta

from ..clock import utcnow

MIN_EASE = 1.3


def apply_sm2(ease, interval, repetitions, quality, reviewed_at=None):
    if isinstance(quality, bool) or not isinstance(quality, int) or quality < 0 or quality > 5:
        raise ValueError('quality must be an integer from 0 to 5')

    reviewed_at = reviewed_at or utcnow()
    ease = float(ease)
    interval = int(interval)
    repetitions = int(repetitions)

    if quality >= 3:
        if repetitions <= 0:
            interval = 1
        elif repetitions == 1:
            interval = 6
        else:
            interval = max(1, int(round(interval * ease)))
        repetitions += 1
    else:
        repetitions = 0
        interval = 1

    ease = ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
    if ease < MIN_EASE:
        ease = MIN_EASE

    return {
        'ease': ease,
        'interval': interval,
        'repetitions': repetitions,
        'due_date': reviewed_at + timedelta(days=interval),
        'last_reviewed': reviewed_at,
    }
