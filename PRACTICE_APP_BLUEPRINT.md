# WortMon Practice Arcade — Exact Build Blueprint (`mfc-practice-pack/1`)

> **How to use this file:**
> Copy this file into a brand-new empty folder, open that folder in Cursor, and build it **phase by phase** using the 4-Phase Roadmap in Section 9 (start with Phase 1, verify `npm run dev`, then run Phase 2, 3, and 4).

---

## 1. Vision, Purpose & Core Constraints

This is a **100% standalone, student-facing interactive test trainer & Pokémon-style creature-collecting arcade** designed to pair with tests exported from **MasterFrauChimbo** (`TestMaker`).

It has two tightly connected halves:
1. **Frictionless Test Runner (One Question Per Screen):** Breaks any exported test into focused, fast, low-friction interactive cards (tap articles, tap tiles, tap capitals, tap R/F) so students can complete test prep quickly and painlessly — plus a realistic **Prüfungssimulation** (Boss Battle) when they're ready.
2. **WortMon Gamified Arcade:** Proven, addictive minigames mapped to every German & Math question type. Every correct answer earns **XP, Münzen, Combos, Egg Progress, and Skill Mastery** to hatch and evolve collectible **WortMon PNG creatures**!

### Hard Constraints
* **Zero AI at runtime:** No API keys, no LLM calls, no backend server. All minigames, distractors, grading, weak-spot targeting, and analytics run deterministically in the browser from exported JSON files.
* **Zero Gradebook Access:** Completely isolated repo and domain from the teacher's gradebook and Supabase DB.
* **Static Hosting Ready:** Vite + React + TypeScript + Tailwind CSS + Lucide React, deployable to Netlify (`netlify.toml` with `/* -> /index.html 200`).
* **PNG Creature Art (NO SVGs for creatures):** All WortMon creatures, mystery eggs, and gym badges MUST be **generated `.png` images** stored in `public/creatures/` and `public/badges/` with a unified art style (clean vibrant 2D game sprite / cel-shaded chibi monster style on transparent or matching soft-card backgrounds).
* **Local Persistence:** All progress, WortMon collection, mastery per skill tag, mastery per vocab word, attempt logs, and study time are stored in `localStorage`.

---

## 2. How Scenarios / Packs Are Loaded

Exported files from MasterFrauChimbo use two formats:
1. Single scenario: `*.practice-pack.json` (`format: "mfc-practice-pack/1"`)
2. Multi-scenario bundle: `*.bundle.json` (`format: "mfc-practice-bundle/1"`)

### Baked-in Packs Folder (`public/packs/`)
The teacher bakes scenarios into the site by dropping exported JSON files into `public/packs/` and listing them in `public/packs/manifest.json`:

```json
{
  "packs": [
    "sample-a2-deutsch.practice-pack.json"
  ]
}
```

On app startup:
1. Fetch `/packs/manifest.json` and load each listed file (flattening `mfc-practice-bundle/1` bundles into individual packs).
2. Provide a **"JSON-Datei laden" (Drag & Drop / File Picker)** button on the Pack Library screen so the teacher or student can test any `.practice-pack.json` immediately without redeploying.
3. Include 1 rich sample German A2 pack in `public/packs/sample-a2-deutsch.practice-pack.json` during Phase 1 scaffolding so the entire app works out of the box.

---

## 3. Exact JSON Schema (`mfc-practice-pack/1`)

Create `src/types/practicePack.ts` with these **exact** TypeScript interfaces (1-to-1 match with `MasterFrauChimbo/testmaker/practicePackExport.ts`):

