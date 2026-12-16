import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Keyboard,
  MousePointerClick,
  TrainFront,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import type { MinigameProps } from '../../types/minigame';
import type { PracticeQuestion } from '../../types/practicePack';
import { UmlautBar } from '../../components/UmlautBar';
import {
  matchesAcceptedAnswer,
  roundPoints,
  shuffleArray,
} from '../../utils/grading';
import { flattenQuestions } from '../../utils/packLoader';
import { playCorrect, playFanfare, playTap, playWrong } from '../../utils/sfx';
import { speakGerman, stopSpeaking } from '../../utils/tts';
import {
  GrammarArcadeHeader,
  GrammarEmptyState,
  GrammarSummaryCard,
} from './grammarShared';

type FillBlankPayload = Extract<PracticeQuestion['interactive'], { type: 'fill_blank' }>;

interface PerfektItem {
  question: PracticeQuestion;
  sentenceWithBlank: string;
  lokomotive: string; // haben / sein (Position 2)
  waggon: string; // Partizip II (Satzende)
  waggonLabel: string;
  cue?: string;
  distractors: string[];
}

const AUXILIARY_PAIRS: Record<string, string[]> = {
  habe: ['bin', 'hat', 'hast'],
  hast: ['bist', 'hat', 'habe'],
  hat: ['ist', 'habe', 'haben'],
  haben: ['sind', 'hat', 'habt'],
  habt: ['seid', 'haben', 'hat'],
  bin: ['habe', 'ist', 'bist'],
  bist: ['hast', 'ist', 'bin'],
  ist: ['hat', 'sind', 'bin'],
  sind: ['haben', 'ist', 'seid'],
  seid: ['habt', 'sind', 'ist'],
};

const ALL_AUXILIARIES = ['habe', 'hast', 'hat', 'haben', 'habt', 'bin', 'bist', 'ist', 'sind', 'seid'];

function extractPerfektItems(questions: PracticeQuestion[]): PerfektItem[] {
  const items: PerfektItem[] = [];
  for (const q of questions) {
    if (q.interactive.type !== 'fill_blank') continue;
    const p: FillBlankPayload = q.interactive;
    const isPerfektTagged =
      Boolean(p.secondaryBlank) ||
      q.generatorId.toLowerCase().includes('perfekt') ||
      q.tags.skills.some((s) => s.toLowerCase().includes('perfekt'));

    if (!isPerfektTagged) continue;

    if (p.secondaryBlank) {
      items.push({
        question: q,
        sentenceWithBlank: p.sentenceWithBlank,
        lokomotive: p.blankAnswer.trim(),
        waggon: p.secondaryBlank.answer.trim(),
        waggonLabel: p.secondaryBlank.label || 'Partizip II',
        cue: p.cue,
        distractors: p.distractors,
      });
    } else {
      const parts = p.blankAnswer.trim().split(/\s+/);
      if (parts.length >= 2) {
        items.push({
          question: q,
          sentenceWithBlank: p.sentenceWithBlank,
          lokomotive: parts[0],
          waggon: parts.slice(1).join(' '),
          waggonLabel: 'Partizip II',
          cue: p.cue,
          distractors: p.distractors,
        });
      }
    }
  }
  return items;
}

function buildSentenceSegments(sentence: string): [string, string, string] {
  const matches = sentence.split(/_+/);
  if (matches.length >= 3) {
    return [matches[0], matches[1], matches.slice(2).join('')];
  }
  if (matches.length === 2) {
    return [matches[0], matches[1].replace(/[.!?]+$/, ''), '.'];
  }
  return [sentence, '', '.'];
}

