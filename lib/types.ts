export type PageImage = {
  /** 1-based, matches what the model is told */
  page: number;
  dataUrl: string;
  width: number;
  height: number;
};

export type Question = {
  id: string;
  /** Exactly as printed, e.g. "11 (a)", "Q.4", "(iii)" */
  number: string;
  /** Parent number when this is a labelled sub-part, else null */
  parent: string | null;
  section: string | null;
  text: string;
  marks: number | null;
  page: number;
};

/** Rectangle in percentages of the page (0–100), origin top-left */
export type Region = { page: number; x: number; y: number; w: number; h: number };

export type AnswerBlock = {
  id: string;
  /** The number the student wrote above the answer, if any */
  writtenLabel: string | null;
  /** null when the block matches no question on the paper */
  questionId: string | null;
  text: string;
  regions: Region[];
  confidence: number;
  matchReason: string;
};

export type Grade = {
  questionId: string;
  status: 'correct' | 'partial' | 'incorrect' | 'unanswered';
  awarded: number;
  max: number;
  feedback: string;
};

export type Overall = {
  awarded: number;
  max: number;
  answered: number;
  unanswered: number;
  summary: string;
};

export type Result = {
  questions: Question[];
  answers: AnswerBlock[];
  grades: Grade[];
  overall: Overall | null;
  questionPages: PageImage[];
  answerPages: PageImage[];
};

export type Stage =
  | 'idle'
  | 'rasterising'
  | 'questions'
  | 'answers'
  | 'grading'
  | 'done'
  | 'error';