```ts
export type Subject = 'mathematik' | 'deutsch';

export type PracticeQuestionType =
  | 'article_plural'
  | 'translation'
  | 'matching'
  | 'cloze'
  | 'odd_one_out'
  | 'fill_blank'
  | 'sentence_combine'
  | 'sentence_rewrite'
  | 'capitalization'
  | 'reading_tf'
  | 'writing_prompt'
  | 'oral_presentation'
  | 'math_input';

export type PracticeModeId =
  | 'flashcards'
  | 'article-swipe'
  | 'matching-board'
  | 'cloze-builder'
  | 'odd-one-out'
  | 'fill-blank-sprint'
  | 'sentence-builder'
  | 'tap-capitalize'
  | 'reading-lab'
  | 'writing-studio'
  | 'oral-studio'
  | 'math-drill'
  | 'exam-simulation';

export type BloomLevel = 'remember' | 'understand' | 'apply' | 'analyze' | 'create';

export interface PracticeVocabItem {
  id: string;
  de: string;
  deFull: string;
  es: string;
  article?: 'der' | 'die' | 'das' | 'die (Pl.)';
  plural?: string;
  category: string;
  categoryLabelDe: string;
  categoryLabelEs: string;
  kind: 'noun' | 'verb' | 'adj' | 'phrase';
  inTest: boolean;
  questionIds: string[];
}

export interface PracticeQuestionTags {
  skills: string[];
  topics: string[];
  vocabCategories: string[];
  vocabIds: string[];
  bloomLevel: BloomLevel;
  difficulty: 1 | 2 | 3;
}

export type FigureSpec =
  | { kind: 'numberLine'; min: number; max: number; step: number; subDivisions?: number; markers: { value: number; label: string; highlight?: boolean }[]; arrows?: { from: number; to: number; label?: string }[] }
  | { kind: 'fractionShape'; shape: 'circle' | 'bar' | 'grid'; parts: number; shaded: number; rows?: number; cols?: number }
  | { kind: 'geometry2D'; shape: 'rectangle' | 'square' | 'parallelogram' | 'triangle'; a: number; b: number; h?: number; unit: string; labels: { a?: string; b?: string; h?: string } }
  | { kind: 'cuboid3D'; l: number; w: number; h: number; unit: string }
  | { kind: 'angle'; degrees: number; label: string; showArc?: boolean }
  | { kind: 'coordinateGrid'; xMin: number; xMax: number; yMin: number; yMax: number; points: { x: number; y: number; label: string }[]; connect?: boolean }
  | { kind: 'barChart'; title: string; yLabel: string; bars: { label: string; value: number }[] };

export type PracticeInteractivePayload =
  | { type: 'article_plural'; noun: string; article: string; plural: string; es: string; includePlural: boolean; showSpanishHint: boolean }
  | { type: 'translation'; direction: 'es_to_de' | 'de_to_es'; sourceText: string; targetText: string; deFull: string; es: string; distractors: string[] }
  | { type: 'matching'; pairs: { id: string; left: string; right: string; vocabId?: string }[] }
  | { type: 'cloze'; sentenceWithBlank: string; blankAnswer: string; wordBank: string[]; esHint?: string }
  | { type: 'odd_one_out'; options: string[]; intruder: string; mainCategory: string; intruderCategory: string }
  | { type: 'fill_blank'; sentenceWithBlank: string; blankAnswer: string; cue?: string; distractors: string[]; secondaryBlank?: { label: string; answer: string } }
  | { type: 'sentence_combine'; sentence1: string; sentence2: string; connector: string; targetSentence: string; wordTokens: string[] }
  | { type: 'sentence_rewrite'; sourceSentence: string; targetSentence: string; wordTokens: string[]; cue?: string }
  | { type: 'capitalization'; lowerSentence: string; correctSentence: string; words: { lower: string; correct: string; shouldCapitalize: boolean }[]; capitalizeCount: number }
  | { type: 'reading_tf'; title: string; passage: string; statements: { id: string; statement: string; answer: 'Richtig' | 'Falsch'; reason?: string }[] }
  | { type: 'writing_prompt'; title: string; scenario: string; bullets: string[]; minWords: number; rubric: { label: string; maxPoints: number }[] }
  | { type: 'oral_presentation'; country: string; checklist: { number: number; topic: string; prompt: string }[]; rubric: { label: string; maxPoints: number }[] }
  | { type: 'math_input'; prompt: string; answer: string; figure?: FigureSpec; steps?: string };

export interface PracticeQuestion {
  id: string;
  sectionId: string;
  index: number;
  letter?: string;
  points: number;
  generatorId: string;
  generatorName: string;
  questionType: PracticeQuestionType;
  supportedModes: PracticeModeId[];
  leadIn?: string;
  prompt: string;
  answer: string;
  acceptedAnswers: string[];
  hint?: string;
  explanation?: string;
  figure?: FigureSpec;
  tags: PracticeQuestionTags;
  interactive: PracticeInteractivePayload;
}

export interface PracticeSection {
  id: string;
  index: number;
  title: string;
  instruction: string;
  generatorId: string;
  generatorName: string;
  categoryName: string;
  pointsTotal: number;
  tags: { skills: string[]; topics: string[]; vocabCategories: string[] };
  supportedModes: PracticeModeId[];
  questions: PracticeQuestion[];
}

export interface PracticeTagIndex {
  skills: { id: string; label: string; questionCount: number }[];
  topics: { label: string; questionCount: number }[];
  vocabCategories: { id: string; labelDe: string; labelEs: string; wordCount: number }[];
  supportedModes: PracticeModeId[];
}

export interface PracticePack {
  format: 'mfc-practice-pack/1';
  id: string;
  slug: string;
  exportedAt: string;
  subject: Subject;
  grade: number;
  title: string;
  subtitle: string;
  school: string;
  className: string;
  date: string;
  teacherNotes?: string;
  customTags: string[];
  totalPoints: number;
  questionCount: number;
  estimatedMinutes: number;
  tagIndex: PracticeTagIndex;
  vocabulary: PracticeVocabItem[];
  sections: PracticeSection[];
}

export interface PracticePackBundle {
  format: 'mfc-practice-bundle/1';
  exportedAt: string;
  packs: PracticePack[];
}
```

