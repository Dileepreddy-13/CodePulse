import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WasmFuelMeterService } from './wasm-fuel-meter.service.ts';

describe('WasmFuelMeterService (EXEC-SANDBOX-17)', () => {
  it('traps execution once fuel budget is exhausted', () => {
    const meter = new WasmFuelMeterService(100);
    assert.strictEqual(meter.consume(60), true);
    assert.strictEqual(meter.getRemaining(), 40);
    assert.strictEqual(meter.consume(50), false);
    assert.strictEqual(meter.getRemaining(), 0);
  });
});
