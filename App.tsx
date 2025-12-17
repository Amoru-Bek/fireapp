import React, { useState, useEffect } from 'react';
import { AppView } from './types';
import LiveTutor from './components/LiveTutor';
import VocabBuilder from './components/VocabBuilder';
import PlacementTest from './components/PlacementTest';
import ChatBot from './components/ChatBot';
import UserProfile from './components/UserProfile';
import Auth from './components/Auth';
import { getCurrentUser } from './services/authService';
import { hasApiKey } from './services/geminiService';

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<AppView>(AppView.LIVE_TUTOR);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isApiKeySet, setIsApiKeySet] = useState(true);

  useEffect(() => {
    // Check for API Key first
    if (!hasApiKey()) {
      setIsApiKeySet(false);
      setIsLoading(false);
      return;
    }

    // Check for existing session
    const user = getCurrentUser();
    if (user) {
      setIsAuthenticated(true);
    }
    setIsLoading(false);
  }, []);

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    setCurrentView(AppView.LIVE_TUTOR);
  };

  const renderView = () => {
    switch (currentView) {
      case AppView.LIVE_TUTOR:
        return <LiveTutor />;
      case AppView.VOCAB_BUILDER:
        return <VocabBuilder />;
      case AppView.PLACEMENT_TEST:
        return <PlacementTest />;
      case AppView.CHAT_TUTOR:
        return <ChatBot />;
      case AppView.PROFILE:
        return <UserProfile />;
      default:
        return <LiveTutor />;
    }
  };

  if (isLoading) {
    return (
      <div className="h-[100dvh] w-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  // --- API Key Missing State ---
  if (!isApiKeySet) {
    return (
      <div className="h-[100dvh] w-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-lg border border-red-100">
           <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
             <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
               <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
             </svg>
           </div>
           <h2 className="text-2xl font-bold text-slate-900 mb-4">Setup Required</h2>
           <p className="text-slate-600 mb-6">
             The Gemini API Key is missing. To execute this app locally, you must provide your API Key.
           </p>
           <div className="bg-slate-100 p-4 rounded-xl text-left text-sm font-mono text-slate-700 overflow-x-auto mb-6">
             1. Open <span className="font-bold text-indigo-600">index.html</span><br/>
             2. Find <span className="text-green-600">window.process = &#123; env: &#123; API_KEY: "" &#125; &#125;</span><br/>
             3. Paste your key inside the quotes.<br/>
             4. Save and refresh this page.
           </div>
           <button 
             onClick={() => window.location.reload()}
             className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 transition-colors"
           >
             I have updated the file, Refresh
           </button>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Auth onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="flex flex-col h-[100dvh] bg-slate-50 overflow-hidden text-slate-900 font-sans">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-4 py-3 md:px-6 md:py-4 flex items-center justify-between shadow-sm z-10 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center text-white font-bold text-sm md:text-base">
            F
          </div>
          <h1 className="text-lg md:text-xl font-bold tracking-tight bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
            FluentFlow
          </h1>
        </div>
        <div className="text-[10px] md:text-xs font-medium bg-slate-100 text-slate-500 px-2 py-1 md:px-3 md:py-1 rounded-full whitespace-nowrap">
          Powered by Gemini 2.5
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-hidden w-full mx-auto flex flex-col">
        <div className="flex-1 h-full overflow-hidden relative">
          {renderView()}
        </div>
      </main>

      {/* Bottom Navigation */}
      <nav className="bg-white border-t border-slate-200 px-2 py-1 md:py-2 pb-safe md:pb-2 shrink-0 z-20">
        <ul className="flex justify-around items-center max-w-3xl mx-auto">
          <li>
            <NavButton
              active={currentView === AppView.LIVE_TUTOR}
              onClick={() => setCurrentView(AppView.LIVE_TUTOR)}
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
                </svg>
              }
              label="Live"
            />
          </li>
          <li>
            <NavButton
              active={currentView === AppView.CHAT_TUTOR}
              onClick={() => setCurrentView(AppView.CHAT_TUTOR)}
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z" />
                </svg>
              }
              label="Chat"
            />
          </li>
          <li>
            <NavButton
              active={currentView === AppView.VOCAB_BUILDER}
              onClick={() => setCurrentView(AppView.VOCAB_BUILDER)}
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
                </svg>
              }
              label="Vocab"
            />
          </li>
          <li>
            <NavButton
              active={currentView === AppView.PLACEMENT_TEST}
              onClick={() => setCurrentView(AppView.PLACEMENT_TEST)}
              icon={
                 <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.436 60.436 0 0 0-.491 6.347A48.627 48.627 0 0 1 12 20.904a48.627 48.627 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.57 50.57 0 0 0-2.658-.813A59.905 59.905 0 0 1 12 3.493a59.902 59.902 0 0 1 10.499 5.221 69.17 69.17 0 0 0-2.658.813m-15.482 0A50.697 50.697 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342M6.75 15a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm0 0v-3.675A55.378 55.378 0 0 1 12 8.443m-7.007 11.55A5.981 5.981 0 0 0 6.75 15.75v-1.5" />
                </svg>
              }
              label="Test"
            />
          </li>
          <li>
            <NavButton
              active={currentView === AppView.PROFILE}
              onClick={() => setCurrentView(AppView.PROFILE)}
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                </svg>
              }
              label="Profile"
            />
          </li>
        </ul>
      </nav>
    </div>
  );
};

interface NavButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}

const NavButton: React.FC<NavButtonProps> = ({ active, onClick, icon, label }) => {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center w-14 h-14 rounded-xl transition-all ${
        active
          ? 'text-indigo-600 bg-indigo-50'
          : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'
      }`}
    >
      <div className="mb-0.5 md:mb-1 transform scale-90 md:scale-100">{icon}</div>
      <span className="text-[10px] md:text-xs font-medium">{label}</span>
    </button>
  );
};

export default App;