export const ERROR_CODES = [
  'invalid_request',
  'invalid_date',
  'future_date',
  'date_too_early',
  'invalid_amount',
  'invalid_currency',
  'invalid_rate',
  'invalid_note',
  'invalid_year',
  'invalid_quarter',
  'quarter_locked',
  'quarter_not_locked',
  'quarter_covered',
  'quarter_not_ended',
  'rates_missing',
  'settings_missing',
  'opening_has_payments',
  'opening_has_tax_payments',
  'year_locked',
  'not_found',
  'conflict',
  'invalid_backup',
  'unsupported_backup',
  'access_denied',
  'access_not_configured',
  'wrong_origin',
  'server_error',
  'network',
  'signed_out',
] as const

export type ErrorCode = (typeof ERROR_CODES)[number]

export class AppError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code)
  }
}
