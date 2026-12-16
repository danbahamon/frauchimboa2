import type { ActiveBuddyInfo, WortMonElement } from '../types/minigame';

export type WortMonUnlockRule =
  | { kind: 'random_egg'; element: WortMonElement }
  | { kind: 'line_xp'; lineId: string; requiredXp: number };

/**
 * 9 hatches per element × 4 elements = 36 WortMon lines.
 * At ~240 correct answers/hour (~60/hour per element), 560 answers per element
 * (~2,240 total) takes ~10 hours on average to hatch all 36 WortMons.
 */
export const EGG_HATCH_THRESHOLDS: readonly number[] = [
  10, 30, 60, 100, 155, 225, 315, 430, 560,
];

/**
 * Every correct answer injects 3 Evo XP total into the student's hatched roster
 * (+2 to Active Buddy if below Stage 3, +1 to another non-maxed hatched WortMon;
 * or +3 distributed to non-maxed hatched WortMons when Buddy is already Stage 3).
 *
 * At ~240 correct answers/hour = 720 Evo XP/hour:
 * - All 36 lines to Stage 2: 36 × 400 = 14,400 Evo XP ≈ 20 hours average
 * - All 36 lines to Stage 3: 36 × 800 = 28,800 Evo XP ≈ 40 hours average
 */
export const EVO_XP_STAGE_2 = 400;
export const EVO_XP_STAGE_3 = 800;

