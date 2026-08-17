import React, { useState, useEffect, useRef } from 'react';
import { useSafety } from '../context/SafetyContext';
import { MessageSquare, Send, ShieldCheck, MapPin, ShieldAlert } from 'lucide-react';

export default function Chatbox() {
  const { matchedCompanion, chatHistory, sendChatMessage, companions, fetchChatHistory, user } = useSafety();
  const [inputText, setInputText] = useState("");
  const [isCompanionTyping, setIsCompanionTyping] = useState(false);
  const messagesEndRef = useRef(null);

  const activeCompanionName = matchedCompanion ? matchedCompanion.name : "";

  // Fetch chat history from DB on load or companion change
  useEffect(() => {
    if (matchedCompanion && activeCompanionName) {
      fetchChatHistory(matchedCompanion.id, activeCompanionName);
    }
  }, [matchedCompanion, activeCompanionName]);

  // Scroll to bottom when message log changes or typing status changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, activeCompanionName, isCompanionTyping]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputText.trim() || !activeCompanionName) return;
    
    sendChatMessage(activeCompanionName, inputText);
    setInputText("");

    // Simulate typing indicator: start typing after 350ms, stop typing when reply is delivered (1200ms)
    setTimeout(() => {
      setIsCompanionTyping(true);
    }, 350);

    setTimeout(() => {
      setIsCompanionTyping(false);
    }, 1200);
  };

  const getCompanionDetails = (name) => {
    return companions.find(c => c.name === name) || {
      name,
      avatar: `https://i.pravatar.cc/300?img=32`,
      status: "Online",
      institution: "TCET",
      institutionId: "TCET23CS99",
      routeMatch: 85,
      from: "TCET College",
      to: "Station"
    };
  };

  const activeComp = activeCompanionName ? getCompanionDetails(activeCompanionName) : null;
  const messages = activeCompanionName ? (chatHistory[activeCompanionName] || []) : [];

  return (
    <div className="flex h-[calc(100vh-7.5rem)] rounded-[24px] border border-violet-100 bg-white shadow-warm-card overflow-hidden">
      
      {matchedCompanion && activeCompanionName ? (
        /* ACTIVE COMPANION MESSAGE PANEL (Takes full width for focus) */
        <div className="flex-1 flex flex-col bg-blush-linen/15">
          
          {/* Header Info */}
          <div className="h-14 border-b border-violet-50 bg-white px-4 flex items-center gap-3 flex-shrink-0">
            <div className="relative">
              <img 
                src={activeComp.avatar} 
                alt={activeCompanionName} 
                className="h-9 w-9 rounded-xl bg-brand-50 object-cover border border-slate-100 shadow-sm"
              />
              <span className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white ${
                activeComp.status === "Online" ? 'bg-meadow-green animate-pulse' : 'bg-slate-400'
              }`} />
            </div>

            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-extrabold text-slate-800 flex items-center gap-1 uppercase tracking-wide">
                {activeCompanionName}
                <ShieldCheck className="h-3.5 w-3.5 text-meadow-green" />
              </h4>
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">
                {activeComp.institution} · Match: {activeComp.routeMatch}%
              </p>
            </div>

            <div className="hidden sm:flex items-center gap-2 rounded-full bg-blush-linen/50 px-3.5 py-1.5 text-[10px] font-bold text-dusk-plum border border-violet-50/50">
              <MapPin className="h-3.5 w-3.5 text-sunset-coral" />
              <span className="truncate max-w-[200px]">{activeComp.from} ➔ {activeComp.to}</span>
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
            {messages.map((msg, index) => {
              const isUser = msg.sender === user.name;
              return (
                <div 
                  key={index}
                  className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <img 
                      src={activeComp.avatar} 
                      alt={activeCompanionName} 
                      className="h-7 w-7 rounded-lg bg-slate-100 object-cover mb-1 border border-slate-100 shadow-sm"
                    />
                  )}
                  <div className="max-w-[70%] space-y-0.5">
                    <div 
                      className={`rounded-[20px] px-4 py-2.5 text-xs font-semibold leading-relaxed ${
                        isUser 
                          ? 'bg-dusk-plum text-white rounded-br-none shadow-sm' 
                          : 'bg-white text-slate-700 border border-violet-50/50 rounded-bl-none shadow-sm'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <p className={`text-[9px] font-bold text-slate-400 font-mono px-1 ${
                      isUser ? 'text-right' : 'text-left'
                    }`}>
                      {msg.time}
                    </p>
                  </div>
                </div>
              );
            })}

            {/* Bouncing three-dots companion typing indicator */}
            {isCompanionTyping && (
              <div className="flex items-end gap-2.5 justify-start">
                <img 
                  src={activeComp.avatar} 
                  alt={activeCompanionName} 
                  className="h-7 w-7 rounded-lg bg-slate-100 object-cover mb-1 border border-slate-100 shadow-sm"
                />
                <div className="bg-white border border-violet-50/50 rounded-[20px] rounded-bl-none px-4 py-3 shadow-sm flex items-center gap-1">
                  <span className="h-1.5 w-1.5 bg-dusk-plum/60 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="h-1.5 w-1.5 bg-dusk-plum/60 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="h-1.5 w-1.5 bg-dusk-plum/60 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Box Footer */}
          <form 
            onSubmit={handleSend}
            className="h-16 border-t border-violet-50 bg-white px-4 flex items-center gap-2.5 flex-shrink-0"
          >
            <input
              type="text"
              placeholder={`Message ${activeCompanionName.split(' ')[0]}...`}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="flex-1 rounded-full border border-slate-200 bg-blush-linen/30 px-4 py-2.5 text-xs font-semibold text-slate-700 placeholder-slate-400 focus:border-dusk-plum focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="rounded-full bg-dusk-plum hover:bg-brand-600 text-white p-2.5 shadow-md shadow-brand-500/10 transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:shadow-none cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>

        </div>
      ) : (
        /* SECURE ARCHIVED EMPTY STATE */
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-blush-linen/10">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-trust shadow-inner border border-amber-100/50">
            <ShieldAlert className="h-7 w-7 animate-pulse" />
          </div>
          <h4 className="font-extrabold text-slate-800 text-sm uppercase tracking-wide">Secure Commuter Chat Standby</h4>
          <p className="text-xs text-slate-400 max-w-sm mt-2 font-semibold leading-relaxed">
            Coordination chats are only active while you have a matched companion on your journey.
          </p>
          <div className="mt-5 rounded-2xl bg-slate-900 border border-slate-800 text-white p-4 text-[11px] font-semibold leading-relaxed max-w-xs shadow-md">
            🛡️ Privacy Policy: All past travel chats are immediately cleared from the commuter app interface and archived securely for administrative records.
          </div>
        </div>
      )}

    </div>
  );
}
