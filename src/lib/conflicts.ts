// Soft scheduling-conflict check for the New/Edit Event form.
// Nothing is ever blocked: officers just see what else is happening that day.
import { EventItem } from './types';
import { Holiday, holidaysOn } from './holidays';

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

/** An event with no end time is treated as one hour long. */
const DEFAULT_LENGTH = 60;

const range = (start: string, end?: string): [number, number] => {
  const s = toMin(start);
  return [s, end ? toMin(end) : s + DEFAULT_LENGTH];
};

export type Clash = { event: EventItem; overlaps: boolean };
export type DayCheck = { clashes: Clash[]; holidays: Holiday[] };

/**
 * Other live events on the same date (any group), flagged when their times overlap,
 * plus any national holiday that day. Cancelled events and the event being edited are skipped.
 */
export function checkDay(
  all: EventItem[],
  date: string,
  start?: string,
  end?: string,
  selfId?: string,
): DayCheck {
  const mine = start ? range(start, end) : null;
  const clashes = all
    .filter((e) => e.date === date && e.id !== selfId && e.status === 'published' && e.tag !== 'cancelled')
    .map((e) => {
      const [s, f] = range(e.start, e.end);
      return { event: e, overlaps: !!mine && mine[0] < f && s < mine[1] };
    })
    // Overlapping ones first, then by start time.
    .sort((a, b) => Number(b.overlaps) - Number(a.overlaps) || a.event.start.localeCompare(b.event.start));
  return { clashes, holidays: holidaysOn(date) };
}
