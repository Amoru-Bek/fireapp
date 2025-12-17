import React, { useEffect, useState, useRef } from 'react';
import { LiveTutorSession } from '../services/geminiService';
import Visualizer from './Visualizer';
import { jsPDF } from 'jspdf';
import { LiveSessionFeedback } from '../types';

const LiveTutor: React.FC = () => {
  const [status, setStatus] = useState<'idle' | 'connected' | 'error' | 'disconnected'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [volume, setVolume] = useState(0);
  const [enableGrammar, setEnableGrammar] = useState(true);
  
  // Feedback State
  const [isGenerating, setIsGenerating] = useState(false);
  const [feedback, setFeedback] = useState<LiveSessionFeedback | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);

  const sessionRef = useRef<LiveTutorSession | null>(null);

  useEffect(() => {
    return () => {
      // Cleanup on unmount
      if (sessionRef.current) {
        sessionRef.current.disconnect();
      }
    };
  }, []);

  const handleToggleConnection = async () => {
    setErrorMsg(null);

    if (status === 'connected') {
      // End session
      setIsGenerating(true);
      
      // Stop audio immediately
      sessionRef.current?.disconnect(); 
      setStatus('idle');

      // Generate report
      try {
        const report = await sessionRef.current?.generateFeedback();
        if (report) {
          setFeedback(report);
          setShowFeedback(true);
        } else {
           // Report generation failed or was empty
           setErrorMsg("Session ended, but we couldn't generate a feedback report at this time.");
           setStatus('error');
        }
      } catch (e) {
        console.error("Feedback generation failed", e);
        setErrorMsg("Could not generate session report. Please check your network connection and try again.");
        setStatus('error');
      } finally {
        setIsGenerating(false);
      }

    } else {
      // Start session
      setFeedback(null);
      setShowFeedback(false);
      setStatus('idle');
      sessionRef.current = new LiveTutorSession(
        (s) => setStatus(s),
        (v) => setVolume(v),
        (msg) => setErrorMsg(msg)
      );
      await sessionRef.current.connect(enableGrammar);
    }
  };

  const downloadPDF = () => {
    if (!feedback) return;

    const doc = new jsPDF();
    const margin = 20;
    let y = 20;

    // Header
    doc.setFontSize(22);
    doc.setTextColor(79, 70, 229); // Indigo 600
    doc.text("FluentFlow Session Report", margin, y);
    y += 10;

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Date: ${feedback.date} | Duration: ${feedback.duration}`, margin, y);
    y += 15;

    // Score
    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text(`Conversation Score: ${feedback.score}/100`, margin, y);
    y += 10;

    // Summary
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Summary", margin, y);
    y += 7;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    
    const summaryLines = doc.splitTextToSize(feedback.summary, 170);
    doc.text(summaryLines, margin, y);
    y += summaryLines.length * 5 + 5;

    // Strengths
    if (feedback.strengths.length > 0) {
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text("Key Strengths", margin, y);
        y += 7;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        feedback.strengths.forEach(s => {
        doc.text(`• ${s}`, margin, y);
        y += 5;
        });
        y += 5;
    }

    // Improvements
    if (feedback.improvements.length > 0) {
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text("Areas for Improvement", margin, y);
        y += 7;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        feedback.improvements.forEach(s => {
        doc.text(`• ${s}`, margin, y);
        y += 5;
        });
        y += 10;
    }

    // Grammar
    if (feedback.grammarCorrections.length > 0) {
      if (y > 200) { doc.addPage(); y = 20; }
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text("Grammar & Corrections", margin, y);
      y += 7;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);

      feedback.grammarCorrections.forEach((item) => {
        if (y > 260) {
            doc.addPage();
            y = 20;
        }
        doc.setTextColor(220, 38, 38); // Red
        const originalLines = doc.splitTextToSize(`Original: "${item.original}"`, 170);
        doc.text(originalLines, margin, y);
        y += originalLines.length * 5;
        
        doc.setTextColor(22, 163, 74); // Green
        const correctedLines = doc.splitTextToSize(`Better: "${item.corrected}"`, 170);
        doc.text(correctedLines, margin, y);
        y += correctedLines.length * 5;

        doc.setTextColor(80);
        const explanationLines = doc.splitTextToSize(`Tip: ${item.explanation}`, 170);
        doc.text(explanationLines, margin, y);
        y += explanationLines.length * 5 + 5;
      });
    }

    doc.save(`FluentFlow_Report_${Date.now()}.pdf`);
  };

  return (
    <div className="flex flex-col items-center justify-center h-full p-4 md:p-6 text-center relative overflow-hidden">
      
      {/* Main Connection UI */}
      {!showFeedback && (
        <>
            <div className="mb-6 md:mb-8 max-w-md">
                <h2 className="text-2xl md:text-3xl font-bold text-slate-800 mb-2">Live Conversation</h2>
                <p className="text-sm md:text-base text-slate-500">Practice your English speaking skills in real-time with Gemini.</p>
            </div>

            <div className="relative w-48 h-48 md:w-64 md:h-64 bg-slate-100 rounded-full flex items-center justify-center mb-6 md:mb-8 shadow-inner border border-slate-200 transition-all">
                {isGenerating ? (
                   <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 rounded-full backdrop-blur-sm z-10">
                      <div className="animate-spin rounded-full h-8 w-8 md:h-10 md:w-10 border-b-2 border-indigo-600 mb-2"></div>
                      <p className="text-xs font-semibold text-indigo-600">Creating Report...</p>
                   </div>
                ) : (
                   <Visualizer isActive={status === 'connected'} volume={volume} />
                )}
                {status === 'error' && (
                  <div className="absolute inset-x-0 -bottom-16 md:-bottom-20 z-20 w-full flex justify-center">
                    <div className="max-w-[280px] md:max-w-sm bg-red-50 border border-red-200 text-red-600 px-3 py-2 md:px-4 md:py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs md:text-sm font-medium animate-in slide-in-from-bottom-2 fade-in">
                       <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 md:w-5 md:h-5 flex-shrink-0"><path fillRule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clipRule="evenodd" /></svg>
                       <span className="text-left line-clamp-2">{errorMsg || "Connection Error"}</span>
                    </div>
                  </div>
                )}
            </div>

            <div className="mb-6 md:mb-8">
                <label className={`flex items-center gap-2 md:gap-3 px-3 py-2 md:px-4 md:py-2 rounded-xl border transition-all cursor-pointer ${enableGrammar ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-slate-200'} ${status === 'connected' || isGenerating ? 'opacity-50 cursor-not-allowed' : 'hover:border-indigo-300'}`}>
                <div className="relative inline-flex items-center">
                    <input 
                    type="checkbox" 
                    className="sr-only peer" 
                    checked={enableGrammar} 
                    onChange={() => setEnableGrammar(!enableGrammar)}
                    disabled={status === 'connected' || isGenerating}
                    />
                    <div className="w-9 h-5 md:w-11 md:h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 md:after:h-5 md:after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                </div>
                <span className={`text-xs md:text-sm font-medium ${enableGrammar ? 'text-indigo-700' : 'text-slate-500'}`}>
                    {enableGrammar ? 'Grammar Correction Enabled' : 'Grammar Correction Disabled'}
                </span>
                </label>
                {status === 'connected' && <p className="text-[10px] md:text-xs text-slate-400 mt-2">End session to change settings</p>}
            </div>

            <button
                onClick={handleToggleConnection}
                disabled={isGenerating}
                className={`px-6 py-3 md:px-8 md:py-4 rounded-full font-semibold text-base md:text-lg shadow-lg transition-transform transform active:scale-95 disabled:opacity-50 disabled:scale-100 ${
                status === 'connected'
                    ? 'bg-red-500 hover:bg-red-600 text-white'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                }`}
            >
                {status === 'connected' ? 'End Session' : isGenerating ? 'Wrapping up...' : 'Start Speaking'}
            </button>

            {status === 'connected' && (
                <p className="mt-4 md:mt-6 text-xs md:text-sm text-green-600 animate-pulse font-medium">
                Listening and speaking...
                </p>
            )}
        </>
      )}

      {/* Feedback Modal / View */}
      {showFeedback && feedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
                
                {/* Header */}
                <div className="bg-indigo-600 p-4 md:p-6 text-white flex justify-between items-start shrink-0">
                    <div>
                        <h2 className="text-xl md:text-2xl font-bold mb-1">Session Report</h2>
                        <div className="flex gap-4 text-indigo-100 text-xs md:text-sm opacity-90">
                           <span>{feedback.date}</span>
                           <span>•</span>
                           <span>{feedback.duration}</span>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="text-2xl md:text-3xl font-bold">{feedback.score}</div>
                        <div className="text-[10px] md:text-xs text-indigo-200 uppercase tracking-wider">Score</div>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 md:space-y-6 text-left">
                    
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                        <h3 className="font-bold text-slate-800 mb-2 text-xs md:text-sm uppercase tracking-wide">Summary</h3>
                        <p className="text-slate-600 text-sm md:text-base leading-relaxed">{feedback.summary}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-green-50 p-4 rounded-xl border border-green-100">
                             <h3 className="font-bold text-green-800 mb-3 text-sm flex items-center gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                                  <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clipRule="evenodd" />
                                </svg>
                                Strengths
                             </h3>
                             <ul className="text-sm space-y-2 text-slate-700">
                                {feedback.strengths?.map((s, i) => <li key={i}>• {s}</li>)}
                             </ul>
                        </div>
                        <div className="bg-amber-50 p-4 rounded-xl border border-amber-100">
                             <h3 className="font-bold text-amber-800 mb-3 text-sm flex items-center gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                                  <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.28 7.22a.75.75 0 0 0-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 1 0 1.06 1.06L10 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L11.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L10 8.94 8.28 7.22Z" clipRule="evenodd" />
                                </svg>
                                Improvements
                             </h3>
                             <ul className="text-sm space-y-2 text-slate-700">
                                {feedback.improvements?.map((s, i) => <li key={i}>• {s}</li>)}
                             </ul>
                        </div>
                    </div>

                    {feedback.grammarCorrections?.length > 0 && (
                         <div>
                            <h3 className="font-bold text-slate-800 mb-3 text-xs md:text-sm uppercase tracking-wide">Grammar Corrections</h3>
                            <div className="space-y-3">
                                {feedback.grammarCorrections?.map((item, idx) => (
                                    <div key={idx} className="bg-white border border-slate-200 rounded-lg p-3 text-sm shadow-sm">
                                        <div className="flex gap-2 mb-1">
                                            <span className="text-red-500 font-medium line-through decoration-red-400">{item.original}</span>
                                            <span className="text-slate-400">→</span>
                                            <span className="text-green-600 font-bold">{item.corrected}</span>
                                        </div>
                                        <p className="text-slate-500 text-xs italic">{item.explanation}</p>
                                    </div>
                                ))}
                            </div>
                         </div>
                    )}
                </div>

                {/* Footer Buttons */}
                <div className="p-4 bg-white border-t border-slate-100 flex gap-3 justify-end shrink-0">
                    <button 
                        onClick={() => setShowFeedback(false)}
                        className="px-4 py-2 md:px-5 md:py-2.5 text-sm md:text-base rounded-xl text-slate-600 hover:bg-slate-100 font-medium transition-colors"
                    >
                        Close
                    </button>
                    <button 
                        onClick={downloadPDF}
                        className="px-4 py-2 md:px-5 md:py-2.5 text-sm md:text-base rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 font-medium transition-colors flex items-center gap-2 shadow-lg shadow-indigo-200"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                        </svg>
                        Download PDF
                    </button>
                </div>

            </div>
        </div>
      )}

    </div>
  );
};

export default LiveTutor;