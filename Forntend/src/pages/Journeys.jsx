import React from 'react';
import { useSafety } from '../context/SafetyContext';
import { Compass, Calendar, User, MapPin, CheckCircle, ArrowRight } from 'lucide-react';

export default function Journeys() {
  const { journeys } = useSafety();

  return (
    <div className="space-y-3">
      
      {/* Header */}
      <div className="space-y-1">
        <span className="text-[10px] font-mono font-bold text-sunset-coral uppercase tracking-widest block">TRAVEL LOGS</span>
        <h1 className="text-2xl font-serif font-extrabold text-dusk-plum tracking-tight">My Journeys</h1>
        <p className="text-xs text-slate-500 font-medium">
          History of matched trips, travel legs, and safety records.
        </p>
      </div>

      {/* Journeys List */}
      <div className="space-y-4">
        {journeys.length > 0 ? (
          journeys.map((j) => (
            <div 
              key={j.id}
              className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-warm-card"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                
                {/* Route Details */}
                <div className="flex-1 space-y-2">
                  
                  {/* Status & Date */}
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-meadow-green border border-emerald-100 uppercase">
                      <CheckCircle className="h-3 w-3" />
                      {j.status}
                    </span>
                    <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 font-mono">
                      <Calendar className="h-3.5 w-3.5" />
                      {j.date}
                    </span>
                  </div>

                  {/* Locations */}
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                    <span className="text-slate-500 font-semibold">{j.from}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    <span className="text-dusk-plum">{j.to}</span>
                  </div>

                  {/* Mode & Time */}
                  <p className="text-[11px] text-slate-500 font-semibold">
                    Travel Mode: <span className="font-bold text-slate-600">{j.travelMode}</span> • Departure: <span className="font-bold text-slate-600">{j.departureTime}</span>
                  </p>
                </div>

                {/* Companion info & actions */}
                <div className="flex items-center gap-3 border-t sm:border-t-0 pt-3 sm:pt-0 sm:pl-4 sm:border-l border-slate-100/70">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blush-linen text-dusk-plum border border-violet-100/50">
                      <User className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest leading-none">Companion</p>
                      <p className="text-xs font-bold text-slate-700 mt-1">{j.companion}</p>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center rounded-[24px] border border-violet-100 bg-white p-12 text-center shadow-sm">
            <Compass className="h-10 w-10 text-slate-300 mb-2 animate-bounce" />
            <h4 className="font-bold text-slate-700 text-sm">No Journey History</h4>
            <p className="text-xs text-slate-400 max-w-sm mt-1 font-semibold leading-relaxed">
              Your completed journeys will be displayed here as safety records.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
