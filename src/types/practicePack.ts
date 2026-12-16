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
  | {
      kind: 'numberLine';
      min: number;
      max: number;
      step: number;
      subDivisions?: number;
      markers: { value: number; label: string; highlight?: boolean }[];
      arrows?: { from: number; to: number; label?: string }[];
    }
  | {
      kind: 'fractionShape';
      shape: 'circle' | 'bar' | 'grid';
      parts: number;
      shaded: number;
      rows?: number;
      cols?: number;
    }
  | {
      kind: 'geometry2D';
      shape: 'rectangle' | 'square' | 'parallelogram' | 'triangle';
      a: number;
      b: number;
      h?: number;
      unit: string;
      labels: { a?: string; b?: string; h?: string };
    }
  | {
      kind: 'cuboid3D';
      l: number;
      w: number;
      h: number;
      unit: string;
    }
  | {
      kind: 'angle';
      degrees: number;
      label: string;
      showArc?: boolean;
    }
  | {
      kind: 'coordinateGrid';
      xMin: number;
      xMax: number;
      yMin: number;
      yMax: number;
      points: { x: number; y: number; label: string }[];
      connect?: boolean;
    }
  | {
      kind: 'barChart';
      title: string;
      yLabel: string;
      bars: { label: string; value: number }[];
    };

export type PracticeInteractivePayload =
  | {
      type: 'article_plural';
      noun: string;
      article: string;
      plural: string;
      es: string;
      includePlural: boolean;
      showSpanishHint: boolean;
    }
  | {
      type: 'translation';
      direction: 'es_to_de' | 'de_to_es';
      sourceText: string;
      targetText: string;
      deFull: string;
      es: string;
      distractors: string[];
    }
  | {
      type: 'matching';
      pairs: { id: string; left: string; right: string; vocabId?: string }[];
    }
  | {
      type: 'cloze';
      sentenceWithBlank: string;
      blankAnswer: string;
      wordBank: string[];
      esHint?: string;
    }
  | {
      type: 'odd_one_out';
      options: string[];
      intruder: string;
      mainCategory: string;
      intruderCategory: string;
    }
  | {
      type: 'fill_blank';
      sentenceWithBlank: string;
      blankAnswer: string;
      cue?: string;
      distractors: string[];
      secondaryBlank?: { label: string; answer: string };
    }
  | {
      type: 'sentence_combine';
      sentence1: string;
      sentence2: string;
      connector: string;
      targetSentence: string;
      wordTokens: string[];
    }
  | {
      type: 'sentence_rewrite';
      sourceSentence: string;
      targetSentence: string;
      wordTokens: string[];
      cue?: string;
    }
  | {
      type: 'capitalization';
      lowerSentence: string;
      correctSentence: string;
      words: { lower: string; correct: string; shouldCapitalize: boolean }[];
      capitalizeCount: number;
    }
  | {
      type: 'reading_tf';
      title: string;
      passage: string;
      statements: { id: string; statement: string; answer: 'Richtig' | 'Falsch'; reason?: string }[];
    }
  | {
      type: 'writing_prompt';
      title: string;
      scenario: string;
      bullets: string[];
      minWords: number;
      rubric: { label: string; maxPoints: number }[];
    }
  | {
      type: 'oral_presentation';
      country: string;
      checklist: { number: number; topic: string; prompt: string }[];
      rubric: { label: string; maxPoints: number }[];
    }
  | {
      type: 'math_input';
      prompt: string;
      answer: string;
      figure?: FigureSpec;
      steps?: string;
    };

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