---

## 4. Visual Identity & UX Polish

* **Aesthetic:** **"Cozy Arcade / Modern Game Boy"** — vibrant soft gradients, crisp rounded cards (`rounded-2xl`), tactile 3D pressable buttons (`border-b-4 active:border-b-0 active:translate-y-1`), smooth micro-animations, and celebratory confetti on egg hatches / evolutions / ≥ 80% scores.
* **Consistent German Grammar Color System (Everywhere in the UI):**
  * `der` (Maskulin) → **Blue** (`sky-500` / `blue-600`)
  * `die` (Feminin) → **Rose/Red** (`rose-500` / `red-500`)
  * `das` (Neutrum) → **Emerald/Green** (`emerald-500` / `green-600`)
  * `Verben & Grammatik` → **Amber/Gold** (`amber-500` / `yellow-500`)
* **German Text-to-Speech (`src/utils/tts.ts`):** Uses `window.speechSynthesis` with `lang = 'de-DE'` so students can hear any German word or sentence with 1 tap (with a mute toggle in the header).
* **Web Audio Arcade SFX (`src/utils/sfx.ts`):** Lightweight procedural synth sounds (chime on correct, soft buzz on wrong, level-up fanfare on evolution/egg hatch) — zero audio files needed, muteable in the header.
* **Always-Ready Umlaut Bar (`UmlautBar.tsx`):** Whenever a typing input is visible, display quick-tap buttons for `ä`, `ö`, `ü`, `ß`, `Ä`, `Ö`, `Ü`.
* **Mobile & Tablet First:** All games must work smoothly with both touch/tap and desktop keyboard shortcuts (`1/2/3`, arrow keys, `Enter`).

---

## 5. Core Mode 1: Frictionless One-Question-Per-Screen Test Runner

Accessible right from the pack's **Prüfung** tab with two modes:
* **Trainingsmodus (Guided & Fast):**
  * Shows **1 question per screen** with a clean top progress bar (`Aufgabe 4 / 18`) and combo counter.
  * **Minimal Input Controls:**
    * `article_plural` → 3 big color-coded buttons (`der`, `die`, `das`) + optional plural chips/input.
    * `translation` → toggle between **Schnell-Auswahl (4 tiles)** and **Tippen (Exam)**.
    * `matching` → tap-to-connect chips (zero typing).
    * `cloze` → tap word-bank chips into the blank (or type).
    * `odd_one_out` → tap the impostor card.
    * `fill_blank` → toggle between **Auswahl (`distractors`)** and **Tippen** (with `secondaryBlank` support for Perfekt `haben/sein` + `Partizip II`).
    * `sentence_combine` / `sentence_rewrite` → tap shuffled `wordTokens[]` to assemble the sentence (with optional typing toggle).
    * `capitalization` → tap words to toggle uppercase/lowercase.
    * `reading_tf` → passage + thumb-friendly `Richtig` / `Falsch` buttons.
    * `writing_prompt` / `oral_presentation` → interactive checklist + word counter / cue cards.
  * Instant feedback, grammar `explanation`, German TTS button, and `+XP` reward per question.
