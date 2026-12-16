import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Flame,
  Fuel,
  PenTool,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../../i18n';
import type { MinigameProps } from '../../types/minigame';
import type { PracticeQuestion, PracticeVocabItem } from '../../types/practicePack';
import { UmlautBar } from '../../components/UmlautBar';
import { countWords, roundPoints } from '../../utils/grading';
import { flattenQuestions } from '../../utils/packLoader';
import { playCorrect, playFanfare, playTap } from '../../utils/sfx';
import { speakGerman, stopSpeaking } from '../../utils/tts';
import {
  GrammarArcadeHeader,
  GrammarEmptyState,
  GrammarSummaryCard,
} from './grammarShared';

type WritingPayload = Extract<
  PracticeQuestion['interactive'],
  { type: 'writing_prompt' }
>;

const ARTICLE_CHIP_COLORS: Record<string, string> = {
  der: 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200 border-b-sky-300',
  die: 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200 border-b-rose-300',
  'die (Pl.)': 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200 border-b-rose-300',
  das: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200 border-b-emerald-300',
};

function isWordUsedInText(text: string, vocab: PracticeVocabItem): boolean {
  const lower = text.toLowerCase();
  const base = vocab.de.toLowerCase().trim();
  if (!base || base.length < 2) return false;
  return lower.includes(base);
}