export interface WortMonCreature {
  id: string;
  dexNumber: number;
  lineDexNumber: number;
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

export interface WortMonLine {
  lineId: string;
  lineDexNumber: number;
  element: WortMonElement;
  stages: [WortMonCreature, WortMonCreature, WortMonCreature];
}

export interface WortMonEgg {
  id: string;
  element: WortMonElement;
  name: string;
  subtitleDe: string;
  imagePath: string;
  thresholds: readonly number[];
  hatchCreatureIds: string[];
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

interface LineBlueprint {
  lineId: string;
  element: WortMonElement;
  guardedSkills: string[];
  stages: [
    { name: string; concept: string; descriptionDe: string },
    { name: string; concept: string; descriptionDe: string },
    { name: string; concept: string; descriptionDe: string },
  ];
}

const EGG_LABEL_DE: Record<WortMonElement, string> = {
  der: 'Zufällig aus einem Blauen Wort-Ei (der) schlüpfen',
  die: 'Zufällig aus einem Roten Wort-Ei (die) schlüpfen',
  das: 'Zufällig aus einem Grünen Wort-Ei (das) schlüpfen',
  gram: 'Zufällig aus einem Goldenen Grammatik-Ei schlüpfen',
};

const LINE_BLUEPRINTS: LineBlueprint[] = [
  // =========================================================================
  // 1. der — Wasser / Blau (Maskulin) · 9 Linien (a–i)
  // =========================================================================
  {
    lineId: 'der-a',
    element: 'der',
    guardedSkills: ['vocab:article'],
    stages: [
      {
        name: 'Blubbi',
        concept: 'Baby sapphire water axolotl-otter with droplet ears',
        descriptionDe:
          'Ein neugieriger kleiner Wasser-Otter, der jeden maskulinen Artikel mit fröhlichem Blubbern feiert.',
      },
      {
        name: 'Stromix',
        concept: 'Sleek aqua wave-otter with water-crest fins',
        descriptionDe:
          'Gleitet blitzschnell über Wellenkämme und sortiert der-Nomen im Schlaf.',
      },
      {
        name: 'Aquaron',
        concept: 'Majestic royal-blue sea-guardian otter-dragon',
        descriptionDe:
          'Der königliche Hüter der blauen Artikel-Meere. Kein maskulines Nomen entkommt seinem Blick.',
      },
    ],
  },
  {
    lineId: 'der-b',
    element: 'der',
    guardedSkills: ['vocab:translation'],
    stages: [
      {
        name: 'Platschi',
        concept: 'Chubby blue raindrop penguin chick with bubble scarf',
        descriptionDe:
          'Watschelt fröhlich durch Vokabel-Pfützen und sammelt funkelnde Übersetzungen in seinem Blasenschal.',
      },
      {
        name: 'Gletschix',
        concept: 'Cool frost-wave penguin with ice-crystal crest',
        descriptionDe:
          'Bleibt selbst bei schweren Übersetzungen eiskalt und treffsicher.',
      },
      {
        name: 'Poseidonix',
        concept: 'Armored glacial emperor penguin with water aura',
        descriptionDe:
          'Ein gepanzerter Kaiser-Pinguin, dessen kristallklare Aura jede Vokabel zwischen Deutsch und Spanisch verbindet.',
      },
    ],
  },
  {
    lineId: 'der-c',
    element: 'der',
    guardedSkills: ['vocab:article', 'vocab:translation'],
    stages: [
      {
        name: 'Flossi',
        concept: 'Tiny glowing blue koi-shark pup with starry fins',
        descriptionDe:
          'Schwimmt mit sternenklaren Flossen durch den gesamten Grundwortschatz.',
      },
      {
        name: 'Tiefblau',
        concept: 'Swift cobalt reef-leviathan with glowing gills',
        descriptionDe:
          'Taucht bis in die tiefsten Winkel deines Wortschatzes und bringt vergessene Wörter zurück ans Licht.',
      },
      {
        name: 'Ozeanor',
        concept: 'Legendary sapphire tidal serpent with pearl crown',
        descriptionDe:
          'Die legendäre Saphir-Seeschlange mit Perlenkrone — ein Zeichen wahrer Wortschatz-Meisterschaft.',
      },
    ],
  },
  {
    lineId: 'der-d',
    element: 'der',
    guardedSkills: ['vocab:article'],
    stages: [
      {
        name: 'Tröpfi',
        concept: 'Adorable round sapphire baby harp seal pup with water droplet tuft',
        descriptionDe:
          'Ein rundlicher kleiner Wasser-Seehund, der bei jedem richtigen der-Artikel fröhlich in die Flossen klatscht.',
      },
      {
        name: 'Wellix',
        concept: 'Sleek aqua wave sea-lion with flowing water-fin mane',
        descriptionDe:
          'Surft elegant auf Vokabel-Wellen und merkt sich selbst die kniffligsten Nomen.',
      },
      {
        name: 'Tsunamor',
        concept: 'Majestic royal-blue ocean walrus-guardian with sapphire wave crest',
        descriptionDe:
          'Der mächtige Wächter der blauen Tiefsee, dessen Wellenkraft ganze Wörterlisten meistert.',
      },
    ],
  },
  {
    lineId: 'der-e',
    element: 'der',
    guardedSkills: ['vocab:article', 'vocab:matching'],
    stages: [
      {
        name: 'Krabbi',
        concept: 'Tiny sapphire baby hermit crab with shiny bubble shell',
        descriptionDe:
          'Versteckt seine liebsten deutschen Wörter sicher in seinem schimmernden Blasenpanzer.',
      },
      {
        name: 'Korallix',
        concept: 'Armored cobalt coral lobster with glowing aqua claws',
        descriptionDe:
          'Schnappt sich mit blitzschnellen Kristall-Scheren jedes passende Wortpaar.',
      },
      {
        name: 'Neptunok',
        concept: 'Majestic royal-blue reef crab-titan with crystal trident crest',
        descriptionDe:
          'Ein kolossaler Riff-Titan mit Saphir-Krone, der unerschütterlich über den Wortschatz wacht.',
      },
    ],
  },
  {
    lineId: 'der-f',
    element: 'der',
    guardedSkills: ['vocab:translation'],
    stages: [
      {
        name: 'Delfi',
        concept: 'Playful sky-blue baby dolphin with bubble halo',
        descriptionDe:
          'Springt voller Lebensfreude durch jedes Spiel und liebt schnelle Antwort-Serien.',
      },
      {
        name: 'Spritzor',
        concept: 'Swift aqua hydro-dolphin with glowing fin blades',
        descriptionDe:
          'Schießt pfeilschnell durch Übersetzungsrunden und lässt keinen Fehler an sich heran.',
      },
      {
        name: 'Leviathanix',
        concept: 'Radiant celestial sapphire whale-spirit with starry ocean fins',
        descriptionDe:
          'Ein sternengeschmückter Ozean-Geist, dessen sanfter Gesang Wörter tief im Gedächtnis verankert.',
      },
    ],
  },
  {
    lineId: 'der-g',
    element: 'der',
    guardedSkills: ['vocab:article', 'vocab:context'],
    stages: [
      {
        name: 'Qualli',
        concept: 'Tiny glowing baby blue jellyfish with bubbly tentacles',
        descriptionDe:
          'Schwebt sanft leuchtend über dem Spielfeld und funkelt bei jedem Treffer heller.',
      },
      {
        name: 'Schimmerix',
        concept: 'Translucent crystal sea-nettle jellyfish with glowing star patterns',
        descriptionDe:
          'Sein kristallklarer Schirm spiegelt die richtige Lösung wie ein leuchtender Kompass.',
      },
      {
        name: 'Medusor',
        concept: 'Regal sapphire abyssal jellyfish-emperor with pearl crown',
        descriptionDe:
          'Der erhabene Kaiser der Tiefsee — ruhig, klug und immer einen Zug voraus.',
      },
    ],
  },
  {
    lineId: 'der-h',
    element: 'der',
    guardedSkills: ['vocab:article', 'vocab:plural'],
    stages: [
      {
        name: 'Biberi',
        concept: 'Chubby baby blue water-beaver kit with droplet paddle tail',
        descriptionDe:
          'Ein fleißiger kleiner Wasser-Biber, der Stein für Stein an deinem Wortschatz baut.',
      },
      {
        name: 'Dammix',
        concept: 'Agile aqua river-beaver with water-crest shoulders',
        descriptionDe:
          'Baut felsenfeste Brücken zwischen deutschen Begriffen und ihren Bedeutungen.',
      },
      {
        name: 'Flutaron',
        concept: 'Grand azure waterfall guardian-beaver with sapphire crystal collar',
        descriptionDe:
          'Der ehrwürdige Hüter des Wasserfalls, dem Fleiß und Ausdauer unbändige Stärke verleihen.',
      },
    ],
  },
  {
    lineId: 'der-i',
    element: 'der',
    guardedSkills: ['vocab:translation', 'vocab:article'],
    stages: [
      {
        name: 'Puffi',
        concept: 'Round baby blue arctic puffin-chick with frosty crystal tuft',
        descriptionDe:
          'Ein kugelrundes Eis-Küken, das mutig in jedes neue Themengebiet startet.',
      },
      {
        name: 'Eisfloss',
        concept: 'Sleek frosty cobalt icicle sea-hawk with crystalline wings',
        descriptionDe:
          'Segelt mit eisblauen Kristallflügeln mühelos über schwierige Vokabel-Prüfungen.',
      },
      {
        name: 'Gletscheron',
        concept: 'Mythic royal-blue arctic glacier-phoenix with radiant sapphire feathers',
        descriptionDe:
          'Ein mythischer Gletscher-Phönix, dessen strahlende Eisfedern wahre Ausdauer krönen.',
      },
    ],
  },

  // =========================================================================
  // 2. die — Feuer / Rot (Feminin) · 9 Linien (a–i)
  // =========================================================================
  {
    lineId: 'die-a',
    element: 'die',
    guardedSkills: ['vocab:matching'],
    stages: [
      {
        name: 'Funki',
        concept: 'Cute crimson-rose ember fox with flame ears',
        descriptionDe:
          'Seine kleinen Flammenohren knistern jedes Mal fröhlich, wenn ein Wortpaar richtig verbunden wird.',
      },
      {
        name: 'Flammora',
        concept: 'Agile twin-tailed flame fox with glowing rose mane',
        descriptionDe:
          'Flink wie ein Funke verknüpft sie blitzschnell zusammengehörende Begriffe.',
      },
      {
        name: 'Pyronix',
        concept: 'Regal nine-flare phoenix-fox with golden embers',
        descriptionDe:
          'Ein majestätischer Flammenfuchs mit neun Glut-Schweifen, der jedes Paar-Blitz-Brett in Rekordzeit klärt.',
      },
    ],
  },
  {
    lineId: 'die-b',
    element: 'die',
    guardedSkills: ['vocab:context'],
    stages: [
      {
        name: 'Glühi',
        concept: 'Round ruby fire-chick with spark crest',
        descriptionDe:
          'Ein kugelrundes Feuer-Küken, das besonders gern Lückentexte mit dem passenden Wort füllt.',
      },
      {
        name: 'Sonnara',
        concept: 'Radiant rose-orange flame falcon with fiery wings',
        descriptionDe:
          'Kreist über ganzen Sätzen und erspäht sofort, welches Wort in die Lücke gehört.',
      },
      {
        name: 'Solarix',
        concept: 'Mythic crimson solar phoenix with halo rings',
        descriptionDe:
          'Ein mythischer Sonnenphönix, dessen Licht selbst die kniffligsten Kontext-Lücken erhellt.',
      },
    ],
  },
  {
    lineId: 'die-c',
    element: 'die',
    guardedSkills: ['vocab:matching', 'vocab:context'],
    stages: [
      {
        name: 'Lavi',
        concept: 'Playful baby magma-kitten with glowing ember paws',
        descriptionDe:
          'Hinterlässt kleine glühende Pfotenabdrücke in jedem Wortschatz-Minispiel.',
      },
      {
        name: 'Vulkana',
        concept: 'Fierce ruby flame-lynx with molten collar',
        descriptionDe:
          'Liebt Tempo und Präzision — wächst mit jeder starken Wortschatz-Runde.',
      },
      {
        name: 'Infernora',
        concept: 'Noble scarlet flame-lioness with crown of sparks',
        descriptionDe:
          'Die edle Flammen-Löwin mit Funkenkrone — ein Vorbild für echte Arcade-Champions.',
      },
    ],
  },
  {
    lineId: 'die-d',
    element: 'die',
    guardedSkills: ['vocab:article', 'vocab:matching'],
    stages: [
      {
        name: 'Flocki',
        concept: 'Tiny round ruby baby fire-dragon hatchling with little flame wings',
        descriptionDe:
          'Ein kleiner Feuerdrache, der bei jedem richtigen die-Nomen ein stolzes Fünkchen spuckt.',
      },
      {
        name: 'Flammi',
        concept: 'Cool crimson winged ember-drake with fiery crest',
        descriptionDe:
          'Mit kraftvollen Flügelschlägen entfacht sie wahres Lernfeuer in jeder Runde.',
      },
      {
        name: 'Drakora',
        concept: 'Majestic scarlet inferno-dragoness with blazing phoenix-like wings',
        descriptionDe:
          'Die stolze Scharlach-Drachin der Leidenschaft — unaufhaltsam bei jedem Vokabel-Duell.',
      },
    ],
  },
  {
    lineId: 'die-e',
    element: 'die',
    guardedSkills: ['vocab:matching'],
    stages: [
      {
        name: 'Zündi',
        concept: 'Playful ruby fire red-panda cub with fluffy flame-striped tail',
        descriptionDe:
          'Ein verspielter Feuer-Panda, dessen flauschiger Flammenschweif vor Begeisterung wippt.',
      },
      {
        name: 'Funkelix',
        concept: 'Agile crimson flame-striped fire-panther',
        descriptionDe:
          'Pirscht sich leise an schwierige Wörter heran und trifft blitzschnell ins Schwarze.',
      },
      {
        name: 'Pyrokat',
        concept: 'Regal blazing scarlet sun-tiger with fiery mane',
        descriptionDe:
          'Ein majestätischer Sonnentiger, dessen feurige Entschlossenheit jeden Test bezwingt.',
      },
    ],
  },
  {
    lineId: 'die-f',
    element: 'die',
    guardedSkills: ['vocab:context'],
    stages: [
      {
        name: 'Glutzi',
        concept: 'Cute chubby baby lava-salamander with glowing orange spots',
        descriptionDe:
          'Liebt gemütliche Lernrunden und wärmt mit seinen Glutflecken jedes Wort auf.',
      },
      {
        name: 'Magmaro',
        concept: 'Sleek ruby obsidian fire-newt with molten dorsal fins',
        descriptionDe:
          'Schmiedet aus jedem geübten Satz glühend heißes Sprachwissen.',
      },
      {
        name: 'Vesuvix',
        concept: 'Mighty volcanic scarlet magma-salamander guardian',
        descriptionDe:
          'Ein mächtiger Vulkan-Wächter, der vor Energie sprüht, wenn deine Serie nicht mehr abreißt.',
      },
    ],
  },
  {
    lineId: 'die-g',
    element: 'die',
    guardedSkills: ['vocab:translation', 'vocab:context'],
    stages: [
      {
        name: 'Kerzi',
        concept: 'Adorable tiny ruby flame-caterpillar with candle-flame antenna',
        descriptionDe:
          'Leuchtet dir mit seiner kleinen Kerzenflamme selbst durch knifflige Aufgaben.',
      },
      {
        name: 'Fackelix',
        concept: 'Radiant rose-orange ember butterfly with fiery wing patterns',
        descriptionDe:
          'Flattert leichtfüßig von Frage zu Frage und verbreitet glühende Motivation.',
      },
      {
        name: 'Heliosia',
        concept: 'Ethereal crimson solar-seraph moth with six luminous flame wings',
        descriptionDe:
          'Eine himmlische Sonnen-Motte mit goldenem Heiligenschein — rein, strahlend und weise.',
      },
    ],
  },
  {
    lineId: 'die-h',
    element: 'die',
    guardedSkills: ['vocab:matching', 'vocab:article'],
    stages: [
      {
        name: 'Knisti',
        concept: 'Cute round red-orange baby fire-hedgehog with spark quills',
        descriptionDe:
          'Ein kugelrunder Funken-Igel, dessen Stacheln bei jeder richtigen Antwort leuchten.',
      },
      {
        name: 'Kometix',
        concept: 'Energetic crimson meteor-porcupine with blazing comet spikes',
        descriptionDe:
          'Saust wie ein Komet durch Zeitspiele und sammelt Punkte im Rekordtempo.',
      },
      {
        name: 'Novaflamm',
        concept: 'Legendary starry scarlet supernova-beast with solar flare mane',
        descriptionDe:
          'Ein legendäres Supernova-Wesen, geboren aus Hunderten erfolgreicher Übungsrunden.',
      },
    ],
  },
  {
    lineId: 'die-i',
    element: 'die',
    guardedSkills: ['vocab:article', 'vocab:translation'],
    stages: [
      {
        name: 'Fünki',
        concept: 'Tiny adorable ruby ember-fawn with glowing orange spots',
        descriptionDe:
          'Ein sanftes kleines Funken-Rehkitz, das elegant über jede neue Vokabel hüpft.',
      },
      {
        name: 'Gluthorn',
        concept: 'Swift crimson flame-gazelle with glowing fiery antlers',
        descriptionDe:
          'Rennt geschmeidig durch ganze Wortfelder und hinterlässt glühende Hufspuren.',
      },
      {
        name: 'Ignisora',
        concept: 'Noble scarlet fire-unicorn with radiant golden flame horn',
        descriptionDe:
          'Das edle Feuer-Einhorn — ein seltenes Symbol für Eleganz und perfekte Sprachbeherrschung.',
      },
    ],
  },

  // =========================================================================
  // 3. das — Pflanze / Grün (Neutrum) · 9 Linien (a–i)
  // =========================================================================
  {
    lineId: 'das-a',
    element: 'das',
    guardedSkills: ['vocab:plural'],
    stages: [
      {
        name: 'Sprossi',
        concept: 'Cute emerald leaf-turtle with two-leaf head sprout',
        descriptionDe:
          'Aus einem kleinen Blatt werden zwei — genau wie aus Singular plötzlich Plural wird!',
      },
      {
        name: 'Blattino',
        concept: 'Sturdy moss-shell tortoise with blooming vine back',
        descriptionDe:
          'Trägt einen ganzen Garten voller Pluralformen auf seinem kräftigen Moospanzer.',
      },
      {
        name: 'Floragon',
        concept: 'Ancient emerald forest-turtle dragon with flower canopy',
        descriptionDe:
          'Ein uralter Wald-Schildkrötendrache, unter dessen Blütenkrone alle Plural-Endungen blühen.',
      },
    ],
  },
  {
    lineId: 'das-b',
    element: 'das',
    guardedSkills: ['vocab:categorization'],
    stages: [
      {
        name: 'Knospa',
        concept: 'Tiny mint-green forest bunny with clover ears',
        descriptionDe:
          'Hoppelt munter durch Wortfamilien und findet mit seinen Kleeblatt-Ohren jeden Ausreißer.',
      },
      {
        name: 'Kleevix',
        concept: 'Nimble meadow hare with swirling leaf cape',
        descriptionDe:
          'Flitzt im Blätterumhang über Wiesen und ordnet Begriffe blitzschnell nach Themen.',
      },
      {
        name: 'Sylvanor',
        concept: 'Ethereal jade woodland spirit-stag with glowing antlers',
        descriptionDe:
          'Der edle Jade-Waldhirsch überblickt alle Wortfelder mit ruhiger Klarheit.',
      },
    ],
  },
  {
    lineId: 'das-c',
    element: 'das',
    guardedSkills: ['vocab:plural', 'vocab:categorization'],
    stages: [
      {
        name: 'Moosi',
        concept: 'Chubby lime-green acorn frog with glowing dewdrop',
        descriptionDe:
          'Liebt lange Antwort-Serien — bei jedem Combo-Treffer hüpft sein Tautropfen vor Freude.',
      },
      {
        name: 'Ranko',
        concept: 'Agile jungle vine-gecko with emerald crest',
        descriptionDe:
          'Klettert von einer richtigen Antwort zur nächsten ohne jemals abzurutschen.',
      },
      {
        name: 'Dschungelix',
        concept: 'Grand emerald bamboo-dragon with floating petals',
        descriptionDe:
          'Ein erhabener Bambus-Drache, der nur Trainern mit eisernem Fokus erscheint.',
      },
    ],
  },
  {
    lineId: 'das-d',
    element: 'das',
    guardedSkills: ['vocab:article', 'vocab:plural'],
    stages: [
      {
        name: 'Keimi',
        concept: 'Tiny mint-green baby sprout-bear cub with two leaves on head',
        descriptionDe:
          'Ein kuscheliger kleiner Spross-Bär, der mit jedem gelernten das-Wort ein Stückchen wächst.',
      },
      {
        name: 'Farnix',
        concept: 'Sturdy emerald mossy fern grizzly bear with leafy ruff',
        descriptionDe:
          'Stark wie ein Waldbaum schützt er deine gesammelten Vokabeln vor dem Vergessen.',
      },
      {
        name: 'Waldron',
        concept: 'Ancient verdant forest-spirit bear guardian with blooming flower crown',
        descriptionDe:
          'Der uralte Waldbär mit Blütenkrone — ein sanfter Riese voller Sprachweisheit.',
      },
    ],
  },
  {
    lineId: 'das-e',
    element: 'das',
    guardedSkills: ['vocab:categorization'],
    stages: [
      {
        name: 'Blüti',
        concept: 'Tiny mint-green baby flower-beetle with glowing petal wings',
        descriptionDe:
          'Summt fröhlich über bunte Wortblüten und sammelt jeden neuen Begriff wie Nektar.',
      },
      {
        name: 'Nektarix',
        concept: 'Graceful emerald orchid mantis with pink-and-green blossom arms',
        descriptionDe:
          'Erkennt mit ruhigem Blick sofort, welche Wörter in dieselbe Familie gehören.',
      },
      {
        name: 'Florafee',
        concept: 'Radiant emerald blossom-empress fairy-mantis with shimmering leaf wings',
        descriptionDe:
          'Die strahlende Blüten-Kaiserin, unter deren Flügeln dein ganzer Wortschatz aufblüht.',
      },
    ],
  },
  {
    lineId: 'das-f',
    element: 'das',
    guardedSkills: ['vocab:plural'],
    stages: [
      {
        name: 'Eichi',
        concept: 'Adorable tiny green acorn-chipmunk wearing an acorn cap',
        descriptionDe:
          'Sammelt fleißig Plural-Endungen wie kleine Eicheln für den großen Prüfungstag.',
      },
      {
        name: 'Zapfix',
        concept: 'Agile forest-green pine-leaf squirrel with emerald leaf cape',
        descriptionDe:
          'Springt mühelos von Ast zu Ast und meistert selbst unregelmäßige Pluralformen.',
      },
      {
        name: 'Eichenor',
        concept: 'Wise grand emerald oak-tree guardian squirrel-spirit with acorn staff',
        descriptionDe:
          'Der weise Eichen-Hüter mit leuchtendem Stab — tief verwurzelt in der deutschen Sprache.',
      },
    ],
  },
  {
    lineId: 'das-g',
    element: 'das',
    guardedSkills: ['vocab:article', 'vocab:categorization'],
    stages: [
      {
        name: 'Kaktusli',
        concept: 'Chubby round blooming cactus-hedgehog with pink flower on head',
        descriptionDe:
          'Außen ein bisschen stachelig, innen superlieb — seine Blüte strahlt bei jedem Treffer.',
      },
      {
        name: 'Dornix',
        concept: 'Cool emerald desert-flower armadillo with cactus-plate armor',
        descriptionDe:
          'Rollt unerschrocken durch schwere Runden und lässt sich von Fehlern nie bremsen.',
      },
      {
        name: 'Oasiron',
        concept: 'Majestic emerald oasis-golem guardian with blooming desert lilies',
        descriptionDe:
          'Ein prachtvoller Oasen-Golem mit Jadestein-Herz, Symbol für Ausdauer und Stärke.',
      },
    ],
  },
  {
    lineId: 'das-h',
    element: 'das',
    guardedSkills: ['vocab:context', 'vocab:categorization'],
    stages: [
      {
        name: 'Pilzi',
        concept: 'Cute tiny glowing emerald baby mushroom-sprite with spotted cap',
        descriptionDe:
          'Ein leuchtender kleiner Waldpilz-Wicht, der besonders gern im Verborgenen neue Wörter entdeckt.',
      },
      {
        name: 'Sporenix',
        concept: 'Bouncy forest toadstool-fox with luminous green mushroom ruff',
        descriptionDe:
          'Verteilt funkelnde Ideen-Sporen und hilft dir, Wörter im Satz sofort wiederzuerkennen.',
      },
      {
        name: 'Myzelion',
        concept: 'Mystical luminous emerald mushroom-spirit stag with glowing antlers',
        descriptionDe:
          'Verbindet alle Wörter wie ein unsichtbares Waldnetz zu einem großen Ganzen.',
      },
    ],
  },
  {
    lineId: 'das-i',
    element: 'das',
    guardedSkills: ['vocab:plural', 'vocab:translation'],
    stages: [
      {
        name: 'Bambusli',
        concept: 'Adorable chubby baby jade bamboo panda cub holding a bamboo shoot',
        descriptionDe:
          'Knuspert vergnügt an einem Bambusspross und jubelt bei jeder gelernten Vokabel.',
      },
      {
        name: 'Pandix',
        concept: 'Nimble emerald leaf-cape bamboo panda martial artist with bamboo staff',
        descriptionDe:
          'Trainiert jeden Tag mit ruhiger Disziplin und perfektioniert seine Technik.',
      },
      {
        name: 'Jadepan',
        concept: 'Serene legendary jade bamboo-master panda surrounded by floating leaves',
        descriptionDe:
          'Der gelassene Jade-Meister — in völliger Ruhe meistert er jede noch so lange Vokabelliste.',
      },
    ],
  },

  // =========================================================================
  // 4. Grammatik — Elektro / Gold · 9 Linien (a–i)
  // =========================================================================
  {
    lineId: 'gram-a',
    element: 'gram',
    guardedSkills: ['grammar:praesens', 'grammar:modalverben'],
    stages: [
      {
        name: 'Zappi',
        concept: 'Cute golden spark-owl with lightning-bolt ear tufts',
        descriptionDe:
          'Eine kluge kleine Blitz-Eule, deren Ohrbüschel bei jeder richtigen Verbform aufleuchten.',
      },
      {
        name: 'Voltrix',
        concept: 'Sleek amber storm-owl with glowing star wings',
        descriptionDe:
          'Durchschaut Konjugationen, Präpositionen und Satzmuster mit elektrischer Präzision.',
      },
      {
        name: 'Kronovolt',
        concept: 'Majestic golden thunder-owl sage with floating runes',
        descriptionDe:
          'Der weise Donner-Eulen-Meister kennt jede Regel der deutschen Grammatik auswendig.',
      },
    ],
  },
  {
    lineId: 'gram-b',
    element: 'gram',
    guardedSkills: ['grammar:perfekt', 'grammar:nebensaetze'],
    stages: [
      {
        name: 'Blinzi',
        concept: 'Tiny cheerful yellow spark-squirrel with bolt tail',
        descriptionDe:
          'Flitzt von Position 2 bis ans Satzende und hält die Satzklammer zusammen!',
      },
      {
        name: 'Blitzko',
        concept: 'Fast golden-navy lightning cheetah cub',
        descriptionDe:
          'Meistert Perfekt und Nebensätze in Lichtgeschwindigkeit.',
      },
      {
        name: 'Tempestix',
        concept: 'Legendary gilded thunder-griffin with lightning mane',
        descriptionDe:
          'Ein vergoldeter Donner-Greif, der selbst komplexe weil- und Perfekt-Sätze mühelos beherrscht.',
      },
    ],
  },
  {
    lineId: 'gram-c',
    element: 'gram',
    guardedSkills: ['exam:reading', 'exam:writing'],
    stages: [
      {
        name: 'Klicki',
        concept: 'Adorable golden clockwork-robot puppy with star antenna',
        descriptionDe:
          'Ein kleiner Uhrwerk-Welpe, der begeistert bei Lese-, Schreib- und Sprechaufgaben mitfiebert.',
      },
      {
        name: 'Logix',
        concept: 'Gleaming amber crystal-golem with glowing gears',
        descriptionDe:
          'Aus reinem Bernsteinkristall geformt — stärkt dich beim Text-Detektiv, Brief und Vortrag.',
      },
      {
        name: 'Meisterion',
        concept: 'Radiant golden celestial dragon of mastery',
        descriptionDe:
          'Der strahlende goldene Himmelsdrache der Prüfungsmeisterschaft. Nur wahre Champions erwecken ihn!',
      },
    ],
  },
  {
    lineId: 'gram-d',
    element: 'gram',
    guardedSkills: ['grammar:praesens', 'grammar:perfekt'],
    stages: [
      {
        name: 'Funkel',
        concept: 'Tiny adorable golden baby spark-lynx kitten with lightning ear tufts',
        descriptionDe:
          'Ein aufgewecktes goldenes Blitz-Kätzchen, das jede Grammatik-Regel spielend aufschnappt.',
      },
      {
        name: 'Voltkat',
        concept: 'Sleek agile amber lightning-bolt caracal with electric ruff',
        descriptionDe:
          'Springt mit elektrischer Eleganz über Verben, Fälle und Satzklammern.',
      },
      {
        name: 'Donnerlux',
        concept: 'Majestic golden thunder-lion guardian with crackling lightning mane',
        descriptionDe:
          'Der königliche Donner-Löwe — seine goldene Mähne knistert vor souveränem Grammatik-Können.',
      },
    ],
  },
  {
    lineId: 'gram-e',
    element: 'gram',
    guardedSkills: ['grammar:modalverben'],
    stages: [
      {
        name: 'Brummi',
        concept: 'Chubby adorable golden electric baby bumblebee with spark wings',
        descriptionDe:
          'Eine fleißige kleine Blitz-Hummel, die unermüdlich Satz für Satz trainiert.',
      },
      {
        name: 'Summix',
        concept: 'Cool amber plasma-hornet with glowing lightning stripes',
        descriptionDe:
          'Fliegt mit punktgenauer Präzision durch jede Konjugations- und Lückenaufgabe.',
      },
      {
        name: 'Voltbiene',
        concept: 'Regal golden lightning-queen bee with glowing amber crown',
        descriptionDe:
          'Die gekrönte Blitz-Königin — sie lenkt ganze Sätze mit schimmernder Ordnung.',
      },
    ],
  },
  {
    lineId: 'gram-f',
    element: 'gram',
    guardedSkills: ['grammar:nebensaetze'],
    stages: [
      {
        name: 'Sterni',
        concept: 'Tiny adorable golden star-fennec fox cub with oversized starry ears',
        descriptionDe:
          'Hört mit seinen riesigen Sternen-Ohren sofort, ob ein deutscher Satz richtig klingt.',
      },
      {
        name: 'Kometon',
        concept: 'Radiant amber meteor-jackal with golden star-spark mane',
        descriptionDe:
          'Folgt den Sternen der Wortstellung und stellt jedes Verb genau an den richtigen Platz.',
      },
      {
        name: 'Astravolt',
        concept: 'Celestial golden constellation-wolf guardian with starlight aura',
        descriptionDe:
          'Ein himmlischer Sternbild-Wolf, der Licht in selbst die längsten Nebensätze bringt.',
      },
    ],
  },
  {
    lineId: 'gram-g',
    element: 'gram',
    guardedSkills: ['grammar:satzbau'],
    stages: [
      {
        name: 'Tacki',
        concept: 'Adorable round golden baby magnet-hamster with tiny horseshoe magnets',
        descriptionDe:
          'Zieht mit seinen kleinen Magneten Subjekt und Verb immer richtig zusammen!',
      },
      {
        name: 'Magnetix',
        concept: 'Sleek hovering amber coil-robot guardian with yellow energy rings',
        descriptionDe:
          'Schwebt über dem Satz-Magnet-Brett und ordnet jedes Wortfeld im Handumdrehen.',
      },
      {
        name: 'Teslaron',
        concept: 'Grand golden tesla-sentinel automaton with radiant electric orbs',
        descriptionDe:
          'Der goldene Tesla-Wächter — reine Logik, Struktur und funkelnde Prüfungsstärke.',
      },
    ],
  },
  {
    lineId: 'gram-h',
    element: 'gram',
    guardedSkills: ['grammar:perfekt'],
    stages: [
      {
        name: 'Zischli',
        concept: 'Cute tiny yellow baby spark-gecko with zigzag lightning tail',
        descriptionDe:
          'Ein flinker kleiner Blitz-Gecko, dessen Zickzack-Schwanz bei jedem Treffer funkelt.',
      },
      {
        name: 'Blitzschweif',
        concept: 'Swift golden lightning-iguana with crackling amber dorsal spikes',
        descriptionDe:
          'Schießt pfeilschnell durch den Perfekt-Zug und kennt jedes Partizip II.',
      },
      {
        name: 'Sturmdrako',
        concept: 'Awe-inspiring golden storm-wyvern dragon with glowing electric wings',
        descriptionDe:
          'Ein mächtiger goldener Sturmdrache, dessen Flügel jeden Grammatik-Turm zum Leuchten bringen.',
      },
    ],
  },
  {
    lineId: 'gram-i',
    element: 'gram',
    guardedSkills: ['exam:reading', 'exam:writing'],
    stages: [
      {
        name: 'Klingi',
        concept: 'Tiny adorable round golden bell-chime songbird with musical note crest',
        descriptionDe:
          'Ein fröhliches goldenes Glöckchen-Vögelchen, das jeden richtigen Satz mit einem Klingeln feiert.',
      },
      {
        name: 'Glockenix',
        concept: 'Gleaming brass-winged golden falcon with clockwork feathers',
        descriptionDe:
          'Hält in der Prüfung perfekt den Takt und behält immer die Ruhe.',
      },
      {
        name: 'Chronovox',
        concept: 'Legendary golden timepiece-phoenix with radiant halo gear ring',
        descriptionDe:
          'Der legendäre Zeit-Phönix — wer ihn bis Stufe 3 entwickelt, ist ein wahrer Sprachmeister!',
      },
    ],
  },
];

// Build flat creature list (108 creatures = 36 lines × 3 stages) and line index
export const WORTMON_CREATURES: WortMonCreature[] = [];
export const WORTMON_LINES: WortMonLine[] = [];

LINE_BLUEPRINTS.forEach((bp, lineIdx) => {
  const lineDexNumber = lineIdx + 1;
  const stageCreatures: WortMonCreature[] = [];

  bp.stages.forEach((st, idx) => {
    const stage = (idx + 1) as 1 | 2 | 3;
    const id = `${bp.lineId}${stage}`;
    const dexNumber = lineIdx * 3 + stage;

    const rule: WortMonUnlockRule =
      stage === 1
        ? { kind: 'random_egg', element: bp.element }
        : {
            kind: 'line_xp',
            lineId: bp.lineId,
            requiredXp: stage === 2 ? EVO_XP_STAGE_2 : EVO_XP_STAGE_3,
          };

    const unlockRuleText =
      stage === 1
        ? EGG_LABEL_DE[bp.element]
        : `${stage === 2 ? EVO_XP_STAGE_2 : EVO_XP_STAGE_3} Entwicklungs-XP für dieses WortMon sammeln`;

    const creature: WortMonCreature = {
      id,
      dexNumber,
      lineDexNumber,
      name: st.name,
      element: bp.element,
      lineId: bp.lineId,
      stage,
      imagePath: `/creatures/${id}.png`,
      concept: st.concept,
      descriptionDe: st.descriptionDe,
      unlockRuleText,
      evolvesFromId: stage > 1 ? `${bp.lineId}${stage - 1}` : undefined,
      evolvesToId: stage < 3 ? `${bp.lineId}${stage + 1}` : undefined,
      guardedSkills: bp.guardedSkills,
      rule,
    };

    WORTMON_CREATURES.push(creature);
    stageCreatures.push(creature);
  });

  WORTMON_LINES.push({
    lineId: bp.lineId,
    lineDexNumber,
    element: bp.element,
    stages: stageCreatures as [WortMonCreature, WortMonCreature, WortMonCreature],
  });
});

function getStage1IdsForElement(element: WortMonElement): string[] {
  return WORTMON_LINES.filter((l) => l.element === element).map((l) => l.stages[0].id);
}

export const WORTMON_EGGS: WortMonEgg[] = [
  {
    id: 'egg-der',
    element: 'der',
    name: 'Blaues Wort-Ei',
    subtitleDe: 'Wächst durch der-Nomen & Wortschatz',
    imagePath: '/creatures/egg-der.png',
    thresholds: EGG_HATCH_THRESHOLDS,
    hatchCreatureIds: getStage1IdsForElement('der'),
  },
  {
    id: 'egg-die',
    element: 'die',
    name: 'Rotes Wort-Ei',
    subtitleDe: 'Wächst durch die-Nomen & Wortschatz',
    imagePath: '/creatures/egg-die.png',
    thresholds: EGG_HATCH_THRESHOLDS,
    hatchCreatureIds: getStage1IdsForElement('die'),
  },
  {
    id: 'egg-das',
    element: 'das',
    name: 'Grünes Wort-Ei',
    subtitleDe: 'Wächst durch das-Nomen & Wortschatz',
    imagePath: '/creatures/egg-das.png',
    thresholds: EGG_HATCH_THRESHOLDS,
    hatchCreatureIds: getStage1IdsForElement('das'),
  },
  {
    id: 'egg-gram',
    element: 'gram',
    name: 'Goldenes Grammatik-Ei',
    subtitleDe: 'Wächst durch Verben, Satzbau & Prüfung',
    imagePath: '/creatures/egg-gram.png',
    thresholds: EGG_HATCH_THRESHOLDS,
    hatchCreatureIds: getStage1IdsForElement('gram'),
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

const LINE_MAP = new Map<string, WortMonLine>(
  WORTMON_LINES.map((l) => [l.lineId, l])
);

const BADGE_MAP = new Map<string, WortMonBadge>(
  WORTMON_BADGES.map((b) => [b.id, b])
);

export function getCreatureById(id: string | null | undefined): WortMonCreature | undefined {
  if (!id) return undefined;
  return CREATURE_MAP.get(id);
}

export function getLineById(lineId: string | null | undefined): WortMonLine | undefined {
  if (!lineId) return undefined;
  return LINE_MAP.get(lineId);
}

export function getCreaturesByElement(element: WortMonElement): WortMonCreature[] {
  return WORTMON_CREATURES.filter((c) => c.element === element);
}

export function getLinesByElement(element: WortMonElement): WortMonLine[] {
  return WORTMON_LINES.filter((l) => l.element === element);
}

export function getEvolutionLine(lineId: string): WortMonCreature[] {
  const line = LINE_MAP.get(lineId);
  return line ? [...line.stages] : [];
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
