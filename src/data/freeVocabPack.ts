import type { UiLang } from '../i18n';
import type { PracticePack, PracticeVocabItem } from '../types/practicePack';
import {
  DEFAULT_GERMAN_VOCAB,
  VOCAB_CATEGORIES,
  VOCAB_CATEGORY_MAP,
  formatVocabGerman,
  type VocabCategoryId,
  type VocabWord,
} from './germanVocab';

export const FREE_VOCAB_PACK_ID = 'free-vocab-a2';

export function toPracticeVocabItem(word: VocabWord): PracticeVocabItem {
  const meta = VOCAB_CATEGORY_MAP[word.category];
  const rawPlural = word.plural?.trim();
  const plural = rawPlural && rawPlural !== '—' ? rawPlural : undefined;

  return {
    id: word.id,
    de: word.de,
    deFull: formatVocabGerman(word),
    es: word.es,
    article: word.article,
    plural,
    category: word.category,
    categoryLabelDe: meta?.labelDe ?? word.category,
    categoryLabelEs: meta?.labelEs ?? word.category,
    kind: word.kind,
    inTest: false,
    questionIds: [],
  };
}

export const ALL_FREE_A2_VOCAB: PracticeVocabItem[] =
  DEFAULT_GERMAN_VOCAB.map(toPracticeVocabItem);

export const FREE_VOCAB_CATEGORY_COUNTS: Record<Exclude<VocabCategoryId, 'all'>, number> =
  VOCAB_CATEGORIES.reduce(
    (acc, cat) => {
      acc[cat.id] = ALL_FREE_A2_VOCAB.filter((w) => w.category === cat.id).length;
      return acc;
    },
    {} as Record<Exclude<VocabCategoryId, 'all'>, number>
  );

export function isFreeVocabPack(pack: PracticePack | null | undefined): boolean {
  return pack?.id === FREE_VOCAB_PACK_ID;
}

/** Fill a topic up to the full A2 list when a pack only stored a few of its words. */
export function mergeTopicVocabulary(
  vocabulary: PracticeVocabItem[],
  category: string
): PracticeVocabItem[] {
  const extras = ALL_FREE_A2_VOCAB.filter((word) => word.category === category);
  if (extras.length === 0) return vocabulary;
  const seenIds = new Set(vocabulary.map((word) => word.id));
  const seenDe = new Set(vocabulary.map((word) => word.de.trim().toLocaleLowerCase('de-DE')));
  const merged = [...vocabulary];
  let added = false;
  for (const word of extras) {
    const key = word.de.trim().toLocaleLowerCase('de-DE');
    if (seenIds.has(word.id) || seenDe.has(key)) continue;
    merged.push(word);
    seenIds.add(word.id);
    seenDe.add(key);
    added = true;
  }
  return added ? merged : vocabulary;
}

/** Keep only questions that belong entirely to the active word list. */
export function focusPackOnVocabulary(
  pack: PracticePack,
  vocabulary: PracticeVocabItem[]
): PracticePack {
  if (vocabulary === pack.vocabulary) return pack;
  const ids = new Set(vocabulary.map((word) => word.id));
  const categories = new Set(vocabulary.map((word) => word.category));
  const sections = pack.sections
    .map((section) => ({
      ...section,
      questions: section.questions.filter((question) => {
        const vocabIds = question.tags.vocabIds ?? [];
        if (vocabIds.length > 0) return vocabIds.every((id) => ids.has(id));
        const cats = question.tags.vocabCategories ?? [];
        return cats.length > 0 && cats.every((cat) => categories.has(cat));
      }),
    }))
    .filter((section) => section.questions.length > 0);

  return {
    ...pack,
    vocabulary,
    sections,
    questionCount: sections.reduce((sum, section) => sum + section.questions.length, 0),
  };
}

export function buildFreeVocabPack(
  category: VocabCategoryId = 'all',
  lang: UiLang = 'es'
): PracticePack {
  const vocabulary =
    category === 'all'
      ? ALL_FREE_A2_VOCAB
      : ALL_FREE_A2_VOCAB.filter((w) => w.category === category);

  const selectedMeta = category === 'all' ? null : VOCAB_CATEGORY_MAP[category];

  const title =
    lang === 'de' ? 'Freies Vokabeltraining A2' : 'Vocabulario Libre A2';

  const subtitle = selectedMeta
    ? lang === 'de'
      ? `Thema: ${selectedMeta.labelDe} (${selectedMeta.labelEs})`
      : `Tema: ${selectedMeta.labelEs} (${selectedMeta.labelDe})`
    : lang === 'de'
      ? `Alle ${VOCAB_CATEGORIES.length} offiziellen A2-Themen`
      : `Los ${VOCAB_CATEGORIES.length} temas oficiales A2`;

  const vocabCategories = (selectedMeta ? [selectedMeta] : VOCAB_CATEGORIES).map((c) => ({
    id: c.id,
    labelDe: c.labelDe,
    labelEs: c.labelEs,
    wordCount: FREE_VOCAB_CATEGORY_COUNTS[c.id] ?? 0,
  }));

  return {
    format: 'mfc-practice-pack/1',
    id: FREE_VOCAB_PACK_ID,
    slug: FREE_VOCAB_PACK_ID,
    exportedAt: '2026-01-01T00:00:00.000Z',
    subject: 'deutsch',
    grade: 7,
    title,
    subtitle,
    school: 'A2 Wortschatz',
    className: 'A2',
    date: 'A2',
    customTags: ['free-vocab', 'a2', category],
    totalPoints: 0,
    questionCount: 0,
    estimatedMinutes: 10,
    tagIndex: {
      skills: [],
      topics: [],
      vocabCategories,
      supportedModes: [
        'flashcards',
        'article-swipe',
        'matching-board',
        'cloze-builder',
        'odd-one-out',
      ],
    },
    vocabulary,
    sections: [],
  };
}
