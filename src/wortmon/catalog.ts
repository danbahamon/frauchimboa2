import type { ActiveBuddyInfo, WortMonElement } from '../types/minigame';

export type WortMonUnlockRule =
  | { kind: 'egg'; element: WortMonElement; threshold: number }
  | { kind: 'skill_mastery'; skillId: string; minPct: number; minAttempts?: number }
  | { kind: 'skill_any_mastery'; skillIds: string[]; minPct: number; minAttempts?: number }
  | { kind: 'overall_vocab_mastery'; minPct: number }
  | { kind: 'grammar_avg_mastery'; minPct: number }
  | { kind: 'vocab_minigames_count'; minCount: number; minScorePct: number }
  | { kind: 'combo_streak'; minCombo: number }
  | { kind: 'studio_complete'; modes: string[] }
  | { kind: 'exam_score'; minScorePct: number };

export interface WortMonCreature {
  id: string;
  dexNumber: number;
  name: string;
  element: WortMonElement;
  lineId: string;
  stage: 1 | 2 | 3;
  imagePath: string;
  concept: string;
  descriptionDe: string;
  unlockRuleText: string;
  evolvesFromId?: string;
  evolvesToId?: string;
  guardedSkills: string[];
  rule: WortMonUnlockRule;
}

export interface WortMonEgg {
  id: string;
  element: WortMonElement;
  name: string;
  subtitleDe: string;
  imagePath: string;
  thresholds: [number, number, number];
  hatchCreatureIds: [string, string, string];
}

export interface WortMonBadge {
  id: 'badge-exam' | 'badge-vocab' | 'badge-grammar' | 'badge-streak';
  name: string;
  descriptionDe: string;
  imagePath: string;
  accentClass: string;
}

export interface ElementThemeMeta {
  element: WortMonElement;
  labelDe: string;
  shortLabel: string;
  elementTypeDe: string;
  badgeBg: string;
  badgeText: string;
  cardBg: string;
  cardBorder: string;
  ringClass: string;
  barBg: string;
  buttonBg: string;
  gradientBg: string;
}

export const ELEMENT_META: Record<WortMonElement, ElementThemeMeta> = {
  der: {
    element: 'der',
    labelDe: 'der · Wasser (Maskulin)',
    shortLabel: 'der',
    elementTypeDe: 'Wasser',
    badgeBg: 'bg-sky-100',
    badgeText: 'text-sky-700',
    cardBg: 'bg-gradient-to-b from-sky-50 to-blue-50/70',
    cardBorder: 'border-sky-200',
    ringClass: 'ring-sky-400',
    barBg: 'bg-sky-500',
    buttonBg: 'bg-sky-500 hover:bg-sky-600 border-sky-700',
    gradientBg: 'from-sky-500 to-blue-600',
  },
  die: {
    element: 'die',
    labelDe: 'die · Feuer (Feminin)',
    shortLabel: 'die',
    elementTypeDe: 'Feuer',
    badgeBg: 'bg-rose-100',
    badgeText: 'text-rose-700',
    cardBg: 'bg-gradient-to-b from-rose-50 to-red-50/70',
    cardBorder: 'border-rose-200',
    ringClass: 'ring-rose-400',
    barBg: 'bg-rose-500',
    buttonBg: 'bg-rose-500 hover:bg-rose-600 border-rose-700',
    gradientBg: 'from-rose-500 to-red-500',
  },
  das: {
    element: 'das',
    labelDe: 'das · Pflanze (Neutrum)',
    shortLabel: 'das',
    elementTypeDe: 'Pflanze',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-700',
    cardBg: 'bg-gradient-to-b from-emerald-50 to-green-50/70',
    cardBorder: 'border-emerald-200',
    ringClass: 'ring-emerald-400',
    barBg: 'bg-emerald-500',
    buttonBg: 'bg-emerald-500 hover:bg-emerald-600 border-emerald-700',
    gradientBg: 'from-emerald-500 to-green-600',
  },
  gram: {
    element: 'gram',
    labelDe: 'Grammatik · Elektro (Gold)',
    shortLabel: 'Grammatik',
    elementTypeDe: 'Elektro',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-800',
    cardBg: 'bg-gradient-to-b from-amber-50 to-yellow-50/70',
    cardBorder: 'border-amber-200',
    ringClass: 'ring-amber-400',
    barBg: 'bg-amber-500',
    buttonBg: 'bg-amber-500 hover:bg-amber-600 border-amber-700',
    gradientBg: 'from-amber-400 to-yellow-500',
  },
};

