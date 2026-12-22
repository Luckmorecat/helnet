/** Money is an integer count of kopecks or cents; rates are integers scaled by RATE_SCALE. */
export const CURRENCIES = ['USD', 'EUR', 'UAH'] as const
export type Currency = (typeof CURRENCIES)[number]

export const QUARTERS = [1, 2, 3, 4] as const
export type Quarter = (typeof QUARTERS)[number]

export const TAX_KINDS = ['singleTax', 'levy', 'esv'] as const
export type TaxKind = (typeof TAX_KINDS)[number]

export interface PaymentInput {
  date: string
  currency: Currency
  amount: number
  /** null means the NBU rate could not be obtained; always null for UAH. */
  rate: number | null
  note: string
}

export interface Payment extends PaymentInput {
  id: string
}

export interface YearSettings {
  year: number
  incomeLimit: number
  esvMonthly: number
}

export interface Opening {
  year: number
  throughQuarter: 1 | 2 | 3
  income: number
  singleTax: number
  levy: number
}

export interface Figures {
  incomeLimit: number
  ytdIncome: number
  ytdSingleTax: number
  ytdLevy: number
  income: number
  singleTax: number
  levy: number
}

export interface Declaration extends Figures {
  id: string
  year: number
  quarter: Quarter
  declaredAt: string
  /** null while the quarter is locked by this declaration. */
  unlockedAt: string | null
}

export interface EsvAmount {
  year: number
  quarter: Quarter
  amount: number
}

export interface TaxPayment {
  id: string
  year: number
  quarter: Quarter
  kind: TaxKind
  amount: number
  date: string
}

export interface AppData {
  payments: Payment[]
  yearSettings: YearSettings[]
  openings: Opening[]
  declarations: Declaration[]
  esvAmounts: EsvAmount[]
  taxPayments: TaxPayment[]
}

export const emptyData = (): AppData => ({
  payments: [],
  yearSettings: [],
  openings: [],
  declarations: [],
  esvAmounts: [],
  taxPayments: [],
})
