import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { audioContext, arrayBufferToBase64, base64ToUint8Array, int16ToFloat32, resampleTo16k } from '../services/audioUtils';

interface LiveTutorProps {
  questionText: string;
  onClose: () => void;
}

const LiveTutor: React.FC<LiveTutorProps> = ({ questionText, onClose }) => {
  const [isConnecting, setIsConnecting] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Audio Refs
  const videoRef = useRef<HTMLVideoElement>(null); // Hidden video for visual context if needed later
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Session Ref
  const sessionRef = useRef<any>(null);
  const inputContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);

  useEffect(() => {
    let cleanupFn = () => {};

    const startSession = async () => {
      try {
        // Use process.env.API_KEY as per guidelines
        const apiKey = process.env.API_KEY;

        if (!apiKey) {
          throw new Error("ไม่พบ API_KEY: กรุณาตรวจสอบการตั้งค่า Environment Variables");
        }

        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        
        // Resume AudioContext (important for browsers)
        if (audioContext.state === 'suspended') {
            await audioContext.resume();
        }

        // Setup Input Audio (Mic)
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        
        const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        inputContextRef.current = inputCtx;
        
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        // Connect Gemini Live
        const sessionPromise = ai.live.connect({
          model: 'gemini-2.5-flash-native-audio-preview-09-2025',
          callbacks: {
            onopen: async () => {
              setIsConnecting(false);
              console.log("Gemini Live Connected");
              // Note: We use System Instruction to trigger the initial reading instead of session.send()
              // to avoid SDK version conflicts.
            },
            onmessage: async (message: LiveServerMessage) => {
              // Handle Audio Output
              const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
              if (base64Audio) {
                setIsSpeaking(true);
                const pcmData = base64ToUint8Array(base64Audio);
                
                // Convert PCM16 to Float32
                const int16Array = new Int16Array(pcmData.buffer);
                const float32Data = int16ToFloat32(int16Array);
                
                const buffer = audioContext.createBuffer(1, float32Data.length, 24000);
                buffer.getChannelData(0).set(float32Data);

                const source = audioContext.createBufferSource();
                source.buffer = buffer;
                source.connect(audioContext.destination);
                
                // Scheduling
                const currentTime = audioContext.currentTime;
                const startTime = Math.max(currentTime, nextStartTimeRef.current);
                source.start(startTime);
                nextStartTimeRef.current = startTime + buffer.duration;
                
                sourcesRef.current.add(source);
                source.onended = () => {
                  sourcesRef.current.delete(source);
                  if (sourcesRef.current.size === 0) setIsSpeaking(false);
                };
              }

              if (message.serverContent?.turnComplete) {
                // Turn complete logic if needed
              }
            },
            onclose: () => {
              console.log("Session Closed");
            },
            onerror: (e) => {
              console.error(e);
              setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
            }
          },
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }
            },
            systemInstruction: `คุณคือติวเตอร์วิชาตรรกศาสตร์ (Logic Tutor) ที่ใจดีและพูดภาษาไทย 
            เมื่อเริ่มต้นการเชื่อมต่อ สิ่งแรกที่ต้องทำทันทีคือ: "อ่านโจทย์ข้อนี้ให้ผู้ฟังฟังอย่างชัดเจน"
            
            โจทย์คือ: "${questionText}"
            
            หลังจากอ่านจบ ให้หยุดและรอฟังคำถาม หากผู้ใช้ถาม ให้อธิบายเรื่องตรรกะวิบัติในโจทย์นั้น`
          }
        });

        sessionRef.current = sessionPromise;

        // Process Microphone Input
        processor.onaudioprocess = async (e) => {
          const inputData = e.inputBuffer.getChannelData(0);
          // Convert to PCM 16-bit 16kHz
          const pcm16 = await resampleTo16k(inputData, inputCtx.sampleRate);
          const base64Data = arrayBufferToBase64(pcm16.buffer);

          sessionPromise.then(session => {
            session.sendRealtimeInput({
              media: {
                mimeType: "audio/pcm;rate=16000",
                data: base64Data
              }
            });
          });
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);

      } catch (err: any) {
        console.error(err);
        setError(err.message || "ไม่สามารถเชื่อมต่อได้");
        setIsConnecting(false);
      }
    };

    startSession();

    cleanupFn = () => {
      // Stop Inputs
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
      if (processorRef.current && inputContextRef.current) {
        processorRef.current.disconnect();
        inputContextRef.current.close();
      }
      // Stop Outputs
      sourcesRef.current.forEach(s => s.stop());
      sourcesRef.current.clear();
      // Close Session (Not directly available on promise, rely on context destruction)
    };

    return cleanupFn;
  }, [questionText]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md mx-4 relative overflow-hidden">
        
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="flex flex-col items-center gap-6 py-4">
          <div className={`w-24 h-24 rounded-full flex items-center justify-center transition-all duration-500 ${isSpeaking ? 'bg-accent shadow-lg shadow-accent/50 scale-110' : 'bg-slate-100'}`}>
            {isConnecting ? (
              <div className="w-8 h-8 border-4 border-slate-300 border-t-accent rounded-full animate-spin"></div>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className={`h-10 w-10 ${isSpeaking ? 'text-white' : 'text-slate-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            )}
          </div>

          <div className="text-center space-y-2">
            <h3 className="text-xl font-bold text-slate-800">AI Tutor</h3>
            <p className="text-slate-500 text-sm">
              {error ? (
                <span className="text-red-500">{error}</span>
              ) : isConnecting ? (
                "กำลังเชื่อมต่อ..."
              ) : isSpeaking ? (
                "กำลังอ่านโจทย์..."
              ) : (
                "ฟังอยู่... ถามเพิ่มเติมได้เลย"
              )}
            </p>
          </div>

          {!isConnecting && !error && (
            <div className="flex gap-1 items-center h-4">
               {/* Visualizer bars placeholder */}
               <div className="w-1 h-3 bg-accent/40 rounded-full animate-pulse"></div>
               <div className="w-1 h-5 bg-accent/60 rounded-full animate-pulse delay-75"></div>
               <div className="w-1 h-3 bg-accent/40 rounded-full animate-pulse delay-150"></div>
            </div>
          )}
        </div>
        
        <div className="mt-4 bg-slate-50 p-3 rounded text-xs text-slate-400 text-center">
          *ใช้ Gemini Live API ในการสนทนาโต้ตอบ
        </div>
      </div>
    </div>
  );
};

export default LiveTutor;