* **Prüfungsmodus (Boss Battle Simulation):**
  * Framed as a **Gym / Endboss Battle** where the student's active WortMon buddy cheers them on!
  * Timed, no hints until submission, awards exact `question.points`, breaks down score by section and skill tag, and awards a **Gym Badge PNG** for scoring ≥ 80%.

---

## 6. Core Mode 2: Gamified Minigame Arcade (Mapped by Question Type)

On the **Spiele (Arcade)** tab, display unlocked minigames based on `pack.tagIndex.supportedModes` and `pack.vocabulary`. Every game feeds XP, Egg Progress, Skill Mastery, and Vocab Mastery:

| Game Name | Question Types / Data | Addictive Mechanic |
| :--- | :--- | :--- |
| **Artikel-Fall** | `article_plural` + `vocabulary` (nouns) | **Tetris / Falling Words:** Nouns fall from the top; steer with `←` (`der` blue), `↓` (`die` rose), `→` (`das` green) or tap lanes before the word hits bottom. Speed rises with combo! |
| **Plural-Schmiede** | `article_plural` + `vocabulary` (nouns w/ plural) | **Conveyor Forge:** Singular noun + 3–4 plural endings/forms; tap the right hammer to forge the plural! |
| **Wort-Runner** | `translation` + `vocabulary` | **3-Lane Endless Runner:** Your WortMon PNG sprite runs along 3 lanes; Spanish prompt at top, 3 German gates (`targetText` + `distractors`) approach — switch lanes to smash through the right gate! |
| **Wortle** | `vocabulary` (4–9 letter German words) | **Wordle-style Puzzle:** Guess the German word from the pack using the Spanish translation as a clue, with green/yellow/gray letter feedback (teaches spelling & umlauts). |
| **Paar-Blitz** | `matching` + `vocabulary` | **Speed Tile Clear:** Grid of mixed German/Spanish cards; tap matching pairs to clear with a `x2/x3/x5` fever multiplier and countdown timer. |
| **Lücken-Kanone** | `cloze` | **Word Bubble Shooter:** Sentence at top with glowing blank; floating word-bank bubbles drift across — tap/shoot the right word into the gap and hear the sentence read aloud! |
| **Wort-Impostor** (+ **4×4 Connections**) | `odd_one_out` + multi-category `vocabulary` | **Impostor Lineup:** 4 character cards hold words — tap the impostor to eject them! Bonus: when a pack has 4+ categories, unlock a **NYT Connections** 4×4 word-grouping board. |
| **Grammatik-Turm** | `fill_blank` (`Präsens`, `Modalverben`, `Präteritum`, `Präpositionen`, `Adjektivdeklination`, `W-Fragen`) | **Monster Battle:** Wild WortMon attacks! Pick the right grammar form to cast a spell (`distractors[]`), or switch to **Tippen** for a **2× Critical Hit**. Wrong answers show the grammar `explanation`. |
| **Perfekt-Zug** | `fill_blank` (`de.grammar.perfekt` w/ `secondaryBlank`) | **Two-Slot Train Builder:** Visually teaches German *Satzklammer* — snap the **Lokomotive** (`haben/sein`) into Position 2 and the **Waggon** (`Partizip II`) at the very end of the sentence! |
| **Satz-Magnet** | `sentence_combine` (`Nebensätze`) & `sentence_rewrite` | **Word-Tile Builder + Verb Magnet:** Tap scrambled `wordTokens[]` to build the sentence. Connectors (`weil`, `dass`, `wenn`) show a glowing magnet animation pulling the verb to the end! |
| **Groß-Jagd** | `capitalization` | **Tap-to-Pop Capitalizer:** Every word is a tappable bubble. Tap nouns & sentence starters to inflate their first letter into a glowing capital. Live counter (`3 / 4 gefunden`). |
| **Text-Detektiv** | `reading_tf` | **Case File Clues:** Split-screen reader where students click sentences to highlight evidence in neon yellow, then stamp each statement with an animated **RICHTIG** or **FALSCH** stamp. |
| **Brief-Werkstatt** | `writing_prompt` | **Quest Studio:** Live word-count fuel gauge toward `minWords`, checkable Leitpunkte quests, clickable **Vokabel-Booster** sidebar (bonus XP for using pack vocabulary!), and rubric self-check. |
| **Bühnen-Probe** | `oral_presentation` | **Stage Cue Cards:** 7 swipeable presentation cards, countdown timer, and optional local browser audio self-recording (`MediaRecorder`, never uploaded). |
| **Rechen-Blitz** | `math_input` | **Math Arcade:** Monster Battle / Streak Combo using rendered `FigureSpec` SVGs and step-by-step hints. |
| **Schwächen-Trainer (Smart Drill)** | Any question/vocab with mastery < 70% | **Zero-AI Adaptive Drill:** Automatically pulls the student's weakest skills and forgotten words into a rapid 10-question booster round. |

