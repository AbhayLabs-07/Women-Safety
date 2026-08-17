import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  AlertTriangle, 
  MessageSquare, 
  Compass, 
  Star, 
  User,
  X,
  ShieldCheck
} from 'lucide-react';
import { useSafety } from '../context/SafetyContext';

export default function Sidebar({ isOpen, onClose }) {
  const { sosActivated, user } = useSafety();
  const navigate = useNavigate();

  const menuItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'SOS', path: '/sos', icon: AlertTriangle, danger: true },
    { name: 'My Journeys', path: '/journeys', icon: Compass },
    { name: 'Companion Rating', path: '/rating', icon: Star },
  ];

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Drawer Container */}
      <aside 
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-violet-100 bg-white transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand/Logo Header */}
        <div className="flex h-16 items-center justify-between border-b border-violet-50 px-6">
          <div 
            onClick={() => { navigate('/'); onClose(); }} 
            className="cursor-pointer flex items-center gap-2"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-dusk-plum text-white shadow-md shadow-brand-500/20">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-serif font-extrabold text-dusk-plum tracking-tight text-base">Safety Together</h1>
              <p className="text-[9px] font-mono font-bold text-sunset-coral uppercase tracking-widest leading-none block mt-0.5">Companion · Trust</p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-50 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sidebar Nav Links */}
        <nav className="flex-1 space-y-1.5 px-3 py-6 overflow-y-auto custom-scrollbar">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.name}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) => {
                  const baseClass = "flex items-center gap-3 rounded-2xl px-4 py-3 text-xs font-bold transition-all duration-200 group border-l-4 border-transparent";
                  if (isActive) {
                    if (item.danger) {
                      return `${baseClass} bg-ember-red/5 text-ember-red border-l-ember-red`;
                    }
                    return `${baseClass} bg-dusk-plum/5 text-dusk-plum border-l-sunset-coral`;
                  } else {
                    if (item.danger && sosActivated) {
                      return `${baseClass} text-ember-red hover:bg-red-50/50 animate-pulse`;
                    }
                    return `${baseClass} text-slate-500 hover:bg-slate-50 hover:text-slate-800`;
                  }
                }}
              >
                {({ isActive }) => (
                  <>
                    <Icon className={`h-4.5 w-4.5 flex-shrink-0 transition-transform group-hover:scale-105 ${
                      isActive 
                        ? (item.danger ? 'text-ember-red' : 'text-dusk-plum') 
                        : (item.danger && sosActivated ? 'text-ember-red' : 'text-slate-400 group-hover:text-slate-600')
                    }`} />
                    <span className="flex-1">{item.name}</span>
                    {item.danger && sosActivated && (
                      <span className="flex h-2.5 w-2.5 rounded-full bg-ember-red animate-ping" />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Footer - Profile Section (Left Bottom Corner) */}
        <div className="border-t border-violet-50 p-3">
          <NavLink
            to="/profile"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-2xl p-2.5 transition-all group ${
                isActive ? 'bg-dusk-plum/10 text-dusk-plum border border-violet-200/60' : 'hover:bg-slate-50'
              }`
            }
          >
            <img 
              src={user.avatar} 
              alt={user.name} 
              className="h-10 w-10 rounded-xl border border-violet-100 bg-brand-50 object-cover shadow-sm group-hover:scale-105 transition-transform"
            />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-slate-800 truncate leading-snug group-hover:text-dusk-plum transition-colors">{user.name}</p>
              <p className="text-[10px] font-semibold text-slate-400 font-mono truncate leading-none mt-0.5">
                ID: {user.institutionId}
              </p>
            </div>
            <User className="h-4.5 w-4.5 text-slate-400 group-hover:text-dusk-plum transition-colors" />
          </NavLink>
        </div>
      </aside>
    </>
  );
}

