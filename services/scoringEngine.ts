
import { FallacyType, EvaluationResult } from '../types';

/**
 * Calculates the score for a user's answer based on the "Logic Flow Pro" specification.
 * 
 * Rules:
 * - Max Score: 100
 * - Correct Identification: Adds to score.
 * - False Positive (Identifying a flaw that isn't there): Penalty.
 * - False Negative (Missing a flaw): Penalty.
 */
export const calculateScore = (
  userSelection: FallacyType[],
  correctFallacies: FallacyType[]
): EvaluationResult => {
  const maxScore = 100;
  
  // Use sets for easier comparison
  const userSet = new Set(userSelection);
  const correctSet = new Set(correctFallacies);

  // 1. Identify matches (True Positives)
  const matches = userSelection.filter(f => correctSet.has(f));
  
  // 2. Identify extra/wrong (False Positives) - "Identifying correct but with unnecessary secondary" or "Wrong completely"
  const extraFallacies = userSelection.filter(f => !correctSet.has(f));

  // 3. Identify missing (False Negatives)
  const missingFallacies = correctFallacies.filter(f => !userSet.has(f));

  // --- Scoring Logic Implementation ---
  
  // If no correct answers exist (e.g. "No Fallacy") and user selected nothing (or "No Fallacy"), full score.
  if (correctFallacies.length === 0 || (correctFallacies.length === 1 && correctFallacies[0] === FallacyType.None)) {
     if (userSelection.length === 0 || (userSelection.length === 1 && userSelection[0] === FallacyType.None)) {
         return {
             score: 100,
             maxScore,
             userSelection,
             correctFallacies,
             missingFallacies: [],
             extraFallacies: [],
             feedback: "ยอดเยี่ยม คุณระบุได้อย่างถูกต้องว่าข้อโต้แย้งนี้สมเหตุสมผล",
             isPerfect: true
         };
     }
  }

  let calculatedScore = 0;

  // Scenario A: User is completely wrong (No overlap)
  if (matches.length === 0 && userSelection.length > 0) {
      calculatedScore = 0; 
  } 
  // Scenario B: User has at least some correct
  else {
      // Logic: Start with 0. 
      // Each correct answer gives a portion of the 100 points.
      // Each wrong answer subtracts points.
      
      const weightPerCorrect = 100 / correctFallacies.length;
      const penaltyPerWrong = 25; // Define penalty for "unnecessary secondary" or wrong additions

      // Add points for correct matches
      calculatedScore += matches.length * weightPerCorrect;

      // Deduct for extra (wrong) choices
      calculatedScore -= extraFallacies.length * penaltyPerWrong;
      
      // Ensure score doesn't go below 0
      calculatedScore = Math.max(0, calculatedScore);
      
      // Ensure score doesn't exceed 100 (floating point safety)
      calculatedScore = Math.min(100, calculatedScore);
  }

  // Generate specific feedback in Thai
  let feedback = "";
  const isPerfect = calculatedScore === 100;

  if (isPerfect) {
    feedback = "วิเคราะห์ได้ยอดเยี่ยม! คุณระบุข้อบกพร่องทางตรรกะได้ถูกต้องครบถ้วนโดยไม่มีส่วนเกิน";
  } else if (matches.length > 0 && extraFallacies.length > 0) {
    feedback = "คุณจับประเด็นหลักได้ดี แต่มีการระบุข้อบกพร่องเกินมาหนึ่งอย่างที่ไม่ได้เกิดขึ้นจริงในบริบทนี้ พยายามอย่าตีความเกินกว่าสิ่งที่ข้อความสื่อ";
  } else if (matches.length === 0) {
    feedback = "ไม่ถูกต้อง คุณพลาดข้อผิดพลาดทางตรรกะหลักในข้อความนี้ไป";
  } else if (matches.length < correctFallacies.length) {
    feedback = "คุณพบข้อผิดพลาดหนึ่งจุด แต่ยังพลาดอีกประเด็นหนึ่งที่ซ่อนอยู่ในข้อความ";
  }

  return {
    score: Math.round(calculatedScore),
    maxScore,
    userSelection,
    correctFallacies,
    missingFallacies,
    extraFallacies,
    feedback,
    isPerfect
  };
};