---

## 7. WortMon Creature Collection (Full 44-Image Roster — NO SVGs!)

All creature, egg, and badge visuals MUST be **generated image sprites** stored in `public/creatures/` and `public/badges/` with a unified art style (**cel-shaded anime chibi monster game sprite**, bold clean dark ink outlines, plain solid white background). **Do NOT hand-draw SVG creatures.**

> **Background Tip:** Generated images on plain white blend cleanly onto light cards via CSS `mix-blend-multiply`, OR run a quick build-time Node/Python script to flood-fill remove the outer white background into transparent `.png` sprites.

### Full Roster: 44 Generated Images Total
* **36 Creatures** = **4 Elements × 3 Evolutionary Lines × 3 Stages**
* **4 Element Eggs** (`egg-der.png`, `egg-die.png`, `egg-das.png`, `egg-gram.png`)
* **4 Badges / Trophies** (`badge-exam.png`, `badge-vocab.png`, `badge-grammar.png`, `badge-streak.png`)

#### 1. `der` — Wasser / Blau (Maskulin) — 9 Creatures
| File (`public/creatures/...`) | Name | Stage | Creature Concept | Unlock / Evolution Rule |
| :--- | :--- | :---: | :--- | :--- |
| `der-a1.png` | **Blubbi** | 1 | Baby sapphire water axolotl-otter with droplet ears | Hatch Blue Egg #1 (10 correct `der`/vocab answers) |
| `der-a2.png` | **Stromix** | 2 | Sleek aqua wave-otter with water-crest fins | 55% mastery in `vocab:article` |
| `der-a3.png` | **Aquaron** | 3 | Majestic royal-blue sea-guardian otter-dragon | 85% mastery in `vocab:article` |
| `der-b1.png` | **Platschi** | 1 | Chubby blue raindrop penguin chick with bubble scarf | Hatch Blue Egg #2 (25 correct `der`/vocab answers) |
| `der-b2.png` | **Gletschix** | 2 | Cool frost-wave penguin with ice-crystal crest | 60% mastery in `vocab:translation` |
| `der-b3.png` | **Poseidonix** | 3 | Armored glacial emperor penguin with water aura | 85% mastery in `vocab:translation` |
| `der-c1.png` | **Flossi** | 1 | Tiny glowing blue koi-shark pup with starry fins | Hatch Blue Egg #3 (45 correct `der`/vocab answers) |
| `der-c2.png` | **Tiefblau** | 2 | Swift cobalt reef-leviathan with glowing gills | 65% overall vocab mastery |
| `der-c3.png` | **Ozeanor** | 3 | Legendary sapphire tidal serpent with pearl crown | 90% overall vocab mastery |

