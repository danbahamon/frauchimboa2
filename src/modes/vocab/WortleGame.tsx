import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Delete, HelpCircle, Lightbulb, Sparkles } from 'lucide-react';
import type { MinigameProps } from '../../types/minigame';
import type { PracticeVocabItem } from '../../types/practicePack';
import { takeRound } from '../../utils/grading';
import { useI18n } from '../../i18n';
import { playCorrect, playFanfare, playTap, playWrong } from '../../utils/sfx';
import { speakGerman } from '../../utils/tts';
import {
  EmptyDataFallback,
  GameHeader,
  GameSummaryCard,
  getArticleTheme,
  SpeakButton,
  useFreshDeck,
  vocabToElement,
} from './vocabShared';

type LetterStatus = 'correct' | 'present' | 'absent' | 'empty';

interface WortleEntry {
  vocab: PracticeVocabItem;
  wordLower: string; // exact German lowercase including ä ö ü ß
  displayWord: string;
}

const MAX_GUESSES = 6;
const SESSION_WORDS = 8;
const PLAY_ALL_UP_TO = 12;

const KEYBOARD_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'z', 'u', 'i', 'o', 'p', 'ü'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ö', 'ä'],
  ['ENTER', 'y', 'x', 'c', 'v', 'b', 'n', 'm', 'ß', 'BACK'],
];

const VALID_LETTER_RE = /^[a-zäöüß]$/;

function extractCoreGermanWord(vocab: PracticeVocabItem): string | null {
  const cleaned = vocab.de
    .replace(/^(der|die|das)\s+/i, '')
    .replace(/\([^)]*\)/g, '')
    .trim();
  // Single German word, long enough for a puzzle and short enough for the grid
  const lower = cleaned.toLocaleLowerCase('de-DE');
  if (lower.length < 4 || lower.length > 12) return null;
  if (!/^[a-zäöüß]+$/.test(lower)) return null;
  return cleaned;
}

function buildWortleDeck(pack: MinigameProps['pack']): WortleEntry[] {
  const seen = new Set<string>();
  const entries: WortleEntry[] = [];

  for (const vocab of pack.vocabulary) {
    const core = extractCoreGermanWord(vocab);
    if (!core) continue;
    const lower = core.toLocaleLowerCase('de-DE');
    if (seen.has(lower)) continue;
    seen.add(lower);
    entries.push({ vocab, wordLower: lower, displayWord: core });
  }

  return entries;
}

function evaluateGuess(guess: string, target: string): LetterStatus[] {
  const result: LetterStatus[] = Array(target.length).fill('absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < target.length; i += 1) {
    if (guess[i] === target[i]) {
      result[i] = 'correct';
    } else {
      remaining[target[i]] = (remaining[target[i]] ?? 0) + 1;
    }
  }

  for (let i = 0; i < target.length; i += 1) {
    if (result[i] === 'correct') continue;
    const ch = guess[i];
    if (remaining[ch] && remaining[ch] > 0) {
      result[i] = 'present';
      remaining[ch] -= 1;
    }
  }

  return result;
}

function displayChar(ch: string): string {
  // Keep ß as ß (toUpperCase() turns ß into SS!)
  return ch === 'ß' ? 'ß' : ch.toLocaleUpperCase('de-DE');
}

const STATUS_PRIORITY: Record<LetterStatus, number> = {
  empty: 0,
  absent: 1,
  present: 2,
  correct: 3,
};

