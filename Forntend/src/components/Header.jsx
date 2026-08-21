import React, { useState, useRef, useEffect } from 'react';
import { Bell, Menu, ShieldCheck, LogOut, PhoneCall, ChevronDown } from 'lucide-react';
import { useSafety } from '../context/SafetyContext';
import { useNavigate } from 'react-router-dom';

export default function Header({ onMenuClick }) {
  const { user, sosActivated, recentActivity, logout, notification, setNotification } = useSafety();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const navigate = useNavigate();
  
  const notifRef = useRef(null);
  const userMenuRef = useRef(null);

  // Close dropdowns on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const alerts = recentActivity.slice(0, 4);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-violet-100 bg-white/80 px-6 backdrop-blur-md">
      
      {/* Welcome & Verified Section (Left) */}
      <div className="flex items-center gap-4">
        {/* Hamburger Trigger for Mobile */}
        <button 
          onClick={onMenuClick}
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden sm:block">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-serif font-extrabold text-dusk-plum leading-none">Welcome, {user.name.split(' ')[0]}! 👋</h2>
            {/* Say what it means: Verified · College */}
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-mono font-bold text-meadow-green border border-emerald-100">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified · Thakur College
            </span>
          </div>
          <p className="text-[10px] font-mono text-slate-400 font-bold tracking-wider uppercase mt-1">
            Student Commute Portal
          </p>
        </div>

        {/* Small mobile welcome title */}
        <div className="sm:hidden">
          <h2 className="text-xs font-extrabold text-slate-800">{user.name.split(' ')[0]}</h2>
          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-meadow-green border border-emerald-100">
            ✓ Verified
          </span>
        </div>
      </div>

      {/* Right Side - Actions & User Account/Logout Menu */}
      <div className="flex items-center gap-3">
        
        {/* Notifications Dropdown */}
        <div className="relative" ref={notifRef}>
          <button 
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowUserMenu(false);
            }}
            className={`relative rounded-xl p-2.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-all ${
              sosActivated ? 'bg-red-50 text-ember-red hover:bg-red-100' : ''
            }`}
          >
            <Bell className="h-5 w-5" />
            <span className={`absolute right-2.5 top-2.5 h-2 w-2 rounded-full ${
              sosActivated ? 'bg-ember-red animate-ping' : 'bg-sunset-coral'
            }`} />
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2.5 w-80 origin-top-right rounded-3xl border border-violet-50 bg-white p-4 shadow-warm ring-1 ring-black/5 focus:outline-none z-50">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">Notifications</h3>
                <span className="rounded-full bg-blush-linen px-2 py-0.5 text-[9px] font-bold text-dusk-plum">
                  Real-time
                </span>
              </div>
              
              <div className="space-y-2.5">
                {alerts.map((alert) => (
                  <div key={alert.id} className="flex gap-3 rounded-2xl p-2 hover:bg-slate-50/70 transition-colors">
                    <div className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-xl ${
                      alert.event.includes("SOS") 
                        ? 'bg-red-50 text-ember-red' 
                        : 'bg-brand-50 text-dusk-plum'
                    }`}>
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold text-slate-800 truncate">{alert.event}</p>
                        <span className="text-[9px] font-semibold text-slate-400 font-mono">{alert.time}</span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">{alert.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Top Right User Menu Dropdown (Emergency Contact & Logout) */}
        <div className="relative border-l border-violet-100 pl-3" ref={userMenuRef}>
          <button
            onClick={() => {
              setShowUserMenu(!showUserMenu);
              setShowNotifications(false);
            }}
            className="flex items-center gap-2.5 rounded-xl bg-slate-100/80 hover:bg-violet-50 text-slate-700 hover:text-dusk-plum px-3 py-1.5 text-xs font-bold transition-all border border-slate-200/60 shadow-xs"
            title="Account & Emergency Options"
          >
            <img 
              src={user.avatar} 
              alt={user.name} 
              className="h-6 w-6 rounded-lg object-cover border border-violet-200"
            />
            <span className="hidden sm:inline text-slate-700 font-semibold">{user.name.split(' ')[0]}</span>
            <ChevronDown className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-200 ${showUserMenu ? 'rotate-180' : ''}`} />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 mt-2.5 w-56 origin-top-right rounded-2xl border border-violet-100 bg-white p-2 shadow-xl ring-1 ring-black/5 focus:outline-none z-50">
              <div className="px-3 py-2 border-b border-slate-100 mb-1">
                <p className="text-xs font-bold text-slate-800">{user.name}</p>
                <p className="text-[10px] text-slate-400 font-mono">ID: {user.institutionId}</p>
              </div>

              <button
                onClick={() => {
                  setShowUserMenu(false);
                  navigate('/contacts');
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-violet-50 hover:text-dusk-plum transition-colors text-left group"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100/60 text-dusk-plum group-hover:bg-dusk-plum group-hover:text-white transition-colors">
                  <PhoneCall className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-800 group-hover:text-dusk-plum transition-colors">Emergency Contact</div>
                  <div className="text-[10px] text-slate-400 font-normal">View contacts & SOS</div>
                </div>
              </button>

              <button
                onClick={() => {
                  setShowUserMenu(false);
                  handleLogout();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-red-50 hover:text-ember-red transition-colors text-left group mt-1"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 group-hover:bg-red-100 group-hover:text-ember-red transition-colors">
                  <LogOut className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-800 group-hover:text-ember-red transition-colors">Log Out</div>
                  <div className="text-[10px] text-slate-400 font-normal">End your session</div>
                </div>
              </button>
            </div>
          )}
        </div>

      </div>
    </header>

    {/* Premium Toast Notification Banner */}
    {notification && (
      <div className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 flex max-w-sm w-11/12 sm:w-full items-center gap-3 rounded-2xl border p-4 shadow-xl transition-all duration-300 ${
        notification.type === 'error'
          ? 'bg-rose-50 border-rose-100 text-rose-800 shadow-rose-100/50'
          : (notification.type === 'success' ? 'bg-emerald-50 border-emerald-100 text-emerald-800 shadow-emerald-100/50' : 'bg-sky-50 border-sky-100 text-sky-800 shadow-sky-100/50')
      }`}>
        <div className="flex-1 min-w-0">
          {notification.title && <p className="font-extrabold text-xs uppercase tracking-wide leading-none">{notification.title}</p>}
          <p className="text-xs font-semibold mt-1 leading-snug">{notification.message}</p>
        </div>
        <button 
          onClick={() => setNotification(null)} 
          className="text-slate-400 hover:text-slate-600 font-bold text-sm p-1 ml-auto cursor-pointer"
        >
          ✕
        </button>
      </div>
    )}
  </>
);
}

