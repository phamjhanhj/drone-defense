import { describe, expect, it } from 'vitest';
import { AlertCenter } from './alertCenter';

describe('alert center', () => {
  it('records raised, cleared and acknowledgement states', () => {
    const a = new AlertCenter();
    a.update([], [], [{ key: 'x', level: 'crit', text: 'test' }]);
    expect(a.unackedCrit()).toHaveLength(1);
    const seq = a.list()[0].seq;
    a.ack(seq); expect(a.unackedCrit()).toHaveLength(0);
    a.update([]);
    expect(a.list()[0].active).toBe(false);
    a.ackAll(); expect(a.list().every((x) => x.acked)).toBe(true);
  });
});