export function PerfektZugGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const { t } = useI18n();
  const perfektItems = useMemo(
    () => extractPerfektItems(flattenQuestions(pack).map((f) => f.question)),
    [pack]
  );

  const [index, setIndex] = useState(0);
  const [inputMode, setInputMode] = useState<'choice' | 'typing'>('choice');
  const [selectedLok, setSelectedLok] = useState('');
  const [selectedWag, setSelectedWag] = useState('');
  const [activeInput, setActiveInput] = useState<'lok' | 'wag'>('lok');
  const [checked, setChecked] = useState<{
    lokOk: boolean;
    wagOk: boolean;
    fullSentence: string;
  } | null>(null);
  const [trainDeparting, setTrainDeparting] = useState(false);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);

  const lokRef = useRef<HTMLInputElement | null>(null);
  const wagRef = useRef<HTMLInputElement | null>(null);
  const startRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(Date.now());

  const item = perfektItems[index];
  const totalPoints = useMemo(
    () => perfektItems.reduce((sum, it) => sum + it.question.points, 0),
    [perfektItems]
  );

  const lokChoices = useMemo(() => {
    if (!item) return [];
    const key = item.lokomotive.toLowerCase();
    const pool = new Set<string>([item.lokomotive]);
    const suggested = AUXILIARY_PAIRS[key] ?? ['hat', 'ist', 'haben', 'sind'];
    for (const s of suggested) {
      pool.add(s);
      if (pool.size >= 4) break;
    }
    for (const aux of ALL_AUXILIARIES) {
      if (pool.size >= 4) break;
      pool.add(aux);
    }
    return shuffleArray(Array.from(pool)).slice(0, 4);
  }, [item]);

  const wagChoices = useMemo(() => {
    if (!item) return [];
    const pool = new Set<string>([item.waggon]);
    for (const d of item.distractors) {
      const cleaned = d.trim();
      if (cleaned && !ALL_AUXILIARIES.includes(cleaned.toLowerCase())) {
        pool.add(cleaned);
      }
      if (pool.size >= 4) break;
    }
    for (const other of perfektItems) {
      if (pool.size >= 4) break;
      pool.add(other.waggon);
    }
    const fallbacks = ['gemacht', 'gefahren', 'gespielt', 'gegessen', 'gegangen'];
    for (const fb of fallbacks) {
      if (pool.size >= 4) break;
      pool.add(fb);
    }
    return shuffleArray(Array.from(pool)).slice(0, 4);
  }, [item, perfektItems]);

  useEffect(() => {
    if (finished || perfektItems.length === 0) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [finished, perfektItems.length]);

  useEffect(() => {
    startRef.current = Date.now();
    setSelectedLok('');
    setSelectedWag('');
    setChecked(null);
    setTrainDeparting(false);
    setActiveInput('lok');
  }, [index, inputMode]);

  useEffect(() => () => stopSpeaking(), []);

  if (perfektItems.length === 0 || !item) {
    return (
      <GrammarEmptyState
        title="Perfekt-Zug"
        message="Dieses Übungspaket enthält keine Perfekt-Aufgaben (haben/sein + Partizip II)."
        onBack={onBack}
      />
    );
  }

  const [beforeLok, middleText, afterWag] = buildSentenceSegments(item.sentenceWithBlank);

  const handleCheck = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (checked || !selectedLok.trim() || !selectedWag.trim()) return;

    const lokOk = matchesAcceptedAnswer(selectedLok, [item.lokomotive]);
    const wagOk = matchesAcceptedAnswer(selectedWag, [item.waggon]);
    const allOk = lokOk && wagOk;
    const partialPts = allOk
      ? item.question.points
      : lokOk || wagOk
      ? roundPoints(item.question.points * 0.5)
      : 0;

    const fullSentence = `${beforeLok}${item.lokomotive}${middleText}${item.waggon}${afterWag}`
      .replace(/\s+/g, ' ')
      .trim();

    const nextCombo = allOk ? combo + 1 : 0;
    setCombo(nextCombo);
    if (nextCombo > bestCombo) setBestCombo(nextCombo);

    if (allOk) {
      setTrainDeparting(true);
      playCorrect(nextCombo);
      setXpEarned((x) => x + (inputMode === 'typing' ? 28 : 18) + Math.min(nextCombo, 8) * 2);
      speakGerman(fullSentence);
    } else {
      playWrong();
      setXpEarned((x) => x + (lokOk || wagOk ? 8 : 3));
    }

    setEarnedPoints((p) => roundPoints(p + partialPts));
    setChecked({ lokOk, wagOk, fullSentence });

    onRecordAttempt({
      questionId: item.question.id,
      skillIds: item.question.tags.skills,
      vocabIds: item.question.tags.vocabIds,
      correct: allOk,
      pointsEarned: partialPts,
      pointsPossible: item.question.points,
      timeMs: Date.now() - startRef.current,
      element: 'gram',
      xpBonus: allOk && inputMode === 'typing' ? 10 : 0,
    });
  };

  const handleNext = () => {
    playTap();
    stopSpeaking();
    if (index + 1 >= perfektItems.length) {
      const durationSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
      const scorePct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 100;
      setFinished(true);
      playFanfare();
      onCompleteSession({
        mode: 'fill-blank-sprint',
        durationSec,
        scorePct,
        earnedPoints,
        totalPoints,
      });
    } else {
      setIndex((i) => i + 1);
    }
  };

  const handleReplay = () => {
    setIndex(0);
    setCombo(0);
    setBestCombo(0);
    setXpEarned(0);
    setEarnedPoints(0);
    setElapsedSec(0);
    setChecked(null);
    setFinished(false);
    sessionStartRef.current = Date.now();
  };

  const handleInsertUmlaut = (char: string) => {
    if (activeInput === 'lok') {
      setSelectedLok((v) => v + char);
      lokRef.current?.focus();
    } else {
      setSelectedWag((v) => v + char);
      wagRef.current?.focus();
    }
  };

  if (finished) {
    const scorePct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 100;
    return (
      <GrammarSummaryCard
        title="Perfekt-Zug angekommen!"
        subtitle={t('game.perfekt-zug.done')}
        scorePct={scorePct}
        earnedPoints={earnedPoints}
        totalPoints={totalPoints}
        xpEarned={xpEarned}
        bestCombo={bestCombo}
        durationSec={elapsedSec}
        activeBuddy={activeBuddy}
        onReplay={handleReplay}
        onBack={onBack}
      />
    );
  }

  return (
    <div className="max-w-3xl mx-auto pb-10">
      <GrammarArcadeHeader
        title="Perfekt-Zug"
        subtitle={t('game.perfekt-zug.how')}
        badgeText="Satzklammer"
        currentStep={index}
        totalSteps={perfektItems.length}
        combo={combo}
        xpEarned={xpEarned}
        elapsedSec={elapsedSec}
        accentGradient="from-sky-500 to-amber-500"
        onBack={onBack}
      />

      {/* Train Track & Satzklammer Visual */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-5 sm:p-7 mb-5 animate-pop-in">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              disabled={Boolean(checked)}
              onClick={() => {
                playTap();
                setInputMode('choice');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold cursor-pointer ${
                inputMode === 'choice'
                  ? 'bg-white text-slate-800 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              <MousePointerClick className="w-4 h-4 text-sky-500" />
              {t('common.modeTrainCards')}
            </button>
            <button
              type="button"
              disabled={Boolean(checked)}
              onClick={() => {
                playTap();
                setInputMode('typing');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold cursor-pointer ${
                inputMode === 'typing'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              <Keyboard className="w-4 h-4" />
              {t('common.modeTypeBonus')}
            </button>
          </div>

          {item.cue && (
            <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-extrabold text-xs border border-amber-200">
              Verb: {item.cue}
            </span>
          )}
        </div>

        {/* Satzklammer Arch */}
        <div
          className={`rounded-2xl bg-gradient-to-br from-sky-50 via-white to-amber-50 border-2 border-sky-200 p-4 sm:p-5 transition-transform duration-500 ${
            trainDeparting ? 'translate-x-2' : ''
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-3">
            <span className="text-sky-600 flex items-center gap-1">
              <TrainFront className="w-4 h-4" /> Position 2: Lokomotive (haben/sein)
            </span>
            <span className="text-amber-600">Satzende: Waggon ({item.waggonLabel}) 🚃</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-display text-lg sm:text-2xl font-bold text-slate-800 leading-relaxed">
            <span>{beforeLok}</span>

            {/* Lokomotive Slot */}
            <span
              className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-xl border-2 border-b-4 transition-all ${
                checked
                  ? checked.lokOk
                    ? 'bg-emerald-100 border-emerald-400 text-emerald-800'
                    : 'bg-rose-100 border-rose-400 text-rose-800'
                  : selectedLok
                  ? 'bg-sky-500 border-sky-700 text-white'
                  : 'bg-sky-50 border-dashed border-sky-400 text-sky-600'
              }`}
            >
              🚂 {selectedLok || 'haben / sein'}
            </span>

            <span>{middleText}</span>

            {/* Waggon Slot */}
            <span
              className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-xl border-2 border-b-4 transition-all ${
                checked
                  ? checked.wagOk
                    ? 'bg-emerald-100 border-emerald-400 text-emerald-800'
                    : 'bg-rose-100 border-rose-400 text-rose-800'
                  : selectedWag
                  ? 'bg-amber-500 border-amber-700 text-white'
                  : 'bg-amber-50 border-dashed border-amber-400 text-amber-600'
              }`}
            >
              🚃 {selectedWag || 'Partizip II'}
            </span>

            <span>{afterWag}</span>
          </div>

          {/* Rail line */}
          <div className="mt-4 h-2 w-full rounded-full bg-slate-200 relative overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r from-sky-500 to-amber-500 transition-all duration-500 ${
                selectedLok && selectedWag ? 'w-full' : selectedLok || selectedWag ? 'w-1/2' : 'w-8'
              }`}
            />
          </div>
        </div>

        {/* Choice Mode Depots */}
        {inputMode === 'choice' && !checked && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-sky-50/70 border-2 border-sky-200 p-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-sky-700 mb-3">
                1. Lokomotive wählen (Position 2)
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {lokChoices.map((opt) => {
                  const active = selectedLok === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        playTap();
                        setSelectedLok(opt);
                      }}
                      className={`arcade-btn px-3 py-2.5 rounded-xl font-extrabold text-base border-2 border-b-4 cursor-pointer ${
                        active
                          ? 'bg-sky-500 text-white border-sky-600 border-b-sky-800'
                          : 'bg-white text-slate-800 border-sky-200 border-b-sky-300 hover:bg-sky-100'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl bg-amber-50/70 border-2 border-amber-200 p-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-amber-700 mb-3">
                2. Waggon ankoppeln (Satzende)
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {wagChoices.map((opt) => {
                  const active = selectedWag === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        playTap();
                        setSelectedWag(opt);
                      }}
                      className={`arcade-btn px-3 py-2.5 rounded-xl font-extrabold text-base border-2 border-b-4 cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-white border-amber-600 border-b-amber-800'
                          : 'bg-white text-slate-800 border-amber-200 border-b-amber-300 hover:bg-amber-100'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Typing Mode */}
        {inputMode === 'typing' && !checked && (
          <form onSubmit={handleCheck} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold uppercase text-sky-700 mb-1">
                  🚂 Lokomotive (haben / sein)
                </label>
                <input
                  ref={lokRef}
                  type="text"
                  value={selectedLok}
                  onFocus={() => setActiveInput('lok')}
                  onChange={(e) => setSelectedLok(e.target.value)}
                  placeholder="z. B. hat / ist"
                  className="w-full px-4 py-3 rounded-xl border-2 border-sky-300 focus:border-sky-500 focus:outline-none font-bold text-lg bg-sky-50/40"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold uppercase text-amber-700 mb-1">
                  🚃 Waggon ({item.waggonLabel})
                </label>
                <input
                  ref={wagRef}
                  type="text"
                  value={selectedWag}
                  onFocus={() => setActiveInput('wag')}
                  onChange={(e) => setSelectedWag(e.target.value)}
                  placeholder="z. B. gespielt / gefahren"
                  className="w-full px-4 py-3 rounded-xl border-2 border-amber-300 focus:border-amber-500 focus:outline-none font-bold text-lg bg-amber-50/40"
                />
              </div>
            </div>
            <UmlautBar onInsert={handleInsertUmlaut} />
          </form>
        )}

        {/* Action Button */}
        {!checked && (
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              disabled={!selectedLok.trim() || !selectedWag.trim()}
              onClick={() => handleCheck()}
              className="arcade-btn inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-45 text-white font-extrabold text-base border-2 border-emerald-600 border-b-4 border-b-emerald-800 cursor-pointer"
            >
              <TrainFront className="w-5 h-5" />
              Zug abfahren!
            </button>
          </div>
        )}

        {/* Feedback */}
        {checked && (
          <div
            className={`mt-6 rounded-2xl p-4 sm:p-5 border-2 animate-pop-in ${
              checked.lokOk && checked.wagOk
                ? 'bg-emerald-50 border-emerald-300'
                : 'bg-amber-50 border-amber-300'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 font-display text-lg font-bold text-slate-800">
                {checked.lokOk && checked.wagOk ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="text-emerald-700">Perfekte Satzklammer! Zug fährt ab! 🚂</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-rose-500" />
                    <span className="text-rose-700">
                      Richtig: <strong>{item.lokomotive}</strong> ... <strong>{item.waggon}</strong>
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => speakGerman(checked.fullSentence)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-sky-500" />
                Satz anhören
              </button>
            </div>

            {item.question.explanation && (
              <div className="mt-2 flex items-start gap-2 rounded-xl bg-white/90 border border-amber-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
                <BookOpen className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span>{item.question.explanation}</span>
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleNext}
                className="arcade-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold border-2 border-sky-600 border-b-4 border-b-sky-700 cursor-pointer"
              >
                {index + 1 >= perfektItems.length ? 'Ergebnis ansehen' : 'Nächster Zug'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