export const ELEMENT_ORDER: WortMonElement[] = ['der', 'die', 'das', 'gram'];

export const WORTMON_CREATURES: WortMonCreature[] = [
  // 1. der — Wasser / Blau (Maskulin)
  {
    id: 'der-a1',
    dexNumber: 1,
    name: 'Blubbi',
    element: 'der',
    lineId: 'der-a',
    stage: 1,
    imagePath: '/creatures/der-a1.png',
    concept: 'Baby sapphire water axolotl-otter with droplet ears',
    descriptionDe: 'Ein neugieriger kleiner Wasser-Otter, der jeden maskulinen Artikel mit fröhlichem Blubbern feiert.',
    unlockRuleText: 'Blaues Ei #1 ausbrüten (10 richtige der-/Wortschatz-Antworten)',
    evolvesToId: 'der-a2',
    guardedSkills: ['vocab:article'],
    rule: { kind: 'egg', element: 'der', threshold: 10 },
  },
  {
    id: 'der-a2',
    dexNumber: 2,
    name: 'Stromix',
    element: 'der',
    lineId: 'der-a',
    stage: 2,
    imagePath: '/creatures/der-a2.png',
    concept: 'Sleek aqua wave-otter with water-crest fins',
    descriptionDe: 'Gleitet blitzschnell über Wellenkämme und sortiert der-Nomen im Schlaf.',
    unlockRuleText: '55 % Beherrschung in Artikel (vocab:article)',
    evolvesFromId: 'der-a1',
    evolvesToId: 'der-a3',
    guardedSkills: ['vocab:article'],
    rule: { kind: 'skill_mastery', skillId: 'vocab:article', minPct: 55, minAttempts: 18 },
  },
  {
    id: 'der-a3',
    dexNumber: 3,
    name: 'Aquaron',
    element: 'der',
    lineId: 'der-a',
    stage: 3,
    imagePath: '/creatures/der-a3.png',
    concept: 'Majestic royal-blue sea-guardian otter-dragon',
    descriptionDe: 'Der königliche Hüter der blauen Artikel-Meere. Kein maskulines Nomen entkommt seinem Blick.',
    unlockRuleText: '85 % Beherrschung in Artikel (vocab:article)',
    evolvesFromId: 'der-a2',
    guardedSkills: ['vocab:article'],
    rule: { kind: 'skill_mastery', skillId: 'vocab:article', minPct: 85, minAttempts: 36 },
  },
  {
    id: 'der-b1',
    dexNumber: 4,
    name: 'Platschi',
    element: 'der',
    lineId: 'der-b',
    stage: 1,
    imagePath: '/creatures/der-b1.png',
    concept: 'Chubby blue raindrop penguin chick with bubble scarf',
    descriptionDe: 'Watschelt fröhlich durch Vokabel-Pfützen und sammelt funkelnde Übersetzungen in seinem Blasenschal.',
    unlockRuleText: 'Blaues Ei #2 ausbrüten (25 richtige der-/Wortschatz-Antworten)',
    evolvesToId: 'der-b2',
    guardedSkills: ['vocab:translation'],
    rule: { kind: 'egg', element: 'der', threshold: 25 },
  },
  {
    id: 'der-b2',
    dexNumber: 5,
    name: 'Gletschix',
    element: 'der',
    lineId: 'der-b',
    stage: 2,
    imagePath: '/creatures/der-b2.png',
    concept: 'Cool frost-wave penguin with ice-crystal crest',
    descriptionDe: 'Bleibt selbst bei schweren Übersetzungen eiskalt und treffsicher.',
    unlockRuleText: '60 % Beherrschung in Übersetzung (vocab:translation)',
    evolvesFromId: 'der-b1',
    evolvesToId: 'der-b3',
    guardedSkills: ['vocab:translation'],
    rule: { kind: 'skill_mastery', skillId: 'vocab:translation', minPct: 60, minAttempts: 18 },
  },
  {
    id: 'der-b3',
    dexNumber: 6,
    name: 'Poseidonix',
    element: 'der',
    lineId: 'der-b',
    stage: 3,
    imagePath: '/creatures/der-b3.png',
    concept: 'Armored glacial emperor penguin with water aura',
    descriptionDe: 'Ein gepanzerter Kaiser-Pinguin, dessen kristallklare Aura jede Vokabel zwischen Deutsch und Spanisch verbindet.',
    unlockRuleText: '85 % Beherrschung in Übersetzung (vocab:translation)',
    evolvesFromId: 'der-b2',
    guardedSkills: ['vocab:translation'],
    rule: { kind: 'skill_mastery', skillId: 'vocab:translation', minPct: 85, minAttempts: 36 },
  },
  {
    id: 'der-c1',
    dexNumber: 7,
    name: 'Flossi',
    element: 'der',
    lineId: 'der-c',
    stage: 1,
    imagePath: '/creatures/der-c1.png',
    concept: 'Tiny glowing blue koi-shark pup with starry fins',
    descriptionDe: 'Schwimmt mit sternenklaren Flossen durch den gesamten Grundwortschatz.',
    unlockRuleText: 'Blaues Ei #3 ausbrüten (45 richtige der-/Wortschatz-Antworten)',
    evolvesToId: 'der-c2',
    guardedSkills: ['vocab:article', 'vocab:translation'],
    rule: { kind: 'egg', element: 'der', threshold: 45 },
  },
  {
    id: 'der-c2',
    dexNumber: 8,
    name: 'Tiefblau',
    element: 'der',
    lineId: 'der-c',
    stage: 2,
    imagePath: '/creatures/der-c2.png',
    concept: 'Swift cobalt reef-leviathan with glowing gills',
    descriptionDe: 'Taucht bis in die tiefsten Winkel deines Wortschatzes und bringt vergessene Wörter zurück ans Licht.',
    unlockRuleText: '65 % Gesamt-Wortschatzbeherrschung',
    evolvesFromId: 'der-c1',
    evolvesToId: 'der-c3',
    guardedSkills: ['vocab:article', 'vocab:translation', 'vocab:matching'],
    rule: { kind: 'overall_vocab_mastery', minPct: 65 },
  },
  {
    id: 'der-c3',
    dexNumber: 9,
    name: 'Ozeanor',
    element: 'der',
    lineId: 'der-c',
    stage: 3,
    imagePath: '/creatures/der-c3.png',
    concept: 'Legendary sapphire tidal serpent with pearl crown',
    descriptionDe: 'Die legendäre Saphir-Seeschlange mit Perlenkrone — ein Zeichen wahrer Wortschatz-Meisterschaft.',
    unlockRuleText: '90 % Gesamt-Wortschatzbeherrschung',
    evolvesFromId: 'der-c2',
    guardedSkills: ['vocab:article', 'vocab:translation', 'vocab:matching'],
    rule: { kind: 'overall_vocab_mastery', minPct: 90 },
  },

  // 2. die — Feuer / Rot (Feminin)
  {
    id: 'die-a1',
    dexNumber: 10,
    name: 'Funki',
    element: 'die',
    lineId: 'die-a',
    stage: 1,
    imagePath: '/creatures/die-a1.png',
    concept: 'Cute crimson-rose ember fox with flame ears',
    descriptionDe: 'Seine kleinen Flammenohren knistern jedes Mal fröhlich, wenn ein Wortpaar richtig verbunden wird.',
    unlockRuleText: 'Rotes Ei #1 ausbrüten (10 richtige die-/Wortschatz-Antworten)',
    evolvesToId: 'die-a2',
    guardedSkills: ['vocab:matching'],
    rule: { kind: 'egg', element: 'die', threshold: 10 },
  },
  {
    id: 'die-a2',
    dexNumber: 11,
    name: 'Flammora',
    element: 'die',
    lineId: 'die-a',
    stage: 2,
    imagePath: '/creatures/die-a2.png',
    concept: 'Agile twin-tailed flame fox with glowing rose mane',
    descriptionDe: 'Flink wie ein Funke verknüpft sie blitzschnell zusammengehörende Begriffe.',
    unlockRuleText: '55 % Beherrschung in Wort-Zuordnung (vocab:matching)',
    evolvesFromId: 'die-a1',
    evolvesToId: 'die-a3',
    guardedSkills: ['vocab:matching'],
    rule: { kind: 'skill_mastery', skillId: 'vocab:matching', minPct: 55, minAttempts: 18 },
  },
  {
    id: 'die-a3',
    dexNumber: 12,
    name: 'Pyronix',
    element: 'die',
    lineId: 'die-a',
    stage: 3,
    imagePath: '/creatures/die-a3.png',
    concept: 'Regal nine-flare phoenix-fox with golden embers',
    descriptionDe: 'Ein majestätischer Flammenfuchs mit neun Glut-Schweifen, der jedes Paar-Blitz-Brett in Rekordzeit klärt.',
    unlockRuleText: '85 % Beherrschung in Wort-Zuordnung (vocab:matching)',
    evolvesFromId: 'die-a2',
    guardedSkills: ['vocab:matching'],
    rule: { kind: 'skill_mastery', skillId: 'vocab:matching', minPct: 85, minAttempts: 36 },
  },
  {
    id: 'die-b1',
    dexNumber: 13,
    name: 'Glühi',
    element: 'die',
    lineId: 'die-b',
    stage: 1,
    imagePath: '/creatures/die-b1.png',
    concept: 'Round ruby fire-chick with spark crest',
    descriptionDe: 'Ein kugelrundes Feuer-Küken, das besonders gern Lückentexte mit dem passenden Wort füllt.',
    unlockRuleText: 'Rotes Ei #2 ausbrüten (25 richtige die-/Wortschatz-Antworten)',
    evolvesToId: 'die-b2',
    guardedSkills: ['vocab:context'],
    rule: { kind: 'egg', element: 'die', threshold: 25 },
  },
  {
    id: 'die-b2',
    dexNumber: 14,
    name: 'Sonnara',
    element: 'die',
    lineId: 'die-b',
    stage: 2,
    imagePath: '/creatures/die-b2.png',
    concept: 'Radiant rose-orange flame falcon with fiery wings',
    descriptionDe: 'Kreist über ganzen Sätzen und erspäht sofort, welches Wort in die Lücke gehört.',
    unlockRuleText: '60 % Beherrschung in Wortschatz im Kontext (vocab:context)',
    evolvesFromId: 'die-b1',
    evolvesToId: 'die-b3',
    guardedSkills: ['vocab:context'],
    rule: { kind: 'skill_mastery', skillId: 'vocab:context', minPct: 60, minAttempts: 18 },
  },
  {
    id: 'die-b3',
    dexNumber: 15,
    name: 'Solarix',
    element: 'die',
    lineId: 'die-b',
    stage: 3,
    imagePath: '/creatures/die-b3.png',
    concept: 'Mythic crimson solar phoenix with halo rings',
    descriptionDe: 'Ein mythischer Sonnenphönix, dessen Licht selbst die kniffligsten Kontext-Lücken erhellt.',
    unlockRuleText: '85 % Beherrschung in Wortschatz im Kontext (vocab:context)',
    evolvesFromId: 'die-b2',
    guardedSkills: ['vocab:context'],
    rule: { kind: 'skill_mastery', skillId: 'vocab:context', minPct: 85, minAttempts: 36 },
  },
  {
    id: 'die-c1',
    dexNumber: 16,
    name: 'Lavi',
    element: 'die',
    lineId: 'die-c',
    stage: 1,
    imagePath: '/creatures/die-c1.png',
    concept: 'Playful baby magma-kitten with glowing ember paws',
    descriptionDe: 'Hinterlässt kleine glühende Pfotenabdrücke in jedem Wortschatz-Minispiel.',
    unlockRuleText: 'Rotes Ei #3 ausbrüten (45 richtige die-/Wortschatz-Antworten)',
    evolvesToId: 'die-c2',
    guardedSkills: ['vocab:matching', 'vocab:context'],
    rule: { kind: 'egg', element: 'die', threshold: 45 },
  },
  {
    id: 'die-c2',
    dexNumber: 17,
    name: 'Vulkana',
    element: 'die',
    lineId: 'die-c',
    stage: 2,
    imagePath: '/creatures/die-c2.png',
    concept: 'Fierce ruby flame-lynx with molten collar',
    descriptionDe: 'Liebt Tempo und Präzision — wächst mit jeder starken Wortschatz-Runde.',
    unlockRuleText: '3 Wortschatz-Minispiele mit ≥ 75 % abschließen',
    evolvesFromId: 'die-c1',
    evolvesToId: 'die-c3',
    guardedSkills: ['vocab:matching', 'vocab:context'],
    rule: { kind: 'vocab_minigames_count', minCount: 3, minScorePct: 75 },
  },
  {
    id: 'die-c3',
    dexNumber: 18,
    name: 'Infernora',
    element: 'die',
    lineId: 'die-c',
    stage: 3,
    imagePath: '/creatures/die-c3.png',
    concept: 'Noble scarlet flame-lioness with crown of sparks',
    descriptionDe: 'Die edle Flammen-Löwin mit Funkenkrone — ein Vorbild für echte Arcade-Champions.',
    unlockRuleText: '5 Wortschatz-Minispiele mit ≥ 85 % abschließen',
    evolvesFromId: 'die-c2',
    guardedSkills: ['vocab:matching', 'vocab:context'],
    rule: { kind: 'vocab_minigames_count', minCount: 5, minScorePct: 85 },
  },

  // 3. das — Pflanze / Grün (Neutrum)
  {
    id: 'das-a1',
    dexNumber: 19,
    name: 'Sprossi',
    element: 'das',
    lineId: 'das-a',
    stage: 1,
    imagePath: '/creatures/das-a1.png',
    concept: 'Cute emerald leaf-turtle with two-leaf head sprout',
    descriptionDe: 'Aus einem kleinen Blatt werden zwei — genau wie aus Singular plötzlich Plural wird!',
    unlockRuleText: 'Grünes Ei #1 ausbrüten (10 richtige das-/Wortschatz-Antworten)',
    evolvesToId: 'das-a2',
    guardedSkills: ['vocab:plural'],
    rule: { kind: 'egg', element: 'das', threshold: 10 },
  },
  {
    id: 'das-a2',
    dexNumber: 20,
    name: 'Blattino',
    element: 'das',
    lineId: 'das-a',
    stage: 2,
    imagePath: '/creatures/das-a2.png',
    concept: 'Sturdy moss-shell tortoise with blooming vine back',
    descriptionDe: 'Trägt einen ganzen Garten voller Pluralformen auf seinem kräftigen Moospanzer.',
    unlockRuleText: '55 % Beherrschung in Pluralformen (vocab:plural)',
    evolvesFromId: 'das-a1',
    evolvesToId: 'das-a3',
    guardedSkills: ['vocab:plural'],
    rule: { kind: 'skill_mastery', skillId: 'vocab:plural', minPct: 55, minAttempts: 18 },
  },
  {
    id: 'das-a3',
    dexNumber: 21,
    name: 'Floragon',
    element: 'das',
    lineId: 'das-a',
    stage: 3,
    imagePath: '/creatures/das-a3.png',
    concept: 'Ancient emerald forest-turtle dragon with flower canopy',
    descriptionDe: 'Ein uralter Wald-Schildkrötendrache, unter dessen Blütenkrone alle Plural-Endungen blühen.',
    unlockRuleText: '85 % Beherrschung in Pluralformen (vocab:plural)',
    evolvesFromId: 'das-a2',
    guardedSkills: ['vocab:plural'],
    rule: { kind: 'skill_mastery', skillId: 'vocab:plural', minPct: 85, minAttempts: 36 },
  },
  {
    id: 'das-b1',
    dexNumber: 22,
    name: 'Knospa',
    element: 'das',
    lineId: 'das-b',
    stage: 1,
    imagePath: '/creatures/das-b1.png',
    concept: 'Tiny mint-green forest bunny with clover ears',
    descriptionDe: 'Hoppelt munter durch Wortfamilien und findet mit seinen Kleeblatt-Ohren jeden Ausreißer.',
    unlockRuleText: 'Grünes Ei #2 ausbrüten (25 richtige das-/Wortschatz-Antworten)',
    evolvesToId: 'das-b2',
    guardedSkills: ['vocab:categorization'],
    rule: { kind: 'egg', element: 'das', threshold: 25 },
  },
  {
    id: 'das-b2',
    dexNumber: 23,
    name: 'Kleevix',
    element: 'das',
    lineId: 'das-b',
    stage: 2,
    imagePath: '/creatures/das-b2.png',
    concept: 'Nimble meadow hare with swirling leaf cape',
    descriptionDe: 'Flitzt im Blätterumhang über Wiesen und ordnet Begriffe blitzschnell nach Themen.',
    unlockRuleText: '60 % Beherrschung in Wortfelder & Kategorien (vocab:categorization)',
    evolvesFromId: 'das-b1',
    evolvesToId: 'das-b3',
    guardedSkills: ['vocab:categorization'],
    rule: { kind: 'skill_mastery', skillId: 'vocab:categorization', minPct: 60, minAttempts: 18 },
  },
  {
    id: 'das-b3',
    dexNumber: 24,
    name: 'Sylvanor',
    element: 'das',
    lineId: 'das-b',
    stage: 3,
    imagePath: '/creatures/das-b3.png',
    concept: 'Ethereal jade woodland spirit-stag with glowing antlers',
    descriptionDe: 'Der edle Jade-Waldhirsch überblickt alle Wortfelder mit ruhiger Klarheit.',
    unlockRuleText: '85 % Beherrschung in Wortfelder & Kategorien (vocab:categorization)',
    evolvesFromId: 'das-b2',
    guardedSkills: ['vocab:categorization'],
    rule: { kind: 'skill_mastery', skillId: 'vocab:categorization', minPct: 85, minAttempts: 36 },
  },
  {
    id: 'das-c1',
    dexNumber: 25,
    name: 'Moosi',
    element: 'das',
    lineId: 'das-c',
    stage: 1,
    imagePath: '/creatures/das-c1.png',
    concept: 'Chubby lime-green acorn frog with glowing dewdrop',
    descriptionDe: 'Liebt lange Antwort-Serien — bei jedem Combo-Treffer hüpft sein Tautropfen vor Freude.',
    unlockRuleText: 'Grünes Ei #3 ausbrüten (45 richtige das-/Wortschatz-Antworten)',
    evolvesToId: 'das-c2',
    guardedSkills: ['vocab:plural', 'vocab:categorization'],
    rule: { kind: 'egg', element: 'das', threshold: 45 },
  },
  {
    id: 'das-c2',
    dexNumber: 26,
    name: 'Ranko',
    element: 'das',
    lineId: 'das-c',
    stage: 2,
    imagePath: '/creatures/das-c2.png',
    concept: 'Agile jungle vine-gecko with emerald crest',
    descriptionDe: 'Klettert von einer richtigen Antwort zur nächsten ohne jemals abzurutschen.',
    unlockRuleText: 'Eine 15er-Combo-Serie erreichen',
    evolvesFromId: 'das-c1',
    evolvesToId: 'das-c3',
    guardedSkills: ['vocab:plural', 'vocab:categorization'],
    rule: { kind: 'combo_streak', minCombo: 15 },
  },
  {
    id: 'das-c3',
    dexNumber: 27,
    name: 'Dschungelix',
    element: 'das',
    lineId: 'das-c',
    stage: 3,
    imagePath: '/creatures/das-c3.png',
    concept: 'Grand emerald bamboo-dragon with floating petals',
    descriptionDe: 'Ein erhabener Bambus-Drache, der nur Trainern mit eisernem Fokus und 30er-Combo erscheint.',
    unlockRuleText: 'Eine 30er-Combo-Serie erreichen',
    evolvesFromId: 'das-c2',
    guardedSkills: ['vocab:plural', 'vocab:categorization'],
    rule: { kind: 'combo_streak', minCombo: 30 },
  },

  // 4. Grammatik — Elektro / Gold
  {
    id: 'gram-a1',
    dexNumber: 28,
    name: 'Zappi',
    element: 'gram',
    lineId: 'gram-a',
    stage: 1,
    imagePath: '/creatures/gram-a1.png',
    concept: 'Cute golden spark-owl with lightning-bolt ear tufts',
    descriptionDe: 'Eine kluge kleine Blitz-Eule, deren Ohrbüschel bei jeder richtigen Verbform aufleuchten.',
    unlockRuleText: 'Goldenes Ei #1 ausbrüten (10 richtige Grammatik-Antworten)',
    evolvesToId: 'gram-a2',
    guardedSkills: ['grammar:praesens', 'grammar:modalverben'],
    rule: { kind: 'egg', element: 'gram', threshold: 10 },
  },
  {
    id: 'gram-a2',
    dexNumber: 29,
    name: 'Voltrix',
    element: 'gram',
    lineId: 'gram-a',
    stage: 2,
    imagePath: '/creatures/gram-a2.png',
    concept: 'Sleek amber storm-owl with glowing star wings',
    descriptionDe: 'Durchschaut Konjugationen, Präpositionen und Satzmuster mit elektrischer Präzision.',
    unlockRuleText: '55 % Durchschnitt in Grammatik-Skills',
    evolvesFromId: 'gram-a1',
    evolvesToId: 'gram-a3',
    guardedSkills: ['grammar:praesens', 'grammar:modalverben'],
    rule: { kind: 'grammar_avg_mastery', minPct: 55 },
  },
  {
    id: 'gram-a3',
    dexNumber: 30,
    name: 'Kronovolt',
    element: 'gram',
    lineId: 'gram-a',
    stage: 3,
    imagePath: '/creatures/gram-a3.png',
    concept: 'Majestic golden thunder-owl sage with floating runes',
    descriptionDe: 'Der weise Donner-Eulen-Meister kennt jede Regel der deutschen Grammatik auswendig.',
    unlockRuleText: '85 % Durchschnitt in Grammatik-Skills',
    evolvesFromId: 'gram-a2',
    guardedSkills: ['grammar:praesens', 'grammar:modalverben'],
    rule: { kind: 'grammar_avg_mastery', minPct: 85 },
  },
  {
    id: 'gram-b1',
    dexNumber: 31,
    name: 'Blinzi',
    element: 'gram',
    lineId: 'gram-b',
    stage: 1,
    imagePath: '/creatures/gram-b1.png',
    concept: 'Tiny cheerful yellow spark-squirrel with bolt tail',
    descriptionDe: 'Flitzt von Position 2 bis ans Satzende und hält die Satzklammer zusammen!',
    unlockRuleText: 'Goldenes Ei #2 ausbrüten (25 richtige Grammatik-Antworten)',
    evolvesToId: 'gram-b2',
    guardedSkills: ['grammar:perfekt', 'grammar:nebensaetze'],
    rule: { kind: 'egg', element: 'gram', threshold: 25 },
  },
  {
    id: 'gram-b2',
    dexNumber: 32,
    name: 'Blitzko',
    element: 'gram',
    lineId: 'gram-b',
    stage: 2,
    imagePath: '/creatures/gram-b2.png',
    concept: 'Fast golden-navy lightning cheetah cub',
    descriptionDe: 'Meistert Perfekt und Nebensätze in Lichtgeschwindigkeit.',
    unlockRuleText: '65 % in Perfekt oder Nebensätze (grammar:perfekt / grammar:nebensaetze)',
    evolvesFromId: 'gram-b1',
    evolvesToId: 'gram-b3',
    guardedSkills: ['grammar:perfekt', 'grammar:nebensaetze'],
    rule: {
      kind: 'skill_any_mastery',
      skillIds: ['grammar:perfekt', 'grammar:nebensaetze', 'de.grammar.perfekt', 'de.grammar.nebensaetze'],
      minPct: 65,
      minAttempts: 18,
    },
  },
  {
    id: 'gram-b3',
    dexNumber: 33,
    name: 'Tempestix',
    element: 'gram',
    lineId: 'gram-b',
    stage: 3,
    imagePath: '/creatures/gram-b3.png',
    concept: 'Legendary gilded thunder-griffin with lightning mane',
    descriptionDe: 'Ein vergoldeter Donner-Greif, der selbst komplexe weil- und Perfekt-Sätze mühelos beherrscht.',
    unlockRuleText: '85 % in Perfekt oder Nebensätze (grammar:perfekt / grammar:nebensaetze)',
    evolvesFromId: 'gram-b2',
    guardedSkills: ['grammar:perfekt', 'grammar:nebensaetze'],
    rule: {
      kind: 'skill_any_mastery',
      skillIds: ['grammar:perfekt', 'grammar:nebensaetze', 'de.grammar.perfekt', 'de.grammar.nebensaetze'],
      minPct: 85,
      minAttempts: 36,
    },
  },
  {
    id: 'gram-c1',
    dexNumber: 34,
    name: 'Klicki',
    element: 'gram',
    lineId: 'gram-c',
    stage: 1,
    imagePath: '/creatures/gram-c1.png',
    concept: 'Adorable golden clockwork-robot puppy with star antenna',
    descriptionDe: 'Ein kleiner Uhrwerk-Welpe, der begeistert bei Lese-, Schreib- und Sprechaufgaben mitfiebert.',
    unlockRuleText: 'Goldenes Ei #3 ausbrüten (45 richtige Grammatik-/Prüfungs-Antworten)',
    evolvesToId: 'gram-c2',
    guardedSkills: ['exam:reading', 'exam:writing'],
    rule: { kind: 'egg', element: 'gram', threshold: 45 },
  },
  {
    id: 'gram-c2',
    dexNumber: 35,
    name: 'Logix',
    element: 'gram',
    lineId: 'gram-c',
    stage: 2,
    imagePath: '/creatures/gram-c2.png',
    concept: 'Gleaming amber crystal-golem with glowing gears',
    descriptionDe: 'Aus reinem Bernsteinkristall geformt — stärkt dich beim Text-Detektiv, Brief und Vortrag.',
    unlockRuleText: 'Text-Detektiv, Brief-Werkstatt oder Bühnen-Probe abschließen',
    evolvesFromId: 'gram-c1',
    evolvesToId: 'gram-c3',
    guardedSkills: ['exam:reading', 'exam:writing'],
    rule: { kind: 'studio_complete', modes: ['reading-lab', 'writing-studio', 'oral-studio'] },
  },
  {
    id: 'gram-c3',
    dexNumber: 36,
    name: 'Meisterion',
    element: 'gram',
    lineId: 'gram-c',
    stage: 3,
    imagePath: '/creatures/gram-c3.png',
    concept: 'Radiant golden celestial dragon of mastery',
    descriptionDe: 'Der strahlende goldene Himmelsdrache der Prüfungsmeisterschaft. Nur wahre Champions erwecken ihn!',
    unlockRuleText: 'Mindestens 80 % in der Prüfungssimulation (Boss Battle) erreichen',
    evolvesFromId: 'gram-c2',
    guardedSkills: ['exam:reading', 'exam:writing'],
    rule: { kind: 'exam_score', minScorePct: 80 },
  },
];