#### 2. `die` — Feuer / Rot (Feminin) — 9 Creatures
| File (`public/creatures/...`) | Name | Stage | Creature Concept | Unlock / Evolution Rule |
| :--- | :--- | :---: | :--- | :--- |
| `die-a1.png` | **Funki** | 1 | Cute crimson-rose ember fox with flame ears | Hatch Red Egg #1 (10 correct `die`/vocab answers) |
| `die-a2.png` | **Flammora** | 2 | Agile twin-tailed flame fox with glowing rose mane | 55% mastery in `vocab:matching` |
| `die-a3.png` | **Pyronix** | 3 | Regal nine-flare phoenix-fox with golden embers | 85% mastery in `vocab:matching` |
| `die-b1.png` | **Glühi** | 1 | Round ruby fire-chick with spark crest | Hatch Red Egg #2 (25 correct `die`/vocab answers) |
| `die-b2.png` | **Sonnara** | 2 | Radiant rose-orange flame falcon with fiery wings | 60% mastery in `vocab:context` |
| `die-b3.png` | **Solarix** | 3 | Mythic crimson solar phoenix with halo rings | 85% mastery in `vocab:context` |
| `die-c1.png` | **Lavi** | 1 | Playful baby magma-kitten with glowing ember paws | Hatch Red Egg #3 (45 correct `die`/vocab answers) |
| `die-c2.png` | **Vulkana** | 2 | Fierce ruby flame-lynx with molten collar | Complete 3 Vocab Minigames at ≥ 75% |
| `die-c3.png` | **Infernora** | 3 | Noble scarlet flame-lioness with crown of sparks | Complete 5 Vocab Minigames at ≥ 85% |

#### 3. `das` — Pflanze / Grün (Neutrum) — 9 Creatures
| File (`public/creatures/...`) | Name | Stage | Creature Concept | Unlock / Evolution Rule |
| :--- | :--- | :---: | :--- | :--- |
| `das-a1.png` | **Sprossi** | 1 | Cute emerald leaf-turtle with two-leaf head sprout | Hatch Green Egg #1 (10 correct `das`/vocab answers) |
| `das-a2.png` | **Blattino** | 2 | Sturdy moss-shell tortoise with blooming vine back | 55% mastery in `vocab:plural` |
| `das-a3.png` | **Floragon** | 3 | Ancient emerald forest-turtle dragon with flower canopy | 85% mastery in `vocab:plural` |
| `das-b1.png` | **Knospa** | 1 | Tiny mint-green forest bunny with clover ears | Hatch Green Egg #2 (25 correct `das`/vocab answers) |
| `das-b2.png` | **Kleevix** | 2 | Nimble meadow hare with swirling leaf cape | 60% mastery in `vocab:categorization` |
| `das-b3.png` | **Sylvanor** | 3 | Ethereal jade woodland spirit-stag with glowing antlers | 85% mastery in `vocab:categorization` |
| `das-c1.png` | **Moosi** | 1 | Chubby lime-green acorn frog with glowing dewdrop | Hatch Green Egg #3 (45 correct `das`/vocab answers) |
| `das-c2.png` | **Ranko** | 2 | Agile jungle vine-gecko with emerald crest | Reach 15-answer combo streak |
| `das-c3.png` | **Dschungelix** | 3 | Grand emerald bamboo-dragon with floating petals | Reach 30-answer combo streak |

