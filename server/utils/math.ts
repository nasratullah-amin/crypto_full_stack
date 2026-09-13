import Decimal from 'decimal.js';

// Configure Decimal.js precision to 36 decimal places with ROUND_HALF_UP bankers rounding
Decimal.set({ precision: 36, rounding: Decimal.ROUND_HALF_UP });

export class FinancialMath {
  static add(a: string | number, b: string | number): string {
    return new Decimal(a).plus(new Decimal(b)).toFixed(8);
  }

  static subtract(a: string | number, b: string | number): string {
    return new Decimal(a).minus(new Decimal(b)).toFixed(8);
  }

  static multiply(a: string | number, b: string | number): string {
    return new Decimal(a).times(new Decimal(b)).toFixed(8);
  }

  static divide(a: string | number, b: string | number): string {
    const divisor = new Decimal(b);
    if (divisor.isZero()) {
      throw new Error('Division by zero in financial calculation');
    }
    return new Decimal(a).dividedBy(divisor).toFixed(8);
  }

  static greaterThan(a: string | number, b: string | number): boolean {
    return new Decimal(a).greaterThan(new Decimal(b));
  }

  static greaterThanOrEqualTo(a: string | number, b: string | number): boolean {
    return new Decimal(a).greaterThanOrEqualTo(new Decimal(b));
  }

  static lessThan(a: string | number, b: string | number): boolean {
    return new Decimal(a).lessThan(new Decimal(b));
  }

  static isPositive(a: string | number): boolean {
    try {
      return new Decimal(a).isPositive() && !new Decimal(a).isZero();
    } catch {
      return false;
    }
  }

  static isNonNegative(a: string | number): boolean {
    try {
      return new Decimal(a).greaterThanOrEqualTo(0);
    } catch {
      return false;
    }
  }

  static formatSigned(amount: string | number): string {
    const d = new Decimal(amount);
    if (d.isPositive() && !d.isZero()) {
      return `+${d.toFixed(8)}`;
    }
    return d.toFixed(8);
  }

  static formatCurrency(amount: string | number, decimals: number = 2): string {
    try {
      return new Decimal(amount).toFixed(decimals);
    } catch {
      return '0.00';
    }
  }
}
