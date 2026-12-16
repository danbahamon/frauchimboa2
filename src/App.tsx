import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  Coins,
  Gamepad2,
  Layers,
  Play,
  Sparkles,
  Swords,
  Target,
  TrendingUp,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { translate, UiLangProvider, type UiLang } from './i18n';
import {
  ALL_FREE_A2_VOCAB,
  FREE_VOCAB_CATEGORY_COUNTS,
  buildFreeVocabPack,
  focusPackOnVocabulary,
  isFreeVocabPack,
  mergeTopicVocabulary,
} from './data/freeVocabPack';
import { VOCAB_CATEGORIES, type VocabCategoryId } from './data/germanVocab';
import type { PracticePack } from './types/practicePack';
import type { CompleteSessionInput, RecordAttemptInput } from './types/minigame';
import { ConfettiBurst } from './components/ConfettiBurst';
import { GlobalProgressReport } from './components/GlobalProgressReport';
import { ProgressInfoModal } from './components/ProgressInfoModal';
import { WelcomeNameModal } from './components/WelcomeNameModal';
import { TestRunner } from './modes/TestRunner';
import { SmartDrillMode } from './modes/SmartDrillMode';
import {
  VOCAB_MINIGAMES,
  VOCAB_MINIGAME_MAP,
  type VocabMinigameId,
} from './modes/vocab';
import {
  GRAMMAR_MINIGAMES,
  GRAMMAR_MINIGAME_MAP,
  type GrammarMinigameId,
} from './modes/grammar';
import { PackLibraryView } from './views/PackLibraryView';
import { AnalyticsView } from './views/AnalyticsView';
import { WortDexView } from './wortmon/WortDexView';
import { EggHatchModal } from './wortmon/EggHatchModal';
import { EvolutionModal } from './wortmon/EvolutionModal';
import type { WortMonBadge, WortMonCreature } from './wortmon/catalog';
import {
  applyProgressionUpdate,
  getActiveBuddyInfo,
  getTrainerLevelInfo,
  setActiveBuddyInStorage,
  type ProgressionEvaluationResult,
} from './wortmon/progression';
import { loadManifestPacks } from './utils/packLoader';
import { isSfxMuted, playFanfare, playTap, setSfxMuted } from './utils/sfx';
import {
  computeReadinessScore,
  loadPackProgress,
  loadSettings,
  recordAttemptInStorage,
  recordSessionInStorage,
  saveSettings,
  type AppSettings,
  type PackProgressData,
} from './utils/storage';
import { isTtsMuted, setTtsMuted, stopSpeaking } from './utils/tts';

type DashboardTab = 'pruefung' | 'spiele' | 'wortmons';

type ActiveActivity =
  | { kind: 'runner'; mode: 'training' | 'exam'; sectionId?: string }
  | { kind: 'smart-drill' }
  | { kind: 'vocab'; gameId: VocabMinigameId }
  | { kind: 'grammar'; gameId: GrammarMinigameId };

type CelebrationEvent =
  | { kind: 'hatch'; creature: WortMonCreature }
  | { kind: 'evolve'; from: WortMonCreature; to: WortMonCreature };