#### 4. `Grammatik` — Elektro / Gold (Verben, Satzbau & Prüfung) — 9 Creatures
| File (`public/creatures/...`) | Name | Stage | Creature Concept | Unlock / Evolution Rule |
| :--- | :--- | :---: | :--- | :--- |
| `gram-a1.png` | **Zappi** | 1 | Cute golden spark-owl with lightning-bolt ear tufts | Hatch Gold Egg #1 (10 correct grammar answers) |
| `gram-a2.png` | **Voltrix** | 2 | Sleek amber storm-owl with glowing star wings | 55% average across grammar skills |
| `gram-a3.png` | **Kronovolt** | 3 | Majestic golden thunder-owl sage with floating runes | 85% average across grammar skills |
| `gram-b1.png` | **Blinzi** | 1 | Tiny cheerful yellow spark-squirrel with bolt tail | Hatch Gold Egg #2 (25 correct grammar answers) |
| `gram-b2.png` | **Blitzko** | 2 | Fast golden-navy lightning cheetah cub | 65% mastery in `grammar:perfekt` or `grammar:nebensaetze` |
| `gram-b3.png` | **Tempestix** | 3 | Legendary gilded thunder-griffin with lightning mane | 85% mastery in `grammar:perfekt` or `grammar:nebensaetze` |
| `gram-c1.png` | **Klicki** | 1 | Adorable golden clockwork-robot puppy with star antenna | Hatch Gold Egg #3 (45 correct grammar/exam answers) |
| `gram-c2.png` | **Logix** | 2 | Gleaming amber crystal-golem with glowing gears | Complete Reading Lab or Writing/Oral Studio |
| `gram-c3.png` | **Meisterion** | 3 | Radiant golden celestial dragon of mastery | Score ≥ 80% in Exam Simulation (Boss Battle) |

#### 5. Eggs & Badges — 8 Images
| File (`public/...`) | Name | Purpose |
| :--- | :--- | :--- |
| `creatures/egg-der.png` | **Blaues Wort-Ei** | Sapphire blue egg with glowing water-droplet swirls |
| `creatures/egg-die.png` | **Rotes Wort-Ei** | Crimson-rose egg with glowing flame patterns |
| `creatures/egg-das.png` | **Grünes Wort-Ei** | Emerald green egg with glowing leaf-vine patterns |
| `creatures/egg-gram.png` | **Goldenes Grammatik-Ei** | Golden amber egg with glowing lightning-star patterns |
| `badges/badge-exam.png` | **Prüfungs-Meister** | Gold Gym Badge for scoring ≥ 80% in Exam Simulation (also printed on Teacher Report!) |
| `badges/badge-vocab.png` | **Wortschatz-Held** | Sapphire & Emerald medal for ≥ 85% mastery of `inTest` vocabulary |
| `badges/badge-grammar.png` | **Grammatik-Ass** | Golden lightning crest for ≥ 85% mastery across grammar skill tags |
| `badges/badge-streak.png` | **Fleiß-Orden** | Flame star badge for completing 4+ different minigames in one pack |

### Image Generation Style Prompt (Keep All 44 Images 100% Cohesive)
When generating every creature/egg/badge image, use this exact style suffix:
> *"Cute 2D collectible monster game sprite of [subject], cel-shaded anime chibi monster style like modern indie creature-collector games, bold clean dark ink outlines, vibrant [element color] palette, centered full-body pose, big expressive eyes, plain solid white background, no text, no watermark, crisp game asset icon."*

### Word-Dex & Buddy System
* Students pick any unlocked creature as their **Active Buddy** (shown cheering on the dashboard, running in *Wort-Runner*, and battling in *Grammatik-Turm*).
* Clicking any creature in **Meine WortMons** opens its **Wort-Dex Card** showing its sprite, evolution stage (`1/3`, `2/3`, `3/3`), next evolution requirement, and the vocabulary words / skill tags it guards. Locked creatures appear as mysterious dark silhouettes (`brightness-0 opacity-25`) to spark curiosity!

---

## 8. Student Analytics & Printable Teacher Report

### Data Tracked in `localStorage` (per Pack)
* Student profile: `studentName`, `className`
* Per-question attempts: `{ attempts, correct, lastResult, lastAnsweredAt, timeMs }`
* Per-skill mastery (aggregated via `question.tags.skills[]`): accuracy %, attempts, status (`Nicht geübt` / `In Arbeit` / `Sicher ≥ 80%`)
* Per-vocabulary word mastery (via `question.tags.vocabIds[]` + flashcards/games): `{ seen, correct, streak, box: 1|2|3|4 }`
* Mode & Exam Simulation log: `{ date, mode, durationSec, scorePct, earnedPoints, totalPoints }`
* WortMon progression: `xp`, `coins`, `eggProgress`, `unlockedCreatures`, `activeBuddyId`, `badges`

