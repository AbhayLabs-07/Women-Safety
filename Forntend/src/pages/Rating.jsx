import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSafety } from '../context/SafetyContext';
import { Star, ShieldCheck, Heart, User, CheckCircle, Flag, AlertTriangle, ShieldAlert } from 'lucide-react';
import { motion } from 'framer-motion';

const getTagsForRating = (rating) => {
  if (rating >= 5) {
    return ["Safe & On Time", "Extremely Polite", "Highly Recommended", "Punctual & Reliable", "Felt Very Secure"];
  } else if (rating === 4) {
    return ["Good Experience", "On Time", "Cooperative & Helpful", "Pleasant Commute"];
  } else if (rating === 3) {
    return ["Average Experience", "Slight Delay", "Quiet Commute", "Okay Transit"];
  } else {
    return ["Late Arrival", "Unresponsive", "Uncomfortable", "Route Deviation", "Unprofessional Behavior"];
  }
};

export default function Rating() {
  const navigate = useNavigate();
  const { matchedCompanion, companions, submitRating, completeJourneyWithRating, ratingsSubmitted, reportCompanion, reportsSubmitted } = useSafety();
  
  // Target companion state
  const [selectedName, setSelectedName] = useState(matchedCompanion ? matchedCompanion.name : (companions[0]?.name || ""));

  // Rating Form State
  const [stars, setStars] = useState(5);
  const [hoverStars, setHoverStars] = useState(0);
  const [experience, setExperience] = useState("Safe & On Time");
  const [feedback, setFeedback] = useState("");
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  // Misconduct Report State
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportReason, setReportReason] = useState("Inappropriate Behavior / Rude Language");
  const [reportDetails, setReportDetails] = useState("");
  const [reportSuccess, setReportSuccess] = useState(false);

  const activeCompanionName = matchedCompanion ? matchedCompanion.name : selectedName;

  const getCompanionAvatar = (name) => {
    return companions.find(c => c.name === name)?.avatar || `https://i.pravatar.cc/300?img=32`;
  };

  const handleRatingSubmit = (e) => {
    e.preventDefault();
    if (!activeCompanionName || stars === 0) return;

    if (matchedCompanion) {
      completeJourneyWithRating(stars, experience, feedback);
    } else {
      submitRating(activeCompanionName, stars, experience, feedback);
    }
    setSubmittedSuccess(true);
  };

  const handleReset = () => {
    setStars(5);
    setExperience("Safe & On Time");
    setFeedback("");
    setSubmittedSuccess(false);
  };

  const handleReportSubmit = (e) => {
    e.preventDefault();
    if (!activeCompanionName) return;
    reportCompanion(activeCompanionName, reportReason, reportDetails);
    setReportSuccess(true);
    setTimeout(() => {
      setShowReportForm(false);
      setReportSuccess(false);
      setReportDetails("");
    }, 3000);
  };

  const handleStarsChange = (newStars) => {
    setStars(newStars);
    const availableTags = getTagsForRating(newStars);
    setExperience(availableTags[0]);
  };

  const currentTags = getTagsForRating(hoverStars || stars);

  return (
    <div className="max-w-xl mx-auto space-y-4 pt-2 pb-8">
      
      {/* Header */}
      <div className="text-center space-y-1">
        <span className="text-[10px] font-mono font-bold text-sunset-coral uppercase tracking-widest block">COMMUNITY TRUST</span>
        <h1 className="text-2xl font-serif font-extrabold text-dusk-plum tracking-tight">Companion Rating & Feedback</h1>
        <p className="text-xs text-slate-500 max-w-md mx-auto font-medium">
          Submit verified commute ratings and flag misbehaviour for college administration.
        </p>
      </div>

      {submittedSuccess ? (
        /* SUCCESS BANNER */
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="rounded-[24px] border border-emerald-200 bg-white p-8 text-center space-y-4 shadow-warm-card"
        >
          <div className="flex justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-meadow-green text-white shadow-lg">
              <CheckCircle className="h-9 w-9" />
            </div>
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-800">⭐ Rating & Feedback Submitted!</h3>
            <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1 font-medium">
              Your feedback for {activeCompanionName} has been saved and shared with the community.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <button
              onClick={() => {
                handleReset();
                navigate('/dashboard');
              }}
              className="rounded-full bg-dusk-plum hover:bg-brand-600 text-white px-6 py-2.5 text-xs font-bold transition-colors cursor-pointer"
            >
              Back to Dashboard
            </button>
            {!matchedCompanion && (
              <button
                onClick={handleReset}
                className="rounded-full border border-slate-200 hover:bg-slate-50 text-slate-600 px-5 py-2 text-xs font-bold transition-colors cursor-pointer"
              >
                Rate Another Companion
              </button>
            )}
          </div>
        </motion.div>
      ) : (
        /* RATING & FEEDBACK FORM */
        <div className="rounded-[24px] border border-violet-100 bg-white p-6 shadow-warm-card space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-dusk-plum bg-brand-50 px-3 py-1 rounded-full border border-violet-100">
              <ShieldCheck className="h-3.5 w-3.5" />
              {matchedCompanion ? 'Current Active Journey Companion' : 'Select Companion to Rate'}
            </span>
            <button
              onClick={() => setShowReportForm(!showReportForm)}
              className="text-xs font-bold text-ember-red hover:bg-red-50 px-3 py-1 rounded-full border border-red-200 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>Flag Misbehaviour</span>
            </button>
          </div>

          {!showReportForm ? (
            <form onSubmit={handleRatingSubmit} className="space-y-5">
              
              {/* Companion Target Selector */}
              {matchedCompanion ? (
                <div className="flex items-center gap-3.5 bg-violet-50/50 p-3.5 rounded-2xl border border-violet-100 shadow-xs">
                  <img 
                    src={matchedCompanion.avatar} 
                    alt={matchedCompanion.name} 
                    className="h-12 w-12 rounded-xl object-cover border border-slate-200"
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
              ) : (
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">
                    Select Companion
                  </label>
                  <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                    <img 
                      src={getCompanionAvatar(selectedName)} 
                      alt={selectedName} 
                      className="h-10 w-10 rounded-xl bg-white border border-slate-200 object-cover"
                    />
                    <select
                      value={selectedName}
                      onChange={(e) => setSelectedName(e.target.value)}
                      className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none w-full cursor-pointer"
                    >
                      {companions.map(c => (
                        <option key={c.id} value={c.name}>{c.name} ({c.institution})</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Dynamic Star Rating */}
              <div className="text-center space-y-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                  Select Rating Stars
                </label>
                
                <div className="flex justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((index) => (
                    <motion.button
                      key={index}
                      type="button"
                      whileHover={{ scale: 1.25 }}
                      whileTap={{ scale: 0.95 }}
                      onMouseEnter={() => setHoverStars(index)}
                      onMouseLeave={() => setHoverStars(0)}
                      onClick={() => handleStarsChange(index)}
                      className="p-1 focus:outline-none cursor-pointer"
                    >
                      <Star 
                        className={`h-8 w-8 transition-colors ${
                          index <= (hoverStars || stars)
                            ? 'fill-amber-trust text-amber-trust'
                            : 'text-slate-200'
                        }`}
                      />
                    </motion.button>
                  ))}
                </div>

                <p className="text-xs font-bold text-dusk-plum">
                  {stars === 5 ? "⭐⭐⭐⭐⭐ Excellent & Very Safe" :
                   stars === 4 ? "⭐⭐⭐⭐ Good & Reliable" :
                   stars === 3 ? "⭐⭐⭐ Satisfactory" :
                   stars === 2 ? "⭐⭐ Needs Improvement" : "⭐ Poor Experience"}
                </p>
              </div>

              {/* Dynamic Tags */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                  Dynamic Feedback Tags for ({stars} Star{stars > 1 ? 's' : ''})
                </label>
                
                <div className="flex flex-wrap gap-2">
                  {currentTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setExperience(tag)}
                      className={`rounded-full py-1.5 px-3.5 text-xs font-bold transition-all border cursor-pointer ${
                        experience === tag
                          ? 'bg-dusk-plum text-white border-dusk-plum shadow-xs'
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-600'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Comments text box */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                  Feedback & Remarks
                </label>
                <textarea
                  rows="3"
                  placeholder="Share details about your commute with this companion..."
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs font-semibold text-slate-700 placeholder-slate-400 focus:border-dusk-plum focus:bg-white focus:outline-none"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-full bg-dusk-plum hover:bg-brand-600 text-white py-3 text-xs font-extrabold shadow-md transition-colors cursor-pointer"
              >
                Submit Commute Rating & Feedback
              </button>
            </form>
          ) : (
            /* MISCONDUCT REPORT FORM */
            <form onSubmit={handleReportSubmit} className="space-y-4 bg-red-50/50 p-4 rounded-2xl border border-red-200/80">
              <div className="flex items-center gap-2 text-ember-red font-bold text-xs">
                <ShieldAlert className="h-4 w-4" />
                <span>Report False Behaviour to Admin</span>
              </div>

              {reportSuccess ? (
                <div className="p-3 bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2">
                  <CheckCircle className="h-4 w-4" />
                  <span>Report submitted securely to Admin. Safety Team notified.</span>
                </div>
              ) : (
                <>
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block mb-1">
                      Target Companion
                    </label>
                    <input
                      type="text"
                      value={activeCompanionName}
                      disabled
                      className="w-full rounded-xl border border-slate-200 bg-slate-100 p-2.5 text-xs font-bold text-slate-700"
                    />
                  </div>

                  <div>
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block mb-1">
                      Reason for Report
                    </label>
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs font-bold text-slate-700 focus:outline-none"
                    >
                      <option value="False Identity / Fake Student Credentials">False Identity / Fake Student Credentials</option>
                      <option value="Inappropriate Behavior / Rude Language">Inappropriate Behavior / Rude Language</option>
                      <option value="Unsafe Driving / Route Deviation">Unsafe Driving / Route Deviation</option>
                      <option value="No Show / Abandoned Commute">No Show / Abandoned Commute</option>
                      <option value="Other Safety Concern">Other Safety Concern</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block mb-1">
                      Incident Details
                    </label>
                    <textarea
                      rows={3}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Provide specific details to help college safety administrators investigate..."
                      className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs font-semibold text-slate-700 focus:outline-none"
                      required
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 bg-ember-red hover:bg-red-700 text-white rounded-full py-2 text-xs font-bold cursor-pointer shadow-sm"
                    >
                      Submit Report to Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowReportForm(false)}
                      className="bg-white border border-slate-300 text-slate-600 rounded-full px-4 py-2 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              )}
            </form>
          )}
        </div>
      )}

      {/* RATED COMPANIONS LIST (SHOWS ONLY SUBMITTED / RATED COMPANIONS) */}
      <div className="rounded-[24px] border border-violet-100 bg-white p-6 shadow-warm-card space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-xs font-extrabold text-dusk-plum uppercase tracking-wider">
              Rated Companions History
            </h3>
            <p className="text-[10px] text-slate-400 font-semibold">
              Showing only companions with submitted commute ratings
            </p>
          </div>
          <span className="text-[10px] font-extrabold text-dusk-plum bg-brand-50 border border-violet-100 px-3 py-1 rounded-full">
            {ratingsSubmitted.length} Rated Companion{ratingsSubmitted.length !== 1 ? 's' : ''}
          </span>
        </div>
        
        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar">
          {ratingsSubmitted.length > 0 ? (
            ratingsSubmitted.map((r) => (
              <div 
                key={r.id} 
                className="p-4 rounded-2xl border border-slate-100 bg-slate-50/60 space-y-2.5 hover:bg-white hover:border-violet-100 hover:shadow-xs transition-all"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                      {r.companionName}
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-meadow-green border border-emerald-100">
                      Verified & Rated ✓
                    </span>
                  </div>
                  <span className="text-[9px] font-bold text-slate-400 font-mono">
                    {r.date}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star 
                        key={s} 
                        className={`h-3.5 w-3.5 ${
                          s <= r.stars ? 'fill-amber-trust text-amber-trust' : 'text-slate-200'
                        }`}
                      />
                    ))}
                  </div>

                  {r.experience && (
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[9px] font-extrabold text-dusk-plum border border-violet-100">
                      {r.experience}
                    </span>
                  )}
                </div>

                {r.feedback && (
                  <p className="text-[11px] text-slate-600 font-medium leading-relaxed italic bg-white p-2.5 rounded-xl border border-slate-100">
                    "{r.feedback}"
                  </p>
                )}
              </div>
            ))
          ) : (
            <div className="text-center py-8 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
              <Star className="h-8 w-8 text-slate-300 mx-auto mb-2" />
              <h4 className="text-xs font-bold text-slate-600">No Rated Companions Yet</h4>
              <p className="text-[10px] text-slate-400 max-w-xs mx-auto mt-1 font-medium">
                Companions will appear here only after you complete a commute journey and submit a rating.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ADMIN REPORTS LOGGED */}
      {reportsSubmitted.length > 0 && (
        <div className="rounded-[24px] border border-red-200 bg-red-50/30 p-5 space-y-3">
          <h4 className="text-xs font-extrabold text-ember-red uppercase tracking-wider flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4" />
            Submitted Misconduct Reports ({reportsSubmitted.length})
          </h4>
          <div className="space-y-2">
            {reportsSubmitted.map(rep => (
              <div key={rep.id} className="bg-white p-3 rounded-xl border border-red-100 text-xs font-semibold">
                <div className="flex justify-between text-slate-800 font-bold">
                  <span>Target: {rep.companionName}</span>
                  <span className="text-[9px] text-slate-400 font-mono">{rep.date}</span>
                </div>
                <p className="text-[10px] font-bold text-ember-red mt-0.5">Reason: {rep.reason}</p>
                <p className="text-[11px] text-slate-600 mt-1 font-normal">"{rep.details}"</p>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
