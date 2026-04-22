/**
 * Mirrors web ViewInterviewSessionReports.jsx formatting for grouped session reports.
 */

import { normalizeSectionTypeKey } from './assessmentStructure';

export type ReportOption = { id?: string | number; value?: string | number; label?: string; text?: string };

export type ReportAttempt = {
  attemptNo?: number;
  answerText?: string | null;
  aiFeedback?: string | null;
  score?: number | null;
  questionSubtype?: string | null;
  isFinal?: boolean;
};

export type ReportSubmission = {
  questionId?: string | number;
  question?: string;
  sectionType?: string;
  sectionSortOrder?: number;
  options?: ReportOption[];
  correctOptionIds?: string[];
  attempts?: ReportAttempt[];
};

export function isMcqSubtype(st: string | undefined | null) {
  return st === 'mcq_single' || st === 'mcq_multiple' || st === 'MCQ_SINGLE';
}

export function optionLabelById(options: ReportOption[] | undefined, id: string | number) {
  const sid = String(id);
  const opts = Array.isArray(options) ? options : [];
  const o = opts.find((x) => String(x.id ?? x.value ?? '') === sid);
  return o?.label ?? o?.text ?? sid;
}

export function labelsForOptionIds(options: ReportOption[] | undefined, ids: string[] | undefined) {
  if (!ids || !ids.length) return '—';
  return ids.map((id) => optionLabelById(options, id)).join(', ');
}

export function parseMcqSelectedIds(answerText: string | null | undefined): string[] {
  if (answerText == null || answerText === '') return [];
  try {
    const j = JSON.parse(answerText);
    if (Array.isArray(j.selectedOptionIds)) return j.selectedOptionIds.map(String);
  } catch {
    /* not JSON */
  }
  return [];
}

export function formatAnswerDisplay(
  answerText: string | null | undefined,
  subtype: string | undefined | null,
  options?: ReportOption[],
) {
  if (answerText == null || answerText === '') return 'No answer provided';
  if (!isMcqSubtype(subtype)) return String(answerText);
  try {
    const j = JSON.parse(answerText);
    if (j.skipped) return 'Skipped (no answer submitted)';
  } catch {
    /* not JSON */
  }
  return labelsForOptionIds(options, parseMcqSelectedIds(answerText));
}

export type ScorePresentation = {
  label: string;
  shortLabel: string;
  barFraction: number;
  pointsEarned: number;
  pointsMax: number;
};

export function scorePresentation(subtype: string | undefined | null, score: number | null | undefined) {
  const n = typeof score === 'number' ? score : parseFloat(String(score));
  if (Number.isNaN(n)) return null;
  const st = subtype || 'speaking_audio';
  if (isMcqSubtype(st)) {
    const earned = n >= 1 ? 1 : 0;
    return {
      label: `${earned} / 1`,
      shortLabel: '1 pt (auto)',
      barFraction: earned,
      pointsEarned: earned,
      pointsMax: 1,
    } satisfies ScorePresentation;
  }
  const clamped = Math.min(5, Math.max(0, n));
  return {
    label: `${clamped} / 5`,
    shortLabel: 'Expert score (0–5)',
    barFraction: clamped / 5,
    pointsEarned: clamped,
    pointsMax: 5,
  } satisfies ScorePresentation;
}

export function sessionHasSectionedSections(submissions: ReportSubmission[]) {
  return submissions.some((s) =>
    ['listening', 'reading', 'speaking'].includes(normalizeSectionTypeKey(s.sectionType)),
  );
}

export type SectionIconKind = 'listening' | 'reading' | 'speaking' | 'clipboard' | 'video';

export function sectionMeta(
  sectionType: string | undefined,
  opts?: { sessionHasSectioned?: boolean },
): { title: string; subtitle: string; iconKind: SectionIconKind } {
  const st = normalizeSectionTypeKey(sectionType);
  switch (st) {
    case 'listening':
      return { title: 'Listening', subtitle: 'Audio passage & questions', iconKind: 'listening' };
    case 'reading':
      return { title: 'Reading', subtitle: 'Passage comprehension', iconKind: 'reading' };
    case 'speaking':
      return { title: 'Speaking', subtitle: 'Audio responses · expert evaluation', iconKind: 'speaking' };
    case 'classic':
      if (opts?.sessionHasSectioned) {
        return {
          title: 'Other questions',
          subtitle: 'Items grouped without a listening/reading/speaking section tag',
          iconKind: 'clipboard',
        };
      }
      return { title: 'Classic interview', subtitle: 'Video preview + recorded answers', iconKind: 'clipboard' };
    default:
      return {
        title: 'Questions',
        subtitle: 'Assessment responses',
        iconKind: 'clipboard',
      };
  }
}

export function getLastAttempt(attempts: ReportAttempt[] | undefined): ReportAttempt | null {
  if (!attempts?.length) return null;
  return attempts.find((a) => a.isFinal) ?? attempts[attempts.length - 1] ?? null;
}

export function groupSubmissionsBySection(submissions: ReportSubmission[]) {
  const order = ['listening', 'reading', 'speaking', 'classic'];
  const map = new Map<string, ReportSubmission[]>();
  for (const s of submissions) {
    const key = normalizeSectionTypeKey(s.sectionType);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(s);
  }
  const out: { sectionType: string; items: ReportSubmission[] }[] = [];
  for (const k of order) {
    if (map.has(k)) out.push({ sectionType: k, items: map.get(k)! });
  }
  for (const [k, items] of map) {
    if (!order.includes(k)) out.push({ sectionType: k, items });
  }
  return out;
}

export function computeTotals(submissions: ReportSubmission[]) {
  let mcqEarned = 0;
  let mcqMax = 0;
  let aiEarned = 0;
  let aiMax = 0;

  const consider = (subtype: string | undefined | null, score: number | null | undefined) => {
    const sp = scorePresentation(subtype, score);
    if (!sp) return;
    if (isMcqSubtype(subtype)) {
      mcqEarned += sp.pointsEarned;
      mcqMax += sp.pointsMax;
    } else {
      aiEarned += sp.pointsEarned;
      aiMax += sp.pointsMax;
    }
  };

  for (const sub of submissions) {
    const attempts = sub.attempts || [];
    const last = getLastAttempt(attempts);
    if (!last || typeof last.score !== 'number') continue;
    const subtype =
      last.questionSubtype ?? sub.attempts?.[0]?.questionSubtype ?? 'speaking_audio';
    consider(subtype, last.score);
  }

  return {
    mcqEarned,
    mcqMax,
    aiEarned,
    aiMax,
    combinedEarned: mcqEarned + aiEarned,
    combinedMax: mcqMax + aiMax,
  };
}
