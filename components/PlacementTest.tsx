import React, { useState, useRef } from 'react';
import { generateAdaptiveQuestion, generateTestPhase2, gradeFullTest, playTextToSpeech } from '../services/geminiService';
import { saveTestResult, getUserProfile } from '../services/profileService';
import { TestPhase1, TestPhase2, TestResult, CEFRLevel } from '../types';

type Stage = 'intro' | 'loading_question' | 'reading' | 'listening' | 'transition' | 'loading_phase2' | 'writing' | 'speaking' | 'grading' | 'result';

const LEVELS: CEFRLevel[] = [CEFRLevel.A1, CEFRLevel.A2, CEFRLevel.B1, CEFRLevel.B2, CEFRLevel.C1, CEFRLevel.C2];
const QUESTIONS_PER_SECTION = 3;

const PlacementTest: React.FC = () => {
  const [stage, setStage] = useState<Stage>('intro');
  
  // Adaptive State
  const [currentLevelIndex, setCurrentLevelIndex] = useState(0);
  const [maxReadingLevel, setMaxReadingLevel] = useState(0);
  const [maxListeningLevel, setMaxListeningLevel] = useState(0);
  
  // Question Counters
  const [questionCount, setQuestionCount] = useState(0);
  
  // Content Containers
  const [readingQ, setReadingQ] = useState<any>(null); 
  const [listeningQ, setListeningQ] = useState<any>(null); 
  
  const [phase2Content, setPhase2Content] = useState<TestPhase2 | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Phase 2 State
  const [writingAns, setWritingAns] = useState('');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  
  // Final
  const [result, setResult] = useState<TestResult | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  // --- Reading Section ---

  const startTest = async () => {
    setStage('loading_question');
    setCurrentLevelIndex(0); // Start at A1
    setQuestionCount(1);
    try {
      const data = await generateAdaptiveQuestion('reading', LEVELS[0]);
      setReadingQ(data);
      setStage('reading');
    } catch (e) {
      setError("Failed to start test. Please check connection.");
      setStage('intro');
    }
  };

  const handleReadingAnswer = async (correct: boolean) => {
    let nextIdx = currentLevelIndex;

    if (correct) {
      // Dynamic progression: Level up one by one
      nextIdx = Math.min(LEVELS.length - 1, currentLevelIndex + 1);
    } else {
      // Stay or drop slightly to reinforce
      nextIdx = Math.max(0, currentLevelIndex - 1);
    }

    // Always track max level reached if correct
    if (correct && nextIdx > maxReadingLevel) {
       setMaxReadingLevel(nextIdx);
    } else if (correct && currentLevelIndex > maxReadingLevel) {
       setMaxReadingLevel(currentLevelIndex);
    }

    if (questionCount < QUESTIONS_PER_SECTION) {
      // Next Question
      setQuestionCount(prev => prev + 1);
      setStage('loading_question');
      setCurrentLevelIndex(nextIdx);
      try {
        const data = await generateAdaptiveQuestion('reading', LEVELS[nextIdx]);
        setReadingQ(data);
        setStage('reading');
      } catch {
        startListeningSection();
      }
    } else {
      // Finished Reading
      startListeningSection();
    }
  };

  // --- Listening Section ---

  const startListeningSection = async () => {
    setStage('loading_question');
    setCurrentLevelIndex(0); // Reset to A1 start for listening
    setQuestionCount(1);
    try {
      const data = await generateAdaptiveQuestion('listening', LEVELS[0]);
      setListeningQ(data);
      setStage('listening');
    } catch {
      setError("Failed to load listening section.");
      setStage('intro');
    }
  };

  const handleListeningAnswer = async (correct: boolean) => {
    let nextIdx = currentLevelIndex;

    if (correct) {
      // Dynamic progression: Level up one by one
      nextIdx = Math.min(LEVELS.length - 1, currentLevelIndex + 1);
    } else {
      nextIdx = Math.max(0, currentLevelIndex - 1);
    }

    if (correct && nextIdx > maxListeningLevel) {
       setMaxListeningLevel(nextIdx);
    } else if (correct && currentLevelIndex > maxListeningLevel) {
       setMaxListeningLevel(currentLevelIndex);
    }

    if (questionCount < QUESTIONS_PER_SECTION) {
      setQuestionCount(prev => prev + 1);
      setStage('loading_question');
      setCurrentLevelIndex(nextIdx);
      try {
        const data = await generateAdaptiveQuestion('listening', LEVELS[nextIdx]);
        setListeningQ(data);
        setStage('listening');
      } catch {
        startPhase2(nextIdx);
      }
    } else {
      // Use the final index attempted as a heuristic for Phase 2
      startPhase2(nextIdx);
    }
  };

  // --- Phase 2: Production ---

  const startPhase2 = async (finalListeningLevelIdx: number) => {
    setStage('loading_phase2');
    
    // Estimate level for prompts
    const avgIdx = Math.floor((maxReadingLevel + finalListeningLevelIdx) / 2); 
    const estimatedLevel = LEVELS[avgIdx];

    try {
      const data = await generateTestPhase2(estimatedLevel);
      setPhase2Content(data);
      setStage('writing');
    } catch (e) {
      setError("Failed to load Phase 2.");
      setStage('intro');
    }
  };

  const handleRecord = async () => {
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const rec = new MediaRecorder(stream);
        recorderRef.current = rec;
        chunks.current = [];
        
        rec.ondataavailable = e => chunks.current.push(e.data);
        rec.onstop = () => {
          setAudioBlob(new Blob(chunks.current, { type: 'audio/webm' }));
          stream.getTracks().forEach(t => t.stop());
        };
        
        rec.start();
        setIsRecording(true);
      } catch {
        alert("Microphone needed.");
      }
    }
  };

  const submitTest = async () => {
    if (!phase2Content || !audioBlob) return;
    setStage('grading');
    
    const reader = new FileReader();
    reader.readAsDataURL(audioBlob);
    reader.onloadend = async () => {
      try {
        const base64 = (reader.result as string).split(',')[1];
        
        // Stats proxy
        const stats = {
          correct: maxReadingLevel + maxListeningLevel, 
          total: LEVELS.length * 2 
        };
        
        const res = await gradeFullTest(
          stats,
          writingAns,
          base64,
          phase2Content.levelEstimate
        );
        
        saveTestResult(res);
        setResult(res);
        setStage('result');
      } catch (e) {
        setError("Grading failed.");
        setStage('speaking');
      }
    };
  };

  // --- Certificate ---
  
  const downloadCertificate = () => {
    if (!result || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const user = getUserProfile();

    // Draw Certificate
    canvas.width = 800;
    canvas.height = 600;
    
    const gradient = ctx.createLinearGradient(0, 0, 800, 600);
    gradient.addColorStop(0, '#eef2ff');
    gradient.addColorStop(1, '#ffffff');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0, 800, 600);

    ctx.lineWidth = 10;
    ctx.strokeStyle = '#4f46e5';
    ctx.strokeRect(20, 20, 760, 560);
    
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1e293b';
    
    ctx.font = 'bold 40px serif';
    ctx.fillText('Certificate of Proficiency', 400, 100);
    
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText('This certifies that', 400, 160);
    
    ctx.font = 'bold 50px sans-serif';
    ctx.fillStyle = '#4f46e5';
    ctx.fillText(user.name, 400, 230);
    
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText('has successfully completed the comprehensive English assessment', 400, 280);
    ctx.fillText('and achieved the CEFR level:', 400, 310);
    
    ctx.font = 'bold 80px sans-serif';
    ctx.fillStyle = '#1e293b';
    ctx.fillText(result.level, 400, 400);
    
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(`Score: ${result.score}/100`, 400, 450);
    
    ctx.font = 'italic 16px sans-serif';
    ctx.fillText(`Date: ${new Date().toLocaleDateString()}`, 400, 520);
    ctx.fillText('Verified by FluentFlow AI', 400, 545);

    const link = document.createElement('a');
    link.download = `FluentFlow_Certificate_${result.level}.png`;
    link.href = canvas.toDataURL();
    link.click();
  };

  // --- Render ---

  if (stage === 'intro') return (
    <div className="flex flex-col items-center justify-center h-full p-4 md:p-6 text-center">
      <div className="max-w-md bg-white p-6 md:p-8 rounded-3xl shadow-xl border border-indigo-50">
        <div className="w-12 h-12 md:w-16 md:h-16 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4 md:mb-6">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6 md:w-8 md:h-8">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.436 60.436 0 0 0-.491 6.347A48.627 48.627 0 0 1 12 20.904a48.627 48.627 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.57 50.57 0 0 0-2.658-.813A59.905 59.905 0 0 1 12 3.493a59.902 59.902 0 0 1 10.499 5.221 69.17 69.17 0 0 0-2.658.813m-15.482 0A50.697 50.697 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342M6.75 15a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm0 0v-3.675A55.378 55.378 0 0 1 12 8.443m-7.007 11.55A5.981 5.981 0 0 0 6.75 15.75v-1.5" />
          </svg>
        </div>
        <h2 className="text-xl md:text-2xl font-bold text-slate-900 mb-2">Adaptive Placement Test</h2>
        <p className="text-sm md:text-base text-slate-500 mb-6">This test adjusts to your ability. It consists of Reading, Listening, Writing, and Speaking sections.</p>
        <button onClick={startTest} className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-200 text-sm md:text-base">Start Assessment</button>
        {error && <p className="text-red-500 mt-4 text-sm">{error}</p>}
      </div>
    </div>
  );

  if (stage.startsWith('loading') || stage === 'grading' || stage === 'transition') return (
    <div className="h-full flex flex-col items-center justify-center">
      <div className="animate-spin rounded-full h-10 w-10 md:h-12 md:w-12 border-b-2 border-indigo-600 mb-4"></div>
      <p className="text-slate-600 font-medium text-sm md:text-base">
        {stage === 'grading' ? 'Analyzing your proficiency...' : 'Generating next question...'}
      </p>
    </div>
  );

  if (stage === 'result' && result) return (
    <div className="h-full overflow-y-auto p-4 md:p-6 flex flex-col items-center">
      <canvas ref={canvasRef} className="hidden" />
      <div className="max-w-lg w-full bg-white p-6 md:p-8 rounded-3xl shadow-xl border border-indigo-50 text-center">
        <h2 className="text-indigo-600 font-bold tracking-wider uppercase text-xs md:text-sm mb-2">Assessment Complete</h2>
        <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 mb-4">{result.level}</h1>
        <div className="inline-block bg-indigo-50 px-3 py-1 md:px-4 md:py-1 rounded-full text-indigo-700 font-bold text-xs md:text-sm mb-6">
          Score: {result.score}/100
        </div>
        
        <div className="bg-slate-50 p-4 rounded-xl text-left mb-6">
          <p className="text-slate-600 text-sm leading-relaxed">{result.feedback}</p>
        </div>

        <button 
          onClick={downloadCertificate}
          className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 transition-colors mb-3 text-sm md:text-base"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 md:w-5 md:h-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
          </svg>
          Download Certificate
        </button>
        <button onClick={() => setStage('intro')} className="text-slate-400 text-xs md:text-sm hover:text-slate-600">Retake Test</button>
      </div>
    </div>
  );

  // Active Test Renders
  return (
    <div className="h-full overflow-y-auto p-4 md:p-6 bg-slate-50">
      <div className="max-w-2xl mx-auto bg-white p-4 md:p-6 rounded-2xl shadow-sm border border-slate-100 min-h-[400px] md:min-h-[500px] flex flex-col">
        {/* Progress Header */}
        <div className="flex justify-between items-center mb-4 md:mb-6">
           <span className="text-[10px] md:text-xs font-bold uppercase text-slate-400 tracking-widest">{stage} Section</span>
           <div className="flex items-center gap-2">
             {(stage === 'reading' || stage === 'listening') && (
                <span className="text-[10px] md:text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded">Q {questionCount}/{QUESTIONS_PER_SECTION}</span>
             )}
             <div className="flex gap-1">
                {['reading','listening','writing','speaking'].map(s => (
                <div key={s} className={`h-1.5 w-4 md:w-6 rounded-full transition-colors ${stage === s || ['grading','result'].includes(stage) ? 'bg-indigo-600' : 'bg-slate-200'}`} />
                ))}
             </div>
           </div>
        </div>

        <div className="flex-1">
          {stage === 'reading' && readingQ && (
            <div>
              <div className="bg-slate-50 p-3 md:p-4 rounded-xl mb-4 md:mb-6 border-l-4 border-indigo-500">
                <p className="text-slate-700 leading-relaxed font-serif text-sm md:text-base">{readingQ.passage}</p>
              </div>
              <div className="mb-4">
                <h3 className="text-base md:text-lg font-bold text-slate-900 mt-1">{readingQ.questions[0].text}</h3>
              </div>
              <div className="space-y-3">
                {readingQ.questions[0].options.map((opt: string, i: number) => (
                  <button
                    key={i}
                    onClick={() => handleReadingAnswer(i === readingQ.questions[0].correctIndex)}
                    className="w-full text-left p-3 md:p-4 rounded-xl border border-slate-200 hover:border-indigo-600 hover:bg-indigo-50 transition-all font-medium text-slate-700 text-sm md:text-base"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {stage === 'listening' && listeningQ && (
             <div>
               <div className="text-center mb-6 md:mb-8">
                 <button 
                   onClick={() => playTextToSpeech(listeningQ.script)}
                   className="w-16 h-16 md:w-20 md:h-20 bg-indigo-600 text-white rounded-full flex items-center justify-center mx-auto shadow-lg shadow-indigo-200 hover:scale-105 transition-transform"
                 >
                   <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6 md:w-8 md:h-8">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
                   </svg>
                 </button>
                 <p className="mt-3 text-xs md:text-sm text-slate-500 font-medium">Tap to Listen</p>
               </div>
               
               <div className="mb-4">
                  <h3 className="text-base md:text-lg font-bold text-slate-900 mt-1">{listeningQ.questions[0].text}</h3>
               </div>
               
               <div className="space-y-3">
                  {listeningQ.questions[0].options.map((opt: string, i: number) => (
                    <button
                      key={i}
                      onClick={() => handleListeningAnswer(i === listeningQ.questions[0].correctIndex)}
                      className="w-full text-left p-3 md:p-4 rounded-xl border border-slate-200 hover:border-indigo-600 hover:bg-indigo-50 transition-all font-medium text-slate-700 text-sm md:text-base"
                    >
                      {opt}
                    </button>
                  ))}
               </div>
             </div>
          )}

          {stage === 'writing' && phase2Content && (
            <div>
              <div className="mb-4">
                 <h3 className="text-lg md:text-xl font-bold text-slate-900">{phase2Content.writingPrompt}</h3>
                 <p className="text-xs text-slate-400 mt-2 font-medium uppercase tracking-wide">Write at least 20 words</p>
              </div>
              <textarea 
                value={writingAns}
                onChange={e => setWritingAns(e.target.value)}
                className="w-full h-48 md:h-64 p-3 md:p-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none text-sm md:text-base"
                placeholder="Type your response here..."
              />
              <div className="mt-6 flex justify-end">
                <button 
                  disabled={writingAns.length < 20}
                  onClick={() => setStage('speaking')}
                  className="bg-indigo-600 text-white px-6 py-2.5 md:px-8 md:py-3 rounded-xl font-bold disabled:opacity-50 hover:bg-indigo-700 text-sm md:text-base"
                >
                  Next Section
                </button>
              </div>
            </div>
          )}

          {stage === 'speaking' && phase2Content && (
             <div className="text-center py-4 md:py-6">
                <div className="mb-6 md:mb-8">
                   <h3 className="text-lg md:text-xl font-bold text-slate-900">{phase2Content.speakingPrompt}</h3>
                </div>
                
                <button 
                  onClick={handleRecord}
                  className={`relative w-20 h-20 md:w-24 md:h-24 rounded-full flex items-center justify-center mx-auto transition-all ${isRecording ? 'bg-red-500 scale-110' : 'bg-indigo-600 hover:bg-indigo-700'}`}
                >
                  {isRecording && <span className="absolute w-full h-full rounded-full bg-red-500 animate-ping opacity-75"></span>}
                  {isRecording ? (
                     <div className="w-6 h-6 md:w-8 md:h-8 bg-white rounded-sm z-10" />
                  ) : (
                     <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8 md:w-10 md:h-10 text-white ml-1">
                       <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
                     </svg>
                  )}
                </button>
                
                <p className="mt-4 md:mt-6 text-slate-500 font-medium text-sm md:text-base">
                  {isRecording ? "Recording... Tap to Stop" : audioBlob ? "Recorded!" : "Tap microphone to answer"}
                </p>

                <div className="mt-8 md:mt-12 flex justify-end">
                  <button 
                    disabled={!audioBlob} 
                    onClick={submitTest} 
                    className="bg-green-600 text-white px-6 py-2.5 md:px-8 md:py-3 rounded-xl font-bold disabled:opacity-50 hover:bg-green-700 shadow-lg shadow-green-200 text-sm md:text-base"
                  >
                    Submit Assessment
                  </button>
                </div>
             </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PlacementTest;