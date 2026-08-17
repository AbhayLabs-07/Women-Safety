import React, { useState, useEffect, useRef } from 'react';
import { useSafety } from '../context/SafetyContext';
import { 
  ShieldAlert, 
  AlertTriangle, 
  ShieldCheck, 
  MapPin, 
  Clock, 
  Users, 
  RefreshCw, 
  MessageSquare, 
  Check, 
  Save 
} from 'lucide-react';
import { motion } from 'framer-motion';

export default function SOS() {
  const { 
    sosActivated, 
    triggerSOS, 
    emergencyContacts, 
    sosMessage, 
    saveSosMessage 
  } = useSafety();

  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const timerRef = useRef(null);

  // Custom Message Form State
  const [customMsg, setCustomMsg] = useState(sosMessage || "");
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (sosMessage) {
      setCustomMsg(sosMessage);
    }
  }, [sosMessage]);

  useEffect(() => {
    if (isHolding) {
      const startTime = Date.now();
      const holdDuration = 1500; // 1.5s required

      timerRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min((elapsed / holdDuration) * 100, 100);
        setHoldProgress(progress);

        if (progress >= 100) {
          triggerSOS(true);
          setIsHolding(false);
          setHoldProgress(0);
          clearInterval(timerRef.current);
        }
      }, 50);
    } else {
      setHoldProgress(0);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isHolding, triggerSOS]);

  const handleStartHold = (e) => {
    e.preventDefault();
    if (sosActivated) return;
    setIsHolding(true);
  };

  const handleEndHold = () => {
    setIsHolding(false);
  };

  const handleSaveMessage = (e) => {
    e.preventDefault();
    saveSosMessage(customMsg);
    setSavedToast(true);
    setTimeout(() => {
      setSavedToast(false);
    }, 3000);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 pt-2 pb-8">
      
      {/* Header Info */}
      <div className="text-center space-y-1">
        <span className="text-[10px] font-mono font-bold text-sunset-coral uppercase tracking-widest block">EMERGENCY PROTOCOL</span>
        <h1 className="text-2xl sm:text-3xl font-serif font-extrabold text-dusk-plum tracking-tight">Emergency Assistance & SOS</h1>
        <p className="text-xs text-slate-500 max-w-md mx-auto font-medium">
          Trigger emergency protocols or manage the automated message dispatched to your trusted contacts.
        </p>
      </div>

      {sosActivated ? (
        /* SOS ACTIVE LAYOUT WITH CANCEL ALERT OPTION */
        <div className="rounded-[28px] border-2 border-red-200 bg-red-50/40 p-6 sm:p-8 text-center space-y-6 shadow-xl animate-pulse-ring">
          
          <div className="relative flex h-24 w-24 items-center justify-center mx-auto">
            {/* Concentric glowing pulse wave rings */}
            {[1, 2, 3].map((ring) => (
              <motion.span
                key={ring}
                initial={{ scale: 0.8, opacity: 0.6 }}
                animate={{ scale: 2.2, opacity: 0 }}
                transition={{
                  duration: 2.5,
                  repeat: Infinity,
                  delay: ring * 0.8,
                  ease: "easeOut"
                }}
                className="absolute h-16 w-16 rounded-full bg-ember-red/35"
              />
            ))}
            
            <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full bg-ember-red text-white shadow-lg shadow-red-500/30">
              <ShieldAlert className="h-8 w-8 animate-bounce" />
            </div>
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1 text-xs font-extrabold text-ember-red border border-red-200 uppercase tracking-wider">
              <AlertTriangle className="h-3.5 w-3.5" /> Emergency Protocol Active
            </span>
            <h2 className="text-xl font-extrabold text-slate-800 mt-2">SOS Broadcast Triggered</h2>
            <p className="text-xs text-slate-600 font-semibold mt-1">
              Your live coordinates and custom emergency message have been shared.
            </p>
          </div>

          {/* Cancel SOS Button Prominent Position */}
          <div className="pt-2">
            <button
              onClick={() => triggerSOS(false)}
              className="w-full max-w-md mx-auto rounded-full bg-ember-red hover:bg-red-600 text-white py-3.5 text-xs font-extrabold shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer animate-bounce"
            >
              <ShieldCheck className="h-5 w-5" />
              <span>Cancel Alert — I Am Safe</span>
            </button>
          </div>

          {/* Active Broadcast Details */}
          <div className="rounded-2xl border border-red-100 bg-white p-5 text-left space-y-4 shadow-sm max-w-md mx-auto">
            <div className="border-b border-slate-100 pb-3">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Dispatched SOS Message</p>
              <div className="mt-1 bg-red-50/70 border border-red-100 rounded-xl p-3 text-xs font-medium text-slate-700 leading-relaxed italic">
                "{sosMessage}"
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex gap-2.5 items-start">
                <MapPin className="h-4 w-4 text-ember-red shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-700">Location Shared</p>
                  <p className="text-[10px] text-slate-500 font-mono">TCET Campus (19.2085° N, 72.8631° E)</p>
                </div>
              </div>
              
              <div className="flex gap-2.5 items-start">
                <Clock className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-700">Triggered At</p>
                  <p className="text-[10px] text-slate-500 font-mono">
                    {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 items-start border-t border-slate-100 pt-3">
              <Users className="h-4 w-4 text-dusk-plum shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-slate-700">Alerted Contacts ({emergencyContacts.length})</p>
                <p className="text-[11px] text-slate-600 font-medium">
                  {emergencyContacts.map(c => `${c.name} (${c.phone})`).join(', ')}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 text-white p-4 text-xs font-semibold leading-relaxed max-w-md mx-auto shadow-md">
            ⚠️ Simulated Alert: This is a prototype interface. Click "Cancel Alert" above to resolve the simulation.
          </div>

        </div>
      ) : (
        /* STANDBY HOLD-TO-ACTIVATE LAYOUT */
        <div className="rounded-[28px] border border-violet-100 bg-white p-6 sm:p-8 text-center space-y-6 shadow-warm-card">
          <div className="text-slate-500 max-w-sm mx-auto">
            <span className="text-[10px] font-bold text-sunset-coral uppercase tracking-widest block mb-1">IMMEDIATE HELP</span>
            <h3 className="text-base font-extrabold text-slate-800">Hold to Trigger SOS</h3>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Press and hold the button for 1.5 seconds to dispatch emergency alerts.
            </p>
          </div>

          {/* Press and Hold Button */}
          <div className="flex justify-center select-none py-2">
            <button
              onMouseDown={handleStartHold}
              onMouseUp={handleEndHold}
              onMouseLeave={handleEndHold}
              onTouchStart={handleStartHold}
              onTouchEnd={handleEndHold}
              className="relative flex h-36 w-36 items-center justify-center rounded-full bg-slate-50 border-4 border-slate-100 shadow-inner group overflow-hidden focus:outline-none cursor-pointer"
            >
              {/* Radial fill progress indicator */}
              <div 
                className="absolute inset-0 bg-red-500/10 transition-all duration-75"
                style={{ clipPath: `ellipse(${holdProgress}% ${holdProgress}% at 50% 50%)` }}
              />

              {/* Circular Progress Ring */}
              <svg className="absolute inset-0 h-full w-full -rotate-90">
                <circle
                  cx="72"
                  cy="72"
                  r="64"
                  stroke={holdProgress > 0 ? '#E1483E' : '#e2e8f0'}
                  strokeWidth="6"
                  fill="transparent"
                  strokeDasharray={402}
                  strokeDashoffset={402 - (402 * holdProgress) / 100}
                  className="transition-all duration-75"
                />
              </svg>

              <div className={`z-10 flex h-24 w-24 flex-col items-center justify-center rounded-full shadow-md text-white transition-transform ${
                isHolding ? 'scale-90 bg-red-750' : 'bg-ember-red hover:bg-red-600'
              }`}>
                <AlertTriangle className={`h-8 w-8 ${isHolding ? 'animate-bounce' : ''}`} />
                <span className="text-[10px] font-bold uppercase tracking-wider mt-1.5">
                  {isHolding ? 'Holding...' : 'Hold SOS'}
                </span>
              </div>
            </button>
          </div>

          <div className="space-y-1">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Hold Progress</p>
            <p className="text-xs font-bold text-slate-700 font-mono">{Math.round(holdProgress)}%</p>
          </div>

          <div className="rounded-2xl bg-amber-50/50 border border-amber-100 p-4 text-left max-w-sm mx-auto">
            <h4 className="text-xs font-bold text-amber-800 mb-1 flex items-center gap-1">
              <RefreshCw className="h-3.5 w-3.5" />
              Safety Auto-Cancels
            </h4>
            <p className="text-[10px] text-amber-600 font-semibold leading-relaxed">
              If released before completion, progress resets automatically to prevent false triggers.
            </p>
          </div>
        </div>
      )}

      {/* FEATURE 2: SOS EMERGENCY MESSAGE CONFIGURATION */}
      <div className="rounded-[28px] border border-violet-100/80 bg-white p-6 sm:p-7 shadow-warm-card space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4.5 w-4.5 text-dusk-plum" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-800">SOS Emergency Message</h3>
              <p className="text-[11px] text-slate-400 font-medium">
                Configure the automated text sent to contacts during an emergency
              </p>
            </div>
          </div>
          {savedToast && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-meadow-green border border-emerald-100 animate-fadeIn">
              <Check className="h-3 w-3" /> Message Saved!
            </span>
          )}
        </div>

        <form onSubmit={handleSaveMessage} className="space-y-4">
          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5">
              Custom SOS Alert Text
            </label>
            <textarea
              rows={3}
              value={customMsg}
              onChange={(e) => setCustomMsg(e.target.value)}
              placeholder="Enter custom SOS message..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-700 font-semibold focus:border-dusk-plum focus:bg-white focus:outline-none transition-all"
              required
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[10px] text-slate-400 font-semibold">
              Tip: Include clear instructions or medical alerts if necessary.
            </p>
            <button
              type="submit"
              className="rounded-full bg-dusk-plum hover:bg-brand-600 text-white px-5 py-2.5 text-xs font-bold shadow-sm hover:shadow transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="h-4 w-4 text-sunset-coral" />
              <span>Save Emergency Message</span>
            </button>
          </div>
        </form>

        {/* Message Preview */}
        <div className="rounded-2xl bg-violet-50/50 border border-violet-100 p-4 space-y-1.5">
          <p className="text-[9px] font-bold text-dusk-plum uppercase tracking-widest">Active Dispatch Message Preview</p>
          <p className="text-xs font-medium text-slate-700 leading-relaxed italic">
            "{sosMessage}"
          </p>
        </div>
      </div>

    </div>
  );
}
