import React, { useState, useEffect, useRef } from 'react';
import { getDeck } from '../services/srsService';
import { getTestHistory, getUserProfile, updateUserProfile, UserProfileData } from '../services/profileService';
import { TestRecord, SavedVocabItem } from '../types';

const UserProfile: React.FC = () => {
  const [profile, setProfile] = useState<UserProfileData>({ name: 'Student', joinDate: Date.now() });
  const [deck, setDeck] = useState<SavedVocabItem[]>([]);
  const [history, setHistory] = useState<TestRecord[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [newName, setNewName] = useState('');
  
  // Hidden canvas for generating certificates on download
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setProfile(getUserProfile());
    setDeck(getDeck());
    setHistory(getTestHistory());
  }, []);

  const handleUpdateName = () => {
    if (newName.trim()) {
      const updated = updateUserProfile({ name: newName.trim() });
      setProfile(updated);
    }
    setIsEditing(false);
  };
  
  const masteredWords = deck.filter(item => item.interval > 14);
  const learningWords = deck.filter(item => item.interval <= 14 && item.repetition > 0);
  const newWords = deck.filter(item => item.repetition === 0);

  const generateCertificateDownload = (record: TestRecord) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Reset canvas
    canvas.width = 500;
    canvas.height = 600;

    // Background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Border
    ctx.strokeStyle = '#4f46e5'; 
    ctx.lineWidth = 20;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
    
    ctx.strokeStyle = '#fbbf24'; 
    ctx.lineWidth = 5;
    ctx.strokeRect(15, 15, canvas.width - 30, canvas.height - 30);

    // Content
    ctx.textAlign = 'center';
    
    // Header
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 40px serif';
    ctx.fillText('CERTIFICATE', canvas.width / 2, 100);
    ctx.font = '20px sans-serif';
    ctx.fillText('OF ACHIEVEMENT', canvas.width / 2, 130);

    // Body
    ctx.font = 'italic 20px sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText('This is to certify that', canvas.width / 2, 190);
    
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = '#1e293b';
    ctx.fillText(profile.name, canvas.width / 2, 230);
    
    ctx.font = 'italic 20px sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText('has achieved level', canvas.width / 2, 270);

    // Level
    ctx.font = 'bold 80px sans-serif';
    ctx.fillStyle = '#4f46e5';
    ctx.fillText(record.level, canvas.width / 2, 360);
    
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#1e293b';
    ctx.fillText(`Score: ${record.score}/100`, canvas.width / 2, 410);

    // Footer
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Verified by FluentFlow AI Tutor', canvas.width / 2, 500);
    ctx.fillText(new Date(record.date).toLocaleDateString(), canvas.width / 2, 530);

    // Download
    const link = document.createElement('a');
    link.download = `FluentFlow_${record.level}_Certificate.png`;
    link.href = canvas.toDataURL();
    link.click();
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-6 pb-24">
      <canvas ref={canvasRef} className="hidden" />
      
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Profile Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-8 text-white shadow-lg relative">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center text-3xl font-bold backdrop-blur-sm">
              {profile.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 text-center md:text-left">
              <div className="flex items-center justify-center md:justify-start gap-3 mb-2">
                {isEditing ? (
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      defaultValue={profile.name}
                      onChange={(e) => setNewName(e.target.value)}
                      className="text-slate-900 px-3 py-1 rounded text-lg font-bold w-48 focus:outline-none"
                    />
                    <button onClick={handleUpdateName} className="bg-white/20 hover:bg-white/30 px-3 rounded">Save</button>
                    <button onClick={() => setIsEditing(false)} className="text-white/70 hover:text-white px-2">Cancel</button>
                  </div>
                ) : (
                  <>
                    <h2 className="text-3xl font-bold">{profile.name}</h2>
                    <button onClick={() => { setIsEditing(true); setNewName(profile.name); }} className="opacity-60 hover:opacity-100 transition-opacity">
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
                        <path d="m5.433 13.917 1.262-3.155A4 4 0 0 1 7.58 9.42l6.92-6.918a2.121 2.121 0 0 1 3 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 0 1-.65-.65Z" />
                        <path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0 0 10 3H4.75A2.75 2.75 0 0 0 2 5.75v9.5A2.75 2.75 0 0 0 4.75 18h9.5A2.75 2.75 0 0 0 17 15.25V10a.75.75 0 0 0-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5Z" />
                      </svg>
                    </button>
                  </>
                )}
              </div>
              <p className="text-indigo-100">Member since {new Date(profile.joinDate).toLocaleDateString()}</p>
            </div>
            <div className="flex gap-6 text-center">
              <div>
                <p className="text-3xl font-bold">{deck.length}</p>
                <p className="text-xs text-indigo-100 uppercase tracking-wide">Words</p>
              </div>
              <div>
                <p className="text-3xl font-bold">{history.length}</p>
                <p className="text-xs text-indigo-100 uppercase tracking-wide">Test Result</p>
              </div>
            </div>
          </div>
        </div>

        {/* Vocabulary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
             <div className="flex items-center justify-between mb-2">
               <h3 className="font-bold text-slate-700">Mastered Words</h3>
               <span className="w-8 h-8 bg-green-100 text-green-600 rounded-full flex items-center justify-center font-bold text-sm">A+</span>
             </div>
             <p className="text-3xl font-bold text-slate-900">{masteredWords.length}</p>
             <p className="text-sm text-slate-500 mt-1">Review interval {'>'} 14 days</p>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
             <div className="flex items-center justify-between mb-2">
               <h3 className="font-bold text-slate-700">Learning</h3>
               <span className="w-8 h-8 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center font-bold text-sm">~</span>
             </div>
             <p className="text-3xl font-bold text-slate-900">{learningWords.length}</p>
             <p className="text-sm text-slate-500 mt-1">Actively reviewing</p>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
             <div className="flex items-center justify-between mb-2">
               <h3 className="font-bold text-slate-700">New Words</h3>
               <span className="w-8 h-8 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-bold text-sm">N</span>
             </div>
             <p className="text-3xl font-bold text-slate-900">{newWords.length}</p>
             <p className="text-sm text-slate-500 mt-1">Not yet reviewed</p>
          </div>
        </div>

        {/* Mastered Vocabulary Preview */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
            <h3 className="font-bold text-slate-800">Mastered Vocabulary Highlights</h3>
            <span className="text-xs bg-slate-100 px-2 py-1 rounded text-slate-500">{masteredWords.length} words</span>
          </div>
          {masteredWords.length > 0 ? (
             <div className="p-6">
                <div className="flex flex-wrap gap-2">
                  {masteredWords.slice(0, 15).map(word => (
                    <span key={word.id} className="px-3 py-1 bg-green-50 text-green-700 rounded-full text-sm font-medium border border-green-100">
                      {word.word}
                    </span>
                  ))}
                  {masteredWords.length > 15 && (
                    <span className="px-3 py-1 bg-slate-50 text-slate-500 rounded-full text-sm font-medium">
                      +{masteredWords.length - 15} more
                    </span>
                  )}
                </div>
             </div>
          ) : (
            <div className="p-8 text-center text-slate-500">
              No words mastered yet. Keep practicing!
            </div>
          )}
        </div>

        {/* Certificates Section */}
        <div className="space-y-4">
          <h3 className="text-xl font-bold text-slate-800 px-2">Your Latest Certificate</h3>
          {history.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 text-center text-slate-500">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                </svg>
              </div>
              <p>No certificates yet. Take a placement test to earn one!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {history.map((record) => (
                <div key={record.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-between hover:shadow-md transition-shadow">
                  <div>
                    <div className="flex justify-between items-start mb-4">
                      <div className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg font-bold text-sm">
                        {record.level} Level
                      </div>
                      <span className="text-xs text-slate-400">{new Date(record.date).toLocaleDateString()}</span>
                    </div>
                    <div className="mb-4">
                      <p className="text-3xl font-bold text-slate-800">{record.score}<span className="text-base text-slate-400 font-normal">/100</span></p>
                      <p className="text-sm text-slate-500 mt-2 line-clamp-2">{record.feedback}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => generateCertificateDownload(record)}
                    className="w-full flex items-center justify-center gap-2 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 hover:text-indigo-600 transition-colors text-sm font-medium"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                    </svg>
                    Download Certificate
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default UserProfile;