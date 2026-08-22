import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ShieldAlert, 
  ShieldCheck, 
  Users, 
  Route, 
  Star, 
  Search, 
  MapPin, 
  Clock, 
  Train, 
  Filter, 
  Plus, 
  Trash2, 
  UserCheck, 
  Lock, 
  MessageSquare,
  CheckCircle,
  Sparkles,
  Send
} from 'lucide-react';
import { useSafety, api } from '../context/SafetyContext';
import Modal from '../components/Modal';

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



function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl bg-white border border-violet-100/70 p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-dusk-plum">
        <Icon size={20} strokeWidth={2} />
      </div>
      <div className="min-w-0">
        <p className="text-xl font-bold text-slate-800 leading-tight">
          {value}
        </p>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5 truncate">
          {label}
        </p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { 
    sosActivated, 
    triggerSOS, 
    companions, 
    requestCompanion, 
    matchedCompanion,
    activeJourney,
    completeJourneyWithRating,
    publishJourneyAndFindMatches,
    activeTrackingSession,
    startTrackingSession,
    user,
    outgoingRequests,
    incomingRequests,
    acceptRequest,
    rejectRequest,
    gpsError,
    companionLocationSharingStarted,
    setCompanionLocationSharingStarted,
    startJourney,
    isSharingLocation,
    showToast
  } = useSafety();
  const navigate = useNavigate();

  const [statsData, setStatsData] = useState({
    active_users: 0,
    verified_students: 0,
    completed_journeys: 0,
    average_rating: "4.8 / 5"
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get('/presence/stats');
        setStatsData(res.data);
      } catch (err) {
        console.error("Failed to fetch safety dashboard stats:", err);
      }
    };
    fetchStats();
    const interval = setInterval(fetchStats, 10000);
    return () => clearInterval(interval);
  }, []);

  const dynamicStats = [
    { label: "Active users", value: String(statsData.active_users), icon: Users },
    { label: "Verified students", value: String(statsData.verified_students), icon: ShieldCheck },
    { label: "Journeys completed safely", value: String(statsData.completed_journeys), icon: Route },
    { label: "Avg. companion rating", value: statsData.average_rating, icon: Star },
  ];

  // Multi-Stage Route State for Companion Mode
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
  const [searching, setSearching] = useState(false);
  const [searchLong, setSearchLong] = useState(false);

  // Completion & Rating Modal State
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingExperience, setRatingExperience] = useState("Safe & On Time");
  const [ratingFeedback, setRatingFeedback] = useState("Great companion, felt completely safe during the travel!");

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
    if (searching) return;
    setSearching(true);
    setSearchLong(false);

    const timer = setTimeout(() => {
      setSearchLong(true);
    }, 2500);

    try {
      if (publishJourneyAndFindMatches) {
        await publishJourneyAndFindMatches(stages, null, time);
      }
      setSearched(true);
    } catch (err) {
      console.error(err);
    } finally {
      clearTimeout(timer);
      setSearching(false);
      setSearchLong(false);
    }
  };

  // Matching algorithm: cross-reference user's stages with companion route data
  const getFilteredCompanions = () => {
    let list = companions.map((comp, idx) => {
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

  const handleCompleteJourneySubmit = (e) => {
    e.preventDefault();
    completeJourneyWithRating(ratingStars, ratingExperience, ratingFeedback);
    setShowCompletionModal(false);
    setSearched(false);
    navigate('/rating');
  };

  const [showLocationModal, setShowLocationModal] = useState(false);

  useEffect(() => {
    if (companionLocationSharingStarted && matchedCompanion && activeJourney && !activeJourney.location_sharing_prompted) {
      setShowLocationModal(true);
      setCompanionLocationSharingStarted(false); // Reset to prevent double prompt
    }
  }, [companionLocationSharingStarted, matchedCompanion, activeJourney]);

  const handleStartLiveJourney = () => {
    setShowLocationModal(true);
  };

  const handleConfirmLocationSharing = async (share) => {
    setShowLocationModal(false);
    if (!activeJourney || !matchedCompanion) return;
    
    await startJourney(share);
    
    try {
      const session = await startTrackingSession(
        matchedCompanion.id,
        activeJourney.id,
        activeJourney.to || matchedCompanion.to
      );
      navigate(`/track/${session.session_id}`);
    } catch (err) {
      alert("Failed to initialize live journey: " + (err.response?.data?.detail || err.message));
    }
  };

  const filteredCompanions = getFilteredCompanions();

  return (
    <div className="space-y-5 pb-8 max-w-7xl mx-auto">
      {/* Impact Blurb Header */}
      <div className="rounded-2xl bg-white border border-violet-100/70 shadow-sm p-6 sm:p-7">
        <p className="text-[11px] font-mono font-bold tracking-widest text-sunset-coral uppercase">
          OUR IMPACT SO FAR
        </p>
        <h2 className="mt-1.5 text-2xl sm:text-3xl font-serif font-extrabold text-dusk-plum tracking-tight">
          Making campus commutes safer, together
        </h2>
        <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl font-medium">
          Since launch, Safety Together has verified student identities across partner colleges, matched commuters with trusted companions in real time, and kept an always-available SOS line open for every journey. Here's where things stand today.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {dynamicStats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      {/* COMPANION MODE FEATURE */}
      <div className="space-y-4 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono font-bold text-sunset-coral uppercase tracking-widest block">COMPANION MATCHING</span>
            <h2 className="text-2xl font-serif font-extrabold text-dusk-plum tracking-tight">
              {matchedCompanion ? "Current Journey Details" : "Find Your Companion"}
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              {matchedCompanion 
                ? `You are currently paired with ${matchedCompanion.name} for this commute.` 
                : "Match with verified female travellers heading on similar commute routes."}
            </p>
          </div>
          {!matchedCompanion && searched && (
            <button 
              onClick={() => setSearched(false)}
              className="text-xs font-bold text-dusk-plum hover:text-sunset-coral bg-white border border-violet-100 rounded-full px-4 py-1.5 shadow-xs transition-all cursor-pointer"
            >
              ← Modify Route Details
            </button>
          )}
        </div>

        {/* CONDITION A: MATCHED COMPANION — LOCKED CURRENT JOURNEY VIEW */}
        {matchedCompanion ? (
          <div className="rounded-[28px] border-2 border-emerald-300 bg-gradient-to-br from-emerald-50/50 via-white to-violet-50/30 p-6 sm:p-8 shadow-warm-card space-y-6">
            
            {/* Active Banner Header */}
            <div className="flex flex-wrap items-center justify-between border-b border-emerald-100 pb-4 gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold text-emerald-800 border border-emerald-200">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  Active Commute Journey in Progress
                </span>
                <h3 className="text-xl font-bold text-slate-800 mt-2">
                  Companion Matched: {matchedCompanion.name}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-100/70 px-3.5 py-1 rounded-full border border-emerald-200">
                  {matchedCompanion.routeMatch}% Route Concordance
                </span>
              </div>
            </div>

            {/* Companion Card */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-white p-5 rounded-2xl border border-violet-100 shadow-xs items-center">
              <div className="flex items-center gap-4 md:col-span-2">
                <img 
                  src={matchedCompanion.avatar} 
                  alt={matchedCompanion.name} 
                  className="h-16 w-16 rounded-2xl object-cover border-2 border-emerald-300 shadow-sm"
                />
                <div>
                  <h4 className="font-extrabold text-slate-800 text-sm uppercase tracking-wide flex items-center gap-1.5">
                    {matchedCompanion.name}
                    <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                      Authenticated
                    </span>
                  </h4>
                  <p className="text-xs text-slate-600 font-semibold mt-0.5">
                    Institution: {matchedCompanion.institution} · Student ID: {matchedCompanion.institutionId}
                  </p>
                  <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-500 font-bold">
                    <span className="flex items-center gap-1 text-amber-trust">
                      <Star className="h-3.5 w-3.5 fill-amber-trust" />
                      {matchedCompanion.rating} / 5.0 Rating
                    </span>
                    <span>Mode: {matchedCompanion.travelMode || activeJourney?.travelMode || 'Local Train'}</span>
                  </div>
                </div>
              </div>

              {/* Chat Popup Status Indicator */}
              <div className="flex flex-col justify-center items-start md:items-end gap-1.5 border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-6">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Live Chat Window</p>
                <div className="flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-1.5 border border-violet-100">
                  <MessageSquare className="h-4 w-4 text-dusk-plum animate-pulse" />
                  <span className="text-xs font-bold text-dusk-plum">Floating Chat Popup Active</span>
                </div>
                <p className="text-[9px] font-medium text-slate-400">Click chat icon at bottom-right to minimize / maximize</p>
              </div>
            </div>

            {/* Journey Legs Route Overview */}
            <div className="bg-white p-5 rounded-2xl border border-violet-100 shadow-xs space-y-3">
              <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">Active Route Legs</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(activeJourney?.stages || [{ from: matchedCompanion.from, to: matchedCompanion.to, travelMode: matchedCompanion.travelMode }]).map((stage, idx) => (
                  <div key={idx} className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 space-y-1 text-xs">
                    <div className="flex justify-between items-center text-[10px] font-bold text-dusk-plum font-mono">
                      <span>Leg {idx + 1}</span>
                      <span className="text-slate-500">{stage.travelMode}</span>
                    </div>
                    <p className="font-bold text-slate-800 truncate">
                      {stage.from || 'TCET Campus'} ➔ {stage.to || matchedCompanion.to}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Location Sharing Section */}
            <div className="bg-slate-50 border border-violet-100 p-5 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wide">Live Location Tracking & Sharing</span>
                <div className="flex flex-wrap gap-2 justify-end">
                  {isSharingLocation ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[9px] font-extrabold text-emerald-800 border border-emerald-200 animate-pulse">
                      🟢 Live location shared
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-bold text-slate-500 border border-slate-200">
                      SHARING INACTIVE
                    </span>
                  )}
                  {activeTrackingSession && activeTrackingSession.status === "ACTIVE" && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[9px] font-extrabold text-emerald-800 border border-emerald-200 animate-pulse">
                      <span className="h-1.5 w-1.5 rounded-full bg-meadow-green"></span>
                      WS TRACKING ACTIVE
                    </span>
                  )}
                </div>
              </div>
              
              {gpsError && (
                <div className="text-[10px] text-rose-600 font-bold bg-rose-50 border border-rose-100 px-3 py-1.5 rounded-xl">
                  ⚠️ GPS error: {gpsError}
                </div>
              )}
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-500 font-medium leading-relaxed max-w-md">
                  {activeTrackingSession && activeTrackingSession.status === "ACTIVE"
                    ? (activeTrackingSession.user_id === user?.user_id 
                        ? "Sharing is active. Your companion and emergency contacts can follow your journey in real time."
                        : "Your travel companion has started location sharing. Open the map to track their commute.")
                    : "Start live location tracking so your companion and emergency contacts can monitor your commute route in real time."
                  }
                </p>
                <div className="flex flex-wrap gap-2 justify-end items-center">
                  {isSharingLocation && (
                    <button
                      onClick={() => {
                        const baseUrl = window.location.origin;
                        const tokenVal = activeJourney?.public_tracking_token || "";
                        const shareUrl = `${baseUrl}/#/track-public/${activeJourney?.id}?token=${tokenVal}`;
                        navigator.clipboard.writeText(shareUrl);
                        showToast("success", "Live tracking link copied to clipboard!", "Link Copied");
                      }}
                      className="w-full sm:w-auto rounded-full bg-meadow-green hover:bg-emerald-600 text-white px-5 py-2.5 text-xs font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer animate-in fade-in duration-200"
                    >
                      <span>📋 Copy Location Link</span>
                    </button>
                  )}
                  {activeTrackingSession && activeTrackingSession.status === "ACTIVE" ? (
                    <button
                      onClick={() => navigate(`/track/${activeTrackingSession.session_id}`)}
                      className="w-full sm:w-auto rounded-full bg-dusk-plum hover:bg-brand-600 text-white px-5 py-2.5 text-xs font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>{activeTrackingSession.user_id === user?.user_id ? "View Location Map" : "Track Companion Live"}</span>
                    </button>
                  ) : (
                    <button
                      onClick={handleStartLiveJourney}
                      className="w-full sm:w-auto rounded-full bg-sunset-coral hover:bg-rose-500 text-white px-5 py-2.5 text-xs font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Start Live Journey</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Locked Notice */}
            <div className="rounded-xl bg-amber-50 border border-amber-200/80 p-4 text-xs font-semibold text-amber-800 flex items-center gap-2.5">
              <Lock className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <strong>Journey Lock:</strong> Search for new journeys is disabled until you complete your current journey with {matchedCompanion.name}.
              </span>
            </div>

            {/* Journey Completion Action Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-emerald-100 pt-4">
              <p className="text-xs text-slate-600 font-medium">
                Commute safely! Click below upon reaching your destination.
              </p>
              <button
                onClick={() => navigate('/rating')}
                className="w-full sm:w-auto rounded-full bg-meadow-green hover:bg-emerald-600 text-white px-7 py-3 text-xs font-extrabold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle className="h-4.5 w-4.5" />
                <span>Journey Completed & Rate Companion</span>
              </button>
            </div>

          </div>
        ) : (

          /* CONDITION B: NO ACTIVE MATCH — REGULAR SEARCH & SELECTION */
          <>
            {/* Incoming Connection Requests Section */}
            {incomingRequests && incomingRequests.filter(r => r.status === "pending").length > 0 && (
              <div className="mb-4 space-y-3 bg-violet-50/50 p-4 rounded-3xl border border-violet-100">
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

            {!searched ? (
              /* STATE 1: BEFORE SEARCH - ROUTE SELECTION LAYOUT */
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
                    
                    {/* Dynamic Stages List */}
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

                          {/* Stage Inputs in Responsive 3-Column Grid */}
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
                        disabled={searching}
                        className="w-full rounded-xl bg-dusk-plum hover:bg-brand-600 disabled:bg-slate-300 text-white py-2.5 text-xs font-extrabold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {searching ? (
                          <>
                            <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                            <span>{searchLong ? "Finding compatible companions..." : "SEARCHING FOR COMPANIONS..."}</span>
                          </>
                        ) : (
                          <>
                            <Search className="h-4 w-4 text-sunset-coral" />
                            <span>Search Companion Matches</span>
                          </>
                        )}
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
                      className="w-full mt-2 rounded-xl border border-dashed border-violet-200 hover:border-dusk-plum bg-white py-2 text-xs font-bold text-dusk-plum transition-colors cursor-pointer"
                    >
                      Change Route
                    </button>
                  </div>
                </div>

                {/* Right Column: Companion Matches List */}
                <div className="lg:col-span-2 space-y-4">
                  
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
                    {filteredCompanions.length > 0 ? (
                      filteredCompanions.map((comp) => {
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
 
                                {/* Details: Institution & Access hidden until connected */}
                                <div className="flex flex-wrap gap-x-3 gap-y-1 items-center mt-1 text-[10px] font-bold text-slate-400 font-mono">
                                  {isAccepted ? (
                                    <span className="text-emerald-700">Institution: {comp.institution} · ID: {comp.institutionId}</span>
                                  ) : (
                                    <span className="text-slate-400">Institutional Access: Hidden (Send Travel Request to view)</span>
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
                                  <span className="w-full sm:w-auto rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-4 py-2 text-xs font-extrabold flex items-center justify-center gap-1">
                                    <CheckCircle className="h-3.5 w-3.5 text-emerald-700" />
                                    Connected
                                  </span>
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
                        <h4 className="font-bold text-slate-700 text-sm">No Companions Found</h4>
                        <p className="text-xs text-slate-400 max-w-sm mt-1 font-semibold leading-relaxed">
                          We couldn't find matches for this route layout. Try tweaking the destination filters or checking back.
                        </p>
                      </div>
                    )}
                  </div>

                </div>

              </div>
            )}
          </>
        )}
      </div>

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

      {/* JOURNEY COMPLETED & RATING MODAL */}
      {showCompletionModal && matchedCompanion && (
        <Modal
          isOpen={showCompletionModal}
          onClose={() => setShowCompletionModal(false)}
          title="Complete Journey & Rate Companion"
        >
          <form onSubmit={handleCompleteJourneySubmit} className="space-y-5">
            
            {/* Header info */}
            <div className="flex items-center justify-between bg-violet-50/60 p-4 rounded-2xl border border-violet-100">
              <div className="flex items-center gap-3.5">
                <img 
                  src={matchedCompanion.avatar} 
                  alt={matchedCompanion.name} 
                  className="h-12 w-12 rounded-xl object-cover border border-slate-200 shadow-sm"
                />
                <div>
                  <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                    {matchedCompanion.name}
                  </h4>
                  <p className="text-[10px] text-slate-500 font-semibold mt-0.5">
                    {matchedCompanion.institution} · ID: {matchedCompanion.institutionId}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowCompletionModal(false);
                  navigate('/rating');
                }}
                className="text-[10px] font-extrabold text-ember-red bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-full transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Flag className="h-3 w-3" />
                <span>Flag Misconduct</span>
              </button>
            </div>

            {/* Star Rating selector */}
            <div className="space-y-2 text-center py-2 border-y border-slate-100">
              <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">
                Rate Your Experience with {matchedCompanion.name.split(' ')[0]}
              </label>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => {
                      setRatingStars(star);
                      const available = star >= 5 ? ["Safe & On Time", "Extremely Polite", "Highly Recommended"] :
                                        star === 4 ? ["Good Experience", "On Time", "Cooperative & Helpful"] :
                                        star === 3 ? ["Average Experience", "Slight Delay", "Quiet Commute"] :
                                        ["Late Arrival", "Unresponsive", "Uncomfortable", "Route Deviation"];
                      setRatingExperience(available[0]);
                    }}
                    className="p-1 cursor-pointer transition-transform hover:scale-110 focus:outline-none"
                  >
                    <Star 
                      className={`h-7 w-7 ${
                        star <= ratingStars 
                          ? 'fill-amber-trust text-amber-trust' 
                          : 'text-slate-300 fill-slate-100'
                      }`} 
                    />
                  </button>
                ))}
              </div>
              <p className="text-xs font-bold text-dusk-plum">
                {ratingStars === 5 ? "⭐⭐⭐⭐⭐ Outstanding & Very Safe" :
                 ratingStars === 4 ? "⭐⭐⭐⭐ Good & Reliable" :
                 ratingStars === 3 ? "⭐⭐⭐ Satisfactory" :
                 ratingStars === 2 ? "⭐⭐ Below Average" : "⭐ Poor"}
              </p>
            </div>

            {/* Dynamic Quick Tag Options Based on Star Rating */}
            <div>
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-2">
                Dynamic Feedback Tags for ({ratingStars} Star{ratingStars > 1 ? 's' : ''})
              </label>
              <div className="flex flex-wrap gap-2">
                {(
                  ratingStars >= 5 ? ["Safe & On Time", "Extremely Polite", "Highly Recommended", "Punctual & Reliable", "Felt Very Secure"] :
                  ratingStars === 4 ? ["Good Experience", "On Time", "Cooperative & Helpful", "Pleasant Commute"] :
                  ratingStars === 3 ? ["Average Experience", "Slight Delay", "Quiet Commute", "Okay Transit"] :
                  ["Late Arrival", "Unresponsive", "Uncomfortable", "Route Deviation", "Unprofessional Behavior"]
                ).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setRatingExperience(tag)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                      ratingExperience === tag
                        ? 'bg-dusk-plum text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Remarks / Feedback */}
            <div>
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                Remarks / Additional Feedback
              </label>
              <textarea
                value={ratingFeedback}
                onChange={(e) => setRatingFeedback(e.target.value)}
                placeholder="Share a brief comment about this companion commute..."
                rows={3}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs text-slate-700 font-semibold focus:border-dusk-plum focus:bg-white focus:outline-none"
                required
              />
            </div>

            {/* Submit Button */}
            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 rounded-full bg-meadow-green hover:bg-emerald-600 text-white py-3 text-xs font-extrabold shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle className="h-4 w-4" />
                <span>Submit Rating & Finish Journey</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCompletionModal(false)}
                className="rounded-full border border-slate-200 hover:bg-slate-50 text-slate-600 px-4 py-3 text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>

          </form>
        </Modal>
      )}

      {showLocationModal && (
        <Modal 
          isOpen={showLocationModal} 
          onClose={() => handleConfirmLocationSharing(false)}
          title="Share Your Live Location"
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-600 font-semibold leading-relaxed">
              Your live location can be shared with your emergency contact while this journey is active.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => handleConfirmLocationSharing(true)}
                className="flex-1 rounded-full bg-sunset-coral hover:bg-rose-500 text-white py-3 text-xs font-extrabold shadow-md transition-all cursor-pointer"
              >
                Share Live Location
              </button>
              <button
                onClick={() => handleConfirmLocationSharing(false)}
                className="rounded-full border border-slate-200 hover:bg-slate-50 text-slate-600 px-5 py-3 text-xs font-bold transition-colors cursor-pointer"
              >
                Don't Share
              </button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  );
}
