import { GoogleGenAI, Type } from "@google/genai";
import { FallacyType, Question } from "../types";

const FALLACY_LIST = Object.values(FallacyType).filter(f => f !== FallacyType.None);

// Helper to get a random subset of fallacies to ask Gemini to generate
const getRandomFallacies = (count: number): FallacyType[] => {
  const shuffled = [...FALLACY_LIST].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
};

export const generateQuestion = async (): Promise<Question> => {
  // Use process.env.API_KEY as per guidelines
  const apiKey = process.env.API_KEY;

  // Check if API Key exists
  if (!apiKey) {
    console.warn("ไม่พบ API_KEY ใน Environment Variables. ระบบจะใช้ Mock Data แทน");
    // Return a fallback question if no API key (Mock mode) - Thai Version
    return {
      id: `mock-${Date.now()}`,
      text: "คุณบอกว่านโยบายภาษีนี้ไม่ดี แต่ตอนมัธยมคุณเคยถูกพักการเรียนเพราะทุจริตการสอบ ดังนั้นเราจะเชื่อคุณเรื่องเศรษฐศาสตร์ได้ยังไง?",
      correctFallacies: [FallacyType.AdHominem],
      options: [FallacyType.AdHominem, FallacyType.StrawMan, FallacyType.RedHerring, FallacyType.AppealToAuthority, FallacyType.FalseDilemma],
      explanation: "ผู้พูดโจมตีที่นิสัยส่วนตัวในอดีตของผู้โต้แย้ง (การทุจริตสอบ) แทนที่จะวิจารณ์เนื้อหาของนโยบายภาษีโดยตรง",
      difficulty: "ง่าย"
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const targetFallacy = getRandomFallacies(1)[0];
    const isDoubleFallacy = Math.random() > 0.8; // 20% chance of double fallacy

    const allFallacyNames = Object.values(FallacyType).join(", ");

    let prompt = `สร้างย่อหน้าข้อโต้แย้งทางตรรกะสั้นๆ (3-4 ประโยค) เป็น "ภาษาไทย"
    ข้อโต้แย้งนี้ต้องประกอบด้วยตรรกะวิบัติประเภท: "${targetFallacy}"
    ${isDoubleFallacy ? 'และอาจมีตรรกะวิบัติรองอีกหนึ่งอย่างผสมอยู่ด้วยถ้าเป็นไปได้' : ''}
    
    ผลลัพธ์ต้องเป็น JSON object ดังนี้:
    - text: ข้อความข้อโต้แย้ง (ภาษาไทย)
    - correctFallacies: อาเรย์รายชื่อตรรกะวิบัติที่ถูกต้อง (เลือกจาก: ${allFallacyNames})
    - distractors: อาเรย์ของตัวเลือกหลอก 3-4 ข้อที่ดูเป็นไปได้แต่ผิด (เลือกจาก: ${allFallacyNames})
    - explanation: คำอธิบายสั้นๆ ว่าทำไมถึงเป็นตรรกะวิบัตินั้นๆ (ภาษาไทย)
    - difficulty: ระบุความยากเป็น 'ง่าย', 'ปานกลาง', หรือ 'ยาก'
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            text: { type: Type.STRING },
            correctFallacies: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING } 
            },
            distractors: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING } 
            },
            explanation: { type: Type.STRING },
            difficulty: { type: Type.STRING, enum: ["ง่าย", "ปานกลาง", "ยาก"] }
          },
          required: ["text", "correctFallacies", "distractors", "explanation", "difficulty"]
        }
      }
    });

    const data = JSON.parse(response.text);
    
    // Map string response back to Enum types safely
    const correctMap = (data.correctFallacies as string[]).map(s => matchFallacy(s));
    const distractorMap = (data.distractors as string[]).map(s => matchFallacy(s));
    
    // Combine and shuffle options
    const allOptions = Array.from(new Set([...correctMap, ...distractorMap]));
    const shuffledOptions = allOptions.sort(() => 0.5 - Math.random());

    return {
      id: `gen-${Date.now()}`,
      text: data.text,
      correctFallacies: correctMap,
      options: shuffledOptions,
      explanation: data.explanation,
      difficulty: data.difficulty as any
    };

  } catch (error) {
    console.error("Gemini Generation Error:", error);
    // Fallback on error - Thai Version
    return {
      id: `fallback-${Date.now()}`,
      text: "เราต้องแบนรถยนต์ทั้งหมดเดี๋ยวนี้ ไม่อย่างนั้นโลกจะแตกแน่นอน",
      correctFallacies: [FallacyType.FalseDilemma],
      options: [FallacyType.AdHominem, FallacyType.FalseDilemma, FallacyType.StrawMan, FallacyType.RedHerring],
      explanation: "ข้อความนี้เสนอทางเลือกสุดโต่งเพียงสองทาง ทั้งที่มีทางเลือกอื่นๆ ที่เป็นไปได้",
      difficulty: "ง่าย"
    };
  }
};

// Helper to fuzzy match strings to our Enums if the AI returns slightly different text
const matchFallacy = (str: string): FallacyType => {
  // Normalize: Remove whitespace
  const cleanInput = str.replace(/\s/g, '').toLowerCase();
  
  for (const f of Object.values(FallacyType)) {
    const cleanEnum = f.replace(/\s/g, '').toLowerCase();
    
    // Check strict inclusion since we have Thai and English mixed
    if (cleanEnum.includes(cleanInput) || cleanInput.includes(cleanEnum)) return f;
  }
  return FallacyType.None; // Default fallback
};