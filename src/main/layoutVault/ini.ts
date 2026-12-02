import type { IniSection } from '../../shared/layoutVault'

const SENSITIVE_KEY = /(pass(word)?|secret|token|api[_.-]?key|username|email)/i

function absorbLine(sections: IniSection[], current: IniSection, raw: string): IniSection {
  const line = raw.trim()
  if (!line || line.startsWith(';') || line.startsWith('#')) return current
  const section = /^\[([^\]]+)\]$/.exec(line)
  if (section) {
    if (current.entries.length > 0 || current.name !== 'General') sections.push(current)
    return { name: section[1], entries: [] }
  }
  const split = line.indexOf('=')
  if (split < 1) return current
  const key = line.slice(0, split).trim()
  const value = line.slice(split + 1).trim()
  current.entries.push(SENSITIVE_KEY.test(key)
    ? { key, value: value ? '<redacted in preview>' : '', redacted: true }
    : { key, value })
  return current
}

export function parseIni(text: string): IniSection[] {
  const sections: IniSection[] = []
  let current: IniSection = { name: 'General', entries: [] }
  for (const raw of text.split(/\r?\n/)) current = absorbLine(sections, current, raw)
  if (current.entries.length > 0 || sections.length === 0) sections.push(current)
  return sections
}

export function hasSensitiveValues(sections: IniSection[]): boolean {
  return sections.some((section) => section.entries.some((entry) => entry.redacted && entry.value))
}
