import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '../types';
import { sendChatMessage } from '../services/geminiService';

const TOPICS = ["General Chat", "Business Meeting", "Travel & Hotels", "Job Interview", "Restaurant", "Doctor's Appointment"];

const SUGGESTED_TOPICS = [
  "Let's roleplay ordering coffee ☕️",
  "I want to practice a job interview 💼",
  "Let's talk about travel plans ✈️",
  "What are some common idioms? 📖",
  "Correct my grammar in this sentence ✍️"
];

const ChatBot: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: '1', role: 'model', text: 'Hello! I am your English tutor. Ask me anything or practice a conversation with me.', timestamp: new Date() }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState("General Chat");
  const [showTopicMenu, setShowTopicMenu] = useState(false);
  const [correctionsEnabled, setCorrectionsEnabled] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [messages]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: text,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const { text: responseText, suggestions, correction } = await sendChatMessage(
        messages, 
        text, 
        selectedTopic, 
        correctionsEnabled
      );

      // Add correction to the previous user message if it exists
      if (correction) {
        setMessages(prev => prev.map(m => m.id === userMsg.id ? { ...m, correction } : m));
      }

      const modelMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: responseText,
        suggestions: suggestions,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, modelMsg]);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50">
      
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        
        {/* Intro / Empty State Suggestions */}
        {messages.length === 1 && (
           <div className="max-w-2xl mx-auto mt-4 md:mt-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="text-center mb-6 md:mb-8">
                <div className="w-14 h-14 md:w-16 md:h-16 bg-gradient-to-br from-indigo-100 to-purple-100 rounded-2xl flex items-center justify-center text-2xl md:text-3xl mx-auto mb-3 md:mb-4 shadow-sm text-indigo-600">
                   👋
                </div>
                <h3 className="text-slate-900 font-bold text-base md:text-lg">Welcome to Chat Tutor</h3>
                <p className="text-slate-500 text-xs md:text-sm mt-1">Pick a starter below to begin practicing</p>
              </div>
              <div className="grid grid-cols-1 gap-2 md:gap-3">
                 {SUGGESTED_TOPICS.map((topic) => (
                    <button
                       key={topic}
                       onClick={() => {
                          sendMessage(topic);
                       }}
                       className="text-left px-4 py-3 md:px-5 md:py-4 bg-white border border-slate-200 rounded-xl shadow-sm hover:shadow-md hover:border-indigo-400 hover:bg-slate-50 transition-all group flex items-center justify-between"
                    >
                       <span className="text-slate-700 font-medium text-sm md:text-base">{topic}</span>
                       <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 transition-colors">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                       </svg>
                    </button>
                 ))}
              </div>
           </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className="space-y-1">
            <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] md:max-w-[75%] p-3 md:p-4 rounded-2xl shadow-sm text-sm md:text-base ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-br-none'
                    : 'bg-white text-slate-800 border border-slate-100 rounded-bl-none'
                }`}
              >
                <div className="whitespace-pre-wrap break-words">{msg.text}</div>
              </div>
            </div>
            
            {/* Corrections Display */}
            {msg.correction && (
              <div className="flex justify-end pr-2">
                <div className="bg-red-50 text-red-700 text-xs px-3 py-1.5 rounded-lg border border-red-100 flex items-center gap-2 animate-in fade-in slide-in-from-top-1 max-w-[90%]">
                  <span className="font-bold shrink-0">Correction:</span> <span className="break-words">{msg.correction}</span>
                </div>
              </div>
            )}
          </div>
        ))}
        
        {loading && (
          <div className="flex justify-start">
            <div className="bg-white p-4 rounded-2xl rounded-bl-none border border-slate-100 flex gap-2 items-center">
              <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
              <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-100"></div>
              <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce delay-200"></div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Footer Input & Suggestions */}
      <div className="p-3 md:p-4 bg-white border-t border-slate-200 w-full z-20 shrink-0">
        
        {/* Smart Suggestions (Model provided) */}
        {!loading && messages.length > 1 && messages[messages.length-1].role === 'model' && messages[messages.length-1].suggestions && (
          <div className="flex gap-2 mb-3 overflow-x-auto pb-1 scrollbar-hide">
            {messages[messages.length-1].suggestions!.map((sugg, i) => (
              <button
                key={i}
                onClick={() => sendMessage(sugg)}
                className="whitespace-nowrap px-4 py-1.5 bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-bold rounded-full hover:bg-indigo-100 transition-colors"
              >
                {sugg}
              </button>
            ))}
          </div>
        )}

        <div className="max-w-3xl mx-auto relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage(input)}
            placeholder="Type your message..."
            className="w-full bg-slate-100 border-none rounded-full py-3 md:py-4 pl-5 md:pl-6 pr-12 md:pr-14 focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all shadow-sm placeholder:text-slate-400 text-sm md:text-base"
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || loading}
            className="absolute right-2 p-2 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
              <path d="M3.478 2.404a.75.75 0 0 0-.926.941l2.432 7.905H13.5a.75.75 0 0 1 0 1.5H4.984l-2.432 7.905a.75.75 0 0 0 .926.94 60.519 60.519 0 0 0 18.445-8.986.75.75 0 0 0 0-1.218A60.517 60.517 0 0 0 3.478 2.404Z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatBot;