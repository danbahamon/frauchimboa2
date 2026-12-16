import type { PracticePack, PracticeQuestion } from '../types/practicePack';
import type { WortMonElement } from '../types/minigame';

export function normalizeText(input: string, caseSensitive = false): string {
  const cleaned = input
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[„“”"']/g, '')
    .replace(/[.!?]+$/g, '')
    .trim();
  return caseSensitive ? cleaned : cleaned.toLowerCase();
}

export function normalizeMath(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, '')
    .replace(/,/g, '.')
    .toLowerCase();
}

export function matchesAcceptedAnswer(
  userInput: string,
  accepted: string[],
  options?: { caseSensitive?: boolean; isMath?: boolean }
): boolean {
  const trimmed = userInput.trim();
  if (!trimmed) return false;
  const normFn = options?.isMath
    ? normalizeMath
    : (s: string) => normalizeText(s, options?.caseSensitive ?? false);

  const normalizedUser = normFn(trimmed);
  return accepted.some((ans) => normFn(ans) === normalizedUser);
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * A short topic is played in full. A long bank is a slice, with unseen items first
 * so the next round is not the same handful of words.
 */
export function takeRound<T>(
  items: T[],
  recentIds: ReadonlySet<string>,
  getId: (item: T) => string,
  roundSize: number,
  playAllUpTo = 20
): T[] {
  if (items.length === 0) return [];
  const target =
    items.length <= playAllUpTo ? items.length : Math.min(roundSize, items.length);
  const fresh = shuffleArray(items.filter((item) => !recentIds.has(getId(item))));
  const recycled = shuffleArray(items.filter((item) => recentIds.has(getId(item))));
  return [...fresh, ...recycled].slice(0, target);
}

/** Remember this round. Once the whole bank has been seen, keep only this round as recent. */
export function rememberRound(recentIds: Set<string>, ids: string[], bankSize: number) {
  if (bankSize <= 0 || ids.length === 0) return;
  const covered = new Set(recentIds);
  for (const id of ids) covered.add(id);
  if (covered.size >= bankSize) {
    recentIds.clear();
    for (const id of ids) recentIds.add(id);
    return;
  }
  for (const id of ids) recentIds.add(id);
}

export function inferQuestionElement(
  question: PracticeQuestion,
  pack: PracticePack
): WortMonElement {
  const payload = question.interactive;
  if (payload.type === 'article_plural') {
    if (payload.article === 'der') return 'der';
    if (payload.article === 'die' || payload.article === 'die (Pl.)') return 'die';
    if (payload.article === 'das') return 'das';
  }

  if (question.tags.vocabIds.length > 0) {
    const vocab = pack.vocabulary.find((v) => v.id === question.tags.vocabIds[0]);
    if (vocab?.article === 'der') return 'der';
    if (vocab?.article === 'die' || vocab?.article === 'die (Pl.)') return 'die';
    if (vocab?.article === 'das') return 'das';
  }

  const isGrammarOrExam = question.tags.skills.some(
    (s) => s.startsWith('grammar:') || s.startsWith('exam:') || s.startsWith('math:')
  );
  if (isGrammarOrExam) return 'gram';

  // Rotate evenly across elements for non-noun vocab questions
  const hash = question.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const elements: WortMonElement[] = ['der', 'die', 'das'];
  return elements[hash % elements.length];
}

export function roundPoints(value: number): number {
  return Math.round(value * 2) / 2;
}
