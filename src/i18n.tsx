import { createContext, useContext, type ReactNode } from 'react';

export type UiLang = 'de' | 'es';

const de = {
  'lib.kicker': 'WortMon Practice Arcade',
  'lib.heroTitle': 'Trainiere mit Spielen. Sammle WortMons. Die Prüfung ist extra.',
  'lib.heroBody':
    'Wähle ein Paket und tippe auf Spielen. Die Prüfung startet nur, wenn du sie selbst auswählst.',
  'lib.packsTitle': 'Verfügbare Übungspakete ({n})',
  'lib.empty': 'Noch keine Pakete gefunden.',
  'lib.readiness': 'Prüfungs-Bereitschaft',
  'lib.startPlay': 'Spielen',
  'lib.startExam': 'Prüfung',
  'lib.tasks': '{n} Aufgaben',
  'lib.points': '{n} Punkte',
  'lib.minutes': '~{n} Min.',
  'lib.vocab': '{n} Vokabeln',
  'lib.freeVocabKicker': 'A2 Wortschatz-Bank · {cats} Themen',
  'lib.freeVocabTitle': 'Freies Vokabeltraining A2',
  'lib.freeVocabBody':
    'Wähle eines der 17 offiziellen A2-Themen oder alle Kategorien und spiele alle Vokabel-Minispiele, um XP zu sammeln und WortMons auszubrüten.',
  'lib.freeVocabAll': 'Alle Kategorien',
  'lib.freeVocabPickLabel': 'Kategorie wählen:',
  'lib.freeVocabStart': 'Vokabeln spielen ({n} Wörter)',
  'lib.freeVocabProgress': '{xp} XP · {hatched} WortMons',
  'lib.subjectDeutsch': 'Deutsch',
  'lib.subjectMath': 'Mathematik',
  'lib.grade': 'Klasse {n}',

  'header.backLibrary': 'Zur Paket-Bibliothek',
  'header.namePlaceholder': 'Dein Name...',
  'header.buddyTitle': 'Aktiver Buddy: {name} (Stufe {stage})',
  'header.langGroup': 'Sprache der Anleitung',
  'header.ttsOn': 'Vorlesen (Deutsch) aktivieren',
  'header.ttsOff': 'Vorlesen stummschalten',
  'header.sfxOn': 'Arcade-Sounds aktivieren',
  'header.sfxOff': 'Arcade-Sounds stummschalten',
  'header.sfxOnLabel': 'SFX',
  'header.sfxOffLabel': 'Aus',

  'dash.readiness': 'Bereitschaft',
  'dash.scope': 'Umfang',
  'dash.scopeDetail': '{tasks} Aufgaben · {points} P.',
  'dash.freeVocabBadge': 'Freies Training · A2',
  'dash.freeVocabCount': '{n} Vokabeln',
  'dash.freeVocabTheme': 'Thema',
  'dash.freeVocabSwitch': 'Kategorie wechseln:',
  'dash.tabExam': 'Prüfung',
  'dash.tabGames': 'Spiele ({n})',
  'dash.tabDex': 'Meine WortMons',
  'dash.gamesLead': 'Hier spielst du. Die Prüfung ist der andere Reiter — du musst sie nicht machen.',
  'dash.recommended': 'Empfohlen zum Start',
  'dash.trainingTitle': 'Trainingsmodus',
  'dash.trainingBody':
    'Eine Aufgabe pro Bildschirm, Tippen, Vorlesen, Tipps, Erklärungen und Combo-XP.',
  'dash.trainingCta': 'Alle {n} Aufgaben',
  'dash.boss': 'Endboss-Kampf',
  'dash.examTitle': 'Prüfungsmodus',
  'dash.examBody':
    'Simulation mit Timer ({n} Min.), ohne Tipps, mit Punktewertung. Orden ab 80 %.',
  'dash.examCta': 'Boss-Battle starten',
  'dash.booster': 'Adaptiver Booster',
  'dash.drillTitle': 'Schwächen-Trainer',
  'dash.drillBody': 'Zieht deine schwächsten Stellen in eine schnelle 10-Fragen-Runde.',
  'dash.drillCta': '10er-Drill starten',
  'dash.sectionsTitle': 'Nach Aufgabenteil üben ({n} Teile)',
  'dash.sectionMeta': '{tasks} Aufgaben · {points} Punkte · {name}',
  'dash.sectionMetaOne': '{tasks} Aufgabe · {points} Punkte · {name}',
  'dash.practiceSection': 'Üben',
  'dash.vocabArcade': 'Wortschatz-Arcade',
  'dash.vocabArcadeBody': 'Jede richtige Antwort brütet deine blauen, roten und grünen Wort-Eier aus.',
  'dash.gamesUnlocked': '{n} Spiele freigeschaltet',
  'dash.play': 'Spielen',
  'dash.grammarArcade': 'Grammatik- und Prüfungs-Arcade',
  'dash.grammarArcadeBody':
    'Trainiere Verben, Satzbau, Lesen, Schreiben und Sprechen für goldene Grammatik-Eier.',
  'dash.drillBannerTitle': 'Schwächen-Trainer',
  'dash.drillBannerBody':
    'Nicht sicher, welches Spiel als Nächstes? Trainiere deine 10 wichtigsten Schwachstellen.',
  'dash.drillStart': 'Smart Drill starten',
  'dash.dexLink': 'Wort-Dex und Eier',
  'dash.analyticsLink': 'Lernstand',
  'dash.print': 'Lernbericht drucken / PDF',
  'dash.badgeUnlocked': 'Neuer Orden freigeschaltet!',
  'dash.close': 'Schließen',
  'dash.badgeReward': '+100 XP · +50 Münzen',

  'common.back': 'Zurück',
  'common.backArcade': 'Zurück zur Arcade',
  'common.backOverview': 'Zurück zur Übersicht',
  'common.toOverview': 'Zur Übersicht',
  'common.playAgain': 'Nochmal spielen',
  'common.taskProgress': 'Aufgabe {current} / {total}',
  'common.correct': 'Richtig',
  'common.quote': 'Quote',
  'common.bestCombo': 'Best-Combo',
  'common.combo': 'Combo',
  'common.score': 'Ergebnis',
  'common.points': 'Punkte',
  'common.time': 'Zeit',
  'common.maxCombo': 'Max Combo',
  'common.listen': 'Auf Deutsch anhören',
  'common.listenShort': 'Anhören',
  'common.readAloud': 'Vorlesen: {text}',
  'common.buddyCheers': '{name} jubelt dir zu!',
  'common.buddyFires': '{name} feuert dich an!',
  'common.headline90': 'Fantastisch! Meisterleistung!',
  'common.headline80': 'Super gemacht!',
  'common.headline55': 'Gute Runde! Weiter so!',
  'common.headlineLow': 'Gutes Training! Gleich nochmal?',
  'common.summaryGreat': 'Fantastisch! Dein WortMon jubelt über deine Leistung!',
  'common.summaryOk': 'Super geübt! Noch eine Runde für die Gold-Meisterschaft!',
  'common.check': 'Prüfen',
  'common.checkBang': 'Prüfen!',
  'common.next': 'Weiter',
  'common.seeResults': 'Ergebnis ansehen',
  'common.nextTask': 'Nächste Aufgabe',
  'common.seeEval': 'Auswertung ansehen',
  'common.quit': 'Beenden',
  'common.bossFight': 'Boss-Kampf',
  'common.bossHp': 'Endboss HP',
  'common.submitExam': 'Prüfung abgeben',
  'common.examDone': 'Prüfungssimulation beendet',
  'common.trainingDone': 'Training abgeschlossen',
  'common.resultGreat': 'Fantastisch! Prüfungsreif!',
  'common.resultOk': 'Guter Fortschritt!',
  'common.resultKeep': 'Weiter üben — du schaffst das!',
  'common.badgeExam': 'Gym-Orden „Prüfungs-Meister“ freigeschaltet! (≥ 80%)',
  'common.pointsOf': '{earned} / {total} Punkte',
  'common.xpCombo': 'XP (Best Combo {n}×)',
  'common.tasks': 'Aufgaben',
  'common.noTasks': 'Keine Aufgaben in diesem Bereich gefunden.',
  'common.correctOf': '{correct} / {total} richtig',
  'common.sectionBreakdown': 'Auswertung nach Aufgabenteil',
  'common.skillBreakdown': 'Auswertung nach Kompetenz',
  'common.lane': 'Spur {n}',
  'common.laneM': 'Maskulin',
  'common.laneF': 'Feminin',
  'common.laneN': 'Neutrum',
  'common.space': 'Leertaste',
  'common.modeChoice': 'Auswahl (1×)',
  'common.modeTypeCrit': 'Tippen (2× Krit!)',
  'common.modeTrainCards': 'Zug-Karten',
  'common.modeTypeBonus': 'Tippen (+Bonus)',
  'common.modeTiles': 'Wort-Steine',
  'common.verbCue': 'Verb: {cue}',

  'q.point': 'Punkt',
  'q.points': 'Punkte',
  'q.tap': 'Tippen',
  'q.choose': 'Auswahl',
  'q.listen': 'Anhören',
  'q.hint': 'Tipp',
  'q.instructionNote': 'Diese Prüfungsanweisung steht auf Deutsch — sie gehört zur Aufgabe.',
  'q.answerDe': 'Antwort auf Deutsch tippen...',
  'q.answerEs': 'Antwort auf Spanisch tippen...',
  'q.matchHow': 'Tippe links ein deutsches Wort an und dann rechts die passende Bedeutung.',
  'q.hintLabel': 'Hinweis: {cue}',
  'q.connectWith': 'Verbinde mit:',
  'q.taskLabel': 'Aufgabe: {cue}',
  'q.tapOrder': 'Tippe die Wörter unten in der richtigen Reihenfolge an...',
  'q.writeSentence': 'Ganzen Satz schreiben...',
  'q.capHow': 'Tippe alle Wörter an, die GROSS geschrieben werden:',
  'q.true': 'Richtig',
  'q.false': 'Falsch',
  'q.reason': 'Begründung ({answer}):',
  'q.typeAnswer': 'Antwort eingeben...',

  'drill.emptyTitle': 'Keine Übungsaufgaben gefunden',
  'drill.emptyBody': 'Dieses Paket enthält keine interaktiven Aufgaben für den Schwächen-Trainer.',
  'drill.done': 'Schwächen-Trainer abgeschlossen',
  'drill.great': 'Stark aufgeholt!',
  'drill.ok': 'Guter Booster!',
  'drill.keep': 'Jede Runde macht dich sicherer!',
  'drill.updated': 'Deine Schwachstellen wurden gezielt trainiert und dein Lernstand aktualisiert.',

  'tip.runner':
    'Tipp: Tippe auf eine Spur zum Wechseln (erneut tippen = sofort durchbrechen) oder nutze',
  'tip.artikel': 'Tipp: Tippe direkt auf eine Spur oder nutze',
  'tip.artikelKeys': '(oder 1/2/3).',
  'tip.flashFlip': 'Tippen oder Leertaste drücken zum Umdrehen',
  'tip.inTest': 'Im Test',
  'tip.cannon': 'Wort-Kanone bereit · Tippe Blase oder Taste 1–{n}',
  'tip.caps': 'Tipp: Satzanfänge, Nomen (mit der/die/das) und Namen werden großgeschrieben.',
  'tip.tiles': 'Tippe auf die Wort-Steine unten, um den Satz zusammenzubauen...',
  'tip.vocabBooster':
    'Tippe ein Wort an, um es direkt in deinen Brief einzufügen (+5 XP pro benutzter Vokabel!).',
  'tip.vocabTitle': 'Vokabel-Booster',
  'tip.bonusXp': '+{n} Bonus XP',
  'tip.noVocab': 'Keine Vokabeln im Paket hinterlegt.',

  'egg.tap': 'Tippe auf das Ei, um dein neues WortMon auszubrüten!',
  'egg.crack': 'Knack... gleich ist es soweit!',
  'egg.hatch': 'Ei ausbrüten!',
  'egg.hatching': 'Schlüpft...',
  'egg.aria': 'Ei antippen zum Ausbrüten',
  'egg.pickBuddy': 'Als Buddy wählen',
  'egg.buddyOn': 'Aktiver Buddy!',

  'dex.title': 'Mein Wort-Dex ({have} / {total})',
  'dex.noBuddy': 'Beantworte 10 Aufgaben richtig, um dein erstes WortMon auszubrüten!',
  'dex.hasBuddy': 'Dein aktiver Buddy feuert dich in allen Spielen und in der Prüfung an.',
  'dex.xpTo': '{have} / {need} bis Lv. {level}',
  'dex.coins': 'Münzen',
  'dex.bestCombo': 'Beste Combo',
  'dex.badges': 'Orden',
  'dex.eggsTitle': 'Brut-Station (Wort-Eier)',
  'dex.eggsBody': 'Richtige Antworten lassen das passende Ei schlüpfen (10 · 25 · 45 Antworten).',

  'game.artikel-fall.badge': 'der · die · das',
  'game.artikel-fall.subtitle': 'der / die / das Arcade',
  'game.artikel-fall.blurb':
    'Fallende Nomen blitzschnell in die richtige der-, die- oder das-Spur steuern!',
  'game.artikel-fall.how': 'Steuere das Nomen in die richtige der / die / das Spur!',

  'game.plural-schmiede.badge': 'Plural',
  'game.plural-schmiede.subtitle': 'Fließband-Amboss',
  'game.plural-schmiede.blurb': 'Wähle den richtigen Schmiedehammer und bilde den passenden deutschen Plural!',
  'game.plural-schmiede.how': 'Wähle den richtigen Hammer, um den Plural zu schmieden!',

  'game.wort-runner.badge': 'ES ↔ DE',
  'game.wort-runner.subtitle': '3-Spuren-Sprint',
  'game.wort-runner.blurb':
    'Rase mit deinem WortMon durch 3 Spuren und durchbrich das richtige Übersetzungs-Tor!',
  'game.wort-runner.how': 'Wechsle die Spur und durchbrich das richtige Übersetzungs-Tor!',

  'game.wortle.badge': '4–9 Buchstaben',
  'game.wortle.subtitle': 'Deutsches Wort-Rätsel',
  'game.wortle.blurb': 'Errate deutsche Vokabeln mit spanischem Hinweis, Umlauten und Farb-Feedback!',
  'game.wortle.how': 'Errate das deutsche Wort mithilfe des spanischen Hinweises!',

  'game.paar-blitz.badge': '×5 Fever',
  'game.paar-blitz.subtitle': 'Speed-Matching',
  'game.paar-blitz.blurb':
    'Räume Deutsch-Spanisch-Karten im Rekordtempo ab und zünde den ×5 Fever-Multiplikator!',
  'game.paar-blitz.how': 'Finde passende Deutsch ↔ Spanisch Paare für den Fever-Multiplikator!',

  'game.luecken-kanone.badge': 'Lückentext',
  'game.luecken-kanone.subtitle': 'Wortblasen-Shooter',
  'game.luecken-kanone.blurb':
    'Schieße schwebende Wortblasen in die passende Satzlücke und höre den Satz laut!',
  'game.luecken-kanone.how': 'Schieße die richtige Wortblase in die leuchtende Satzlücke!',

  'game.wort-impostor.badge': 'Kategorien',
  'game.wort-impostor.subtitle': 'Kuckucksei und Connections',
  'game.wort-impostor.blurb':
    'Enttarne das unpassende Wort im Lineup — plus Bonus-Modus 4×4 Connections!',
  'game.wort-impostor.how': 'Welches Wort gehört NICHT dazu? Wirf den Impostor raus!',
  'game.wort-impostor.howGroups': 'Finde 4 Gruppen mit je 4 zusammengehörenden Wörtern!',

  'game.flashcards.badge': 'Leitner 1–4',
  'game.flashcards.subtitle': '3D-Leitner-Boxen',
  'game.flashcards.blurb':
    'Lerne Vokabeln mit 3D-Flip, deutscher Aussprache, Leitner-Boxen und Im-Test-Filter.',
  'game.flashcards.how': '3D-Karten mit deutscher Aussprache. Tippe zum Umdrehen.',

  'game.grammatik-turm.badge': 'Monster-Kampf',
  'game.grammatik-turm.subtitle': 'Monster-Kampf und 2× Crit',
  'game.grammatik-turm.blurb':
    'Besiege Turm-Wächter mit Verben, Modalverben, Präpositionen und Fällen. Tippen gibt 2× Crit!',
  'game.grammatik-turm.how': 'Wähle oder tippe die richtige Form. Tippen gibt doppelte Punkte!',
  'game.grammatik-turm.floor': 'Etage {n} · {name}',

  'game.perfekt-zug.badge': 'Perfekt',
  'game.perfekt-zug.subtitle': 'Satzklammer-Lokomotive',
  'game.perfekt-zug.blurb': 'Setze haben/sein auf Position 2 und das Partizip II ans Satzende!',
  'game.perfekt-zug.how': 'Satzklammer: Lokomotive (Position 2) + Waggon (Satzende)',
  'game.perfekt-zug.done': 'Du meisterst die deutsche Satzklammer (Position 2 + Satzende)!',

  'game.satz-magnet.badge': 'Satzbau',
  'game.satz-magnet.subtitle': 'Nebensätze und Wortstellung',
  'game.satz-magnet.blurb':
    'Baue Sätze aus Wortkacheln. Bei weil, dass und wenn zieht der Magnet das Verb ans Ende!',
  'game.satz-magnet.howCombine': 'Verbinde beide Sätze mit dem Konnektor',
  'game.satz-magnet.howRewrite': 'Formuliere den Satz richtig um',
  'game.satz-magnet.done': 'Perfekte deutsche Wortstellung — dein Verb-Magnet sitzt!',
  'game.satz-magnet.magnet':
    'Verb-Magnet aktiv: Nach „{word}“ wandert das konjugierte Verb ganz ans Ende!',
  'game.satz-magnet.badgeMagnet': 'Verb-Ende Magnet',

  'game.gross-jagd.badge': 'Rechtschreibung',
  'game.gross-jagd.subtitle': 'Großschreibung antippen',
  'game.gross-jagd.blurb':
    'Tippe alle Nomen und Satzanfänge an, damit der Anfangsbuchstabe groß wird!',
  'game.gross-jagd.how': 'Tippe alle Nomen und Satzanfänge an, um sie großzuschreiben!',
  'game.gross-jagd.done': 'Nomen und Satzanfänge erfolgreich gejagt!',

  'game.text-detektiv.badge': 'Leseverstehen',
  'game.text-detektiv.subtitle': 'Beweise markieren',
  'game.text-detektiv.blurb':
    'Markiere Textbeweise und stemple jede Aussage als RICHTIG oder FALSCH!',
  'game.text-detektiv.how': 'Markiere Beweise im Text und entscheide: richtig oder falsch.',
  'game.text-detektiv.done': 'Spitzen-Detektivarbeit beim Leseverstehen!',
  'game.text-detektiv.case': 'Fallakte {n} von {total}: {title}',

  'game.brief-werkstatt.badge': 'Schreiben',
  'game.brief-werkstatt.subtitle': 'Schreib-Studio',
  'game.brief-werkstatt.blurb':
    'Schreibe deinen Text mit Wortzähler, Leitpunkten, Vokabel-Booster und Selbst-Check.',
  'game.brief-werkstatt.how': 'Schreibe den Text. Tippe Vokabeln an, um sie einzufügen.',
  'game.brief-werkstatt.done': 'Dein Text und dein Wortschatz-Boost wurden gespeichert.',

  'game.buehnen-probe.badge': 'Sprechen',
  'game.buehnen-probe.subtitle': 'Vortrag üben',
  'game.buehnen-probe.blurb':
    'Übe deinen Kurzvortrag mit Stichwortkarten, Timer und Sprachaufnahme.',
  'game.buehnen-probe.how': 'Lies die Karte, übe laut und nimm dich auf, wenn du bereit bist.',
  'game.buehnen-probe.ready': 'Du bist bereit für deine Präsentation über {country}!',
  'game.buehnen-probe.progress': 'Präsentation: {country} · {done} / {total} Karten geübt',
} as const;

