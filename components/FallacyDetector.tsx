import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Question, FallacyType, EvaluationResult } from '../types';
import { calculateScore } from '../services/scoringEngine';
import { generateQuestion } from '../services/geminiService';
import ProgressBar from './ProgressBar';
import LiveTutor from './LiveTutor';

const FallacyDetector: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [question, setQuestion] = useState<Question | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<FallacyType[]>([]);
  const [result, setResult] = useState<EvaluationResult | null>(null);
  const [cumulativeScore, setCumulativeScore] = useState(0);
  const [historyCount, setHistoryCount] = useState(0);
  
  // Live Tutor State
  const [showLiveTutor, setShowLiveTutor] = useState(false);

  // TTS State
  const [playingSection, setPlayingSection] = useState<string | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  // Fix: Keep reference to utterance to prevent garbage collection stopping playback
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const loadNewQuestion = useCallback(async () => {
    // Stop any ongoing speech when changing question
    window.speechSynthesis.cancel();
    setPlayingSection(null);
    utteranceRef.current = null;
    setShowLiveTutor(false);

    setLoading(true);
    setResult(null);
    setSelectedOptions([]);
    const q = await generateQuestion();
    setQuestion(q);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadNewQuestion();
    
    // Initialize Voices
    const updateVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        voicesRef.current = voices;
      }
    };
    
    // Chrome loads voices asynchronously
    window.speechSynthesis.onvoiceschanged = updateVoices;
    updateVoices();

    return () => {
      window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleOption = (option: FallacyType) => {
    if (result) return; // Disable changes after submission

    setSelectedOptions(prev => {
      if (prev.includes(option)) {
        return prev.filter(o => o !== option);
      }
      // Limit to 2 selections as per requirements
      if (prev.length >= 2) return prev;
      return [...prev, option];
    });
  };

  const handleSubmit = () => {
    if (!question) return;
    
    // Stop reading question if playing (legacy check)
    if (playingSection === 'case') {
        window.speechSynthesis.cancel();
        setPlayingSection(null);
    }
    
    setShowLiveTutor(false);

    const evaluation = calculateScore(selectedOptions, question.correctFallacies);
    setResult(evaluation);
    setCumulativeScore(prev => prev + evaluation.score);
    setHistoryCount(prev => prev + 1);
  };

  // TTS Logic: Play or Stop (Used for Result only now)
  const handleSpeak = (text: string, sectionId: string) => {
    // 1. ถ้ากดปุ่มเดิมซ้ำ (ขณะที่เสียงกำลังเล่น) -> ให้หยุด (Stop)
    if (playingSection === sectionId) {
      window.speechSynthesis.cancel();
      setPlayingSection(null);
      utteranceRef.current = null;
      return;
    }

    // 2. ถ้ากดปุ่มใหม่ หรือเริ่มเล่น -> หยุดเสียงเก่าก่อน แล้วเริ่มเล่นเสียงใหม่
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'th-TH'; // กำหนดภาษาไทย
    utterance.rate = 1.0;
    utterance.volume = 1.0;
    
    // ตรวจสอบและโหลดเสียงอีกครั้งเผื่อ onvoiceschanged ยังไม่ทำงานตอนแรก
    if (voicesRef.current.length === 0) {
        voicesRef.current = window.speechSynthesis.getVoices();
    }

    // พยายามเลือกเสียงภาษาไทยถ้ามี
    const thaiVoice = voicesRef.current.find(v => v.lang.includes('th') || v.lang === 'th-TH');
    if (thaiVoice) utterance.voice = thaiVoice;

    // Event Handlers
    utterance.onstart = () => {
        setPlayingSection(sectionId);
    };

    utterance.onend = () => {
        setPlayingSection(null);
        utteranceRef.current = null;
    };

    utterance.onerror = (e) => {
        console.error("TTS Error:", e);
        setPlayingSection(null);
        utteranceRef.current = null;
    };
    
    // Important: Assign to ref to prevent GC
    utteranceRef.current = utterance;
    
    window.speechSynthesis.speak(utterance);
  };

  // Open Live Tutor Logic
  const handleLiveTutor = () => {
      // Stop legacy TTS if playing
      window.speechSynthesis.cancel();
      setPlayingSection(null);
      
      setShowLiveTutor(true);
  };

  const getOptionStyle = (option: FallacyType) => {
    const baseStyle = "p-4 border-2 rounded-lg text-left transition-all font-medium text-sm md:text-base ";
    
    // Result State
    if (result) {
      const isCorrect = question?.correctFallacies.includes(option);
      const isSelected = selectedOptions.includes(option);

      if (isCorrect && isSelected) return baseStyle + "bg-green-100 border-green-500 text-green-800";
      if (isCorrect && !isSelected) return baseStyle + "bg-green-50 border-green-300 text-green-800 opacity-70 border-dashed"; // Missed
      if (!isCorrect && isSelected) return baseStyle + "bg-red-100 border-red-500 text-red-800"; // Wrong
      return baseStyle + "bg-slate-50 border-slate-200 text-slate-400 opacity-50"; // Irrelevant
    }

    // Selection State
    if (selectedOptions.includes(option)) {
      return baseStyle + "bg-accent/10 border-accent text-accent shadow-sm";
    }

    return baseStyle + "bg-white border-slate-200 hover:border-accent/50 hover:bg-slate-50 text-slate-700";
  };

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6 relative">
      
      {/* Live Tutor Overlay */}
      {showLiveTutor && question && (
        <LiveTutor 
            questionText={question.text} 
            onClose={() => setShowLiveTutor(false)} 
        />
      )}

      {/* Header Stats */}
      <div className="flex justify-between items-center mb-8 bg-white p-4 rounded-xl shadow-sm border border-slate-100">
        <div>
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide">คะแนนเฉลี่ย (Avg Score)</h2>
            <div className="text-2xl font-bold text-slate-800">
                {historyCount === 0 ? 0 : Math.round(cumulativeScore / historyCount)}
                <span className="text-sm font-normal text-slate-400 ml-1">/ 100</span>
            </div>
        </div>
        <div>
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide text-right">วิเคราะห์แล้ว (Analyzed)</h2>
            <div className="text-2xl font-bold text-slate-800 text-right">{historyCount}</div>
        </div>
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center py-20 animate-pulse">
            <div className="h-4 w-3/4 bg-slate-200 rounded mb-4"></div>
            <div className="h-4 w-1/2 bg-slate-200 rounded mb-4"></div>
            <div className="h-4 w-5/6 bg-slate-200 rounded"></div>
            <p className="mt-8 text-slate-400 text-sm">กำลังสร้างสถานการณ์...</p>
        </div>
      )}

      {!loading && question && (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          
          {/* Question Card */}
          <section className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 px-6 py-3 border-b border-slate-100 flex justify-between items-center">
                <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">โจทย์ข้อโต้แย้ง (Case)</span>
                    <button 
                        onClick={handleLiveTutor}
                        className="p-1.5 rounded-full transition-colors bg-accent/10 text-accent hover:bg-accent hover:text-white"
                        title="ฟังและสนทนากับ AI Tutor"
                    >
                         {/* Live/Mic Icon */}
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                            <path d="M8.25 4.5a3.75 3.75 0 117.5 0v8.25a3.75 3.75 0 11-7.5 0V4.5z" />
                            <path d="M6 10.5a.75.75 0 01.75.75v1.5a5.25 5.25 0 1010.5 0v-1.5a.75.75 0 011.5 0v1.5a6.751 6.751 0 01-6 6.709v2.291h3a.75.75 0 010 1.5h-7.5a.75.75 0 010-1.5h3v-2.291a6.751 6.751 0 01-6-6.709v-1.5A.75.75 0 016 10.5z" />
                        </svg>
                    </button>
                </div>
                <span className={`text-xs font-bold px-2 py-1 rounded ${
                    question.difficulty === 'ยาก' ? 'bg-red-100 text-red-700' :
                    question.difficulty === 'ปานกลาง' ? 'bg-yellow-100 text-yellow-700' :
                    'bg-green-100 text-green-700'
                }`}>{question.difficulty}</span>
            </div>
            <div className="p-6 md:p-8">
                <p className="text-lg md:text-xl leading-relaxed text-slate-800 font-serif italic">
                    "{question.text}"
                </p>
            </div>
          </section>

          {/* Options Grid */}
          <section>
            <h3 className="text-sm font-semibold text-slate-500 mb-4 uppercase tracking-wide">
                ระบุข้อบกพร่องทางตรรกะ (เลือก 1-2 ข้อ)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {question.options.map((opt) => (
                <button
                  key={opt}
                  onClick={() => toggleOption(opt)}
                  className={getOptionStyle(opt)}
                  disabled={!!result}
                >
                  {opt}
                </button>
              ))}
            </div>
          </section>

          {/* Action Area */}
          {!result ? (
            <div className="flex justify-end pt-4">
              <button
                onClick={handleSubmit}
                disabled={selectedOptions.length === 0}
                className={`px-8 py-3 rounded-lg font-bold text-white shadow-lg transition-transform active:scale-95 ${
                    selectedOptions.length === 0 
                    ? 'bg-slate-300 cursor-not-allowed' 
                    : 'bg-primary hover:bg-slate-800'
                }`}
              >
                ส่งผลวิเคราะห์
              </button>
            </div>
          ) : (
            <div className="space-y-6">
                {/* Result Feedback Card */}
                <div className={`rounded-xl p-6 border ${result.isPerfect ? 'bg-green-50 border-green-200' : 'bg-slate-50 border-slate-200'}`}>
                    <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-3">
                            <h3 className="font-bold text-lg text-slate-800">ผลการประเมิน (Result)</h3>
                            <button 
                                onClick={() => handleSpeak(`${result.feedback} คำอธิบาย: ${question.explanation}`, 'result')}
                                className={`p-1.5 rounded-full transition-colors ${playingSection === 'result' ? 'bg-red-500 text-white' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'}`}
                                title={playingSection === 'result' ? "หยุดอ่าน" : "ฟังผลการประเมิน"}
                            >
                                {playingSection === 'result' ? (
                                    // Stop Icon
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                                        <path fillRule="evenodd" d="M4.5 7.5a3 3 0 013-3h9a3 3 0 013 3v9a3 3 0 01-3 3h-9a3 3 0 01-3-3v-9z" clipRule="evenodd" />
                                    </svg>
                                ) : (
                                    // Speaker Icon
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                                        <path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318 0-2.452.928C1.947 9.066 1.95 10.224 2.152 12c.23 2.016.326 3.61 2.21 3.61.854 0 1.25.003 1.942.004h.16l4.476 4.476c.943.944 2.56.275 2.56-1.06V4.06zM18.584 5.106a.75.75 0 011.06 0c3.808 3.807 3.808 9.98 0 13.788a.75.75 0 11-1.06-1.06 8.25 8.25 0 000-11.668.75.75 0 010-1.06z" />
                                        <path d="M15.932 7.757a.75.75 0 011.061 0 6 6 0 010 8.486.75.75 0 01-1.06-1.061 4.5 4.5 0 000-6.364.75.75 0 010-1.06z" />
                                    </svg>
                                )}
                            </button>
                        </div>
                        <div className="text-right">
                            <span className="text-3xl font-black text-slate-900">{result.score}</span>
                            <span className="text-sm text-slate-500">/100</span>
                        </div>
                    </div>
                    
                    <ProgressBar score={result.score} />
                    
                    <div className="mt-4 text-slate-700">
                        <p className="font-medium mb-2">{result.feedback}</p>
                        <p className="text-sm text-slate-600 bg-white p-3 rounded border border-slate-100">
                            <span className="font-bold text-slate-800">คำอธิบาย:</span> {question.explanation}
                        </p>
                    </div>
                </div>

                <div className="flex justify-end">
                     <button
                        onClick={loadNewQuestion}
                        className="flex items-center gap-2 px-6 py-3 rounded-lg font-bold text-white bg-accent hover:bg-blue-600 shadow-lg transition-all"
                      >
                        ข้อถัดไป
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                        </svg>
                      </button>
                </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
};

export default FallacyDetector;