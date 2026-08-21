import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSafety } from '../context/SafetyContext';
import { 
  Search, 
  MapPin, 
  Clock, 
  Train, 
  ShieldCheck, 
  Star, 
  Filter, 
  Plus, 
  Trash2, 
  UserCheck, 
  Lock, 
  MessageSquare, 
  Sparkles,
  ArrowRight,
  ShieldAlert
} from 'lucide-react';

const convertTo24Hour = (h, m, ampm) => {
  let hr = parseInt(h);
  if (ampm === 'PM' && hr < 12) hr += 12;
  if (ampm === 'AM' && hr === 12) hr = 0;
  return `${String(hr).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const parse24Hour = (time24) => {
  if (!time24) return { hr: '12', min: '00', ampm: 'PM' };
  const [hStr, mStr] = time24.split(':');
  let h = parseInt(hStr);
  const min = mStr || '00';
  let ampm = 'AM';
  if (h >= 12) {
    ampm = 'PM';
    if (h > 12) h -= 12;
  }
  if (h === 0) h = 12;
  return { hr: String(h).padStart(2, '0'), min: min.padStart(2, '0'), ampm };
};
import { motion } from 'framer-motion';
import Modal from '../components/Modal';

export default function CompanionMode() {
  const { 
    companions, 
    requestCompanion, 
    matchedCompanion, 
    publishJourneyAndFindMatches,
    incomingRequests,
    acceptRequest,
    rejectRequest,
    outgoingRequests
  } = useSafety();
  const navigate = useNavigate();
  
  // Multi-Stage Route State
  const [stages, setStages] = useState([
    { id: 1, from: "", to: "", travelMode: "Local Train" }
  ]);
  const [time, setTime] = useState("12:00");
  
  // Results & Filters state
  const [activeFilter, setActiveFilter] = useState("Highest Match");
  const [searched, setSearched] = useState(false);
  const [requestSentId, setRequestSentId] = useState(null);
  
  // Profile Modal state
  const [selectedCompanion, setSelectedCompanion] = useState(null);

  // Dynamic Stage Operations
  const handleAddStage = () => {
    const lastStage = stages[stages.length - 1];
    setStages([
      ...stages,
      {
        id: Date.now(),
        from: lastStage ? lastStage.to : "",
        to: "",
        travelMode: "Local Train"
      }
    ]);
  };

  const handleRemoveStage = (id) => {
    if (stages.length === 1) return;
    setStages(stages.filter(s => s.id !== id));
  };

  const handleStageChange = (id, field, value) => {
    setStages(stages.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (publishJourneyAndFindMatches) {
      await publishJourneyAndFindMatches(stages, null, time);
    }
    setSearched(true);
  };

  // Matching algorithm: cross-reference user's stages with companion route data
  const getFilteredCompanions = () => {
    let list = companions
      .filter(comp => comp.status === "Online")
      .map((comp, idx) => {
      // Find matching stage indexes based on destination overlaps
      const matchedIndices = [];
      stages.forEach((stage, sIdx) => {
        const stageTo = stage.to.toLowerCase().trim();
        const stageFrom = stage.from.toLowerCase().trim();
        const compTo = comp.to.toLowerCase().trim();
        const compFrom = comp.from.toLowerCase().trim();
        
        if (
          stageTo.includes(compTo) || 
          compTo.includes(stageTo) || 
          stageFrom.includes(compFrom) || 
          compFrom.includes(stageFrom)
        ) {
          matchedIndices.push(sIdx + 1);
        }
      });

      const matchedStages = matchedIndices.length > 0 ? matchedIndices : [1];
      
      // Assign anonymous identifier alias for privacy until accepted
      const anonAlias = `Anonymous Companion #${idx + 1}`;
      
      return {
        ...comp,
        anonAlias,
        matchedStages
      };
    });

    if (activeFilter === "Highest Match") {
      list.sort((a, b) => b.routeMatch - a.routeMatch);
    } else if (activeFilter === "Rating") {
      list.sort((a, b) => b.rating - a.rating);
    } else if (activeFilter === "Departure Time") {
      list.sort((a, b) => (b.status === "Online" ? 1 : 0) - (a.status === "Online" ? 1 : 0));
    }
    
    return list;
  };

  const handleRequest = (companion) => {
    requestCompanion(companion, stages);
    setRequestSentId(companion.id);
    setTimeout(() => {
      setRequestSentId(null);
    }, 3000);
  };

  const filtered = getFilteredCompanions();

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-10">
      
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800 tracking-tight">Find Your Companion</h1>
          <p className="text-xs text-slate-500 font-medium">
            Match with verified female travellers heading on similar commute routes.
          </p>
        </div>
        {searched && (
          <button 
            onClick={() => setSearched(false)}
            className="text-xs font-bold text-dusk-plum hover:text-sunset-coral bg-white border border-violet-100 rounded-full px-4 py-1.5 shadow-xs transition-all cursor-pointer"
          >
            ← Modify Route Details
          </button>
        )}
      </div>

      {/* STATE 1: BEFORE SEARCH - FULL SCREEN FITTING ROUTE SELECTION LAYOUT */}
      {!searched ? (
        <div className="w-full mt-1">
          <div className="rounded-[28px] border border-violet-100/80 bg-white p-6 sm:p-8 shadow-warm-card space-y-6 w-full">
            
            <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-4 gap-3">
              <div>
                <span className="text-[10px] font-bold text-sunset-coral uppercase tracking-widest block">Step 1 of 2</span>
                <h3 className="text-lg font-bold text-slate-800">Enter Your Route Details</h3>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-brand-50 px-3.5 py-1 text-xs font-bold text-dusk-plum font-mono border border-violet-100">
                  {stages.length} Travel Leg{stages.length > 1 ? 's' : ''} Configured
                </span>
              </div>
            </div>

            <form onSubmit={handleSearch} className="space-y-6">
              
              {/* Dynamic Stages List - Spans Full Width */}
              <div className="space-y-4">
                {stages.map((stage, idx) => (
                  <div key={stage.id} className="relative bg-slate-50/70 border border-slate-200/80 p-5 rounded-2xl space-y-4">
                    
                    {/* Stage Header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-dusk-plum text-white text-xs font-extrabold">
                          {idx + 1}
                        </span>
                        <span className="text-xs font-extrabold text-dusk-plum uppercase tracking-wider font-mono">
                          Leg {idx + 1}
                        </span>
                      </div>
                      {stages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveStage(stage.id)}
                          className="text-slate-400 hover:text-ember-red transition-colors p-1.5 rounded-lg hover:bg-red-50 flex items-center gap-1 text-xs font-semibold cursor-pointer"
                          title="Remove stage"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>Remove Leg</span>
                        </button>
                      )}
                    </div>

                    {/* Stage Inputs in Responsive 3-Column Grid for Full Screen Fit */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                          Starting From
                        </label>
                        <div className="relative">
                          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                          <input
                            type="text"
                            value={stage.from}
                            onChange={(e) => handleStageChange(stage.id, "from", e.target.value)}
                            placeholder="e.g. TCET Campus"
                            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-xs text-slate-700 font-semibold focus:border-dusk-plum focus:ring-1 focus:ring-dusk-plum focus:outline-none"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                          Destination
                        </label>
                        <div className="relative">
                          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-sunset-coral" />
                          <input
                            type="text"
                            value={stage.to}
                            onChange={(e) => handleStageChange(stage.id, "to", e.target.value)}
                            placeholder="e.g. Kandivali Station"
                            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-xs text-slate-700 font-semibold focus:border-dusk-plum focus:ring-1 focus:ring-dusk-plum focus:outline-none"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                          Transport Mode
                        </label>
                        <div className="relative">
                          <Train className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                          <select
                            value={stage.travelMode}
                            onChange={(e) => handleStageChange(stage.id, "travelMode", e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-xs text-slate-700 font-semibold focus:border-dusk-plum focus:outline-none appearance-none cursor-pointer"
                          >
                            <option value="Local Train">Local Train</option>
                            <option value="Metro">Metro</option>
                            <option value="Auto Rickshaw">Auto Rickshaw</option>
                            <option value="Bus">Bus</option>
                            <option value="Walking">Walking</option>
                          </select>
                        </div>
                      </div>
                    </div>

                  </div>
                ))}
              </div>

              {/* Add Stage Helper */}
              <button
                type="button"
                onClick={handleAddStage}
                className="w-full rounded-2xl border-2 border-dashed border-violet-200 hover:border-dusk-plum bg-brand-50/50 py-3 text-xs font-bold text-dusk-plum hover:bg-brand-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Additional Leg To Route</span>
              </button>

              {/* Spacing & Submit Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-slate-100 pt-5 items-end">
                <div>
                  <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                    Departure Time
                  </label>
                        <div className="flex gap-2 items-center">
                          <select
                            value={parse24Hour(time).hr}
                            onChange={(e) => {
                              const { min, ampm } = parse24Hour(time);
                              setTime(convertTo24Hour(e.target.value, min, ampm));
                            }}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 font-semibold focus:border-dusk-plum focus:bg-white focus:outline-none appearance-none cursor-pointer"
                          >
                            {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(h => (
                              <option key={h} value={h}>{h}</option>
                            ))}
                          </select>
                          <span className="text-slate-400 font-bold text-xs">:</span>
                          <select
                            value={parse24Hour(time).min}
                            onChange={(e) => {
                              const { hr, ampm } = parse24Hour(time);
                              setTime(convertTo24Hour(hr, e.target.value, ampm));
                            }}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 font-semibold focus:border-dusk-plum focus:bg-white focus:outline-none appearance-none cursor-pointer"
                          >
                            {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map(m => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                          <select
                            value={parse24Hour(time).ampm}
                            onChange={(e) => {
                              const { hr, min } = parse24Hour(time);
                              setTime(convertTo24Hour(hr, min, e.target.value));
                            }}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 font-semibold focus:border-dusk-plum focus:bg-white focus:outline-none appearance-none cursor-pointer"
                          >
                            <option value="AM">AM</option>
                            <option value="PM">PM</option>
                          </select>
                        </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-dusk-plum hover:bg-brand-600 text-white py-2.5 text-xs font-extrabold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Search className="h-4 w-4 text-sunset-coral" />
                  <span>Search Companion Matches</span>
                </button>
              </div>

            </form>
          </div>
        </div>
      ) : (

        /* STATE 2: AFTER SEARCH - MATCHES LAYOUT WITH PRIVACY PROTECTION */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          
          {/* Left Column: Compact Route Summary */}
          <div className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-sm space-y-4 h-fit">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">Active Route Search</h3>
              <span className="text-[10px] font-bold text-meadow-green bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                Searching
              </span>
            </div>

            <div className="space-y-3">
              {stages.map((stage, idx) => (
                <div key={stage.id} className="text-xs bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-1">
                  <div className="flex justify-between items-center text-[10px] font-bold text-dusk-plum font-mono">
                    <span>Leg {idx + 1}</span>
                    <span className="text-slate-400">{stage.travelMode}</span>
                  </div>
                  <p className="font-bold text-slate-700 truncate">
                    {stage.from || 'Start'} ➔ {stage.to || 'Destination'}
                  </p>
                </div>
              ))}

              <div className="pt-2 border-t border-slate-100 text-[11px] font-semibold text-slate-500 flex justify-between">
                <span>Date: Today</span>
                <span>Time: {time || 'Now'}</span>
              </div>

              <button
                onClick={() => setSearched(false)}
                className="w-full mt-2 rounded-xl border border-dashed border-violet-200 hover:border-dusk-plum bg-white py-2 text-xs font-bold text-dusk-plum transition-colors"
              >
                Change Route
              </button>
            </div>
          </div>

          {/* Right Column: Companion Matches List */}
          <div className="lg:col-span-2 space-y-4">
            
            {/* Incoming Connection Requests Section */}
            {incomingRequests && incomingRequests.filter(r => r.status === "pending").length > 0 && (
              <div className="space-y-3 bg-violet-50/50 p-4 rounded-3xl border border-violet-100">
                <h3 className="text-xs font-extrabold text-dusk-plum uppercase tracking-wider flex items-center gap-1.5 px-1">
                  <ShieldAlert className="h-4 w-4 text-sunset-coral" />
                  <span>Incoming Travel Requests</span>
                </h3>
                <div className="space-y-2.5">
                  {incomingRequests.filter(r => r.status === "pending").map((req) => (
                    <div key={req.id} className="bg-white border border-violet-100/85 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                      <div>
                        <p className="text-xs font-extrabold text-slate-700">
                          {req.sender_name} <span className="font-semibold text-slate-400">({req.sender_id})</span>
                        </p>
                        <p className="text-[10px] text-slate-400 font-medium">Wants to connect as a travel companion</p>
                        {req.sender_source && req.sender_destination && (
                          <p className="text-[10px] text-dusk-plum font-semibold mt-1">
                            Route: {req.sender_source} ➔ {req.sender_destination} {req.sender_departure_time ? `(Departs: ${req.sender_departure_time})` : ''}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => acceptRequest(req.id)}
                          className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 text-xs font-bold shadow-sm transition-all cursor-pointer"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => rejectRequest(req.id)}
                          className="rounded-full border border-slate-200 hover:bg-slate-50 px-4 py-1.5 text-xs font-bold text-slate-600 transition-all cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* Filters Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-violet-100/70 bg-white px-4 py-3 shadow-xs">
              <div className="flex items-center gap-2">
                <Filter className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Sort:</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {["Highest Match", "Rating", "Departure Time"].map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setActiveFilter(filter)}
                    className={`rounded-full px-3.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                      activeFilter === filter
                        ? "bg-dusk-plum text-white shadow-xs"
                        : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>

            {/* Results Cards List */}
            <div className="space-y-3.5">
              {filtered.length > 0 ? (
                filtered.map((comp) => {
                  const isAccepted = matchedCompanion?.id === comp.id;
                  const showRequestToast = requestSentId === comp.id;

                  return (
                    <div 
                      key={comp.id}
                      className={`flex flex-col sm:flex-row items-start sm:items-center justify-between rounded-[24px] border p-5 shadow-sm transition-all duration-200 gap-4 ${
                        isAccepted 
                          ? 'bg-emerald-50/40 border-emerald-200/80 shadow-md' 
                          : 'bg-white border-violet-100/70 hover:shadow-md'
                      }`}
                    >
                      {/* Companion Info Block */}
                      <div className="flex items-center gap-4 min-w-0">
                        {/* Profile Picture: Anonymous Silhouette BEFORE acceptance, Real Photo AFTER acceptance */}
                        {isAccepted ? (
                          <div className="relative shrink-0">
                            <img 
                              src={comp.avatar} 
                              alt={comp.name} 
                              className="h-14 w-14 rounded-2xl bg-brand-50 object-cover border-2 border-emerald-300 shadow-sm"
                            />
                            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-meadow-green text-white shadow-xs">
                              <ShieldCheck className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-100 to-brand-50 text-dusk-plum border border-violet-200/60 shadow-xs relative">
                            <UserCheck className="h-7 w-7 text-dusk-plum opacity-80" />
                            <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-700 text-white text-[9px]">
                              <Lock className="h-2.5 w-2.5" />
                            </span>
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Display real name if accepted, otherwise anonymous alias */}
                            <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wide truncate">
                              {isAccepted ? comp.name : comp.anonAlias}
                            </h4>
                                                     {isAccepted ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-extrabold text-emerald-800 border border-emerald-200">
                                Connected!
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-700 border border-amber-200/60">
                                Identity & Route Protected
                              </span>
                            )}
                          </div>
 
                          {/* Details: Anonymized until accepted */}
                          <div className="flex flex-wrap gap-x-3 gap-y-1 items-center mt-1 text-[10px] font-bold text-slate-400 font-mono">
                            {isAccepted ? (
                              <span>{comp.institution} · ID: {comp.institutionId}</span>
                            ) : (
                              <span className="text-slate-400">Verified Network · ID: Hidden (Send Travel Request to view)</span>
                            )}
                            <span className="flex items-center gap-0.5 text-amber-trust">
                              <Star className="h-3 w-3 fill-amber-trust text-amber-trust" />
                              {comp.rating}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.2 bg-emerald-50 text-meadow-green text-[9px]">
                              {comp.status}
                            </span>
                          </div>

                          <p className="text-[11px] text-slate-600 font-medium mt-1">
                            Match Leg: <span className="font-bold text-slate-700">{comp.from} ➔ {comp.to}</span>
                          </p>
                        </div>
                      </div>

                      {/* Right Actions & Match Percentage */}
                      <div className="flex flex-col sm:items-end gap-2 w-full sm:w-auto border-t sm:border-t-0 pt-3 sm:pt-0">
                        <div className="text-left sm:text-right">
                          <p className="text-xs font-extrabold text-sunset-coral font-mono">{comp.routeMatch}% Match</p>
                          <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider">Departs: {comp.departureTime}</p>
                        </div>

                        <div className="flex flex-wrap gap-2 w-full sm:w-auto mt-1">
                          {isAccepted ? (
                            /* BUTTON UPON ACCEPTANCE: REDIRECTS DIRECTLY TO CHATBOX TAB */
                            <button
                              onClick={() => navigate('/chat')}
                              className="w-full sm:w-auto rounded-full bg-dusk-plum hover:bg-brand-600 text-white px-5 py-2.5 text-xs font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer animate-pulse"
                            >
                              <MessageSquare className="h-4 w-4 text-sunset-coral" />
                              <span>Chat with Companion</span>
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => setSelectedCompanion(comp)}
                                className="flex-1 sm:flex-none rounded-full border border-slate-200 hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-600 transition-colors cursor-pointer"
                              >
                                View Details
                              </button>
                              {outgoingRequests.some(r => r.receiver_id === comp.id && r.status === "pending") ? (
                                <span className="rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-4 py-2 text-xs font-extrabold flex items-center justify-center">
                                  Request Pending
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleRequest(comp)}
                                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 rounded-full bg-dusk-plum hover:bg-brand-600 text-white px-4 py-2 text-xs font-bold shadow-sm transition-all cursor-pointer"
                                >
                                  {showRequestToast ? <span>Sending...</span> : <span>Send Travel Request</span>}
                                </button>
                              )}
                            </>
                          )}
                        </div>

                      </div>

                    </div>
                  );
                })
              ) : (
                <div className="flex flex-col items-center justify-center rounded-[24px] border border-violet-100 bg-white p-12 text-center shadow-sm">
                  <Search className="h-10 w-10 text-slate-300 mb-2 animate-bounce" />
                  <h4 className="font-bold text-slate-700 text-sm">No Active Companions Available</h4>
                  <p className="text-xs text-slate-400 max-w-sm mt-1 font-semibold leading-relaxed">
                    There are currently no matching companions online. Ensure you have published your route and check back as others come online in real-time.
                  </p>
                </div>
              )}
            </div>

          </div>

        </div>
      )}

      {/* View Privacy & Companion Details Modal */}
      {selectedCompanion && (
        <Modal 
          isOpen={!!selectedCompanion} 
          onClose={() => setSelectedCompanion(null)}
          title={matchedCompanion?.id === selectedCompanion.id ? "Connected Companion Profile" : "Protected Companion Overview"}
        >
          <div className="space-y-4">
            
            <div className="flex gap-4 items-center border-b border-slate-100 pb-4">
              {matchedCompanion?.id === selectedCompanion.id ? (
                <img 
                  src={selectedCompanion.avatar} 
                  alt={selectedCompanion.name} 
                  className="h-16 w-16 rounded-2xl bg-brand-50 object-cover border border-emerald-200 shadow-sm"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-100 to-brand-50 text-dusk-plum border border-violet-200 shadow-xs relative">
                  <UserCheck className="h-8 w-8 text-dusk-plum" />
                  <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-700 text-white text-[9px]">
                    <Lock className="h-3 w-3" />
                  </span>
                </div>
              )}
              
              <div>
                <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-1 uppercase tracking-wide">
                  {matchedCompanion?.id === selectedCompanion.id ? selectedCompanion.name : selectedCompanion.anonAlias}
                  <ShieldCheck className="h-4.5 w-4.5 text-meadow-green" />
                </h3>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                  {matchedCompanion?.id === selectedCompanion.id ? `${selectedCompanion.institution} · Verified Student` : 'Institutional Access: Hidden until Connected'}
                </p>
                <div className="flex items-center gap-1 mt-1 text-xs text-slate-500 font-semibold">
                  <span className="flex items-center gap-0.5 text-amber-trust">
                    <Star className="h-3.5 w-3.5 fill-amber-trust text-amber-trust" />
                    {selectedCompanion.rating} / 5.0 Rating
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Institution & ID</p>
                <p className="text-xs font-bold text-slate-700 mt-1.5 font-mono">
                  {matchedCompanion?.id === selectedCompanion.id ? `${selectedCompanion.institution} (ID: ${selectedCompanion.institutionId})` : 'Hidden (click Send Travel Request to reveal)'}
                </p>
              </div>

              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Institutional Access Status</p>
                <p className="text-xs font-bold text-slate-700 mt-1.5 font-mono">
                  {matchedCompanion?.id === selectedCompanion.id ? `Verified Access Granted · ${selectedCompanion.institution}` : 'Protected until Connected'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Route Match</p>
                  <p className="text-xs font-extrabold text-sunset-coral mt-1.5 font-mono">{selectedCompanion.routeMatch}% Match</p>
                </div>
                <div>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Time Concordance</p>
                  <p className="text-xs font-extrabold text-dusk-plum mt-1.5 font-mono">{selectedCompanion.timeMatch}%</p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Travel Details</p>
                <div className="grid grid-cols-2 gap-4 mt-2 text-xs text-slate-600 font-semibold">
                  <div>Departure: {selectedCompanion.departureTime}</div>
                  <div>Transit Mode: {selectedCompanion.travelMode}</div>
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 pt-4">
              {matchedCompanion?.id === selectedCompanion.id ? (
                <span className="flex-1 text-center py-2.5 text-xs font-extrabold text-emerald-700 bg-emerald-50 rounded-full border border-emerald-200">
                  Connected
                </span>
              ) : (
                <>
                  {outgoingRequests.some(r => r.receiver_id === selectedCompanion.id && r.status === "pending") ? (
                    <span className="flex-1 text-center py-2.5 text-xs font-extrabold text-amber-700 bg-amber-50 rounded-full border border-amber-200">
                      Request Pending
                    </span>
                  ) : (
                    <button
                      onClick={() => {
                        handleRequest(selectedCompanion);
                        setSelectedCompanion(null);
                      }}
                      className="flex-1 rounded-full bg-dusk-plum hover:bg-brand-600 text-white py-2.5 text-xs font-bold shadow-md transition-colors cursor-pointer"
                    >
                      Send Travel Request
                    </button>
                  )}
                </>
              )}
              <button
                onClick={() => setSelectedCompanion(null)}
                className="rounded-full border border-slate-200 hover:bg-slate-50 text-slate-600 px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>

          </div>
        </Modal>
      )}

    </div>
  );
}