export function WortleGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const { t } = useI18n();
  const [seed, setSeed] = useState(0);
  const wordKey = pack.vocabulary.map((word) => word.id).join('|');
  const deck = useFreshDeck(
    wordKey,
    (recentIds) => {
      const all = buildWortleDeck(pack);
      return {
        items: takeRound(all, recentIds, (entry) => entry.wordLower, SESSION_WORDS, PLAY_ALL_UP_TO),
        bankSize: all.length,
      };
    },
    [pack, seed, wordKey],
    (entry) => entry.wordLower
  );

  const [wordIdx, setWordIdx] = useState(0);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [roundState, setRoundState] = useState<'playing' | 'won' | 'lost'>('playing');
  const [shakeRow, setShakeRow] = useState(false);
  const [hintRevealed, setHintRevealed] = useState(false);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [playedCount, setPlayedCount] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const [finished, setFinished] = useState(false);

  const startTimeRef = useRef(Date.now());
  const wordStartRef = useRef(Date.now());
  const sessionCompletedRef = useRef(false);

  const entry = deck[wordIdx];
  const target = entry?.wordLower ?? '';
  const wordLen = target.length;

  const keyStatuses = useMemo(() => {
    const map: Record<string, LetterStatus> = {};
    for (const g of guesses) {
      const evals = evaluateGuess(g, target);
      for (let i = 0; i < g.length; i += 1) {
        const ch = g[i];
        const nextSt = evals[i];
        const prevSt = map[ch] ?? 'empty';
        if (STATUS_PRIORITY[nextSt] > STATUS_PRIORITY[prevSt]) {
          map[ch] = nextSt;
        }
      }
    }
    return map;
  }, [guesses, target]);

  const finishSession = useCallback(
    (finalSolved: number, finalPlayed: number) => {
      if (sessionCompletedRef.current) return;
      sessionCompletedRef.current = true;
      setFinished(true);
      const total = Math.max(1, finalPlayed);
      const scorePct = Math.round((finalSolved / total) * 100);
      if (scorePct >= 80) playFanfare();
      onCompleteSession({
        mode: 'flashcards',
        durationSec: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
        scorePct,
        earnedPoints: finalSolved,
        totalPoints: total,
      });
    },
    [onCompleteSession]
  );

  const submitGuess = useCallback(() => {
    if (roundState !== 'playing' || !entry) return;
    if (currentGuess.length !== wordLen) {
      playWrong();
      setShakeRow(true);
      window.setTimeout(() => setShakeRow(false), 380);
      return;
    }

    const nextGuesses = [...guesses, currentGuess];
    setGuesses(nextGuesses);
    setCurrentGuess('');

    const won = currentGuess === target;
    const lost = !won && nextGuesses.length >= MAX_GUESSES;

    if (won || lost) {
      setRoundState(won ? 'won' : 'lost');
      const nextSolved = solvedCount + (won ? 1 : 0);
      const nextPlayed = playedCount + 1;
      const nextCombo = won ? combo + 1 : 0;
      setSolvedCount(nextSolved);
      setPlayedCount(nextPlayed);
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));

      if (won) {
        playCorrect(nextCombo);
        const bonus = (MAX_GUESSES - nextGuesses.length + 1) * 5;
        setXpEarned((x) => x + 20 + bonus);
      } else {
        playWrong();
        setXpEarned((x) => x + 5);
      }
      speakGerman(entry.vocab.deFull);

      onRecordAttempt({
        vocabIds: [entry.vocab.id],
        skillIds: ['vocab:translation'],
        correct: won,
        pointsEarned: won ? 1 : 0,
        pointsPossible: 1,
        timeMs: Date.now() - wordStartRef.current,
        element: vocabToElement(entry.vocab),
        xpBonus: won ? 10 : 0,
      });
    } else {
      playTap();
    }
  }, [
    combo,
    currentGuess,
    entry,
    guesses,
    onRecordAttempt,
    playedCount,
    roundState,
    solvedCount,
    target,
    wordLen,
  ]);

  const handleKeyInput = useCallback(
    (key: string) => {
      if (roundState !== 'playing' || finished) return;
      if (key === 'ENTER') {
        submitGuess();
      } else if (key === 'BACK') {
        playTap();
        setCurrentGuess((g) => g.slice(0, -1));
      } else {
        const lower = key.toLocaleLowerCase('de-DE');
        if (VALID_LETTER_RE.test(lower) && currentGuess.length < wordLen) {
          playTap();
          setCurrentGuess((g) => g + lower);
        }
      }
    },
    [currentGuess.length, finished, roundState, submitGuess, wordLen]
  );

  // Physical keyboard listener
  useEffect(() => {
    if (finished) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (roundState === 'playing') {
          submitGuess();
        } else {
          handleNextWord();
        }
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeyInput('BACK');
      } else if (e.key.length === 1 && VALID_LETTER_RE.test(e.key.toLocaleLowerCase('de-DE'))) {
        e.preventDefault();
        handleKeyInput(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleNextWord = () => {
    playTap();
    if (wordIdx + 1 >= deck.length) {
      finishSession(solvedCount, playedCount);
    } else {
      setWordIdx((i) => i + 1);
      setGuesses([]);
      setCurrentGuess('');
      setRoundState('playing');
      setHintRevealed(false);
      wordStartRef.current = Date.now();
    }
  };

  const handleRestart = () => {
    sessionCompletedRef.current = false;
    startTimeRef.current = Date.now();
    wordStartRef.current = Date.now();
    setSeed((s) => s + 1);
    setWordIdx(0);
    setGuesses([]);
    setCurrentGuess('');
    setRoundState('playing');
    setHintRevealed(false);
    setCombo(0);
    setBestCombo(0);
    setSolvedCount(0);
    setPlayedCount(0);
    setXpEarned(0);
    setFinished(false);
  };

  if (deck.length === 0) {
    return (
      <EmptyDataFallback
        title="Wortle"
        message="In diesem Paket wurden keine geeigneten 4–12 Buchstaben Wörter für Wortle gefunden."
        onBack={onBack}
      />
    );
  }

  if (finished) {
    return (
      <GameSummaryCard
        title="Wortle"
        scorePct={playedCount > 0 ? (solvedCount / playedCount) * 100 : 0}
        correctCount={solvedCount}
        totalCount={playedCount}
        bestCombo={bestCombo}
        xpEarned={xpEarned}
        activeBuddy={activeBuddy}
        onRestart={handleRestart}
        onBack={onBack}
      />
    );
  }

  const artTheme = entry.vocab.article ? getArticleTheme(entry.vocab.article) : null;

  return (
    <div className="max-w-xl mx-auto">
      <GameHeader
        title="Wortle"
        subtitle={t('game.wortle.how')}
        combo={combo}
        onBack={onBack}
        currentStep={wordIdx}
        totalSteps={deck.length}
        progressGradient="from-emerald-400 to-teal-500"
        rightSlot={
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 font-bold text-xs border border-emerald-200">
              Wort {wordIdx + 1}/{deck.length}
            </span>
            {playedCount > 0 && (
              <button
                type="button"
                onClick={() => finishSession(solvedCount, playedCount)}
                className="arcade-btn px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer"
              >
                Beenden
              </button>
            )}
          </div>
        }
      />

      {/* Clue Card */}
      <div className="bg-white rounded-2xl border-2 border-slate-200 p-3.5 sm:p-4 mb-4 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Spanischer Hinweis
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold">
              {entry.vocab.categoryLabelDe}
            </span>
            {artTheme && (
              <span
                className={`px-2 py-0.5 rounded-lg text-xs font-extrabold border ${artTheme.badge}`}
              >
                {entry.vocab.article} ___
              </span>
            )}
          </div>
          <div className="font-display text-xl sm:text-2xl font-bold text-slate-800 mt-0.5">
            {entry.vocab.es}
            <span className="ml-2 text-xs font-sans font-bold text-slate-400">
              ({wordLen} Buchstaben)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {roundState === 'playing' && !hintRevealed && (
            <button
              type="button"
              onClick={() => {
                playTap();
                setHintRevealed(true);
              }}
              className="arcade-btn inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs border-2 border-amber-200 border-b-4 border-b-amber-300 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              Tipp
            </button>
          )}
          {hintRevealed && roundState === 'playing' && (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 font-extrabold text-xs border border-amber-300">
              <HelpCircle className="w-3.5 h-3.5" />
              Beginnt mit „{displayChar(target[0])}“
            </span>
          )}
        </div>
      </div>

      {/* Wordle Grid */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 p-3.5 sm:p-5 shadow-sm mb-4 overflow-x-auto">
        <div className="flex flex-col gap-1.5 items-center min-w-fit mx-auto">
          {Array.from({ length: MAX_GUESSES }).map((_, rowIdx) => {
            const isSubmitted = rowIdx < guesses.length;
            const isCurrent = rowIdx === guesses.length && roundState === 'playing';
            const rowStr = isSubmitted ? guesses[rowIdx] : isCurrent ? currentGuess : '';
            const evals = isSubmitted ? evaluateGuess(rowStr, target) : null;

            return (
              <div
                key={rowIdx}
                className={`flex gap-1.5 ${isCurrent && shakeRow ? 'animate-wiggle' : ''}`}
              >
                {Array.from({ length: wordLen }).map((__, colIdx) => {
                  const ch = rowStr[colIdx] ?? '';
                  const st = evals ? evals[colIdx] : 'empty';

                  let tileClass =
                    'bg-slate-50 border-slate-200 text-slate-800';
                  if (st === 'correct') {
                    tileClass =
                      'bg-emerald-500 border-emerald-600 text-white shadow-xs';
                  } else if (st === 'present') {
                    tileClass =
                      'bg-amber-400 border-amber-500 text-white shadow-xs';
                  } else if (st === 'absent') {
                    tileClass = 'bg-slate-400 border-slate-500 text-white';
                  } else if (ch) {
                    tileClass =
                      'bg-white border-sky-400 text-slate-900 scale-105';
                  }

                  const tileSize =
                    wordLen >= 10
                      ? 'w-6 h-8 sm:w-9 sm:h-10 text-sm sm:text-lg'
                      : wordLen >= 8
                        ? 'w-8 h-9 sm:w-11 sm:h-11 text-base sm:text-xl'
                        : wordLen >= 6
                          ? 'w-10 h-10 sm:w-12 sm:h-12 text-lg sm:text-2xl'
                          : 'w-11 h-11 sm:w-13 sm:h-13 text-xl sm:text-2xl';

                  return (
                    <div
                      key={colIdx}
                      className={`rounded-xl border-2 font-display font-bold flex items-center justify-center transition-all ${tileSize} ${tileClass}`}
                    >
                      {ch ? displayChar(ch) : ''}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Round Result Banner */}
        {roundState !== 'playing' && (
          <div
            className={`animate-pop-in mt-4 rounded-2xl border-2 p-3.5 flex flex-wrap items-center justify-between gap-3 ${
              roundState === 'won'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-rose-50 border-rose-300 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {roundState === 'won' && <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />}
              <div>
                <div className="font-extrabold text-sm">
                  {roundState === 'won' ? 'Gelöst!' : 'Schade! Das Wort war:'}
                </div>
                <div className="font-display text-lg font-bold">
                  {entry.vocab.deFull} — <span className="font-sans text-sm font-semibold">{entry.vocab.es}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <SpeakButton text={entry.vocab.deFull} size="sm" />
              <button
                type="button"
                onClick={handleNextWord}
                className="arcade-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-sm border-2 border-sky-600 border-b-4 border-b-sky-700 cursor-pointer"
              >
                {wordIdx + 1 >= deck.length ? 'Auswertung' : 'Nächstes Wort'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* German QWERTZ + Umlaut On-Screen Keyboard */}
      <div className="bg-white/90 rounded-2xl border-2 border-slate-200 p-2 sm:p-3 shadow-xs space-y-1.5 select-none">
        {KEYBOARD_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex justify-center gap-1">
            {row.map((key) => {
              const isSpecial = key === 'ENTER' || key === 'BACK';
              const st = isSpecial ? 'empty' : (keyStatuses[key] ?? 'empty');

              let keyColor =
                'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200 border-b-slate-300';
              if (key === 'ENTER') {
                keyColor =
                  'bg-sky-500 hover:bg-sky-600 text-white border-sky-600 border-b-sky-700 px-2.5 sm:px-3.5';
              } else if (key === 'BACK') {
                keyColor =
                  'bg-rose-100 hover:bg-rose-200 text-rose-800 border-rose-200 border-b-rose-300 px-2.5 sm:px-3';
              } else if (st === 'correct') {
                keyColor =
                  'bg-emerald-500 text-white border-emerald-600 border-b-emerald-700';
              } else if (st === 'present') {
                keyColor =
                  'bg-amber-400 text-white border-amber-500 border-b-amber-600';
              } else if (st === 'absent') {
                keyColor =
                  'bg-slate-400 text-white border-slate-500 border-b-slate-600';
              }

              return (
                <button
                  key={key}
                  type="button"
                  disabled={roundState !== 'playing'}
                  onClick={() => handleKeyInput(key)}
                  className={`arcade-btn h-10 sm:h-11 ${
                    isSpecial ? 'min-w-[2.6rem] sm:min-w-[3.4rem]' : 'flex-1 max-w-[2.7rem]'
                  } rounded-xl border border-b-3 font-extrabold text-xs sm:text-sm flex items-center justify-center cursor-pointer disabled:opacity-60 ${keyColor}`}
                >
                  {key === 'BACK' ? (
                    <Delete className="w-4 h-4" />
                  ) : key === 'ENTER' ? (
                    'OK'
                  ) : (
                    displayChar(key)
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
