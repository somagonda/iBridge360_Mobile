/**
 * Normalize API / DB values so sectioned question sets never route as classic by accident.
 */
export function parseAssessmentStructure(raw: unknown): 'classic' | 'sectioned' {
  if (raw === true || raw === 1) return 'sectioned';
  const s = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/-/g, '_');
  if (s === 'sectioned') return 'sectioned';
  return 'classic';
}

export function normalizeSectionTypeKey(raw: unknown): string {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase();
  return s || 'classic';
}
