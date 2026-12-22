import { addDays } from './dates'
import type { Deadline } from './deadlines'

export interface IcsText {
  calendarName: string
  title: (deadline: Deadline) => string
  description: (deadline: Deadline) => string
}

const LINE_BYTES = 75
/** 09:00 three days before an all-day event. */
const REMINDER = '-PT63H'

const escapeText = (text: string) => text.replace(/[\\;,]/g, '\\$&').replaceAll('\n', '\\n')
const compact = (iso: string) => iso.replaceAll('-', '')

function fold(line: string): string {
  const encoder = new TextEncoder()
  let result = ''
  let used = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    if (used + size > LINE_BYTES) {
      result += '\r\n '
      used = 1
    }
    result += char
    used += size
  }
  return result
}

export function buildIcs(deadlines: Deadline[], text: IcsText, now: Date): string {
  const stamp = `${now.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//helnet//FOP tax deadlines//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeText(text.calendarName)}`,
    ...deadlines.flatMap((deadline) => [
      'BEGIN:VEVENT',
      `UID:${deadline.year}-q${deadline.quarter}-${deadline.kind}@helnet`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(deadline.date)}`,
      `DTEND;VALUE=DATE:${compact(addDays(deadline.date, 1))}`,
      `SUMMARY:${escapeText(text.title(deadline))}`,
      `DESCRIPTION:${escapeText(text.description(deadline))}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(text.title(deadline))}`,
      `TRIGGER:${REMINDER}`,
      'END:VALARM',
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ]
  return lines.map((line) => `${fold(line)}\r\n`).join('')
}
