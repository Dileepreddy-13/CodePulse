/**
 * Second-Chance Clock-Sweep Page Replacement Evictor [CACHE-SYS-11]
 * Approximates LRU with low overhead using a circular hand and reference bits.
 */
interface ClockSlot<V> {
  key: string;
  value: V;
  referenced: boolean;
}

export class ClockSweepEvictorService<V = unknown> {
  private readonly capacity: number;
  private readonly slots: Array<ClockSlot<V>> = [];
  private hand = 0;

  constructor(capacity = 4) {
    this.capacity = capacity;
  }

  public get(key: string): V | undefined {
    const slot = this.slots.find((s) => s.key === key);
    if (!slot) return undefined;
    slot.referenced = true;
    return slot.value;
  }

  public put(key: string, value: V): void {
    const existing = this.slots.find((s) => s.key === key);
    if (existing) {
      existing.value = value;
      existing.referenced = true;
      return;
    }
    if (this.slots.length < this.capacity) {
      this.slots.push({ key, value, referenced: true });
      return;
    }
    while (true) {
      const slot = this.slots[this.hand];
      if (!slot.referenced) {
        this.slots[this.hand] = { key, value, referenced: true };
        this.hand = (this.hand + 1) % this.capacity;
        return;
      }
      slot.referenced = false;
      this.hand = (this.hand + 1) % this.capacity;
    }
  }
}
