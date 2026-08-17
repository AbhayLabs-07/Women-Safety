import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Shield, Sparkles, Users, MessageSquare, AlertTriangle, Star, 
  ArrowRight, Quote, PlusCircle, CheckCircle, Lock, UserCheck, 
  MapPin, Check, Navigation, ShieldCheck, Heart
} from 'lucide-react';
import { useSafety } from '../context/SafetyContext';

function FeedbackCard({ name, college, quote, rating, date }) {
  const initials = (name || "Commuter")
    .split(" ")
    .map((n) => n[0])
    .join("");
  return (
    <div className="flex flex-col justify-between gap-4 rounded-3xl bg-white border border-violet-100/80 p-6 shadow-warm-card hover:shadow-warm-hover transition-all duration-300">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Quote size={24} className="text-sunset-coral opacity-80" />
          <div className="flex items-center gap-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                size={14}
                className={
                  i < (rating || 5)
                    ? "fill-amber-trust text-amber-trust"
                    : "text-slate-200 fill-slate-100"
                }
              />
            ))}
          </div>
        </div>
        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">"{quote}"</p>
      </div>
      <div className="flex items-center justify-between pt-4 border-t border-slate-100">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-dusk-plum text-white text-xs font-bold shadow-xs">
            {initials}
          </div>
          <div>
            <p className="text-xs font-bold text-slate-800">{name}</p>
            <p className="text-[11px] font-semibold text-slate-400">{college}</p>
          </div>
        </div>
        {date && <span className="text-[10px] font-mono text-slate-400">{date}</span>}
      </div>
    </div>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();
  const { feedbacks, addFeedback, user, login, register } = useSafety();

  // Auth form state
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Feedback modal state
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [authorName, setAuthorName] = useState(user?.name || "");
  const [collegeName, setCollegeName] = useState(user?.institution || "TCET");
  const [feedbackQuote, setFeedbackQuote] = useState("");
  const [feedbackStars, setFeedbackStars] = useState(5);
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      // Sign In (authEmail is Roll ID/User ID)
      await login(authEmail, authPassword);
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'Authentication failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleFeedbackSubmit = (e) => {
    e.preventDefault();
    if (!feedbackQuote.trim()) return;
    addFeedback(authorName, collegeName, feedbackQuote, feedbackStars);
    setFeedbackSuccess(true);
    setTimeout(() => {
      setShowFeedbackModal(false);
      setFeedbackSuccess(false);
      setFeedbackQuote("");
    }, 1800);
  };

  return (
    <div className="min-h-screen bg-blush-linen text-slate-800 flex flex-col justify-between selection:bg-sunset-coral selection:text-white">
      
      {/* 1. Header Navigation */}
      <header className="max-w-7xl mx-auto w-full px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-dusk-plum text-white shadow-warm-card">
            <Shield className="h-6 w-6 text-sunset-coral" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-dusk-plum tracking-tight leading-none font-serif">
              Safeguard Commute
            </h1>
            <p className="text-[10px] font-mono text-slate-500 font-semibold mt-1">
              Campus Student Safety Protocol
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
        </div>
      </header>

      <main className="space-y-20 pb-16">
        
        {/* 2. Top Hero Section: About Us & Auth Layout Side-by-Side */}
        <section className="max-w-7xl mx-auto px-6 pt-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* LEFT COLUMN: About Us / Platform Overview (7 cols on lg) */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-6 bg-white/60 backdrop-blur-md rounded-3xl border border-violet-100 p-8 shadow-warm-card">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white px-3.5 py-1 text-xs font-bold text-dusk-plum shadow-xs">
                  <Sparkles size={14} className="text-sunset-coral animate-pulse" />
                  <span>Women-Only Campus Commute Network</span>
                </div>

                <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif font-extrabold text-dusk-plum leading-tight">
                  Never Walk or Commute Alone from Campus.
                </h2>

                <p className="text-sm text-slate-600 font-medium leading-relaxed">
                  <strong className="text-dusk-plum">Safeguard Commute</strong> is an exclusive campus travel safety initiative designed to connect verified women students heading along identical routes. Whether walking to the nearest railway station, sharing an auto-rickshaw, or taking late-night local trains, our protocol ensures you travel securely in trusted pairs or groups.
                </p>
              </div>

              {/* Core Pillars / Features Bullet Points */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                <div className="flex items-start gap-3 rounded-2xl bg-white border border-violet-100/80 p-3.5 shadow-xs">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-dusk-plum">
                    <UserCheck size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">100% ID Verified</h4>
                    <p className="text-[11px] text-slate-500 font-medium leading-snug">Authenticated student credentials & college badges.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl bg-white border border-violet-100/80 p-3.5 shadow-xs">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-sunset-coral">
                    <AlertTriangle size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">One-Touch Emergency SOS</h4>
                    <p className="text-[11px] text-slate-500 font-medium leading-snug">Immediate distress broadcast to emergency contacts.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl bg-white border border-violet-100/80 p-3.5 shadow-xs">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <Lock size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">Zero-Knowledge Privacy</h4>
                    <p className="text-[11px] text-slate-500 font-medium leading-snug">Masked personal contacts until mutual match confirmation.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl bg-white border border-violet-100/80 p-3.5 shadow-xs">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                    <Star size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">Peer Trust Ratings</h4>
                    <p className="text-[11px] text-slate-500 font-medium leading-snug">Community reviews & reliability scoring for every travel peer.</p>
                  </div>
                </div>
              </div>

              {/* Impact Banner */}
              <div className="rounded-2xl bg-dusk-plum text-white p-4 flex items-center shadow-xs">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="h-7 w-7 text-sunset-coral" />
                  <div>
                    <p className="text-xs font-bold">Trusted Across Campus Institutes</p>
                    <p className="text-[10px] text-white/80">Active in TCET, SPIT, NMIMS & partner Mumbai colleges</p>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Auth Layout / Portal Login Card (5 cols on lg) */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-violet-100 p-8 shadow-warm-card flex flex-col justify-between">
              
              <div className="space-y-5">
                {/* Auth Mode Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-lg font-serif font-extrabold text-dusk-plum">Student Portal Access</h3>
                    <p className="text-[11px] text-slate-500 font-medium">Log in to your verified commuter profile</p>
                  </div>
                </div>

                {/* Auth Form */}
                <form onSubmit={handleAuthSubmit} className="space-y-3.5 pt-1">
                  
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                      Institutional Email / Roll ID
                    </label>
                    <input
                      type="text"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="e.g. priya.sharma@tcetmumbai.in"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:bg-white focus:border-dusk-plum focus:outline-none transition-all"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:bg-white focus:border-dusk-plum focus:outline-none transition-all"
                      required
                    />
                  </div>

                  {errorMsg && (
                    <div className="text-xs text-rose-500 font-bold px-2 py-1 rounded bg-rose-50 border border-rose-100">
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-2xl bg-dusk-plum hover:bg-brand-600 text-white py-3 text-xs font-extrabold shadow-warm-card hover:shadow-warm-hover transition-all flex items-center justify-center gap-2 cursor-pointer mt-2 disabled:opacity-50"
                  >
                    <span>{loading ? 'Processing...' : 'Sign In & Launch Dashboard'}</span>
                    <ArrowRight size={15} />
                  </button>
                </form>
              </div>

              {/* Security Banner */}
              <div className="pt-4 border-t border-slate-100 text-center mt-4">
                <p className="text-[10px] text-slate-400">
                  🔒 Encrypted connection. Student data processed under privacy policy.
                </p>
              </div>

            </div>

          </div>
        </section>

        {/* 3. Middle Section: How Website Works Layout */}
        <section className="bg-gradient-to-b from-transparent via-violet-50/50 to-transparent py-14 px-6 border-y border-violet-100/60">
          <div className="max-w-7xl mx-auto space-y-12">
            
            <div className="text-center space-y-3 max-w-xl mx-auto">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-[11px] font-extrabold text-dusk-plum uppercase tracking-wider">
                <Navigation size={12} />
                <span>Standard Operating Protocol</span>
              </div>
              <h3 className="text-3xl font-serif font-extrabold text-dusk-plum">
                How Safeguard Commute Works
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 font-medium">
                Four simple, secure steps to ensure you never travel alone during campus commutes.
              </p>
            </div>

            {/* 4 Steps Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              
              {/* Step 1 */}
              <div className="rounded-3xl bg-white border border-violet-100 p-6 shadow-warm-card hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between relative overflow-hidden group">
                <div className="absolute -right-3 -top-3 h-16 w-16 rounded-full bg-violet-50 text-violet-200 font-serif font-extrabold text-3xl flex items-center justify-center group-hover:scale-110 transition-transform">
                  01
                </div>
                <div className="space-y-4 relative z-10">
                  <div className="h-12 w-12 rounded-2xl bg-dusk-plum text-white flex items-center justify-center shadow-xs">
                    <UserCheck size={22} className="text-sunset-coral" />
                  </div>
                  <h4 className="text-base font-extrabold text-slate-800">1. Verification</h4>
                  <p className="text-xs text-slate-600 font-medium leading-relaxed">
                    Log in with your institutional email and student ID badge to gain access to the authenticated student travel circle.
                  </p>
                </div>
                <div className="pt-4 mt-6 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-bold text-dusk-plum">
                  <CheckCircle size={13} className="text-meadow-green" />
                  <span>College ID Authenticated</span>
                </div>
              </div>

              {/* Step 2 */}
              <div className="rounded-3xl bg-white border border-violet-100 p-6 shadow-warm-card hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between relative overflow-hidden group">
                <div className="absolute -right-3 -top-3 h-16 w-16 rounded-full bg-violet-50 text-violet-200 font-serif font-extrabold text-3xl flex items-center justify-center group-hover:scale-110 transition-transform">
                  02
                </div>
                <div className="space-y-4 relative z-10">
                  <div className="h-12 w-12 rounded-2xl bg-dusk-plum text-white flex items-center justify-center shadow-xs">
                    <MapPin size={22} className="text-sunset-coral" />
                  </div>
                  <h4 className="text-base font-extrabold text-slate-800">2. Route Matching</h4>
                  <p className="text-xs text-slate-600 font-medium leading-relaxed">
                    Enter your campus origin, destination, time slot, and preferred mode (walk, shared auto, local train) to find route peers.
                  </p>
                </div>
                <div className="pt-4 mt-6 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-bold text-dusk-plum">
                  <CheckCircle size={13} className="text-meadow-green" />
                  <span>Live Match Probability</span>
                </div>
              </div>

              {/* Step 3 */}
              <div className="rounded-3xl bg-white border border-violet-100 p-6 shadow-warm-card hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between relative overflow-hidden group">
                <div className="absolute -right-3 -top-3 h-16 w-16 rounded-full bg-violet-50 text-violet-200 font-serif font-extrabold text-3xl flex items-center justify-center group-hover:scale-110 transition-transform">
                  03
                </div>
                <div className="space-y-4 relative z-10">
                  <div className="h-12 w-12 rounded-2xl bg-dusk-plum text-white flex items-center justify-center shadow-xs">
                    <MessageSquare size={22} className="text-sunset-coral" />
                  </div>
                  <h4 className="text-base font-extrabold text-slate-800">3. Coordination</h4>
                  <p className="text-xs text-slate-600 font-medium leading-relaxed">
                    Coordinate exact campus meeting gates or station platforms via private in-app chat without sharing personal mobile numbers.
                  </p>
                </div>
                <div className="pt-4 mt-6 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-bold text-dusk-plum">
                  <CheckCircle size={13} className="text-meadow-green" />
                  <span>Anonymized Messaging</span>
                </div>
              </div>

              {/* Step 4 */}
              <div className="rounded-3xl bg-white border border-violet-100 p-6 shadow-warm-card hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between relative overflow-hidden group">
                <div className="absolute -right-3 -top-3 h-16 w-16 rounded-full bg-violet-50 text-violet-200 font-serif font-extrabold text-3xl flex items-center justify-center group-hover:scale-110 transition-transform">
                  04
                </div>
                <div className="space-y-4 relative z-10">
                  <div className="h-12 w-12 rounded-2xl bg-dusk-plum text-white flex items-center justify-center shadow-xs">
                    <Shield size={22} className="text-sunset-coral" />
                  </div>
                  <h4 className="text-base font-extrabold text-slate-800">4. Travel & Rate</h4>
                  <p className="text-xs text-slate-600 font-medium leading-relaxed">
                    Travel together with active SOS distress protection. Leave peer reviews post-commute to strengthen campus community trust.
                  </p>
                </div>
                <div className="pt-4 mt-6 border-t border-slate-100 flex items-center gap-1.5 text-[11px] font-bold text-dusk-plum">
                  <CheckCircle size={13} className="text-meadow-green" />
                  <span>One-Touch Emergency SOS</span>
                </div>
              </div>

            </div>

          </div>
        </section>

        {/* 4. Bottom Section: Feedback of Users */}
        <section className="max-w-7xl mx-auto px-6 space-y-10">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-violet-100 pb-5">
            <div>
              <div className="inline-flex items-center gap-1 text-[11px] font-bold text-sunset-coral uppercase tracking-wider mb-1">
                <Heart size={13} className="fill-sunset-coral" />
                <span>Student Community</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-serif font-extrabold text-dusk-plum">
                Feedback of Users & Reviews
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-1">
                Hear what verified commuters are saying about their journey experiences
              </p>
            </div>

            <button
              onClick={() => setShowFeedbackModal(true)}
              className="rounded-full bg-dusk-plum hover:bg-brand-600 text-white px-5 py-2.5 text-xs font-bold shadow-warm-card hover:shadow-warm-hover transition-all flex items-center gap-2 cursor-pointer shrink-0"
            >
              <PlusCircle size={15} />
              <span>Share Your Feedback</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {feedbacks && feedbacks.length > 0 ? (
              feedbacks.map((f) => (
                <FeedbackCard key={f.id} {...f} />
              ))
            ) : (
              <p className="text-xs text-slate-400 font-semibold col-span-3 text-center py-8 bg-white rounded-3xl border border-violet-100">
                No feedback submitted yet. Be the first to share your commute experience!
              </p>
            )}
          </div>
        </section>

      </main>

      {/* SUBMIT FEEDBACK MODAL */}
      {showFeedbackModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl space-y-4 border border-violet-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-dusk-plum uppercase tracking-wide">
                Submit Public Feedback
              </h3>
              <button
                onClick={() => setShowFeedbackModal(false)}
                className="text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {feedbackSuccess ? (
              <div className="p-6 text-center space-y-2">
                <CheckCircle className="h-10 w-10 text-meadow-green mx-auto" />
                <h4 className="text-sm font-bold text-slate-800">Feedback Submitted Successfully!</h4>
                <p className="text-xs text-slate-500">Thank you for helping keep campus commutes safe.</p>
              </div>
            ) : (
              <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="e.g. Priya Sharma"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-2.5 text-xs font-semibold text-slate-700 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                    College / Institution
                  </label>
                  <input
                    type="text"
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    placeholder="e.g. Thakur College"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-2.5 text-xs font-semibold text-slate-700 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                    Star Rating
                  </label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setFeedbackStars(s)}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          size={20}
                          className={s <= feedbackStars ? "fill-amber-trust text-amber-trust" : "text-slate-200"}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                    Feedback / Review
                  </label>
                  <textarea
                    rows={3}
                    value={feedbackQuote}
                    onChange={(e) => setFeedbackQuote(e.target.value)}
                    placeholder="Share your experience using Safeguard Commute..."
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-2.5 text-xs font-semibold text-slate-700 focus:outline-none"
                    required
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-full bg-dusk-plum hover:bg-brand-600 text-white py-2.5 text-xs font-bold shadow-md cursor-pointer"
                  >
                    Post Feedback
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFeedbackModal(false)}
                    className="rounded-full border border-slate-200 text-slate-600 px-4 py-2.5 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* 5. Footer */}
      <footer className="border-t border-violet-100 bg-white py-8 px-6 text-center">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-medium text-slate-500">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-dusk-plum" />
            <span className="font-bold text-dusk-plum">Safeguard Commute Protocol</span>
          </div>
          <p className="text-[11px]">
            Safety Together — Institute Commuter Matcher. Built for student security.
          </p>
        </div>
      </footer>

    </div>
  );
}

