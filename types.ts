
export enum FallacyType {
  AdHominem = 'การโจมตีตัวบุคคล (Ad Hominem)',
  StrawMan = 'หุ่นฟาง (Straw Man)',
  AppealToAuthority = 'การอ้างอำนาจ (Appeal to Authority)',
  FalseDilemma = 'ทางเลือกหลอก (False Dilemma)',
  CircularReasoning = 'การให้เหตุผลวนเวียน (Circular Reasoning)',
  HastyGeneralization = 'การด่วนสรุป (Hasty Generalization)',
  RedHerring = 'การเบี่ยงประเด็น (Red Herring)',
  SlipperySlope = 'ทางลาดชัน (Slippery Slope)',
  PostHoc = 'เหตุผลวิบัติจากลำดับเหตุการณ์ (Post Hoc)',
  None = 'สมเหตุสมผล (No Fallacy)'
}

export interface Question {
  id: string;
  text: string;
  correctFallacies: FallacyType[];
  options: FallacyType[]; // The list of choices presented to the user
  explanation: string;
  difficulty: 'ง่าย' | 'ปานกลาง' | 'ยาก';
}

export interface EvaluationResult {
  score: number;
  maxScore: number;
  userSelection: FallacyType[];
  correctFallacies: FallacyType[];
  missingFallacies: FallacyType[]; // Correct ones the user missed
  extraFallacies: FallacyType[]; // Wrong ones the user added
  feedback: string;
  isPerfect: boolean;
}

export interface GameState {
  currentQuestionIndex: number;
  totalScore: number;
  questionsPlayed: number;
  history: { question: Question; result: EvaluationResult }[];
}
