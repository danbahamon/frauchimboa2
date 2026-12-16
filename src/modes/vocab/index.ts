import type { ComponentType } from 'react';
import type { MinigameProps } from '../../types/minigame';
import type { PracticeModeId, PracticePack } from '../../types/practicePack';
import { flattenQuestions } from '../../utils/packLoader';
import { ArtikelFallGame } from './ArtikelFallGame';
import { FlashcardsGame } from './FlashcardsGame';
import { ZuendschnurGame } from './ZuendschnurGame';
import { LueckenKanoneGame } from './LueckenKanoneGame';
import { PaarBlitzGame } from './PaarBlitzGame';
import { PluralSchmiedeGame } from './PluralSchmiedeGame';
import { WortImpostorGame } from './WortImpostorGame';
import { WortleGame } from './WortleGame';
import { WortRunnerGame } from './WortRunnerGame';

export {
  ArtikelFallGame,
  PluralSchmiedeGame,
  WortRunnerGame,
  WortleGame,
  PaarBlitzGame,
  LueckenKanoneGame,
  WortImpostorGame,
  FlashcardsGame,
  ZuendschnurGame,
};

export type VocabMinigameId =
  | 'artikel-fall'
  | 'plural-schmiede'
  | 'wort-runner'
  | 'wortle'
  | 'paar-blitz'
  | 'luecken-kanone'
  | 'wort-impostor'
  | 'flashcards'
  | 'zuendschnur';

export interface VocabMinigameEntry {
  id: VocabMinigameId;
  modeId: PracticeModeId;
  title: string;
  subtitle: string;
  description: string;
  accent: string;
  badgeText: string;
  component: ComponentType<MinigameProps>;
  isAvailable: (pack: PracticePack) => boolean;
}

function hasQuestionType(pack: PracticePack, type: string): boolean {
  return flattenQuestions(pack).some((item) => item.question.interactive.type === type);
}

