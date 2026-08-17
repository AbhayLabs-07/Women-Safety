import React, { useState } from 'react';
import { useSafety } from '../context/SafetyContext';
import { ShieldCheck, Mail, Phone, School, IdCard, Check, Palette, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const THEMES = [
  {
    id: 'plum',
    name: 'Dusk Plum & Coral',
    description: 'Default warm plum & coral safety theme',
    primary: '#6E2C5C',
    accent: '#FF6B5B',
    bg: '#FBF4F1'
  },
  {
    id: 'teal',
    name: 'Midnight Teal & Mint',
    description: 'Fresh aquatic teal & vibrant mint',
    primary: '#0F4C5C',
    accent: '#06D6A0',
    bg: '#F0F9F8'
  },
  {
    id: 'violet',
    name: 'Royal Violet & Hot Pink',
    description: 'Bold magenta violet & radiant pink',
    primary: '#4A154B',
    accent: '#F72585',
    bg: '#F9F5FA'
  },
  {
    id: 'rose',
    name: 'Deep Emerald & Ruby',
    description: 'Rich forest green & bright ruby red',
    primary: '#1B4332',
    accent: '#D90429',
    bg: '#F4F9F6'
  }
];

export default function Profile() {
  const { user, theme, changeTheme } = useSafety();
  
  // Expandable state for Color Palette Button
  const [isPaletteExpanded, setIsPaletteExpanded] = useState(false);

  const activeThemeObj = THEMES.find(t => t.id === theme) || THEMES[0];

  return (
    <div className="max-w-xl mx-auto space-y-4 pt-2 pb-8">
      
      {/* Header */}
      <div className="text-center space-y-1">
        <span className="text-[10px] font-mono font-bold text-sunset-coral uppercase tracking-widest block">MEMBER SETTINGS</span>
        <h1 className="text-2xl font-serif font-extrabold text-dusk-plum tracking-tight">My Profile & Settings</h1>
        <p className="text-xs text-slate-500 max-w-md mx-auto font-medium">
          Review institutional membership status and customize your application theme.
        </p>
      </div>

      {/* Main Profile Card */}
      <div className="rounded-[24px] border border-violet-100 bg-white p-6 shadow-warm-card">
        
        {/* Avatar & Verification Indicator */}
        <div className="flex flex-col items-center border-b border-slate-100 pb-6 mb-6">
          <div className="relative">
            <img 
              src={user.avatar} 
              alt={user.name} 
              className="h-24 w-24 rounded-[24px] bg-brand-50 object-cover border border-violet-100 shadow-sm"
            />
            <span className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-xl bg-meadow-green text-white border-2 border-white shadow-md">
              <ShieldCheck className="h-4.5 w-4.5" />
            </span>
          </div>
          <h3 className="text-base font-extrabold text-slate-800 mt-4">{user.name}</h3>
          
          <p className="text-[10px] font-bold text-meadow-green bg-emerald-50 border border-emerald-100 rounded-full px-3 py-1 mt-2">
            Verified Member · Thakur College
          </p>
        </div>

        {/* Display Mode (Read Only) */}
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="flex gap-3">
              <School className="h-5 w-5 text-slate-400 mt-0.5" />
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Institution</p>
                <p className="text-xs font-bold text-slate-700 mt-2">{user.institution}</p>
              </div>
            </div>

            <div className="flex gap-3">
              <IdCard className="h-5 w-5 text-slate-400 mt-0.5" />
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Institution ID</p>
                <p className="text-xs font-bold text-slate-700 mt-2 font-mono">{user.institutionId}</p>
              </div>
            </div>

            <div className="flex gap-3">
              <Mail className="h-5 w-5 text-slate-400 mt-0.5" />
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Email Address</p>
                <p className="text-xs font-bold text-slate-700 mt-2">{user.email}</p>
              </div>
            </div>

            <div className="flex gap-3">
              <Phone className="h-5 w-5 text-slate-400 mt-0.5" />
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Phone Number</p>
                <p className="text-xs font-bold text-slate-700 mt-2 font-mono">{user.phone}</p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 text-center flex items-center justify-center gap-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 animate-pulse" />
            <span>Verified institutional profile details</span>
          </div>
        </div>

      </div>

      {/* EXPANDABLE APP COLOR PALETTE BUTTON */}
      <div className="rounded-[24px] border border-violet-100 bg-white overflow-hidden shadow-warm-card transition-all">
        
        {/* Trigger Button: Widens / Expands on Click */}
        <button
          type="button"
          onClick={() => setIsPaletteExpanded(!isPaletteExpanded)}
          className="w-full p-5 flex items-center justify-between hover:bg-slate-50/80 transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-dusk-plum border border-violet-100 shadow-xs">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                  Application Color Palette
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-[9px] font-extrabold text-dusk-plum">
                  <Sparkles className="h-3 w-3 text-sunset-coral" />
                  {activeThemeObj.name}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
                {isPaletteExpanded ? 'Click to collapse theme options' : 'Click to widen & choose website color palette'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Swatch preview on button */}
            <div className="hidden sm:flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-full border border-slate-200">
              <span className="h-4 w-4 rounded-full border border-black/10 shadow-xs" style={{ backgroundColor: activeThemeObj.primary }} />
              <span className="h-4 w-4 rounded-full border border-black/10 shadow-xs" style={{ backgroundColor: activeThemeObj.accent }} />
              <span className="h-4 w-4 rounded-full border border-black/10 shadow-xs" style={{ backgroundColor: activeThemeObj.bg }} />
            </div>
            
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              {isPaletteExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </div>
          </div>
        </button>

        {/* Expandable Palette Options Drawer */}
        <AnimatePresence>
          {isPaletteExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="border-t border-slate-100 p-5 bg-violet-50/20 space-y-3 overflow-hidden"
            >
              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">
                Choose Color Palette Theme
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {THEMES.map((t) => {
                  const isSelected = theme === t.id;
                  return (
                    <motion.button
                      key={t.id}
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => changeTheme(t.id)}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer relative flex flex-col justify-between ${
                        isSelected
                          ? 'border-2 border-dusk-plum bg-white shadow-sm ring-2 ring-violet-200/50'
                          : 'border-slate-200/80 hover:border-slate-300 bg-white/80'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-800">{t.name}</span>
                        {isSelected && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-dusk-plum text-white shadow-xs">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 font-medium mt-1 mb-3">
                        {t.description}
                      </p>

                      {/* Swatches */}
                      <div className="flex items-center gap-2">
                        <span 
                          className="h-5 w-5 rounded-full border border-black/10 shadow-xs" 
                          style={{ backgroundColor: t.primary }} 
                          title="Primary Color"
                        />
                        <span 
                          className="h-5 w-5 rounded-full border border-black/10 shadow-xs" 
                          style={{ backgroundColor: t.accent }} 
                          title="Accent Color"
                        />
                        <span 
                          className="h-5 w-5 rounded-full border border-black/10 shadow-xs" 
                          style={{ backgroundColor: t.bg }} 
                          title="Background Tint"
                        />
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>

    </div>
  );
}
