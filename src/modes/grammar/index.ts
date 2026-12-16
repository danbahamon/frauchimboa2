import type { ComponentType } from 'react';
import type { MinigameProps } from '../../types/minigame';
import type { PracticeModeId, PracticePack } from '../../types/practicePack';
import { flattenQuestions } from '../../utils/packLoader';
import { BriefWerkstattGame } from './BriefWerkstattGame';
import { BuehnenProbeGame } from './BuehnenProbeGame';
import { GrammatikTurmGame } from './GrammatikTurmGame';
import { GrossJagdGame } from './GrossJagdGame';
import { PerfektZugGame } from './PerfektZugGame';
import { SatzMagnetGame } from './SatzMagnetGame';
import { TextDetektivGame } from './TextDetektivGame';

export {
  GrammatikTurmGame,
  PerfektZugGame,
  SatzMagnetGame,
  GrossJagdGame,
  TextDetektivGame,
  BriefWerkstattGame,
  BuehnenProbeGame,
};

export type GrammarMinigameId =
  | 'grammatik-turm'
  | 'perfekt-zug'
  | 'satz-magnet'
  | 'gross-jagd'
  | 'text-detektiv'
  | 'brief-werkstatt'
  | 'buehnen-probe';

export interface GrammarMinigameEntry {
  id: GrammarMinigameId;
  modeId: PracticeModeId;
  title: string;
  subtitle: string;
  description: string;
  accent: string;
  badgeText: string;
  component: ComponentType<MinigameProps>;
  isAvailable: (pack: PracticePack) => boolean;
}

function hasInteractiveType(pack: PracticePack, type: string): boolean {
  return flattenQuestions(pack).some((item) => item.question.interactive.type === type);
}

export const GRAMMAR_MINIGAMES: GrammarMinigameEntry[] = [
  {
    id: 'grammatik-turm',
    modeId: 'fill-blank-sprint',
    title: 'Grammatik-Turm',
    subtitle: 'Monster-Kampf & 2× Crit',
    description:
      'Besiege Turm-Wächter mit Verben, Modalverben, Präpositionen & Fällen — Tippen gibt 2× Crit!',
    accent: 'bg-amber-50 border-amber-200 text-amber-900',
    badgeText: 'Monster-Kampf',
    component: GrammatikTurmGame,
    isAvailable: (pack) => hasInteractiveType(pack, 'fill_blank'),
  },
  {
    id: 'perfekt-zug',
    modeId: 'fill-blank-sprint',
    title: 'Perfekt-Zug',
    subtitle: 'Satzklammer-Lokomotive',
    description:
      'Setze haben/sein auf Position 2 und das Partizip II als Waggon ans Satzende!',
    accent: 'bg-amber-50 border-amber-200 text-amber-900',
    badgeText: 'Perfekt',
    component: PerfektZugGame,
    isAvailable: (pack) =>
      flattenQuestions(pack).some(({ question: q }) => {
        if (q.interactive.type !== 'fill_blank') return false;
        return (
          Boolean(q.interactive.secondaryBlank) ||
          q.generatorId.toLowerCase().includes('perfekt') ||
          q.tags.skills.some((s) => s.toLowerCase().includes('perfekt'))
        );
      }),
  },
  {
    id: 'satz-magnet',
    modeId: 'sentence-builder',
    title: 'Satz-Magnet',
    subtitle: 'Nebensätze & Wortstellung',
    description:
      'Baue Sätze aus Wortkacheln — der Verb-Magnet zieht das Verb bei weil, dass & wenn ans Ende!',
    accent: 'bg-violet-50 border-violet-200 text-violet-900',
    badgeText: 'Satzbau',
    component: SatzMagnetGame,
    isAvailable: (pack) =>
      hasInteractiveType(pack, 'sentence_combine') ||
      hasInteractiveType(pack, 'sentence_rewrite'),
  },
  {
    id: 'gross-jagd',
    modeId: 'tap-capitalize',
    title: 'Groß-Jagd',
    subtitle: 'Tap-to-Pop Großschreibung',
    description:
      'Tippe alle Nomen und Satzanfänge an, um ihre Anfangsbuchstaben groß aufpoppen zu lassen!',
    accent: 'bg-amber-50 border-amber-200 text-amber-900',
    badgeText: 'Rechtschreibung',
    component: GrossJagdGame,
    isAvailable: (pack) => hasInteractiveType(pack, 'capitalization'),
  },
  {
    id: 'text-detektiv',
    modeId: 'reading-lab',
    title: 'Text-Detektiv',
    subtitle: 'Beweise markieren & stempeln',
    description:
      'Markiere Textbeweise in Neon-Gelb und stemple jede Aussage als RICHTIG oder FALSCH!',
    accent: 'bg-sky-50 border-sky-200 text-sky-900',
    badgeText: 'Leseverstehen',
    component: TextDetektivGame,
    isAvailable: (pack) => hasInteractiveType(pack, 'reading_tf'),
  },
  {
    id: 'brief-werkstatt',
    modeId: 'writing-studio',
    title: 'Brief-Werkstatt',
    subtitle: 'Quest-Studio & Vokabel-Booster',
    description:
      'Schreibe deinen Text mit Wortzähler, Leitpunkte-Quests, Vokabel-Booster & Selbst-Check.',
    accent: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    badgeText: 'Schreiben',
    component: BriefWerkstattGame,
    isAvailable: (pack) => hasInteractiveType(pack, 'writing_prompt'),
  },
  {
    id: 'buehnen-probe',
    modeId: 'oral-studio',
    title: 'Bühnen-Probe',
    subtitle: 'Vortragskarten, Timer & Audio',
    description:
      'Übe deinen Kurzvortrag mit Stichwortkarten, Countdown-Timer und lokaler Sprachaufnahme.',
    accent: 'bg-rose-50 border-rose-200 text-rose-900',
    badgeText: 'Sprechen',
    component: BuehnenProbeGame,
    isAvailable: (pack) => hasInteractiveType(pack, 'oral_presentation'),
  },
];

export const GRAMMAR_MINIGAME_MAP: Record<GrammarMinigameId, GrammarMinigameEntry> =
  GRAMMAR_MINIGAMES.reduce(
    (acc, entry) => {
      acc[entry.id] = entry;
      return acc;
    },
    {} as Record<GrammarMinigameId, GrammarMinigameEntry>
  );