### Test-Readiness Score (0–100%)
* **50%** — Average accuracy across all `pack.tagIndex.skills`
* **30%** — Percentage of `inTest` vocabulary words at ≥ 80% accuracy
* **20%** — Best Exam Simulation score (or question coverage % if no simulation taken yet)

### Printable 1-Page Teacher Summary (`<PrintableStudyReport />` via `window.print()`)
Clean `@media print` A4 layout (hiding all app chrome/buttons):
1. **Header:** Student Name, Class, Pack Title, Date Printed, Total Study Time, Readiness Score (`0–100%`), and earned Gym Badge PNG (if unlocked).
2. **Skill Tag Breakdown Table:** Every skill in `pack.tagIndex.skills` with attempts, accuracy %, and color-coded mastery bar.
3. **Vocabulary Heatlist:** Count of mastered vs. needs-review words + compact list of top **"Noch üben"** words (`deFull → es`).
4. **Practice & Exam Log:** Modes completed, best Exam Simulation score (`X / totalPoints`), and optional Writing Studio text/word count.

---

## 9. Parallel Build Plan (Phase 1 First → Phases 2, 3A, 3B, 4 Simultaneously!)

To build the **complete app** fast with zero file conflicts:

### Step 1 — Phase 1 (Run First, Sequentially)
* Scaffold Vite + React + TypeScript + Tailwind + `netlify.toml`.
* Create shared contracts & utilities: `src/types/practicePack.ts`, `src/utils/packLoader.ts`, `src/utils/grading.ts`, `src/utils/storage.ts`, `src/utils/tts.ts`, `src/utils/sfx.ts`, `src/components/UmlautBar.tsx`, and 1 rich sample German A2 pack in `public/packs/`.
* Build the Pack Library + the **One-Question-Per-Screen Test Runner** (Guided Training Mode + Exam Simulation Mode) supporting all 13 `questionType`s.
* Define a clean shared `MinigameProps` interface (`{ pack, activeBuddy, onRecordAttempt, onCompleteSession, onBack }`) so all parallel workers plug in cleanly!

### Step 2 — Run Phases 2, 3A, 3B, and 4 **Simultaneously** (In Parallel!)
Because each worker owns its own isolated folder, you can launch all 4 at once:
* **Worker A — Phase 2 (`public/creatures/`, `public/badges/`, `src/wortmon/`):**
  * Generate all **44 cohesive PNG sprites** (36 creatures + 4 element eggs + 4 badges) in parallel batches.
  * Build `src/wortmon/catalog.ts`, `src/wortmon/progression.ts`, `EggHatchModal.tsx`, `EvolutionModal.tsx`, and `WortDexView.tsx`.
* **Worker B — Phase 3A (`src/modes/vocab/`):**
  * Build all Vocab Minigames: *Artikel-Fall*, *Plural-Schmiede*, *Wort-Runner*, *Wortle*, *Paar-Blitz*, *Lücken-Kanone*, *Wort-Impostor + 4×4 Connections*, and *Karteikarten + Audio*.
* **Worker C — Phase 3B (`src/modes/grammar/`):**
  * Build all Grammar, Exam & Math Minigames: *Grammatik-Turm*, *Perfekt-Zug*, *Satz-Magnet*, *Groß-Jagd*, *Text-Detektiv*, *Brief-Werkstatt*, *Bühnen-Probe*, and *Rechen-Blitz*.
* **Worker D — Phase 4 (`src/views/AnalyticsView.tsx`, `src/modes/SmartDrillMode.tsx`, `src/components/PrintableStudyReport.tsx`):**
  * Build the **Readiness Score** dashboard, **Schwächen-Trainer (Smart Weak-Spot Drill)**, Vocabulary Mastery Heatlist, and the clean A4 **`<PrintableStudyReport />`** (`window.print()`).

### Step 3 — Final Integration Pass (5 Minutes)
* Wire all minigames, Wort-Dex, Egg/Evolution modals, and Printable Report into `App.tsx` and the Pack Dashboard tabs (`Prüfung`, `Spiele`, `Meine WortMons & Bericht`), then run `npm run build` and test with `npm run dev`!
