// Arabic text normalization for search matching.
// Handles: diacritics removal, alef variants, ى→ي, ة→ه, ؤ→و, ئ→ي,
// Arabic-Indic digits → Western, extra spaces, and case.

export function normalizeArabic(input: string): string {
  if (!input) return ''
  let s = input
  // Remove diacritics (tashkeel)
  s = s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
  // Normalize alef variants: أ إ آ → ا
  s = s.replace(/[\u0621\u0622\u0623\u0625]/g, '\u0627')
  // ى → ي
  s = s.replace(/\u0649/g, '\u064A')
  // ة → ه
  s = s.replace(/\u0629/g, '\u0647')
  // ؤ → و
  s = s.replace(/\u0624/g, '\u0648')
  // ئ → ي
  s = s.replace(/\u0626/g, '\u064A')
  // Arabic-Indic digits → Western
  s = s.replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
  // Extended Arabic-Indic digits (Persian) → Western
  s = s.replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06F0))
  // Remove tatweel
  s = s.replace(/\u0640/g, '')
  // Collapse extra spaces
  s = s.replace(/\s+/g, ' ').trim()
  // Lowercase
  return s.toLowerCase()
}