const GAME_ART_MAP: Record<VocabMinigameId | GrammarMinigameId, string> = {
  'artikel-fall': '/art/games/game-artikel-fall.png',
  'plural-schmiede': '/art/games/game-plural-schmiede.png',
  'wort-runner': '/art/games/game-wort-runner.png',
  wortle: '/art/games/game-wortle.png',
  'paar-blitz': '/art/games/game-paar-blitz.png',
  'luecken-kanone': '/art/games/game-luecken-kanone.png',
  'wort-impostor': '/art/games/game-wort-impostor.png',
  flashcards: '/art/games/game-flashcards.png',
  zuendschnur: '/art/games/game-zuendschnur.png',
  'grammatik-turm': '/art/games/game-grammatik-turm.png',
  'perfekt-zug': '/art/games/game-grammatik-turm.png',
  'satz-magnet': '/art/games/game-smart-drill.png',
  'gross-jagd': '/art/games/game-plural-schmiede.png',
  'text-detektiv': '/art/games/game-text-detektiv.png',
  'brief-werkstatt': '/art/games/game-brief-werkstatt.png',
  'buehnen-probe': '/art/games/game-flashcards.png',
};

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => {
    const loaded = loadSettings();
    setTtsMuted(loaded.ttsMuted);
    setSfxMuted(loaded.sfxMuted);
    return loaded;
  });

  const [packs, setPacks] = useState<PracticePack[]>([]);
  const [loadingPacks, setLoadingPacks] = useState(true);
  const [loadErrors, setLoadErrors] = useState<string[]>([]);

  const [selectedPack, setSelectedPack] = useState<PracticePack | null>(null);
  const [freeVocabCategory, setFreeVocabCategory] = useState<VocabCategoryId>('all');
  const [packVocabCategory, setPackVocabCategory] = useState<string>('all');
  const [packWordScope, setPackWordScope] = useState<'all' | 'test'>('all');
  const [showWordBankPicker, setShowWordBankPicker] = useState(false);
  const [packProgress, setPackProgress] = useState<PackProgressData | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>('pruefung');
  const [dexPane, setDexPane] = useState<'worts' | 'stats'>('worts');
  const [activeActivity, setActiveActivity] = useState<ActiveActivity | null>(null);
  const [isPlayingRound, setIsPlayingRound] = useState(false);

  const [celebrationQueue, setCelebrationQueue] = useState<CelebrationEvent[]>([]);
  const [badgeToastQueue, setBadgeToastQueue] = useState<WortMonBadge[]>([]);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [showReportPreview, setShowReportPreview] = useState(false);
  const [importVersion, setImportVersion] = useState(0);

  // Refs keep callbacks pure and free of React StrictMode double-enqueueing
  const selectedPackRef = useRef<PracticePack | null>(null);
  const progressRef = useRef<PackProgressData | null>(null);
  const sessionComboRef = useRef<number>(0);

  selectedPackRef.current = selectedPack;
  progressRef.current = packProgress;

  useEffect(() => {
    let active = true;
    loadManifestPacks().then(({ packs: loaded, errors }) => {
      if (!active) return;
      setPacks(loaded);
      setLoadErrors(errors);
      setLoadingPacks(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const enqueueProgressionEvents = useCallback(
    (result: ProgressionEvaluationResult) => {
      const events: CelebrationEvent[] = [
        ...result.newlyHatched.map(
          (creature): CelebrationEvent => ({ kind: 'hatch', creature })
        ),
        ...result.newlyEvolved.map(
          (evo): CelebrationEvent => ({ kind: 'evolve', from: evo.from, to: evo.to })
        ),
      ];

      if (events.length > 0) {
        setCelebrationQueue((prev) => [...prev, ...events]);
      }

      if (result.newlyUnlockedBadges.length > 0) {
        playFanfare();
        setBadgeToastQueue((prev) => [...prev, ...result.newlyUnlockedBadges]);
      }
    },
    []
  );

  const setUiLang = (nextLang: UiLang) => {
    const updated = { ...settings, uiLang: nextLang };
    setSettings(updated);
    saveSettings(updated);
    if (isFreeVocabPack(selectedPackRef.current)) {
      const rebuilt = buildFreeVocabPack(freeVocabCategory, nextLang);
      selectedPackRef.current = rebuilt;
      setSelectedPack(rebuilt);
    }
  };

  const handleSelectPack = (
    pack: PracticePack,
    tab: DashboardTab = 'spiele',
    wordScope: 'all' | 'test' = 'all'
  ) => {
    stopSpeaking();
    sessionComboRef.current = 0;
    const loaded = loadPackProgress(pack.id);
    const evaluated = applyProgressionUpdate(pack, loaded);
    selectedPackRef.current = pack;
    progressRef.current = evaluated.updatedProgress;
    setSelectedPack(pack);
    setPackVocabCategory('all');
    setPackWordScope(isFreeVocabPack(pack) ? 'all' : wordScope);
    setShowWordBankPicker(false);
    setPackProgress(evaluated.updatedProgress);
    setActiveTab(tab);
    setActiveActivity(null);
    setIsPlayingRound(false);
    if (evaluated.changed) {
      enqueueProgressionEvents(evaluated);
    }
  };

  const handleSelectFreeVocab = (category: VocabCategoryId) => {
    const currentLang = settings.uiLang === 'de' ? 'de' : 'es';
    setFreeVocabCategory(category);
    const pack = buildFreeVocabPack(category, currentLang);
    handleSelectPack(pack, 'spiele');
  };

  const handleChangeFreeVocabCategory = (category: VocabCategoryId) => {
    const currentLang = settings.uiLang === 'de' ? 'de' : 'es';
    setFreeVocabCategory(category);
    const pack = buildFreeVocabPack(category, currentLang);
    selectedPackRef.current = pack;
    setSelectedPack(pack);
  };

  const startActivity = useCallback((activity: ActiveActivity) => {
    stopSpeaking();
    playTap();
    sessionComboRef.current = 0;
    setIsPlayingRound(true);
    setActiveActivity(activity);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const exitActivity = useCallback(() => {
    stopSpeaking();
    sessionComboRef.current = 0;
    setIsPlayingRound(false);
    setActiveActivity(null);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  // Always start from the top when switching views, tabs, or starting an activity
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeActivity, selectedPack?.id, activeTab]);

  const toggleTts = () => {
    const nextMuted = !isTtsMuted();
    setTtsMuted(nextMuted);
    const updated = { ...settings, ttsMuted: nextMuted };
    setSettings(updated);
    saveSettings(updated);
  };

  const toggleSfx = () => {
    const nextMuted = !isSfxMuted();
    setSfxMuted(nextMuted);
    const updated = { ...settings, sfxMuted: nextMuted };
    setSettings(updated);
    saveSettings(updated);
    if (!nextMuted) playTap();
  };

  const updateStudentName = (name: string) => {
    const updated = { ...settings, studentName: name };
    setSettings(updated);
    saveSettings(updated);
  };

  const handleProgressImported = useCallback((nextSettings: AppSettings) => {
    setSettings(nextSettings);
    setTtsMuted(nextSettings.ttsMuted);
    setSfxMuted(nextSettings.sfxMuted);
    setImportVersion((v) => v + 1);
    const currentPack = selectedPackRef.current;
    if (currentPack) {
      const reloaded = loadPackProgress(currentPack.id);
      progressRef.current = reloaded;
      setPackProgress(reloaded);
    }
  }, []);

  const handleWelcomeComplete = useCallback(
    (studentName: string, className: string) => {
      const updated: AppSettings = {
        ...settings,
        studentName,
        className: className || settings.className,
      };
      setSettings(updated);
      saveSettings(updated);
    },
    [settings]
  );

  const handleSelectBuddy = useCallback((creatureId: string) => {
    const current = progressRef.current;
    if (!current) return;
    const updated = setActiveBuddyInStorage(current, creatureId);
    progressRef.current = updated;
    setPackProgress(updated);
  }, []);

  const handleRecordAttempt = useCallback(
    (attempt: RecordAttemptInput) => {
      const pack = selectedPackRef.current;
      const current = progressRef.current;
      if (!pack || !current) return;

      const nextCombo = attempt.correct ? sessionComboRef.current + 1 : 0;
      sessionComboRef.current = nextCombo;

      const afterStorage = recordAttemptInStorage(current, attempt, nextCombo);
      const prog = applyProgressionUpdate(pack, afterStorage);

      progressRef.current = prog.updatedProgress;
      setPackProgress(prog.updatedProgress);
      enqueueProgressionEvents(prog);
    },
    [enqueueProgressionEvents]
  );

  const handleCompleteSession = useCallback(
    (summary: CompleteSessionInput) => {
      // Round ended (summary screen is now shown, timers stopped) — safe to reveal queued eggs/evolutions!
      setIsPlayingRound(false);
      const pack = selectedPackRef.current;
      const current = progressRef.current;
      if (!pack || !current) return;

      const afterStorage = recordSessionInStorage(current, summary);
      const prog = applyProgressionUpdate(pack, afterStorage);

      progressRef.current = prog.updatedProgress;
      setPackProgress(prog.updatedProgress);
      enqueueProgressionEvents(prog);
    },
    [enqueueProgressionEvents]
  );

  const dismissCurrentCelebration = useCallback(() => {
    setCelebrationQueue((prev) => prev.slice(1));
  }, []);

  const dismissBadgeToast = useCallback(() => {
    setBadgeToastQueue((prev) => prev.slice(1));
  }, []);

  // Auto-dismiss badge toast after 7 seconds
  useEffect(() => {
    if (badgeToastQueue.length === 0) return;
    const id = window.setTimeout(() => {
      setBadgeToastQueue((prev) => prev.slice(1));
    }, 7000);
    return () => window.clearTimeout(id);
  }, [badgeToastQueue]);

  const activeBuddy = useMemo(
    () => (packProgress ? getActiveBuddyInfo(packProgress) : null),
    [packProgress]
  );

  const trainerLevel = useMemo(
    () => (packProgress ? getTrainerLevelInfo(packProgress.wortmon.xp) : null),
    [packProgress]
  );

  const readinessScore = useMemo(() => {
    if (!selectedPack || !packProgress) return 0;
    return computeReadinessScore(selectedPack, packProgress);
  }, [selectedPack, packProgress]);

  const isFreeVocab = isFreeVocabPack(selectedPack);
  const lang = settings.uiLang === 'de' ? 'de' : 'es';
  const tr = (key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);

  const packVocabCategories = useMemo(() => {
    if (!selectedPack || isFreeVocab) return [];
    const map = new Map<string, { id: string; labelDe: string; labelEs: string; count: number }>();
    for (const v of selectedPack.vocabulary) {
      const prev = map.get(v.category);
      if (prev) {
        prev.count += 1;
      } else {
        const known = VOCAB_CATEGORIES.find((c) => c.id === v.category);
        map.set(v.category, {
          id: v.category,
          labelDe: known?.labelDe ?? v.categoryLabelDe ?? v.category,
          labelEs: known?.labelEs ?? v.categoryLabelDe ?? v.category,
          count: 1,
        });
      }
    }
    for (const entry of map.values()) {
      const known = VOCAB_CATEGORIES.find((c) => c.id === entry.id);
      const masterCount = known ? (FREE_VOCAB_CATEGORY_COUNTS[known.id] ?? 0) : 0;
      if (masterCount > entry.count) entry.count = masterCount;
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [selectedPack, isFreeVocab]);

  const effectiveVocabPack = useMemo(() => {
    if (!selectedPack) return null;
    let vocabulary = selectedPack.vocabulary;
    if (!isFreeVocab && packWordScope === 'test') {
      const testWords = vocabulary.filter((v) => v.inTest);
      if (testWords.length > 0) vocabulary = testWords;
    }
    if (!isFreeVocab && packVocabCategory !== 'all') {
      const filtered = vocabulary.filter((v) => v.category === packVocabCategory);
      if (filtered.length > 0) {
        vocabulary =
          packWordScope === 'test'
            ? filtered
            : mergeTopicVocabulary(filtered, packVocabCategory);
      }
    }
    if (vocabulary === selectedPack.vocabulary) return selectedPack;
    return focusPackOnVocabulary(selectedPack, vocabulary);
  }, [selectedPack, isFreeVocab, packVocabCategory, packWordScope]);

  const availableVocabGames = useMemo(
    () => (effectiveVocabPack ? VOCAB_MINIGAMES.filter((g) => g.isAvailable(effectiveVocabPack)) : []),
    [effectiveVocabPack]
  );

  const availableGrammarGames = useMemo(
    () => (selectedPack ? GRAMMAR_MINIGAMES.filter((g) => g.isAvailable(selectedPack)) : []),
    [selectedPack]
  );

  const currentCelebration = !isPlayingRound ? (celebrationQueue[0] ?? null) : null;
  const currentBadgeToast = badgeToastQueue[0] ?? null;

  const renderActiveActivity = () => {
    if (!selectedPack || !activeActivity) return null;

    if (activeActivity.kind === 'runner') {
      return (
        <TestRunner
          pack={selectedPack}
          activeBuddy={activeBuddy}
          runnerMode={activeActivity.mode}
          sectionId={activeActivity.sectionId}
          onRecordAttempt={handleRecordAttempt}
          onCompleteSession={handleCompleteSession}
          onBack={exitActivity}
        />
      );
    }

    if (activeActivity.kind === 'smart-drill') {
      return (
        <SmartDrillMode
          pack={selectedPack}
          activeBuddy={activeBuddy}
          progress={packProgress ?? undefined}
          onRecordAttempt={handleRecordAttempt}
          onCompleteSession={handleCompleteSession}
          onBack={exitActivity}
        />
      );
    }

    if (activeActivity.kind === 'vocab') {
      const entry = VOCAB_MINIGAME_MAP[activeActivity.gameId];
      const GameComponent = entry.component;
      return (
        <GameComponent
          pack={effectiveVocabPack ?? selectedPack}
          activeBuddy={activeBuddy}
          onRecordAttempt={handleRecordAttempt}
          onCompleteSession={handleCompleteSession}
          onBack={exitActivity}
        />
      );
    }

    const entry = GRAMMAR_MINIGAME_MAP[activeActivity.gameId];
    const GameComponent = entry.component;
    return (
      <GameComponent
        pack={selectedPack}
        activeBuddy={activeBuddy}
        onRecordAttempt={handleRecordAttempt}
        onCompleteSession={handleCompleteSession}
        onBack={exitActivity}
      />
    );
  };

  return (
    <UiLangProvider lang={lang} setLang={setUiLang}>
    <div className="min-h-screen flex flex-col">
      {/* Global Confetti for Egg Hatches, Evolutions & Badges */}
      <ConfettiBurst active={(!isPlayingRound && celebrationQueue.length > 0) || badgeToastQueue.length > 0} />

      {/* Cozy Arcade Top Header (hidden on mobile during active games/tests to maximize playfield height) */}
      <header
        className={`sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b-2 border-slate-200/80 print:hidden ${
          activeActivity ? 'hidden sm:block' : ''
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {selectedPack && (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  playTap();
                  sessionComboRef.current = 0;
                  setActiveActivity(null);
                  setSelectedPack(null);
                  setPackProgress(null);
                }}
                title={tr('header.backLibrary')}
                className="arcade-btn p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (!selectedPack) return;
                stopSpeaking();
                playTap();
                sessionComboRef.current = 0;
                setActiveActivity(null);
                setSelectedPack(null);
                setPackProgress(null);
              }}
              className={`group flex items-center gap-2.5 text-left ${
                selectedPack ? 'cursor-pointer' : 'cursor-default'
              }`}
            >
              <img
                src="/art/app-icon.png"
                alt="WortMon Arcade"
                className="w-11 h-11 rounded-2xl shadow-md ring-2 ring-amber-300/80 object-cover transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3"
              />
              <div>
                <div className="font-display font-bold text-lg sm:text-xl leading-none text-slate-800 tracking-tight">
                  WortMon Arcade
                </div>
                {selectedPack && (
                  <div className="text-xs font-bold text-slate-500 mt-0.5 truncate max-w-[14rem] sm:max-w-xs">
                    {selectedPack.title}
                  </div>
                )}
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Active Buddy Quick Chip */}
            {selectedPack && activeBuddy && (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setActiveActivity(null);
                  setDexPane('worts');
                  setActiveTab('wortmons');
                }}
                title={tr('header.buddyTitle', {
                  name: activeBuddy.name,
                  stage: activeBuddy.stage,
                })}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-extrabold text-amber-900 cursor-pointer transition"
              >
                <img
                  src={activeBuddy.imagePath}
                  alt={activeBuddy.name}
                  className="w-6 h-6 object-contain"
                />
                <span>{activeBuddy.name}</span>
              </button>
            )}

            {/* Student Name Quick Input */}
            <label className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={settings.studentName}
                onChange={(e) => updateStudentName(e.target.value)}
                placeholder={tr('header.namePlaceholder')}
                className="bg-transparent focus:outline-none w-24 text-slate-800 placeholder:text-slate-400"
              />
            </label>

            {/* Live XP (with Level Progress Bar) & Coins — Clickable Explainer */}
            {packProgress && trainerLevel && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setShowProgressModal(true);
                  }}
                  title={tr('progress.clickHint')}
                  className="arcade-btn group flex flex-col justify-center px-2.5 py-1 rounded-xl bg-amber-100 hover:bg-amber-200/80 text-amber-900 border border-amber-200 cursor-pointer min-w-[82px]"
                >
                  <span className="inline-flex items-center justify-between gap-1 text-[11px] font-extrabold leading-none">
                    <span className="inline-flex items-center gap-0.5">
                      <Zap className="w-3 h-3 text-amber-500 fill-amber-500" />
                      {packProgress.wortmon.xp} XP
                    </span>
                    <span className="text-[10px] text-amber-700/90">
                      Lv.{trainerLevel.level}
                    </span>
                  </span>
                  <span className="mt-1 h-1.5 w-full rounded-full bg-white/80 overflow-hidden">
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
                      style={{ width: `${Math.max(8, trainerLevel.progressPct)}%` }}
                    />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setShowProgressModal(true);
                  }}
                  title={tr('progress.clickHint')}
                  className="arcade-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200/80 text-emerald-800 border border-emerald-200 text-xs font-extrabold cursor-pointer"
                >
                  <Coins className="w-3.5 h-3.5 text-emerald-600" />
                  {packProgress.wortmon.coins}
                </button>
              </div>
            )}

            <div
              className="inline-flex rounded-xl border-2 border-slate-200 overflow-hidden"
              role="group"
              aria-label={tr('header.langGroup')}
            >
              {(['es', 'de'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    if (lang === code) return;
                    playTap();
                    setUiLang(code);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                    lang === code
                      ? 'bg-indigo-500 text-white'
                      : 'bg-white text-slate-500 hover:bg-slate-50'
                  }`}
                  aria-pressed={lang === code}
                >
                  {code === 'es' ? 'ES' : 'DE'}
                </button>
              ))}
            </div>

            {/* German TTS Mute Toggle — audio only, not the UI language */}
            <button
              type="button"
              onClick={toggleTts}
              title={settings.ttsMuted ? tr('header.ttsOn') : tr('header.ttsOff')}
              aria-label={settings.ttsMuted ? tr('header.ttsOn') : tr('header.ttsOff')}
              className={`arcade-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                settings.ttsMuted
                  ? 'bg-slate-100 border-slate-200 text-slate-400'
                  : 'bg-sky-50 border-sky-200 text-sky-700'
              }`}
            >
              {settings.ttsMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {/* Arcade SFX Mute Toggle */}
            <button
              type="button"
              onClick={toggleSfx}
              title={settings.sfxMuted ? tr('header.sfxOn') : tr('header.sfxOff')}
              className={`arcade-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                settings.sfxMuted
                  ? 'bg-slate-100 border-slate-200 text-slate-400'
                  : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span className="hidden sm:inline">
                {settings.sfxMuted ? tr('header.sfxOffLabel') : tr('header.sfxOnLabel')}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 max-w-5xl w-full mx-auto ${
          activeActivity
            ? 'px-2.5 py-2 sm:px-4 sm:py-6'
            : 'px-4 py-6 sm:py-8'
        }`}
      >
        {!selectedPack ? (
          <PackLibraryView
            key={importVersion}
            packs={packs}
            loading={loadingPacks}
            loadErrors={loadErrors}
            settings={settings}
            onSelectPack={handleSelectPack}
            onSelectFreeVocab={handleSelectFreeVocab}
            onProgressImported={handleProgressImported}
            onOpenReportPreview={() => setShowReportPreview(true)}
            onQuickPrintReport={() => window.print()}
          />
        ) : activeActivity ? (
          renderActiveActivity()
        ) : (
          <div className="space-y-6 animate-pop-in">
            {/* Pack Header Summary & Tabs */}
            <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 shadow-sm space-y-5 print:hidden">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-xs font-extrabold mb-1.5 ${
                      isFreeVocab
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {isFreeVocab
                      ? tr('dash.freeVocabBadge')
                      : `${selectedPack.subject === 'deutsch' ? tr('lib.subjectDeutsch') : tr('lib.subjectMath')} · ${tr('lib.grade', { n: selectedPack.grade })}`}
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-800">
                    {selectedPack.title}
                  </h1>
                  {selectedPack.subtitle && (
                    <p className="text-sm font-semibold text-slate-500 mt-0.5">
                      {selectedPack.subtitle}
                    </p>
                  )}
                </div>

                {isFreeVocab ? (
                  <div className="flex items-center gap-3 bg-emerald-50/70 px-4 py-2.5 rounded-2xl border border-emerald-200">
                    <div>
                      <div className="text-xs font-bold text-emerald-700">
                        {tr('dash.freeVocabTheme')}
                      </div>
                      <div className="font-display text-xl font-bold text-emerald-800">
                        {tr('dash.freeVocabCount', { n: selectedPack.vocabulary.length })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 bg-slate-50 px-4 py-2.5 rounded-2xl border border-slate-200">
                    <div>
                      <div className="text-xs font-bold text-slate-500">{tr('dash.readiness')}</div>
                      <div className="font-display text-2xl font-bold text-emerald-600">
                        {readinessScore}%
                      </div>
                    </div>
                    <div className="h-10 w-px bg-slate-200" />
                    <div>
                      <div className="text-xs font-bold text-slate-500">{tr('dash.scope')}</div>
                      <div className="text-sm font-extrabold text-slate-700">
                        {tr('dash.scopeDetail', {
                          tasks: selectedPack.questionCount,
                          points: selectedPack.totalPoints,
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Main Tabs */}
              <div
                className={`grid gap-2 p-1.5 rounded-2xl bg-slate-100 ${
                  isFreeVocab ? 'grid-cols-2' : 'grid-cols-3'
                }`}
              >
                {(
                  [
                    {
                      id: 'spiele' as const,
                      label: tr('dash.tabGames', {
                        n: availableVocabGames.length + availableGrammarGames.length,
                      }),
                      icon: Gamepad2,
                    },
                    ...(!isFreeVocab
                      ? [{ id: 'pruefung' as const, label: tr('dash.tabExam'), icon: ClipboardCheck }]
                      : []),
                    { id: 'wortmons' as const, label: tr('dash.tabDex'), icon: Award },
                  ]
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        playTap();
                        setActiveTab(tab.id);
                      }}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl font-extrabold text-xs sm:text-sm transition cursor-pointer ${
                        active
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* TAB 1: PRÜFUNG */}
            {activeTab === 'pruefung' && (
              <div className="space-y-6">
                {/* 3 Core Exam Prep Cards: Guided Training, Boss Battle, Smart Drill */}
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="bg-gradient-to-br from-emerald-50 to-sky-50 rounded-3xl border-2 border-emerald-200 p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500 text-white text-xs font-extrabold">
                        <Sparkles className="w-3.5 h-3.5" /> {tr('dash.recommended')}
                      </span>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-800">
                        {tr('dash.trainingTitle')}
                      </h2>
                      <p className="text-xs sm:text-sm font-semibold text-slate-600">
                        {tr('dash.trainingBody')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startActivity({ kind: 'runner', mode: 'training' })}
                      className="arcade-btn w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-sm border-2 border-emerald-600 border-b-4 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />{' '}
                      {tr('dash.trainingCta', { n: selectedPack.questionCount })}
                    </button>
                  </div>

                  <div className="bg-gradient-to-br from-rose-50 to-amber-50 rounded-3xl border-2 border-rose-200 p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500 text-white text-xs font-extrabold">
                        <Swords className="w-3.5 h-3.5" /> {tr('dash.boss')}
                      </span>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-800">
                        {tr('dash.examTitle')}
                      </h2>
                      <p className="text-xs sm:text-sm font-semibold text-slate-600">
                        {tr('dash.examBody', { n: selectedPack.estimatedMinutes })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startActivity({ kind: 'runner', mode: 'exam' })}
                      className="arcade-btn w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-sm border-2 border-rose-600 border-b-4 cursor-pointer"
                    >
                      <Swords className="w-4 h-4" /> {tr('dash.examCta')}
                    </button>
                  </div>

                  <div className="bg-gradient-to-br from-violet-50 to-amber-50 rounded-3xl border-2 border-violet-200 p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500 text-white text-xs font-extrabold">
                        <Target className="w-3.5 h-3.5" /> {tr('dash.booster')}
                      </span>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-800">
                        {tr('dash.drillTitle')}
                      </h2>
                      <p className="text-xs sm:text-sm font-semibold text-slate-600">
                        {tr('dash.drillBody')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startActivity({ kind: 'smart-drill' })}
                      className="arcade-btn w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-violet-500 hover:bg-violet-400 text-white font-extrabold text-sm border-2 border-violet-600 border-b-4 cursor-pointer"
                    >
                      <Target className="w-4 h-4" /> {tr('dash.drillCta')}
                    </button>
                  </div>
                </div>

                {/* Section-by-Section Quick Launch */}
                <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-bold text-slate-800">
                      {tr('dash.sectionsTitle', { n: selectedPack.sections.length })}
                    </h3>
                  </div>

                  <div className="space-y-2.5">
                    {selectedPack.sections.map((sec) => (
                      <div
                        key={sec.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-800 text-xs font-extrabold flex items-center justify-center">
                              {sec.index + 1}
                            </span>
                            <h4 className="font-extrabold text-slate-800">{sec.title}</h4>
                          </div>
                          <p className="text-xs font-semibold text-slate-500">
                            {tr(
                              sec.questions.length === 1
                                ? 'dash.sectionMetaOne'
                                : 'dash.sectionMeta',
                              {
                                tasks: sec.questions.length,
                                points: sec.pointsTotal,
                                name: sec.generatorName,
                              }
                            )}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            startActivity({ kind: 'runner', mode: 'training', sectionId: sec.id })
                          }
                          className="arcade-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-sky-50 text-sky-700 font-extrabold text-xs border-2 border-sky-200 border-b-4 cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" /> {tr('dash.practiceSection')}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: SPIELE (WORTMON MINIGAME ARCADE) */}
            {activeTab === 'spiele' && (
              <div className="space-y-6">
                {/* Word Bank / Topic Selector Bar (for both regular packs and Free Vocab A2) */}
                {(() => {
                  const activeVocabCount = (effectiveVocabPack ?? selectedPack).vocabulary.length;
                  const activeTopicLabel = isFreeVocab
                    ? freeVocabCategory === 'all'
                      ? tr('lib.freeVocabAll')
                      : (() => {
                          const cat = VOCAB_CATEGORIES.find((c) => c.id === freeVocabCategory);
                          return cat ? (lang === 'de' ? cat.labelDe : cat.labelEs) : tr('lib.freeVocabAll');
                        })()
                    : packWordScope === 'test' && packVocabCategory === 'all'
                      ? tr('dash.wordBankTest')
                      : packVocabCategory === 'all'
                        ? tr('lib.freeVocabAll')
                        : (() => {
                            const cat = packVocabCategories.find((c) => c.id === packVocabCategory);
                            return cat ? (lang === 'de' ? cat.labelDe : cat.labelEs) : tr('lib.freeVocabAll');
                          })();

                  const hasTopics = isFreeVocab || packVocabCategories.length > 1;

                  return (
                    <div className="bg-white rounded-3xl border-2 border-emerald-200 p-4 sm:p-5 space-y-3 shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <Layers className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <div className="font-display font-bold text-base sm:text-lg text-slate-800 truncate">
                              {tr('dash.wordBankBtn', { topic: activeTopicLabel })}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-emerald-700">
                              <span>{tr('dash.wordBankActive', { n: activeVocabCount })}</span>
                              {!isFreeVocab && (
                                <span className="text-slate-400 font-semibold">
                                  · {tr('dash.gamesLead')}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {hasTopics && (
                          <button
                            type="button"
                            onClick={() => {
                              playTap();
                              setShowWordBankPicker((s) => !s);
                            }}
                            className="arcade-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-extrabold text-xs border-2 border-emerald-200 border-b-4 cursor-pointer shrink-0"
                          >
                            <span>{tr('dash.wordBankPick')}</span>
                            <ChevronDown
                              className={`w-4 h-4 transition-transform ${
                                showWordBankPicker ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                        )}
                      </div>

                      {hasTopics && showWordBankPicker && (
                        <div className="flex flex-wrap gap-1.5 pt-3 border-t border-emerald-100">
                          {isFreeVocab ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  playTap();
                                  handleChangeFreeVocabCategory('all');
                                }}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                                  freeVocabCategory === 'all'
                                    ? 'bg-emerald-500 text-white border-emerald-600'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300'
                                }`}
                              >
                                <span>{tr('lib.freeVocabAll')}</span>
                                <span className="text-[10px] opacity-80">
                                  {ALL_FREE_A2_VOCAB.length}
                                </span>
                              </button>
                              {VOCAB_CATEGORIES.map((cat) => {
                                const active = freeVocabCategory === cat.id;
                                return (
                                  <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => {
                                      playTap();
                                      handleChangeFreeVocabCategory(cat.id);
                                    }}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                                      active
                                        ? 'bg-emerald-500 text-white border-emerald-600'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300'
                                    }`}
                                  >
                                    <span>{lang === 'de' ? cat.labelDe : cat.labelEs}</span>
                                    <span className="text-[10px] opacity-80">
                                      {FREE_VOCAB_CATEGORY_COUNTS[cat.id] ?? 0}
                                    </span>
                                  </button>
                                );
                              })}
                            </>
                          ) : (
                            <>
                              {selectedPack.vocabulary.some((v) => v.inTest) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playTap();
                                    setPackWordScope('test');
                                    setPackVocabCategory('all');
                                  }}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                                    packWordScope === 'test' && packVocabCategory === 'all'
                                      ? 'bg-amber-500 text-white border-amber-600'
                                      : 'bg-amber-50 text-amber-900 border-amber-200 hover:border-amber-300'
                                  }`}
                                >
                                  <span>{tr('dash.wordBankTest')}</span>
                                  <span className="text-[10px] opacity-80">
                                    {selectedPack.vocabulary.filter((v) => v.inTest).length}
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  playTap();
                                  setPackWordScope('all');
                                  setPackVocabCategory('all');
                                }}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                                  packWordScope === 'all' && packVocabCategory === 'all'
                                    ? 'bg-emerald-500 text-white border-emerald-600'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300'
                                }`}
                              >
                                <span>{tr('lib.freeVocabAll')}</span>
                                <span className="text-[10px] opacity-80">
                                  {selectedPack.vocabulary.length}
                                </span>
                              </button>
                              {packVocabCategories.map((cat) => {
                                const active = packWordScope === 'all' && packVocabCategory === cat.id;
                                return (
                                  <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => {
                                      playTap();
                                      setPackWordScope('all');
                                      setPackVocabCategory(cat.id);
                                    }}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                                      active
                                        ? 'bg-emerald-500 text-white border-emerald-600'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300'
                                    }`}
                                  >
                                    <span>{lang === 'de' ? cat.labelDe : cat.labelEs}</span>
                                    <span className="text-[10px] opacity-80">{cat.count}</span>
                                  </button>
                                );
                              })}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
                {/* Vocab Arcade Section */}
                {availableVocabGames.length > 0 && (
                  <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-2xl font-bold text-slate-800">
                          {tr('dash.vocabArcade')}
                        </h2>
                        <p className="text-sm font-semibold text-slate-500">
                          {tr('dash.vocabArcadeBody')}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-extrabold">
                        {tr('dash.gamesUnlocked', { n: availableVocabGames.length })}
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {availableVocabGames.map((game) => (
                        <button
                          key={game.id}
                          type="button"
                          onClick={() => startActivity({ kind: 'vocab', gameId: game.id })}
                          className={`arcade-btn group text-left p-4 rounded-2xl border-2 border-b-4 flex flex-col justify-between gap-3 transition hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${game.accent}`}
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-start gap-3">
                              <img
                                src={GAME_ART_MAP[game.id]}
                                alt={game.title}
                                className="w-16 h-16 rounded-2xl object-cover shadow-md ring-2 ring-white/90 shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-2"
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <span className="inline-block px-2 py-0.5 rounded-full bg-white/85 text-[10px] font-extrabold uppercase tracking-wide">
                                  {tr(`game.${game.id}.badge`)}
                                </span>
                                <div className="font-display font-bold text-lg leading-tight">
                                  {game.title}
                                </div>
                                <div className="text-[11px] font-extrabold opacity-75">
                                  {tr(`game.${game.id}.subtitle`)}
                                </div>
                              </div>
                            </div>
                            <p className="text-xs font-semibold opacity-85 leading-snug">
                              {tr(`game.${game.id}.blurb`)}
                            </p>
                          </div>

                          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold pt-1">
                            <Play className="w-3.5 h-3.5 fill-current" /> {tr('dash.play')}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Grammar & Exam Arcade Section */}
                {availableGrammarGames.length > 0 && (
                  <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-2xl font-bold text-slate-800">
                          {tr('dash.grammarArcade')}
                        </h2>
                        <p className="text-sm font-semibold text-slate-500">
                          {tr('dash.grammarArcadeBody')}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                        {tr('dash.gamesUnlocked', { n: availableGrammarGames.length })}
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {availableGrammarGames.map((game) => (
                        <button
                          key={game.id}
                          type="button"
                          onClick={() => startActivity({ kind: 'grammar', gameId: game.id })}
                          className={`arcade-btn group text-left p-4 rounded-2xl border-2 border-b-4 flex flex-col justify-between gap-3 transition hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${game.accent}`}
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-start gap-3">
                              <img
                                src={GAME_ART_MAP[game.id]}
                                alt={game.title}
                                className="w-16 h-16 rounded-2xl object-cover shadow-md ring-2 ring-white/90 shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-2"
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <span className="inline-block px-2 py-0.5 rounded-full bg-white/85 text-[10px] font-extrabold uppercase tracking-wide">
                                  {tr(`game.${game.id}.badge`)}
                                </span>
                                <div className="font-display font-bold text-lg leading-tight">
                                  {game.title}
                                </div>
                                <div className="text-[11px] font-extrabold opacity-75">
                                  {tr(`game.${game.id}.subtitle`)}
                                </div>
                              </div>
                            </div>
                            <p className="text-xs font-semibold opacity-85 leading-snug">
                              {tr(`game.${game.id}.blurb`)}
                            </p>
                          </div>

                          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold pt-1">
                            <Play className="w-3.5 h-3.5 fill-current" /> {tr('dash.play')}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Smart Drill Banner inside Arcade */}
                {!isFreeVocab && (
                  <div className="bg-gradient-to-r from-violet-50 via-white to-amber-50 rounded-3xl border-2 border-violet-200 p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <img
                        src="/art/games/game-smart-drill.png"
                        alt={tr('dash.drillBannerTitle')}
                        className="w-16 h-16 rounded-2xl object-cover shrink-0 shadow-md ring-2 ring-white"
                      />
                      <div>
                        <h3 className="font-display text-lg font-bold text-slate-800">
                          {tr('dash.drillBannerTitle')}
                        </h3>
                        <p className="text-xs sm:text-sm font-semibold text-slate-600">
                          {tr('dash.drillBannerBody')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startActivity({ kind: 'smart-drill' })}
                      className="arcade-btn inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-violet-500 hover:bg-violet-400 text-white font-extrabold text-sm border-2 border-violet-600 border-b-4 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" /> {tr('dash.drillStart')}
                    </button>
                  </div>
                )}

                {/* Encouraging Take Test CTA at the bottom of Games tab */}
                {!isFreeVocab && (
                  <div className="bg-gradient-to-r from-rose-50 via-white to-amber-50 rounded-3xl border-2 border-rose-200 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
                    <div className="flex items-center gap-3.5">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white flex items-center justify-center shrink-0 shadow-md">
                        <Swords className="w-7 h-7" />
                      </div>
                      <div>
                        <h3 className="font-display text-lg sm:text-xl font-bold text-slate-800">
                          {tr('dash.takeTestTitle')}
                        </h3>
                        <p className="text-xs sm:text-sm font-semibold text-slate-600">
                          {tr('dash.takeTestBody')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playTap();
                        setActiveTab('pruefung');
                      }}
                      className="arcade-btn inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-display font-bold text-sm sm:text-base border-2 border-rose-600 border-b-4 shadow-sm cursor-pointer"
                    >
                      <Swords className="w-4 h-4" /> {tr('dash.takeTestCta')}
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'wortmons' && packProgress && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-2 rounded-2xl border-2 border-slate-200 bg-white p-2">
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setDexPane('worts');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-extrabold transition cursor-pointer sm:text-sm ${
                      dexPane === 'worts'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                    }`}
                  >
                    <Award className="h-4 w-4" /> {tr('dash.tabDex')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      setDexPane('stats');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-extrabold transition cursor-pointer sm:text-sm ${
                      dexPane === 'stats'
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-sky-50 text-sky-800 hover:bg-sky-100'
                    }`}
                  >
                    <TrendingUp className="h-4 w-4" /> {tr('dash.analyticsLink')}
                  </button>
                </div>

                <WortDexView
                  pack={selectedPack}
                  progress={packProgress}
                  pane={dexPane}
                  onSelectBuddy={handleSelectBuddy}
                />

                {dexPane === 'stats' && (
                  <AnalyticsView
                    pack={selectedPack}
                    progress={packProgress}
                    onStartSmartDrill={
                      isFreeVocab ? undefined : () => startActivity({ kind: 'smart-drill' })
                    }
                  />
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* First-Time Student Name Onboarding */}
      {!settings.studentName.trim() && (
        <WelcomeNameModal
          initialClassName={settings.className}
          onComplete={handleWelcomeComplete}
          onImported={handleProgressImported}
        />
      )}

      {/* Global PDF Progress Report (categories & problem types) */}
      {!selectedPack && (
        <GlobalProgressReport
          packs={packs}
          settings={settings}
          previewOpen={showReportPreview}
          onClosePreview={() => setShowReportPreview(false)}
        />
      )}

      {/* XP, Coins & Egg Progress Explainer Modal */}
      {showProgressModal && packProgress && (
        <ProgressInfoModal
          progress={packProgress}
          onOpenWorts={() => {
            setActiveActivity(null);
            setDexPane('worts');
            setActiveTab('wortmons');
          }}
          onOpenStats={() => {
            setActiveActivity(null);
            setDexPane('stats');
            setActiveTab('wortmons');
          }}
          onClose={() => setShowProgressModal(false)}
        />
      )}

      {/* Egg Hatch Modal */}
      {currentCelebration?.kind === 'hatch' && (
        <EggHatchModal
          creature={currentCelebration.creature}
          onSetBuddy={handleSelectBuddy}
          onClose={dismissCurrentCelebration}
        />
      )}

      {/* Evolution Modal */}
      {currentCelebration?.kind === 'evolve' && (
        <EvolutionModal
          from={currentCelebration.from}
          to={currentCelebration.to}
          onSetBuddy={handleSelectBuddy}
          onClose={dismissCurrentCelebration}
        />
      )}

      {/* Badge Unlocked Toast */}
      {currentBadgeToast && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm animate-pop-in print:hidden">
          <div
            className={`flex items-center gap-3 p-4 rounded-3xl border-2 bg-gradient-to-br shadow-2xl ${currentBadgeToast.accentClass}`}
          >
            <div className="w-14 h-14 rounded-2xl bg-white/90 flex items-center justify-center shrink-0 shadow-sm">
              <img
                src={currentBadgeToast.imagePath}
                alt={tr(`dex.badge.${currentBadgeToast.id.replace('badge-', '')}.name`)}
                className="w-12 h-12 object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                {tr('dash.badgeUnlocked')}
              </div>
              <div className="font-display text-base font-bold text-slate-900 truncate">
                {tr(`dex.badge.${currentBadgeToast.id.replace('badge-', '')}.name`)}
              </div>
              <p className="text-xs font-semibold text-slate-700 leading-snug">
                {tr(`dex.badge.${currentBadgeToast.id.replace('badge-', '')}.desc`)}
              </p>
              <div className="text-[11px] font-extrabold text-emerald-700 mt-0.5">
                {tr('dash.badgeReward')}
              </div>
            </div>
            <button
              type="button"
              onClick={dismissBadgeToast}
              aria-label={tr('dash.close')}
              className="p-1.5 rounded-full bg-white/60 hover:bg-white text-slate-600 cursor-pointer shrink-0 self-start"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
    </UiLangProvider>
  );
}
