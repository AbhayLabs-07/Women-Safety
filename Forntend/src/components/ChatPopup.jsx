import React, { useState, useEffect, useRef } from 'react';
import { useSafety } from '../context/SafetyContext';
import { MessageSquare, Send, ShieldCheck, MapPin, X, Minimize2, Maximize2 } from 'lucide-react';

/**
 * ChatPopup — Floating chat window with 3 states:
 *   - "icon"      → FAB icon bubble (bottom-right)
 *   - "minimized" → Compact header bar (bottom-right)
 *   - "maximized" → Full chat panel (bottom-right)
 */
export default function ChatPopup() {
  const { matchedCompanion, chatHistory, sendChatMessage, companions } = useSafety();

  const [chatState, setChatState] = useState("icon"); // "icon" | "minimized" | "maximized"
  const [inputText, setInputText] = useState("");
  const [isCompanionTyping, setIsCompanionTyping] = useState(false);
  const messagesEndRef = useRef(null);

  const activeCompanionName = matchedCompanion ? matchedCompanion.name : "";

  useEffect(() => {
    if (chatState === "maximized") {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory, activeCompanionName, isCompanionTyping, chatState]);

  // Auto-open to maximized when companion is first matched
  useEffect(() => {
    if (matchedCompanion) {
      setChatState("maximized");
    }
  }, [matchedCompanion]);

  if (!matchedCompanion || !activeCompanionName) return null;

  const getCompanionDetails = (name) => {
    return companions.find(c => c.name === name) || {
      name,
      avatar: `https://i.pravatar.cc/300?img=32`,
      status: "Online",
      institution: "TCET",
      routeMatch: 85,
      from: "TCET College",
      to: "Station"
    };
  };

  const activeComp = getCompanionDetails(activeCompanionName);
  const messages = chatHistory[activeCompanionName] || [];

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputText.trim() || !activeCompanionName) return;

    sendChatMessage(activeCompanionName, inputText);
    setInputText("");

    setTimeout(() => {
      setIsCompanionTyping(true);
    }, 350);
    setTimeout(() => {
      setIsCompanionTyping(false);
    }, 1200);
  };

  // ─── STATE: ICON (FAB Bubble) ──────────────────────────
  if (chatState === "icon") {
    return (
      <button
        onClick={() => setChatState("maximized")}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-dusk-plum text-white shadow-xl shadow-brand-500/30 hover:bg-brand-600 transition-all cursor-pointer animate-bounce hover:animate-none group"
        title="Open Chat"
      >
        <MessageSquare className="h-6 w-6" />
        {/* Unread dot */}
        <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-sunset-coral border-2 border-white" />
        {/* Tooltip */}
        <span className="absolute right-16 whitespace-nowrap bg-slate-900 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow-lg pointer-events-none">
          Chat with {activeCompanionName.split(' ')[0]}
        </span>
      </button>
    );
  }

  // ─── STATE: MINIMIZED (Compact Bar) ────────────────────
  if (chatState === "minimized") {
    return (
      <div className="fixed bottom-6 right-6 z-50 w-72 rounded-2xl border border-violet-100 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-dusk-plum text-white">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={activeComp.avatar}
              alt={activeCompanionName}
              className="h-7 w-7 rounded-lg object-cover border border-white/20"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold truncate">{activeCompanionName}</p>
              <p className="text-[9px] opacity-70 font-semibold">Active Chat</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setChatState("maximized")}
              className="p-1 rounded hover:bg-white/20 transition-colors cursor-pointer"
              title="Maximize"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setChatState("icon")}
              className="p-1 rounded hover:bg-white/20 transition-colors cursor-pointer"
              title="Collapse to icon"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── STATE: MAXIMIZED (Full Chat Panel) ────────────────
  return (
    <div className="fixed bottom-6 right-6 z-50 w-[360px] h-[480px] rounded-[20px] border border-violet-100 bg-white shadow-2xl flex flex-col overflow-hidden">

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-dusk-plum text-white flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative shrink-0">
            <img
              src={activeComp.avatar}
              alt={activeCompanionName}
              className="h-8 w-8 rounded-xl object-cover border border-white/20 shadow-sm"
            />
            <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-dusk-plum ${
              activeComp.status === "Online" ? 'bg-meadow-green' : 'bg-slate-400'
            }`} />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-extrabold flex items-center gap-1 truncate">
              {activeCompanionName}
              <ShieldCheck className="h-3 w-3 text-meadow-green shrink-0" />
            </h4>
            <p className="text-[9px] opacity-70 font-semibold flex items-center gap-1">
              <MapPin className="h-2.5 w-2.5" />
              {activeComp.from} ➔ {activeComp.to}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setChatState("minimized")}
            className="p-1.5 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
            title="Minimize"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setChatState("icon")}
            className="p-1.5 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
            title="Collapse to icon"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Messages Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar bg-blush-linen/15">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <MessageSquare className="h-8 w-8 text-slate-300 mb-2" />
            <p className="text-xs font-bold text-slate-500">Start a conversation</p>
            <p className="text-[10px] text-slate-400 font-medium mt-0.5">
              Coordinate your commute with {activeCompanionName.split(' ')[0]}
            </p>
          </div>
        )}

        {messages.map((msg, index) => {
          const isUser = msg.sender === "Priya Sharma";
          return (
            <div
              key={index}
              className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && (
                <img
                  src={activeComp.avatar}
                  alt={activeCompanionName}
                  className="h-6 w-6 rounded-lg bg-slate-100 object-cover mb-1 border border-slate-100 shadow-sm shrink-0"
                />
              )}
              <div className="max-w-[75%] space-y-0.5">
                <div
                  className={`rounded-2xl px-3.5 py-2 text-xs font-semibold leading-relaxed ${
                    isUser
                      ? 'bg-dusk-plum text-white rounded-br-none shadow-sm'
                      : 'bg-white text-slate-700 border border-violet-50/50 rounded-bl-none shadow-sm'
                  }`}
                >
                  {msg.text}
                </div>
                <p className={`text-[8px] font-bold text-slate-400 font-mono px-1 ${
                  isUser ? 'text-right' : 'text-left'
                }`}>
                  {msg.time}
                </p>
              </div>
            </div>
          );
        })}

        {/* Typing indicator */}
        {isCompanionTyping && (
          <div className="flex items-end gap-2 justify-start">
            <img
              src={activeComp.avatar}
              alt={activeCompanionName}
              className="h-6 w-6 rounded-lg bg-slate-100 object-cover mb-1 border border-slate-100 shadow-sm"
            />
            <div className="bg-white border border-violet-50/50 rounded-2xl rounded-bl-none px-3.5 py-2.5 shadow-sm flex items-center gap-1">
              <span className="h-1.5 w-1.5 bg-dusk-plum/60 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="h-1.5 w-1.5 bg-dusk-plum/60 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="h-1.5 w-1.5 bg-dusk-plum/60 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Box */}
      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 px-3 py-2.5 border-t border-violet-50 bg-white flex-shrink-0"
      >
        <input
          type="text"
          placeholder={`Message ${activeCompanionName.split(' ')[0]}...`}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          className="flex-1 rounded-full border border-slate-200 bg-blush-linen/30 px-3.5 py-2 text-xs font-semibold text-slate-700 placeholder-slate-400 focus:border-dusk-plum focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={!inputText.trim()}
          className="rounded-full bg-dusk-plum hover:bg-brand-600 text-white p-2 shadow-md transition-colors disabled:bg-slate-100 disabled:text-slate-400 disabled:shadow-none cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}
