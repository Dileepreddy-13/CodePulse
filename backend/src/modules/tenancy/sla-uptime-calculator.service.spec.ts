import { SlaUptimeCalculator } from './sla-uptime-calculator.service';

describe('SlaUptimeCalculator', () => {
  let calc: SlaUptimeCalculator;

  beforeEach(() => {
    calc = new SlaUptimeCalculator();
  });

  it('rejects negative/NaN downtimeMinutes and non-finite totalMinutesInMonth', () => {
    expect(() => calc.evaluateMonthlySla('t1', '2026-01', Number.NaN, 10)).toThrow();
    expect(() => calc.evaluateMonthlySla('t1', '2026-01', 43200, -5)).toThrow();
    expect(() => calc.evaluateMonthlySla('t1', '2026-01', 43200, Number.NaN)).toThrow();
  });

  it('calculates SLA percentage and penalty credit accurately', () => {
    const res = calc.evaluateMonthlySla('t1', '2026-01', 1000, 2);
    expect(res.uptimePercentage).toBe(99.8);
    expect(res.slaMet).toBe(false);
    expect(res.penaltyCreditPercent).toBe(10);
  });
});