export const WORTMON_EGGS: WortMonEgg[] = [
  {
    id: 'egg-der',
    element: 'der',
    name: 'Blaues Wort-Ei',
    subtitleDe: 'Wächst durch der-Nomen & Wortschatz',
    imagePath: '/creatures/egg-der.png',
    thresholds: [10, 25, 45],
    hatchCreatureIds: ['der-a1', 'der-b1', 'der-c1'],
  },
  {
    id: 'egg-die',
    element: 'die',
    name: 'Rotes Wort-Ei',
    subtitleDe: 'Wächst durch die-Nomen & Wortschatz',
    imagePath: '/creatures/egg-die.png',
    thresholds: [10, 25, 45],
    hatchCreatureIds: ['die-a1', 'die-b1', 'die-c1'],
  },
  {
    id: 'egg-das',
    element: 'das',
    name: 'Grünes Wort-Ei',
    subtitleDe: 'Wächst durch das-Nomen & Wortschatz',
    imagePath: '/creatures/egg-das.png',
    thresholds: [10, 25, 45],
    hatchCreatureIds: ['das-a1', 'das-b1', 'das-c1'],
  },
  {
    id: 'egg-gram',
    element: 'gram',
    name: 'Goldenes Grammatik-Ei',
    subtitleDe: 'Wächst durch Verben, Satzbau & Prüfung',
    imagePath: '/creatures/egg-gram.png',
    thresholds: [10, 25, 45],
    hatchCreatureIds: ['gram-a1', 'gram-b1', 'gram-c1'],
  },
];