export function BriefWerkstattGame({
  pack,
  activeBuddy,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: MinigameProps) {
  const { t } = useI18n();
  const questions = useMemo(
    () =>
      flattenQuestions(pack)
        .map((f) => f.question)
        .filter((q) => q.interactive.type === 'writing_prompt'),
    [pack]
  );

  const [promptIndex, setPromptIndex] = useState(0);
  const [text, setText] = useState('');
  const [checkedBullets, setCheckedBullets] = useState<Set<number>>(new Set());
  const [rubricScores, setRubricScores] = useState<Record<number, number>>({});
  const [vocabFilter, setVocabFilter] = useState<'topic' | 'all'>('topic');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const [finalStats, setFinalStats] = useState<{
    scorePct: number;
    earnedPoints: number;
    totalPoints: number;
    xpEarned: number;
    wordCount: number;
    usedVocabCount: number;
    questsDone: number;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const sessionStartRef = useRef<number>(Date.now());

  const currentQuestion = questions[promptIndex];
  const payload = currentQuestion?.interactive as WritingPayload | undefined;

  // Curated Vokabel-Booster list prioritizing the question's categories & inTest words
  const boosterVocab = useMemo(() => {
    if (!currentQuestion) return [];
    const cats = new Set(currentQuestion.tags.vocabCategories);
    const topicMatches = pack.vocabulary.filter((v) => cats.has(v.category));
    const pool =
      vocabFilter === 'topic' && topicMatches.length >= 6
        ? topicMatches
        : pack.vocabulary;
    return [...pool]
      .sort((a, b) => Number(b.inTest) - Number(a.inTest))
      .slice(0, 24);
  }, [pack.vocabulary, currentQuestion, vocabFilter]);

  useEffect(() => {
    if (finished || questions.length === 0) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [finished, questions.length]);

  useEffect(() => {
    if (!payload) return;
    const defaults: Record<number, number> = {};
    payload.rubric.forEach((r, idx) => {
      defaults[idx] = Math.ceil(r.maxPoints * 0.75);
    });
    setRubricScores(defaults);
    setCheckedBullets(new Set());
    setText('');
  }, [promptIndex, payload]);

  useEffect(() => () => stopSpeaking(), []);

  if (questions.length === 0 || !currentQuestion || !payload) {
    return (
      <GrammarEmptyState
        title="Brief-Werkstatt"
        message="Dieses Übungspaket enthält keine Schreibaufgaben (writing_prompt)."
        onBack={onBack}
      />
    );
  }

  const wordCount = countWords(text);
  const minWords = Math.max(10, payload.minWords || 40);
  const fuelPct = Math.min(100, Math.round((wordCount / minWords) * 100));
  const fuelFull = wordCount >= minWords;

  const usedVocab = boosterVocab.filter((v) => isWordUsedInText(text, v));
  const bonusXpFromVocab = usedVocab.length * 5;
  const liveXp =
    Math.min(30, Math.round((wordCount / minWords) * 20)) +
    checkedBullets.size * 5 +
    bonusXpFromVocab;

  const insertAtCursor = (snippet: string, addSpace = false) => {
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => `${prev}${addSpace && prev && !prev.endsWith(' ') ? ' ' : ''}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const before = text.slice(0, start);
    const after = text.slice(end);
    const prefix = addSpace && before.length > 0 && !/\s$/.test(before) ? ' ' : '';
    const nextText = `${before}${prefix}${snippet}${after}`;
    setText(nextText);
    const nextPos = start + prefix.length + snippet.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  const toggleBullet = (bIdx: number) => {
    setCheckedBullets((prev) => {
      const next = new Set(prev);
      if (next.has(bIdx)) {
        next.delete(bIdx);
        playTap();
      } else {
        next.add(bIdx);
        playCorrect(next.size);
      }
      return next;
    });
  };

  const handleSubmitWriting = () => {
    const durationSec = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
    const maxRubric = payload.rubric.reduce((sum, r) => sum + r.maxPoints, 0);
    const selfRubric = payload.rubric.reduce(
      (sum, r, idx) => sum + Math.min(r.maxPoints, rubricScores[idx] ?? 0),
      0
    );

    const wordRatio = Math.min(1, wordCount / minWords);
    const bulletRatio =
      payload.bullets.length > 0 ? checkedBullets.size / payload.bullets.length : 1;
    const rubricRatio = maxRubric > 0 ? selfRubric / maxRubric : 1;

    const combinedRatio = Math.min(
      1,
      wordRatio * 0.45 + bulletRatio * 0.35 + rubricRatio * 0.2
    );
    const totalPoints = currentQuestion.points || maxRubric || 10;
    const earnedPoints = roundPoints(totalPoints * combinedRatio);
    const scorePct = Math.round(combinedRatio * 100);
    const totalXp = 25 + liveXp;

    onRecordAttempt({
      questionId: currentQuestion.id,
      skillIds: currentQuestion.tags.skills,
      vocabIds: usedVocab.map((v) => v.id),
      correct: scorePct >= 70,
      pointsEarned: earnedPoints,
      pointsPossible: totalPoints,
      timeMs: durationSec * 1000,
      element: 'gram',
      xpBonus: bonusXpFromVocab,
    });

    onCompleteSession({
      mode: 'writing-studio',
      durationSec,
      scorePct,
      earnedPoints,
      totalPoints,
      writingText: text.trim(),
      writingWordCount: wordCount,
    });

    setFinalStats({
      scorePct,
      earnedPoints,
      totalPoints,
      xpEarned: totalXp,
      wordCount,
      usedVocabCount: usedVocab.length,
      questsDone: checkedBullets.size,
    });
    setFinished(true);
    playFanfare();
  };

  const handleReplay = () => {
    setText('');
    setCheckedBullets(new Set());
    setElapsedSec(0);
    setFinished(false);
    setFinalStats(null);
    sessionStartRef.current = Date.now();
  };

  if (finished && finalStats) {
    return (
      <GrammarSummaryCard
        title="Brief erfolgreich verfasst!"
        subtitle={t('game.brief-werkstatt.done')}
        scorePct={finalStats.scorePct}
        earnedPoints={finalStats.earnedPoints}
        totalPoints={finalStats.totalPoints}
        xpEarned={finalStats.xpEarned}
        durationSec={elapsedSec}
        activeBuddy={activeBuddy}
        extraStats={[
          { label: 'Wörter', value: `${finalStats.wordCount} / ${minWords}` },
          {
            label: 'Leitpunkte',
            value: `${finalStats.questsDone} / ${payload.bullets.length}`,
          },
          { label: 'Vokabel-Booster', value: `${finalStats.usedVocabCount} benutzt` },
        ]}
        onReplay={handleReplay}
        onBack={onBack}
      />
    );
  }

  return (
    <div className="max-w-6xl mx-auto pb-10">
      <GrammarArcadeHeader
        title="Brief-Werkstatt"
        subtitle={t('game.brief-werkstatt.how')}
        badgeText={t('game.brief-werkstatt.subtitle')}
        xpEarned={liveXp}
        elapsedSec={elapsedSec}
        accentGradient="from-amber-500 to-rose-500"
        onBack={onBack}
        rightSlot={
          questions.length > 1 ? (
            <select
              value={promptIndex}
              onChange={(e) => setPromptIndex(Number(e.target.value))}
              className="px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700"
            >
              {questions.map((q, idx) => (
                <option key={q.id} value={idx}>
                  {t('common.taskProgress', { current: idx + 1, total: questions.length })}
                </option>
              ))}
            </select>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-pop-in">
        {/* Left/Main Studio (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {/* Scenario & Quest Checklist */}
          <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600">
                  Schreibauftrag
                </span>
                <h3 className="font-display text-xl font-bold text-slate-800">
                  {payload.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  speakGerman(`${payload.title}. ${payload.scenario}`);
                }}
                className="arcade-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold text-xs border-2 border-sky-200 border-b-4 border-b-sky-300 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Aufgabe hören
              </button>
            </div>

            <p className="text-slate-700 font-semibold text-sm sm:text-base mb-4">
              {payload.scenario}
            </p>

            {/* Quest Checklist */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold uppercase text-slate-500">
                <span>Leitpunkte-Quests</span>
                <span className="text-emerald-600">
                  {checkedBullets.size} / {payload.bullets.length} erledigt
                </span>
              </div>
              {payload.bullets.map((bullet, bIdx) => {
                const done = checkedBullets.has(bIdx);
                return (
                  <button
                    key={bIdx}
                    type="button"
                    onClick={() => toggleBullet(bIdx)}
                    className={`w-full flex items-start gap-2.5 text-left px-3.5 py-2.5 rounded-2xl border-2 transition cursor-pointer ${
                      done
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-slate-50 hover:bg-amber-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {done ? (
                      <CheckSquare className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <span
                      className={`text-sm font-bold ${
                        done ? 'line-through opacity-80' : ''
                      }`}
                    >
                      {bullet}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editor + Fuel Gauge */}
          <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-5 sm:p-6">
            {/* Live Word-Count Fuel Gauge */}
            <div className="mb-4">
              <div className="flex items-center justify-between text-xs sm:text-sm font-extrabold mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <Fuel
                    className={`w-4 h-4 ${
                      fuelFull ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  />
                  Wort-Tankanzeige
                </span>
                <span
                  className={
                    fuelFull
                      ? 'text-emerald-600'
                      : wordCount >= minWords * 0.5
                      ? 'text-amber-600'
                      : 'text-rose-600'
                  }
                >
                  {wordCount} / {minWords} Wörter {fuelFull ? '🚀 Tank voll!' : ''}
                </span>
              </div>
              <div className="h-3.5 w-full rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    fuelFull
                      ? 'bg-gradient-to-r from-emerald-400 to-teal-500'
                      : wordCount >= minWords * 0.5
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                      : 'bg-gradient-to-r from-rose-400 to-amber-400'
                  }`}
                  style={{ width: `${Math.max(3, fuelPct)}%` }}
                />
              </div>
            </div>

            <textarea
              ref={textareaRef}
              rows={9}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Liebe(r) ...,&#10;&#10;vielen Dank für deine Nachricht! Nach der Schule ..."
              className="w-full rounded-2xl border-2 border-slate-200 focus:border-amber-400 focus:outline-none p-4 text-base font-medium text-slate-800 leading-relaxed resize-y bg-slate-50/40"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <UmlautBar onInsert={(ch) => insertAtCursor(ch, false)} />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!text.trim()}
                  onClick={() => {
                    playTap();
                    speakGerman(text, 0.92);
                  }}
                  className="arcade-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 disabled:opacity-40 text-sky-700 font-bold text-xs border-2 border-sky-200 border-b-4 border-b-sky-300 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Meinen Text vorlesen
                </button>
                <button
                  type="button"
                  onClick={() => stopSpeaking()}
                  aria-label="Stopp"
                  className="arcade-btn p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 border-2 border-slate-200 border-b-4 border-b-slate-300 cursor-pointer"
                >
                  <VolumeX className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Rubric Self-Check */}
          {payload.rubric.length > 0 && (
            <div className="bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-5 sm:p-6">
              <h4 className="font-display text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">
                <PenTool className="w-5 h-5 text-amber-500" />
                Selbst-Check (Bewertungsraster)
              </h4>
              <div className="space-y-3">
                {payload.rubric.map((r, rIdx) => {
                  const val = rubricScores[rIdx] ?? 0;
                  return (
                    <div
                      key={r.label}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 border border-slate-200 px-3.5 py-2.5"
                    >
                      <span className="text-sm font-bold text-slate-700">{r.label}</span>
                      <div className="flex items-center gap-1.5">
                        {Array.from({ length: r.maxPoints + 1 }).map((_, pts) => (
                          <button
                            key={pts}
                            type="button"
                            onClick={() => {
                              playTap();
                              setRubricScores((prev) => ({ ...prev, [rIdx]: pts }));
                            }}
                            className={`w-8 h-8 rounded-lg font-extrabold text-xs border-2 cursor-pointer transition ${
                              val === pts
                                ? 'bg-amber-500 text-white border-amber-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
                            }`}
                          >
                            {pts}
                          </button>
                        ))}
                        <span className="text-xs font-bold text-slate-400 ml-1">
                          / {r.maxPoints} P.
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={wordCount < 5}
              onClick={handleSubmitWriting}
              className="arcade-btn inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-45 text-white font-extrabold text-base border-2 border-emerald-600 border-b-4 border-b-emerald-800 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Brief abgeben & abschließen
            </button>
          </div>
        </div>

        {/* Right Sidebar: Clickable Vokabel-Booster (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-3xl border-2 border-amber-200 shadow-sm p-5 sticky top-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="font-display text-lg font-bold text-slate-800 flex items-center gap-1.5">
              <Flame className="w-5 h-5 text-amber-500 fill-amber-400" />
              {t('tip.vocabTitle')}
            </h3>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-extrabold text-xs">
              {t('tip.bonusXp', { n: bonusXpFromVocab })}
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mb-3">
            {t('tip.vocabBooster')}
          </p>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 mb-3 w-full">
            <button
              type="button"
              onClick={() => {
                playTap();
                setVocabFilter('topic');
              }}
              className={`flex-1 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                vocabFilter === 'topic' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'
              }`}
            >
              Zum Thema
            </button>
            <button
              type="button"
              onClick={() => {
                playTap();
                setVocabFilter('all');
              }}
              className={`flex-1 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                vocabFilter === 'all' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'
              }`}
            >
              Alle Vokabeln
            </button>
          </div>

          {boosterVocab.length === 0 ? (
            <p className="text-xs text-slate-400 font-semibold py-4 text-center">
              {t('tip.noVocab')}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2 max-h-[460px] overflow-y-auto pr-1">
              {boosterVocab.map((v) => {
                const used = isWordUsedInText(text, v);
                const colorClass =
                  (v.article && ARTICLE_CHIP_COLORS[v.article]) ||
                  'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200 border-b-amber-300';

                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      playTap();
                      insertAtCursor(v.de, true);
                    }}
                    title={`${v.deFull} — ${v.es}`}
                    className={`arcade-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border-2 border-b-4 cursor-pointer ${
                      used
                        ? 'bg-emerald-500 text-white border-emerald-600 border-b-emerald-800'
                        : colorClass
                    }`}
                  >
                    {used ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Sparkles className="w-3 h-3 shrink-0 opacity-70" />
                    )}
                    <span>{v.deFull}</span>
                    <span className={`font-semibold text-[10px] ${used ? 'text-emerald-100' : 'opacity-70'}`}>
                      ({v.es})
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
