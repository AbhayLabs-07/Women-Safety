import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Activity, Shield, User, Map, Users, MessageSquare, AlertTriangle, Star, Database, CheckSquare, TerminalSquare } from 'lucide-react';

// Placeholder imports for pages
import SystemHealth from './pages/SystemHealth';
import Authentication from './pages/Authentication';
import UserProfile from './pages/UserProfile';
import Journeys from './pages/Journeys';
import Matching from './pages/Matching';
import Chat from './pages/Chat';
import SOS from './pages/SOS';
import Ratings from './pages/Ratings';
import AdminVerification from './pages/AdminVerification';
import DatabaseMonitor from './pages/DatabaseMonitor';
import ApiInspector from './pages/ApiInspector';
import TestRunner from './pages/TestRunner';

const Sidebar = () => {
  const location = useLocation();
  const isActive = (path: string) => location.pathname === path ? 'active' : '';

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        Backend Verification
      </div>
      <div className="sidebar-nav">
        <Link to="/" className={`nav-item ${isActive('/')}`}>
          <Activity size={18} /> System Health
        </Link>
        <Link to="/auth" className={`nav-item ${isActive('/auth')}`}>
          <Shield size={18} /> Authentication
        </Link>
        <Link to="/profile" className={`nav-item ${isActive('/profile')}`}>
          <User size={18} /> User Profile
        </Link>
        <Link to="/journeys" className={`nav-item ${isActive('/journeys')}`}>
          <Map size={18} /> Journeys
        </Link>
        <Link to="/matching" className={`nav-item ${isActive('/matching')}`}>
          <Users size={18} /> Matching
        </Link>
        <Link to="/chat" className={`nav-item ${isActive('/chat')}`}>
          <MessageSquare size={18} /> Chat
        </Link>
        <Link to="/sos" className={`nav-item ${isActive('/sos')}`}>
          <AlertTriangle size={18} /> SOS
        </Link>
        <Link to="/ratings" className={`nav-item ${isActive('/ratings')}`}>
          <Star size={18} /> Ratings
        </Link>
        <Link to="/admin" className={`nav-item ${isActive('/admin')}`}>
          <Shield size={18} /> Admin Verification
        </Link>
        <Link to="/db" className={`nav-item ${isActive('/db')}`}>
          <Database size={18} /> Database Monitor
        </Link>
        <Link to="/tests" className={`nav-item ${isActive('/tests')}`}>
          <CheckSquare size={18} /> E2E Test Runner
        </Link>
        <Link to="/inspector" className={`nav-item ${isActive('/inspector')}`}>
          <TerminalSquare size={18} /> API Inspector
        </Link>
      </div>
    </div>
  );
};

const App = () => {
  return (
    <BrowserRouter>
      <div className="app-container">
        <Sidebar />
        <div className="main-content">
          <div className="page-content">
            <Routes>
              <Route path="/" element={<SystemHealth />} />
              <Route path="/auth" element={<Authentication />} />
              <Route path="/profile" element={<UserProfile />} />
              <Route path="/journeys" element={<Journeys />} />
              <Route path="/matching" element={<Matching />} />
              <Route path="/chat" element={<Chat />} />
              <Route path="/sos" element={<SOS />} />
              <Route path="/ratings" element={<Ratings />} />
              <Route path="/admin" element={<AdminVerification />} />
              <Route path="/db" element={<DatabaseMonitor />} />
              <Route path="/inspector" element={<ApiInspector />} />
              <Route path="/tests" element={<TestRunner />} />
              
              {/* Other routes placeholder */}
              <Route path="*" element={<div className="panel"><h1>Page Not Implemented Yet</h1><p>Working on it...</p></div>} />
            </Routes>
          </div>
        </div>
      </div>
    </BrowserRouter>
  );
};

export default App;