export const VOCAB_MINIGAMES: VocabMinigameEntry[] = [
  {
    id: 'artikel-fall',
    modeId: 'article-swipe',
    title: 'Artikel-Fall',
    subtitle: 'der / die / das Arcade',
    description:
      'Fallende Nomen blitzschnell in die richtige der-, die- oder das-Spur steuern!',
    accent: 'bg-sky-50 border-sky-200 text-sky-900',
    badgeText: 'der · die · das',
    component: ArtikelFallGame,
    isAvailable: (pack) =>
      hasQuestionType(pack, 'article_plural') ||
      pack.vocabulary.some(
        (v) =>
          v.kind === 'noun' &&
          (v.article === 'der' ||
            v.article === 'die' ||
            v.article === 'das' ||
            v.article === 'die (Pl.)' ||
            !v.article)
      ),
  },
  {
    id: 'plural-schmiede',
    modeId: 'article-swipe',
    title: 'Plural-Schmiede',
    subtitle: 'Fließband-Amboss',
    description:
      'Wähle den richtigen Schmiedehammer und bilde den passenden deutschen Plural!',
    accent: 'bg-amber-50 border-amber-200 text-amber-900',
    badgeText: 'Plural',
    component: PluralSchmiedeGame,
    isAvailable: (pack) =>
      flattenQuestions(pack).some(
        (f) =>
          f.question.interactive.type === 'article_plural' &&
          Boolean(f.question.interactive.plural)
      ) ||
      pack.vocabulary.some(
        (v) => v.kind === 'noun' && Boolean(v.plural && v.plural.trim() !== '')
      ),
  },
  {
    id: 'wort-runner',
    modeId: 'flashcards',
    title: 'Wort-Runner',
    subtitle: '3-Spuren-Sprint',
    description:
      'Rase mit deinem WortMon durch 3 Spuren und durchbrich das richtige Übersetzungs-Tor!',
    accent: 'bg-sky-50 border-sky-200 text-sky-900',
    badgeText: 'ES ↔ DE',
    component: WortRunnerGame,
    isAvailable: (pack) =>
      hasQuestionType(pack, 'translation') || pack.vocabulary.length >= 3,
  },
  {
    id: 'wortle',
    modeId: 'flashcards',
    title: 'Wortle',
    subtitle: 'Deutsches Wort-Rätsel',
    description:
      'Errate deutsche Vokabeln mit spanischem Hinweis, Umlauten und Farb-Feedback!',
    accent: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    badgeText: '4–12 Buchstaben',
    component: WortleGame,
    isAvailable: (pack) =>
      pack.vocabulary.some((v) => {
        const core = v.de
          .replace(/^(der|die|das)\s+/i, '')
          .replace(/\([^)]*\)/g, '')
          .trim()
          .toLocaleLowerCase('de-DE');
        return core.length >= 4 && core.length <= 12 && /^[a-zäöüß]+$/.test(core);
      }),
  },
  {
    id: 'paar-blitz',
    modeId: 'matching-board',
    title: 'Paar-Blitz',
    subtitle: 'Speed-Matching + Fever',
    description:
      'Räume Deutsch-Spanisch-Karten im Rekordtempo ab und zünde den ×5 Fever-Multiplikator!',
    accent: 'bg-amber-50 border-amber-200 text-amber-900',
    badgeText: '×5 Fever',
    component: PaarBlitzGame,
    isAvailable: (pack) =>
      hasQuestionType(pack, 'matching') || pack.vocabulary.length >= 2,
  },
  {
    id: 'luecken-kanone',
    modeId: 'cloze-builder',
    title: 'Lücken-Kanone',
    subtitle: 'Wortblasen-Shooter',
    description:
      'Schieße schwebende Wortblasen in die passende Satzlücke und höre den Satz laut!',
    accent: 'bg-sky-50 border-sky-200 text-sky-900',
    badgeText: 'Lückentext',
    component: LueckenKanoneGame,
    isAvailable: (pack) =>
      hasQuestionType(pack, 'cloze') ||
      flattenQuestions(pack).some(
        (f) =>
          f.question.interactive.type === 'fill_blank' &&
          f.question.interactive.distractors.length > 0
      ) ||
      pack.vocabulary.length >= 4,
  },
  {
    id: 'wort-impostor',
    modeId: 'odd-one-out',
    title: 'Wort-Impostor',
    subtitle: 'Kuckucksei & 4×4 Connections',
    description:
      'Enttarne das unpassende Wort im Lineup — plus Bonus-Modus 4×4 Connections!',
    accent: 'bg-rose-50 border-rose-200 text-rose-900',
    badgeText: 'Kategorien',
    component: WortImpostorGame,
    isAvailable: (pack) => {
      if (hasQuestionType(pack, 'odd_one_out')) return true;
      const cats = new Map<string, number>();
      for (const v of pack.vocabulary) {
        cats.set(v.category, (cats.get(v.category) ?? 0) + 1);
      }
      return Array.from(cats.values()).filter((n) => n >= 3).length >= 2;
    },
  },
  {
    id: 'zuendschnur',
    modeId: 'flashcards',
    title: 'Zündschnur',
    subtitle: 'Wort vor dem Knall',
    description:
      'Schreib das deutsche Wort, bevor die Zündschnur abbrennt. Verpatzte Wörter kommen kürzer zurück.',
    accent: 'bg-orange-50 border-orange-200 text-orange-950',
    badgeText: 'Schreiben',
    component: ZuendschnurGame,
    isAvailable: (pack) => pack.vocabulary.some((v) => v.de.trim().length > 0 && v.es.trim().length > 0),
  },
  {
    id: 'flashcards',
    modeId: 'flashcards',
    title: 'Karteikarten + Audio',
    subtitle: '3D-Leitner-Boxen',
    description:
      'Lerne Vokabeln mit 3D-Flip, deutscher Aussprache, Leitner-Boxen & Im-Test-Filter.',
    accent: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    badgeText: 'Leitner 1–4',
    component: FlashcardsGame,
    isAvailable: (pack) => pack.vocabulary.length > 0,
  },
];

export const VOCAB_MINIGAME_MAP: Record<VocabMinigameId, VocabMinigameEntry> =
  VOCAB_MINIGAMES.reduce(
    (acc, entry) => {
      acc[entry.id] = entry;
      return acc;
    },
    {} as Record<VocabMinigameId, VocabMinigameEntry>
  );
