import type { Backup } from '../shared/backup'
import { AppError, ERROR_CODES, type ErrorCode } from '../shared/errors'
import type { AppData, Opening, Payment, PaymentInput, TaxPayment, YearSettings } from '../shared/model'
import type { QuarterRef } from '../shared/dates'

async function errorCodeOf(response: Response): Promise<ErrorCode> {
  try {
    const { error } = (await response.json()) as { error: ErrorCode }
    return ERROR_CODES.includes(error) ? error : 'server_error'
  } catch {
    return 'server_error'
  }
}

async function request<T = AppData>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      // Cloudflare Access answers an expired session with a redirect to its sign-in page.
      redirect: 'manual',
    })
  } catch {
    throw new AppError('network')
  }
  if (response.type === 'opaqueredirect') throw new AppError('signed_out')
  if (!response.ok) throw new AppError(await errorCodeOf(response))
  return (await response.json()) as T
}

const quarterPath = ({ year, quarter }: QuarterRef) => `/quarters/${year}/${quarter}`

export const api = {
  load: () => request('GET', '/data'),
  addPayment: (input: PaymentInput) => request('POST', '/payments', input),
  editPayment: (id: string, input: PaymentInput) => request('PUT', `/payments/${id}`, input),
  setRate: ({ id, date, currency }: Payment, rate: number) =>
    request('PUT', `/payments/${id}/rate`, { date, currency, rate }),
  deletePayment: (id: string) => request('DELETE', `/payments/${id}`),
  saveSettings: ({ year, ...values }: YearSettings) => request('PUT', `/years/${year}/settings`, values),
  saveOpening: ({ year, ...values }: Opening) => request('PUT', `/years/${year}/opening`, values),
  deleteOpening: (year: number) => request('DELETE', `/years/${year}/opening`),
  declare: (ref: QuarterRef) => request('POST', `${quarterPath(ref)}/declare`),
  unlock: (ref: QuarterRef) => request('POST', `${quarterPath(ref)}/unlock`),
  setEsv: (ref: QuarterRef, amount: number) => request('PUT', `${quarterPath(ref)}/esv`, { amount }),
  addTaxPayment: ({ year, quarter, ...values }: Omit<TaxPayment, 'id'>) =>
    request('POST', `${quarterPath({ year, quarter })}/tax-payments`, values),
  deleteTaxPayment: (id: string) => request('DELETE', `/tax-payments/${id}`),
  backup: () => request<Backup>('GET', '/backup'),
  restore: (backup: Backup) => request('POST', '/restore', backup),
}