type MsgKey = keyof typeof de;

const es: Record<MsgKey, string> = {
  'lib.kicker': 'Arcade de práctica WortMon',
  'lib.heroTitle': 'Practica con juegos. Junta WortMons. El examen va aparte.',
  'lib.heroBody':
    'Elige un paquete y pulsa Jugar. El examen solo empieza si tú lo eliges.',
  'lib.packsTitle': 'Paquetes disponibles ({n})',
  'lib.empty': 'Todavía no hay paquetes disponibles.',
  'lib.readiness': 'Listo para el examen',
  'lib.startPlay': 'Jugar',
  'lib.startExam': 'Examen',
  'lib.tasks': '{n} ejercicios',
  'lib.points': '{n} puntos',
  'lib.minutes': '~{n} min.',
  'lib.vocab': '{n} palabras',
  'lib.freeVocabKicker': 'Banco de vocabulario A2 · {cats} temas',
  'lib.freeVocabTitle': 'Vocabulario Libre A2',
  'lib.freeVocabBody':
    'Elige cualquiera de las 17 categorías oficiales A2 (o todas) y juega todos los minijuegos de vocabulario para ganar XP e incubar WortMons.',
  'lib.freeVocabAll': 'Todas las categorías',
  'lib.freeVocabPickLabel': 'Elige una categoría:',
  'lib.freeVocabStart': 'Jugar vocabulario ({n} palabras)',
  'lib.freeVocabProgress': '{xp} XP · {hatched} WortMons',
  'lib.subjectDeutsch': 'Alemán',
  'lib.subjectMath': 'Matemáticas',
  'lib.grade': 'Curso {n}',

  'header.backLibrary': 'Volver a los paquetes',
  'header.namePlaceholder': 'Tu nombre...',
  'header.buddyTitle': 'Compañero activo: {name} (nivel {stage})',
  'header.langGroup': 'Idioma de las instrucciones',
  'header.ttsOn': 'Activar lectura en voz alta (alemán)',
  'header.ttsOff': 'Silenciar la lectura en voz alta',
  'header.sfxOn': 'Activar sonidos del juego',
  'header.sfxOff': 'Silenciar sonidos del juego',
  'header.sfxOnLabel': 'SFX',
  'header.sfxOffLabel': 'Off',

  'dash.readiness': 'Preparación',
  'dash.scope': 'Tamaño',
  'dash.scopeDetail': '{tasks} ejercicios · {points} pts.',
  'dash.freeVocabBadge': 'Práctica libre · A2',
  'dash.freeVocabCount': '{n} palabras',
  'dash.freeVocabTheme': 'Categoría',
  'dash.freeVocabSwitch': 'Cambiar categoría:',
  'dash.tabExam': 'Examen',
  'dash.tabGames': 'Juegos ({n})',
  'dash.tabDex': 'Mis WortMons',
  'dash.gamesLead': 'Aquí juegas. El examen está en la otra pestaña: no tienes que hacerlo.',
  'dash.recommended': 'Buen inicio',
  'dash.trainingTitle': 'Modo práctica',
  'dash.trainingBody':
    'Un ejercicio por pantalla, toques, audio, pistas, explicaciones y XP de combo.',
  'dash.trainingCta': 'Los {n} ejercicios',
  'dash.boss': 'Jefe final',
  'dash.examTitle': 'Modo examen',
  'dash.examBody': 'Simulación con tiempo ({n} min.), sin pistas y con puntos. Medalla desde 80 %.',
  'dash.examCta': 'Empezar el jefe',
  'dash.booster': 'Refuerzo',
  'dash.drillTitle': 'Entrenador de fallos',
  'dash.drillBody': 'Toma tus puntos débiles y arma una ronda rápida de 10 preguntas.',
  'dash.drillCta': 'Empezar ronda de 10',
  'dash.sectionsTitle': 'Practicar por partes ({n})',
  'dash.sectionMeta': '{tasks} ejercicios · {points} puntos · {name}',
  'dash.sectionMetaOne': '{tasks} ejercicio · {points} puntos · {name}',
  'dash.practiceSection': 'Practicar',
  'dash.vocabArcade': 'Arcade de vocabulario',
  'dash.vocabArcadeBody': 'Cada acierto incuba tus huevos azules, rojos y verdes.',
  'dash.gamesUnlocked': '{n} juegos listos',
  'dash.play': 'Jugar',
  'dash.grammarArcade': 'Arcade de gramática',
  'dash.grammarArcadeBody':
    'Practica verbos, orden de la frase, lectura, escritura y oral para huevos de gramática.',
  'dash.drillBannerTitle': 'Entrenador de fallos',
  'dash.drillBannerBody': '¿No sabes qué juego sigue? Practica tus 10 puntos más débiles.',
  'dash.drillStart': 'Empezar ronda corta',
  'dash.dexLink': 'Dex y huevos',
  'dash.analyticsLink': 'Progreso',
  'dash.print': 'Imprimir informe / PDF',
  'dash.badgeUnlocked': '¡Nueva medalla!',
  'dash.close': 'Cerrar',
  'dash.badgeReward': '+100 XP · +50 monedas',

  'common.back': 'Volver',
  'common.backArcade': 'Volver a los juegos',
  'common.backOverview': 'Volver al inicio',
  'common.toOverview': 'Al resumen',
  'common.playAgain': 'Jugar otra vez',
  'common.taskProgress': 'Ejercicio {current} / {total}',
  'common.correct': 'Aciertos',
  'common.quote': 'Nota',
  'common.bestCombo': 'Mejor combo',
  'common.combo': 'combo',
  'common.score': 'Resultado',
  'common.points': 'Puntos',
  'common.time': 'Tiempo',
  'common.maxCombo': 'Combo máx.',
  'common.listen': 'Escuchar en alemán',
  'common.listenShort': 'Oír',
  'common.readAloud': 'Leer: {text}',
  'common.buddyCheers': '¡{name} te celebra!',
  'common.buddyFires': '¡{name} te anima!',
  'common.headline90': '¡Increíble! Nivel experto.',
  'common.headline80': '¡Muy bien!',
  'common.headline55': '¡Buena ronda! Sigue así.',
  'common.headlineLow': 'Buen entrenamiento. ¿Otra vez?',
  'common.summaryGreat': '¡Genial! Tu WortMon celebra tu resultado.',
  'common.summaryOk': '¡Bien practicado! Otra ronda para la medalla de oro.',
  'common.check': 'Revisar',
  'common.checkBang': '¡Revisar!',
  'common.next': 'Siguiente',
  'common.seeResults': 'Ver resultado',
  'common.nextTask': 'Siguiente ejercicio',
  'common.seeEval': 'Ver el resumen',
  'common.quit': 'Salir',
  'common.bossFight': 'Jefe',
  'common.bossHp': 'Vida del jefe',
  'common.submitExam': 'Entregar examen',
  'common.examDone': 'Simulación de examen terminada',
  'common.trainingDone': 'Práctica terminada',
  'common.resultGreat': '¡Genial! Listo para el examen.',
  'common.resultOk': '¡Buen avance!',
  'common.resultKeep': 'Sigue practicando. Tú puedes.',
  'common.badgeExam': '¡Medalla de maestro del examen desbloqueada! (≥ 80%)',
  'common.pointsOf': '{earned} / {total} puntos',
  'common.xpCombo': 'XP (mejor combo {n}×)',
  'common.tasks': 'Ejercicios',
  'common.noTasks': 'No hay ejercicios en esta parte.',
  'common.correctOf': '{correct} / {total} bien',
  'common.sectionBreakdown': 'Resultado por partes',
  'common.skillBreakdown': 'Resultado por habilidad',
  'common.lane': 'Carril {n}',
  'common.laneM': 'Masculino',
  'common.laneF': 'Femenino',
  'common.laneN': 'Neutro',
  'common.space': 'Espacio',
  'common.modeChoice': 'Elegir (1×)',
  'common.modeTypeCrit': 'Escribir (¡×2!)',
  'common.modeTrainCards': 'Fichas del tren',
  'common.modeTypeBonus': 'Escribir (+bonus)',
  'common.modeTiles': 'Fichas',
  'common.verbCue': 'Verbo: {cue}',

  'q.point': 'punto',
  'q.points': 'puntos',
  'q.tap': 'Escribir',
  'q.choose': 'Elegir',
  'q.listen': 'Oír',
  'q.hint': 'Pista',
  'q.instructionNote': 'Esta consigna del examen está en alemán: forma parte del ejercicio.',
  'q.answerDe': 'Escribe la respuesta en alemán...',
  'q.answerEs': 'Escribe la respuesta en español...',
  'q.matchHow': 'Toca una palabra en alemán a la izquierda y luego su significado a la derecha.',
  'q.hintLabel': 'Pista: {cue}',
  'q.connectWith': 'Une con:',
  'q.taskLabel': 'Tarea: {cue}',
  'q.tapOrder': 'Toca las palabras de abajo en el orden correcto...',
  'q.writeSentence': 'Escribe la frase completa...',
  'q.capHow': 'Toca todas las palabras que van en MAYÚSCULA:',
  'q.true': 'Verdadero',
  'q.false': 'Falso',
  'q.reason': 'Por qué ({answer}):',
  'q.typeAnswer': 'Escribe la respuesta...',

  'drill.emptyTitle': 'No hay ejercicios para practicar',
  'drill.emptyBody': 'Este paquete no tiene ejercicios interactivos para el entrenador de fallos.',
  'drill.done': 'Entrenador de fallos terminado',
  'drill.great': '¡Recuperaste terreno!',
  'drill.ok': '¡Buen refuerzo!',
  'drill.keep': 'Cada ronda te da más seguridad.',
  'drill.updated': 'Entrenaste tus puntos débiles y tu progreso quedó guardado.',

  'tip.runner':
    'Pista: toca un carril para cambiar (tócalo otra vez para cruzar ya) o usa',
  'tip.artikel': 'Pista: toca un carril o usa',
  'tip.artikelKeys': '(o 1/2/3).',
  'tip.flashFlip': 'Toca la carta o pulsa Espacio para girarla',
  'tip.inTest': 'En el examen',
  'tip.cannon': 'Cañón listo · toca la burbuja o la tecla 1–{n}',
  'tip.caps':
    'Pista: el inicio de la frase, los sustantivos (der/die/das) y los nombres van en mayúscula.',
  'tip.tiles': 'Toca las fichas de abajo para armar la frase...',
  'tip.vocabBooster': 'Toca una palabra para pegarla en tu texto (+5 XP por cada palabra usada).',
  'tip.vocabTitle': 'Ayuda de vocabulario',
  'tip.bonusXp': '+{n} XP extra',
  'tip.noVocab': 'Este paquete no trae vocabulario.',

  'egg.tap': '¡Toca el huevo para que nazca tu WortMon!',
  'egg.crack': 'Crac... ¡ya casi!',
  'egg.hatch': '¡Abrir el huevo!',
  'egg.hatching': 'Naciendo...',
  'egg.aria': 'Tocar el huevo para abrirlo',
  'egg.pickBuddy': 'Elegir como compañero',
  'egg.buddyOn': '¡Compañero activo!',

  'dex.title': 'Mi Wort-Dex ({have} / {total})',
  'dex.noBuddy': '¡Acierta 10 ejercicios para que nazca tu primer WortMon!',
  'dex.hasBuddy': 'Tu compañero te anima en todos los juegos y en el examen.',
  'dex.xpTo': '{have} / {need} para el nv. {level}',
  'dex.coins': 'Monedas',
  'dex.bestCombo': 'Mejor combo',
  'dex.badges': 'Medallas',
  'dex.eggsTitle': 'Incubadora',
  'dex.eggsBody': 'Los aciertos hacen nacer el huevo de ese color (10 · 25 · 45 aciertos).',

  'game.artikel-fall.badge': 'der · die · das',
  'game.artikel-fall.subtitle': 'Arcade de artículos',
  'game.artikel-fall.blurb': '¡Lleva los sustantivos que caen al carril correcto: der, die o das!',
  'game.artikel-fall.how': '¡Guía el sustantivo al carril der, die o das correcto!',

  'game.plural-schmiede.badge': 'Plural',
  'game.plural-schmiede.subtitle': 'Fragua del plural',
  'game.plural-schmiede.blurb': 'Elige el martillo correcto y forma el plural en alemán.',
  'game.plural-schmiede.how': 'Elige el martillo correcto para forjar el plural.',

  'game.wort-runner.badge': 'ES ↔ DE',
  'game.wort-runner.subtitle': 'Carrera de 3 carriles',
  'game.wort-runner.blurb':
    'Corre con tu WortMon por 3 carriles y rompe la puerta con la traducción correcta.',
  'game.wort-runner.how': 'Cambia de carril y rompe la puerta con la traducción correcta.',

  'game.wortle.badge': '4–9 letras',
  'game.wortle.subtitle': 'Adivina la palabra',
  'game.wortle.blurb': 'Adivina palabras alemanas con una pista en español, diéresis y colores.',
  'game.wortle.how': 'Adivina la palabra alemana con la pista en español.',

  'game.paar-blitz.badge': '×5',
  'game.paar-blitz.subtitle': 'Parejas rápidas',
  'game.paar-blitz.blurb':
    'Empareja tarjetas alemán–español a toda velocidad y activa el multiplicador ×5.',
  'game.paar-blitz.how': 'Encuentra las parejas alemán ↔ español para el multiplicador.',

  'game.luecken-kanone.badge': 'Huecos',
  'game.luecken-kanone.subtitle': 'Dispara palabras',
  'game.luecken-kanone.blurb':
    'Dispara la burbuja a la palabra que falta y escucha la frase en voz alta.',
  'game.luecken-kanone.how': 'Dispara la burbuja correcta al hueco de la frase.',

  'game.wort-impostor.badge': 'Categorías',
  'game.wort-impostor.subtitle': 'El intruso',
  'game.wort-impostor.blurb': 'Descubre la palabra que no encaja. También hay un modo de grupos 4×4.',
  'game.wort-impostor.how': '¿Qué palabra NO pertenece? ¡Expulsa al intruso!',
  'game.wort-impostor.howGroups': 'Encuentra 4 grupos de 4 palabras que van juntas.',

  'game.flashcards.badge': 'Cajas 1–4',
  'game.flashcards.subtitle': 'Tarjetas 3D',
  'game.flashcards.blurb': 'Aprende vocabulario con cartas 3D, audio en alemán y cajas de repaso.',
  'game.flashcards.how': 'Cartas 3D con audio en alemán. Toca para girar.',

  'game.grammatik-turm.badge': 'Combate',
  'game.grammatik-turm.subtitle': 'Combate y crítico ×2',
  'game.grammatik-turm.blurb':
    'Vence a los guardianes con verbos, modales, preposiciones y casos. Escribir da el doble.',
  'game.grammatik-turm.how': 'Elige o escribe la forma correcta. Escribir da el doble de puntos.',
  'game.grammatik-turm.floor': 'Piso {n} · {name}',

  'game.perfekt-zug.badge': 'Perfekt',
  'game.perfekt-zug.subtitle': 'Tren de la frase',
  'game.perfekt-zug.blurb': 'Pon haben/sein en la posición 2 y el participio al final de la frase.',
  'game.perfekt-zug.how': 'Locomotora (posición 2) + vagón (final de la frase)',
  'game.perfekt-zug.done': '¡Dominas la frase en Perfekt (posición 2 + final)!',

  'game.satz-magnet.badge': 'Orden',
  'game.satz-magnet.subtitle': 'Subordinadas',
  'game.satz-magnet.blurb':
    'Arma frases con fichas. Con weil, dass y wenn, el imán manda el verbo al final.',
  'game.satz-magnet.howCombine': 'Une las dos frases con el conector',
  'game.satz-magnet.howRewrite': 'Vuelve a escribir la frase en el orden correcto',
  'game.satz-magnet.done': 'Orden alemán perfecto: el imán del verbo quedó en su sitio.',
  'game.satz-magnet.magnet':
    'Imán del verbo: después de «{word}», el verbo conjugado va al final.',
  'game.satz-magnet.badgeMagnet': 'Verbo al final',

  'game.gross-jagd.badge': 'Mayúsculas',
  'game.gross-jagd.subtitle': 'Toca la mayúscula',
  'game.gross-jagd.blurb': 'Toca los sustantivos y el inicio de la frase para poner la mayúscula.',
  'game.gross-jagd.how': 'Toca los sustantivos y el inicio de la frase para escribirlos en mayúscula.',
  'game.gross-jagd.done': '¡Sustantivos e inicios de frase cazados!',

  'game.text-detektiv.badge': 'Lectura',
  'game.text-detektiv.subtitle': 'Marca pruebas',
  'game.text-detektiv.blurb': 'Marca las pruebas en el texto y sella cada frase como verdadero o falso.',
  'game.text-detektiv.how': 'Marca pruebas en el texto y decide: verdadero o falso.',
  'game.text-detektiv.done': '¡Trabajo de detective en la lectura!',
  'game.text-detektiv.case': 'Caso {n} de {total}: {title}',

  'game.brief-werkstatt.badge': 'Escritura',
  'game.brief-werkstatt.subtitle': 'Taller de cartas',
  'game.brief-werkstatt.blurb':
    'Escribe tu texto con contador de palabras, objetivos y vocabulario de ayuda.',
  'game.brief-werkstatt.how': 'Escribe el texto. Toca palabras para insertarlas.',
  'game.brief-werkstatt.done': 'Tu texto y el bonus de vocabulario quedaron guardados.',

  'game.buehnen-probe.badge': 'Oral',
  'game.buehnen-probe.subtitle': 'Ensayo',
  'game.buehnen-probe.blurb': 'Ensaya tu presentación corta con tarjetas, cronómetro y grabación.',
  'game.buehnen-probe.how': 'Lee la tarjeta, practica en voz alta y grábate cuando estés listo.',
  'game.buehnen-probe.ready': '¡Estás listo para tu presentación sobre {country}!',
  'game.buehnen-probe.progress': 'Presentación: {country} · {done} / {total} tarjetas practicadas',
};

function fill(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) =>
    vars[name] === undefined ? `{${name}}` : String(vars[name])
  );
}

export function translate(
  lang: UiLang,
  key: string,
  vars?: Record<string, string | number>
): string {
  const table = lang === 'es' ? es : de;
  const template = table[key as MsgKey] ?? de[key as MsgKey];
  if (!template) return key;
  return fill(template, vars);
}

interface UiLangContextValue {
  lang: UiLang;
  setLang: (lang: UiLang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const UiLangContext = createContext<UiLangContextValue | null>(null);

export function UiLangProvider({
  lang,
  setLang,
  children,
}: {
  lang: UiLang;
  setLang: (lang: UiLang) => void;
  children: ReactNode;
}) {
  const value: UiLangContextValue = {
    lang,
    setLang,
    t: (key, vars) => translate(lang, key, vars),
  };
  return <UiLangContext.Provider value={value}>{children}</UiLangContext.Provider>;
}

export function useI18n(): UiLangContextValue {
  const ctx = useContext(UiLangContext);
  if (!ctx) {
    return {
      lang: 'es',
      setLang: () => {},
      t: (key, vars) => translate('es', key, vars),
    };
  }
  return ctx;
}
