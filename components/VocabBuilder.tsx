import React, { useState, useEffect } from 'react';
import { CEFRLevel, VocabItem, SavedVocabItem } from '../types';
import { generateVocabList } from '../services/geminiService';
import { saveToDeck, getDueCards, processReview, updateCard, getDeck } from '../services/srsService';

type Tab = 'discover' | 'review';

const VocabBuilder: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('discover');
  
  // Discover
  const [level, setLevel] = useState<CEFRLevel>(CEFRLevel.B1);
  const [generatedList, setGeneratedList] = useState<VocabItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedIDs, setSavedIDs] = useState<Set<string>>(new Set());

  // Review
  const [dueCards, setDueCards] = useState<SavedVocabItem[]>([]);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  
  useEffect(() => {
    refreshDeck();
  }, []);

  const refreshDeck = () => {
    const all = getDeck();
    setSavedIDs(new Set(all.map(c => c.word ? c.word.toLowerCase() : '')));
    const due = getDueCards();
    setDueCards(due);
    setReviewIndex(0); // Always reset index when deck changes
    setIsFlipped(false);
  };

  const handleGenerate = async () => {
    setLoading(true);
    setErrorMsg(null);
    setGeneratedList([]);
    try {
      const list = await generateVocabList(level);
      setGeneratedList(list);
    } catch (e) {
      setErrorMsg("Could not generate words. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = (item: VocabItem) => {
    if (!item || !item.word) return;
    saveToDeck(item);
    setSavedIDs(prev => new Set(prev).add(item.word.toLowerCase()));
  };

  const handleReview = (quality: number) => {
    const currentCard = dueCards[reviewIndex];
    if (!currentCard) return;
    
    updateCard(processReview(currentCard, quality));
    
    if (reviewIndex < dueCards.length - 1) {
      setReviewIndex(prev => prev + 1);
      setIsFlipped(false);
    } else {
      // Finished current batch
      setDueCards([]);
      refreshDeck();
    }
  };

  const speak = (text: string) => {
    if (!text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(u);
  };

  const currentCard = dueCards[reviewIndex];

  return (
    <div className="h-full flex flex-col bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 py-3 shadow-sm z-10 shrink-0">
        <div className="flex justify-center gap-4">
          <button 
            onClick={() => setActiveTab('discover')}
            className={`px-5 py-2 md:px-6 rounded-full font-bold transition-colors text-sm md:text-base ${activeTab === 'discover' ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
          >
            Discover
          </button>
          <button 
            onClick={() => { setActiveTab('review'); refreshDeck(); }}
            className={`px-5 py-2 md:px-6 rounded-full font-bold transition-colors text-sm md:text-base flex items-center gap-2 ${activeTab === 'review' ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
          >
            Review
            {dueCards.length > 0 && <span className="bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">{dueCards.length}</span>}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-3xl mx-auto">
          
          {activeTab === 'discover' && (
            <div className="space-y-4 md:space-y-6">
              <div className="bg-white p-4 md:p-6 rounded-2xl shadow-sm border border-slate-100 text-center">
                <h3 className="font-bold text-slate-800 mb-4 text-sm md:text-base">Generate Vocabulary</h3>
                <div className="flex flex-wrap justify-center gap-2 mb-6">
                  {Object.values(CEFRLevel).map(l => (
                    <button key={l} onClick={() => setLevel(l)} className={`px-3 py-1.5 md:px-4 rounded-lg text-xs md:text-sm font-bold border ${level === l ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}>
                      {l}
                    </button>
                  ))}
                </div>
                <button 
                  onClick={handleGenerate} 
                  disabled={loading}
                  className="bg-slate-900 text-white px-6 py-2.5 md:px-8 md:py-3 rounded-xl font-bold hover:bg-slate-800 disabled:opacity-50 transition-colors w-full sm:w-auto text-sm md:text-base"
                >
                  {loading ? "Generating..." : "Generate Words"}
                </button>
                {errorMsg && <p className="text-red-500 mt-4 text-sm">{errorMsg}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {generatedList.map((item, i) => {
                  if (!item || !item.word) return null; // Safety Check
                  const isSaved = savedIDs.has(item.word.toLowerCase());
                  return (
                    <div key={i} className="bg-white p-4 md:p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-[10px] md:text-xs font-bold uppercase text-slate-400">{item.partOfSpeech}</span>
                        <button onClick={() => speak(item.word)} className="text-slate-400 hover:text-indigo-600">🔊</button>
                      </div>
                      <h4 className="text-lg md:text-xl font-bold text-slate-800 mb-2">{item.word}</h4>
                      <p className="text-slate-600 text-sm mb-2 md:mb-3">{item.definition}</p>
                      <p className="text-slate-400 text-xs italic mb-4">"{item.example}"</p>
                      <button 
                        onClick={() => !isSaved && handleSave(item)}
                        disabled={isSaved}
                        className={`w-full py-2 rounded-lg font-bold text-xs md:text-sm ${isSaved ? 'bg-green-50 text-green-600' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'}`}
                      >
                        {isSaved ? "Saved" : "Save Word"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'review' && (
            <div className="h-full flex items-center justify-center min-h-[40vh] md:min-h-[50vh]">
              {dueCards.length === 0 || !currentCard ? (
                <div className="text-center">
                  <div className="text-4xl md:text-5xl mb-4">🎉</div>
                  <h3 className="text-lg md:text-xl font-bold text-slate-800">All caught up!</h3>
                  <p className="text-sm md:text-base text-slate-500 mt-2">Check back later for more reviews.</p>
                </div>
              ) : (
                <div className="w-full max-w-md">
                   <div className="text-center mb-4 text-slate-400 text-xs md:text-sm font-bold uppercase tracking-wider">
                     Card {reviewIndex + 1} of {dueCards.length}
                   </div>
                   
                   <div className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden min-h-[280px] md:min-h-[350px] flex flex-col relative">
                      <div className="flex-1 p-6 md:p-8 flex flex-col items-center justify-center text-center">
                         {!isFlipped ? (
                            <>
                              <h3 className="text-xl md:text-2xl font-serif text-slate-700 leading-relaxed">{currentCard.definition}</h3>
                              <p className="mt-4 text-slate-400 text-xs md:text-sm italic">Tap "Show Answer" to see the word</p>
                            </>
                         ) : (
                            <>
                              <h2 className="text-3xl md:text-4xl font-bold text-indigo-600 mb-4">{currentCard.word}</h2>
                              <p className="text-slate-500 italic text-sm md:text-base">"{currentCard.example}"</p>
                              <button onClick={() => speak(currentCard.word)} className="mt-4 text-slate-400 hover:text-indigo-600 text-sm md:text-base">🔊 Listen</button>
                            </>
                         )}
                      </div>

                      <div className="p-4 bg-slate-50 border-t border-slate-100">
                         {!isFlipped ? (
                            <button onClick={() => setIsFlipped(true)} className="w-full bg-white border border-slate-200 py-3 rounded-xl font-bold text-slate-700 hover:bg-slate-50 shadow-sm text-sm md:text-base">
                               Show Answer
                            </button>
                         ) : (
                            <div className="grid grid-cols-4 gap-2">
                               <button onClick={() => handleReview(1)} className="bg-red-100 hover:bg-red-200 text-red-700 py-2 md:py-3 rounded-xl font-bold text-xs md:text-sm">Again</button>
                               <button onClick={() => handleReview(3)} className="bg-orange-100 hover:bg-orange-200 text-orange-700 py-2 md:py-3 rounded-xl font-bold text-xs md:text-sm">Hard</button>
                               <button onClick={() => handleReview(4)} className="bg-blue-100 hover:bg-blue-200 text-blue-700 py-2 md:py-3 rounded-xl font-bold text-xs md:text-sm">Good</button>
                               <button onClick={() => handleReview(5)} className="bg-green-100 hover:bg-green-200 text-green-700 py-2 md:py-3 rounded-xl font-bold text-xs md:text-sm">Easy</button>
                            </div>
                         )}
                      </div>
                   </div>
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default VocabBuilder;