export const WORTMON_BADGES: WortMonBadge[] = [
  {
    id: 'badge-exam',
    name: 'Prüfungs-Meister',
    descriptionDe: 'Erreiche mindestens 80 % in der Prüfungssimulation (Endboss).',
    imagePath: '/badges/badge-exam.png',
    accentClass: 'from-amber-100 to-rose-100 border-amber-300',
  },
  {
    id: 'badge-vocab',
    name: 'Wortschatz-Held',
    descriptionDe: 'Erreiche mindestens 85 % Beherrschung bei allen Test-Vokabeln.',
    imagePath: '/badges/badge-vocab.png',
    accentClass: 'from-sky-100 to-emerald-100 border-sky-300',
  },
  {
    id: 'badge-grammar',
    name: 'Grammatik-Ass',
    descriptionDe: 'Erreiche mindestens 85 % Durchschnitt bei allen Grammatik-Skills.',
    imagePath: '/badges/badge-grammar.png',
    accentClass: 'from-amber-100 to-yellow-100 border-amber-300',
  },
  {
    id: 'badge-streak',
    name: 'Fleiß-Orden',
    descriptionDe: 'Schließe mindestens 4 verschiedene Minispiele in diesem Paket ab.',
    imagePath: '/badges/badge-streak.png',
    accentClass: 'from-orange-100 to-rose-100 border-orange-300',
  },
];

