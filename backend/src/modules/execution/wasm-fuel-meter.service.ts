/**
 * WASM Instruction Fuel Meter [EXEC-SANDBOX-17]
 * Tracks deterministic instruction fuel consumption and traps infinite loops.
 */
export class WasmFuelMeterService {
  private remainingFuel: number;

  constructor(initialFuel = 1_000_000) {
    this.remainingFuel = initialFuel;
  }

  public consume(units: number): boolean {
    if (units < 0) return false;
    if (this.remainingFuel < units) {
      this.remainingFuel = 0;
      return false;
    }
    this.remainingFuel -= units;
    return true;
  }

  public getRemaining(): number {
    return this.remainingFuel;
  }
}
