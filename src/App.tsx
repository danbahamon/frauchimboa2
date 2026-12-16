import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  ClipboardCheck,
  Coins,
  Gamepad2,
  Play,
  Printer,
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
import type { PracticePack } from './types/practicePack';
import type { CompleteSessionInput, RecordAttemptInput } from './types/minigame';
import { ConfettiBurst } from './components/ConfettiBurst';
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
  const [packProgress, setPackProgress] = useState<PackProgressData | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>('pruefung');
  const [activeActivity, setActiveActivity] = useState<ActiveActivity | null>(null);

  const [celebrationQueue, setCelebrationQueue] = useState<CelebrationEvent[]>([]);
  const [badgeToastQueue, setBadgeToastQueue] = useState<WortMonBadge[]>([]);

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

  const handleSelectPack = (pack: PracticePack) => {
    stopSpeaking();
    sessionComboRef.current = 0;
    const loaded = loadPackProgress(pack.id);
    const evaluated = applyProgressionUpdate(pack, loaded);
    selectedPackRef.current = pack;
    progressRef.current = evaluated.updatedProgress;
    setSelectedPack(pack);
    setPackProgress(evaluated.updatedProgress);
    setActiveTab('pruefung');
    setActiveActivity(null);
    if (evaluated.changed) {
      enqueueProgressionEvents(evaluated);
    }
  };

  const handleAddPacks = (newPacks: PracticePack[]) => {
    setPacks((prev) => {
      const byId = new Map(prev.map((p) => [p.id, p]));
      for (const p of newPacks) {
        byId.set(p.id, p);
      }
      return Array.from(byId.values());
    });
    if (newPacks.length === 1) {
      handleSelectPack(newPacks[0]);
    }
  };

  const startActivity = useCallback((activity: ActiveActivity) => {
    stopSpeaking();
    playTap();
    sessionComboRef.current = 0;
    setActiveActivity(activity);
  }, []);

  const exitActivity = useCallback(() => {
    stopSpeaking();
    sessionComboRef.current = 0;
    setActiveActivity(null);
  }, []);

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

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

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

  const readinessScore = useMemo(() => {
    if (!selectedPack || !packProgress) return 0;
    return computeReadinessScore(selectedPack, packProgress);
  }, [selectedPack, packProgress]);

  const availableVocabGames = useMemo(
    () => (selectedPack ? VOCAB_MINIGAMES.filter((g) => g.isAvailable(selectedPack)) : []),
    [selectedPack]
  );

  const availableGrammarGames = useMemo(
    () => (selectedPack ? GRAMMAR_MINIGAMES.filter((g) => g.isAvailable(selectedPack)) : []),
    [selectedPack]
  );

  const currentCelebration = celebrationQueue[0] ?? null;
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
          pack={selectedPack}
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
    <div className="min-h-screen flex flex-col">
      {/* Global Confetti for Egg Hatches, Evolutions & Badges */}
      <ConfettiBurst active={celebrationQueue.length > 0 || badgeToastQueue.length > 0} />

      {/* Cozy Arcade Top Header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b-2 border-slate-200/80 print:hidden">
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
                title="Zur Paket-Bibliothek"
                className="arcade-btn p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-white flex items-center justify-center shadow-sm font-display font-bold text-lg">
                W
              </div>
              <div>
                <div className="font-display font-bold text-lg leading-none text-slate-800">
                  WortMon Arcade
                </div>
                {selectedPack && (
                  <div className="text-xs font-bold text-slate-500 mt-0.5 truncate max-w-[14rem] sm:max-w-xs">
                    {selectedPack.title}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Active Buddy Quick Chip */}
            {selectedPack && activeBuddy && (
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setActiveActivity(null);
                  setActiveTab('wortmons');
                }}
                title={`Aktiver Buddy: ${activeBuddy.name} (Stufe ${activeBuddy.stage})`}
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
                placeholder="Dein Name..."
                className="bg-transparent focus:outline-none w-24 text-slate-800 placeholder:text-slate-400"
              />
            </label>

            {/* Live XP & Coins */}
            {packProgress && (
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-100 text-amber-800 text-xs font-extrabold">
                  <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  {packProgress.wortmon.xp} XP
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                  <Coins className="w-3.5 h-3.5 text-emerald-600" />
                  {packProgress.wortmon.coins}
                </span>
              </div>
            )}

            {/* German TTS Mute Toggle */}
            <button
              type="button"
              onClick={toggleTts}
              title={settings.ttsMuted ? 'Vorlesen (de-DE) aktivieren' : 'Vorlesen stummschalten'}
              className={`arcade-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                settings.ttsMuted
                  ? 'bg-slate-100 border-slate-200 text-slate-400'
                  : 'bg-sky-50 border-sky-200 text-sky-700'
              }`}
            >
              {settings.ttsMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span className="hidden sm:inline">DE</span>
            </button>

            {/* Arcade SFX Mute Toggle */}
            <button
              type="button"
              onClick={toggleSfx}
              title={settings.sfxMuted ? 'Arcade-Sounds aktivieren' : 'Arcade-Sounds stummschalten'}
              className={`arcade-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                settings.sfxMuted
                  ? 'bg-slate-100 border-slate-200 text-slate-400'
                  : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span className="hidden sm:inline">{settings.sfxMuted ? 'Aus' : 'SFX'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 sm:py-8">
        {!selectedPack ? (
          <PackLibraryView
            packs={packs}
            loading={loadingPacks}
            loadErrors={loadErrors}
            onSelectPack={handleSelectPack}
            onAddPacks={handleAddPacks}
          />
        ) : activeActivity ? (
          renderActiveActivity()
        ) : (
          <div className="space-y-6 animate-pop-in">
            {/* Pack Header Summary & 3 Tabs */}
            <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 shadow-sm space-y-5 print:hidden">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold mb-1.5">
                    {selectedPack.subject === 'deutsch' ? 'Deutsch' : 'Mathematik'} · Klasse{' '}
                    {selectedPack.grade}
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

                <div className="flex items-center gap-3 bg-slate-50 px-4 py-2.5 rounded-2xl border border-slate-200">
                  <div>
                    <div className="text-xs font-bold text-slate-500">Bereitschaft</div>
                    <div className="font-display text-2xl font-bold text-emerald-600">
                      {readinessScore}%
                    </div>
                  </div>
                  <div className="h-10 w-px bg-slate-200" />
                  <div>
                    <div className="text-xs font-bold text-slate-500">Umfang</div>
                    <div className="text-sm font-extrabold text-slate-700">
                      {selectedPack.questionCount} Aufgaben · {selectedPack.totalPoints} P.
                    </div>
                  </div>
                </div>
              </div>

              {/* 3 Main Tabs */}
              <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-slate-100">
                {(
                  [
                    { id: 'pruefung', label: 'Prüfung', icon: ClipboardCheck },
                    {
                      id: 'spiele',
                      label: `Spiele (${availableVocabGames.length + availableGrammarGames.length})`,
                      icon: Gamepad2,
                    },
                    { id: 'wortmons', label: 'Meine WortMons & Bericht', icon: Award },
                  ] as const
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
                        <Sparkles className="w-3.5 h-3.5" /> Empfohlen zum Start
                      </span>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-800">
                        Trainingsmodus
                      </h2>
                      <p className="text-xs sm:text-sm font-semibold text-slate-600">
                        Eine Aufgabe pro Bildschirm, blitzschnelle Tap-Steuerung, Vorlesefunktion,
                        Tipps, Erklärungen und Combo-XP!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startActivity({ kind: 'runner', mode: 'training' })}
                      className="arcade-btn w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-sm border-2 border-emerald-600 border-b-4 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" /> Alle {selectedPack.questionCount}{' '}
                      Aufgaben
                    </button>
                  </div>

                  <div className="bg-gradient-to-br from-rose-50 to-amber-50 rounded-3xl border-2 border-rose-200 p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500 text-white text-xs font-extrabold">
                        <Swords className="w-3.5 h-3.5" /> Endboss-Kampf
                      </span>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-800">
                        Prüfungsmodus
                      </h2>
                      <p className="text-xs sm:text-sm font-semibold text-slate-600">
                        Realistische Simulation mit Timer ({selectedPack.estimatedMinutes} Min.),
                        ohne Tipps, exakter Punktewertung und Gym-Orden ab 80%!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startActivity({ kind: 'runner', mode: 'exam' })}
                      className="arcade-btn w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-sm border-2 border-rose-600 border-b-4 cursor-pointer"
                    >
                      <Swords className="w-4 h-4" /> Boss-Battle starten
                    </button>
                  </div>

                  <div className="bg-gradient-to-br from-violet-50 to-amber-50 rounded-3xl border-2 border-violet-200 p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500 text-white text-xs font-extrabold">
                        <Target className="w-3.5 h-3.5" /> Adaptiver Booster
                      </span>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-800">
                        Schwächen-Trainer
                      </h2>
                      <p className="text-xs sm:text-sm font-semibold text-slate-600">
                        Zieht automatisch deine schwächsten Kompetenzen und noch unsichere Vokabeln
                        in eine schnelle 10-Fragen-Runde!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startActivity({ kind: 'smart-drill' })}
                      className="arcade-btn w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-violet-500 hover:bg-violet-400 text-white font-extrabold text-sm border-2 border-violet-600 border-b-4 cursor-pointer"
                    >
                      <Target className="w-4 h-4" /> 10er-Drill starten
                    </button>
                  </div>
                </div>

                {/* Section-by-Section Quick Launch */}
                <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-bold text-slate-800">
                      Nach Aufgabenteil üben ({selectedPack.sections.length} Teile)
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
                            {sec.questions.length} Aufgaben · {sec.pointsTotal} Punkte ·{' '}
                            {sec.generatorName}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            startActivity({ kind: 'runner', mode: 'training', sectionId: sec.id })
                          }
                          className="arcade-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-sky-50 text-sky-700 font-extrabold text-xs border-2 border-sky-200 border-b-4 cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" /> Üben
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
                {/* Vocab Arcade Section */}
                {availableVocabGames.length > 0 && (
                  <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-2xl font-bold text-slate-800">
                          Wortschatz-Arcade
                        </h2>
                        <p className="text-sm font-semibold text-slate-500">
                          Jede richtige Antwort brütet deine blauen, roten &amp; grünen Wort-Eier
                          aus!
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-extrabold">
                        {availableVocabGames.length} Spiele freigeschaltet
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {availableVocabGames.map((game) => (
                        <button
                          key={game.id}
                          type="button"
                          onClick={() => startActivity({ kind: 'vocab', gameId: game.id })}
                          className={`arcade-btn group text-left p-4 rounded-2xl border-2 border-b-4 flex flex-col justify-between gap-3 transition hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${game.accent}`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 rounded-full bg-white/80 text-[10px] font-extrabold uppercase tracking-wide">
                                {game.badgeText}
                              </span>
                              <Gamepad2 className="w-4 h-4 opacity-60 shrink-0 group-hover:scale-110 transition" />
                            </div>
                            <div className="font-display font-bold text-lg leading-tight">
                              {game.title}
                            </div>
                            <div className="text-[11px] font-extrabold opacity-75">
                              {game.subtitle}
                            </div>
                            <p className="text-xs font-semibold opacity-85 leading-snug">
                              {game.description}
                            </p>
                          </div>

                          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold pt-1">
                            <Play className="w-3.5 h-3.5 fill-current" /> Spielen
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
                          Grammatik- &amp; Prüfungs-Arcade
                        </h2>
                        <p className="text-sm font-semibold text-slate-500">
                          Trainiere Verben, Satzklammer, Nebensätze, Lesen, Schreiben &amp; Sprechen
                          für goldene Grammatik-Eier!
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                        {availableGrammarGames.length} Spiele freigeschaltet
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {availableGrammarGames.map((game) => (
                        <button
                          key={game.id}
                          type="button"
                          onClick={() => startActivity({ kind: 'grammar', gameId: game.id })}
                          className={`arcade-btn group text-left p-4 rounded-2xl border-2 border-b-4 flex flex-col justify-between gap-3 transition hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${game.accent}`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 rounded-full bg-white/80 text-[10px] font-extrabold uppercase tracking-wide">
                                {game.badgeText}
                              </span>
                              <Swords className="w-4 h-4 opacity-60 shrink-0 group-hover:scale-110 transition" />
                            </div>
                            <div className="font-display font-bold text-lg leading-tight">
                              {game.title}
                            </div>
                            <div className="text-[11px] font-extrabold opacity-75">
                              {game.subtitle}
                            </div>
                            <p className="text-xs font-semibold opacity-85 leading-snug">
                              {game.description}
                            </p>
                          </div>

                          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold pt-1">
                            <Play className="w-3.5 h-3.5 fill-current" /> Spielen
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Smart Drill Banner inside Arcade */}
                <div className="bg-gradient-to-r from-violet-50 via-white to-amber-50 rounded-3xl border-2 border-violet-200 p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-violet-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Target className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-800">
                        Schwächen-Trainer (Smart Drill)
                      </h3>
                      <p className="text-xs sm:text-sm font-semibold text-slate-600">
                        Nicht sicher, welches Spiel als Nächstes? Trainiere gezielt deine 10
                        wichtigsten Schwachstellen!
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => startActivity({ kind: 'smart-drill' })}
                    className="arcade-btn inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-violet-500 hover:bg-violet-400 text-white font-extrabold text-sm border-2 border-violet-600 border-b-4 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" /> Smart Drill starten
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: MEINE WORTMONS & BERICHT */}
            {activeTab === 'wortmons' && packProgress && (
              <div className="space-y-6">
                {/* Quick Jump & 1-Click Print Bar */}
                <div className="bg-white rounded-2xl border-2 border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href="#wortdex-section"
                      onClick={() => playTap()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-extrabold transition"
                    >
                      <Award className="w-4 h-4" /> Wort-Dex &amp; Eier
                    </a>
                    <a
                      href="#analytics-section"
                      onClick={() => playTap()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-extrabold transition"
                    >
                      <TrendingUp className="w-4 h-4" /> Lernstand &amp; Heatlist
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playTap();
                      window.print();
                    }}
                    className="arcade-btn inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-extrabold border-2 border-amber-500 border-b-4 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" /> Lernbericht drucken / PDF
                  </button>
                </div>

                {/* Wort-Dex (Active Buddy + Eggs + Badges + 36 Creatures) */}
                <div id="wortdex-section" className="print:hidden">
                  <WortDexView
                    pack={selectedPack}
                    progress={packProgress}
                    onSelectBuddy={handleSelectBuddy}
                  />
                </div>

                {/* Analytics + 1-Click Printable Study Report */}
                <div id="analytics-section">
                  <AnalyticsView
                    pack={selectedPack}
                    progress={packProgress}
                    settings={settings}
                    onUpdateSettings={handleUpdateSettings}
                    onStartSmartDrill={() => startActivity({ kind: 'smart-drill' })}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </main>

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
                alt={currentBadgeToast.name}
                className="w-12 h-12 object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                Neuer Orden freigeschaltet!
              </div>
              <div className="font-display text-base font-bold text-slate-900 truncate">
                {currentBadgeToast.name}
              </div>
              <p className="text-xs font-semibold text-slate-700 leading-snug">
                {currentBadgeToast.descriptionDe}
              </p>
              <div className="text-[11px] font-extrabold text-emerald-700 mt-0.5">
                +100 XP · +50 Münzen
              </div>
            </div>
            <button
              type="button"
              onClick={dismissBadgeToast}
              aria-label="Schließen"
              className="p-1.5 rounded-full bg-white/60 hover:bg-white text-slate-600 cursor-pointer shrink-0 self-start"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
