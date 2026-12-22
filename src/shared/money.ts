export const RATE_SCALE = 1_000_000
const RATE_DECIMALS = 6

function divideHalfUp(numerator: bigint, denominator: bigint): number {
  return Number((numerator + denominator / 2n) / denominator)
}

export const toUah = (amount: number, rate: number): number =>
  divideHalfUp(BigInt(amount) * BigInt(rate), BigInt(RATE_SCALE))

export const percentOf = (amount: number, percent: number): number =>
  divideHalfUp(BigInt(amount) * BigInt(percent), 100n)

/** Reads `1000,50`, `1000.50` or `1 000,50` as kopecks; anything ambiguous, such as `1,000`, is null. */
export function parseAmount(text: string): number | null {
  const match = /^(\d{1,12})(?:[.,](\d{1,2}))?$/.exec(text.replace(/\s/g, ''))
  if (!match) return null
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}

export function parseRate(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  const match = /^(\d{1,6})(?:\.(\d{1,6}))?$/.exec(String(value))
  if (!match) return null
  const rate = Number(match[1]) * RATE_SCALE + Number((match[2] ?? '').padEnd(RATE_DECIMALS, '0'))
  return rate > 0 ? rate : null
}

export function toPlain(minor: number): string {
  const digits = String(Math.abs(minor)).padStart(3, '0')
  return `${minor < 0 ? '-' : ''}${digits.slice(0, -2)}.${digits.slice(-2)}`
}