const CREATURE_MAP = new Map<string, WortMonCreature>(
  WORTMON_CREATURES.map((c) => [c.id, c])
);

const BADGE_MAP = new Map<string, WortMonBadge>(
  WORTMON_BADGES.map((b) => [b.id, b])
);

export function getCreatureById(id: string | null | undefined): WortMonCreature | undefined {
  if (!id) return undefined;
  return CREATURE_MAP.get(id);
}

export function getCreaturesByElement(element: WortMonElement): WortMonCreature[] {
  return WORTMON_CREATURES.filter((c) => c.element === element);
}

export function getEvolutionLine(lineId: string): WortMonCreature[] {
  return WORTMON_CREATURES.filter((c) => c.lineId === lineId).sort(
    (a, b) => a.stage - b.stage
  );
}

export function getEggByElement(element: WortMonElement): WortMonEgg {
  return WORTMON_EGGS.find((e) => e.element === element) ?? WORTMON_EGGS[0];
}

export function getBadgeById(id: string): WortMonBadge | undefined {
  return BADGE_MAP.get(id);
}

export function toActiveBuddyInfo(creature: WortMonCreature): ActiveBuddyInfo {
  return {
    id: creature.id,
    name: creature.name,
    element: creature.element,
    stage: creature.stage,
    imagePath: creature.imagePath,
  };
}
