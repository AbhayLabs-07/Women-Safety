import React, { useState } from 'react';
import { HashRouter as Router, Routes, Route, Outlet } from 'react-router-dom';
import { SafetyProvider } from './context/SafetyContext';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ChatPopup from './components/ChatPopup';
import LandingPage from './pages/LandingPage';
import Dashboard from './pages/Dashboard';
import CompanionMode from './pages/CompanionMode';
import Chatbox from './pages/Chatbox';
import SOS from './pages/SOS';
import Journeys from './pages/Journeys';
import Rating from './pages/Rating';
import Profile from './pages/Profile';
import EmergencyContacts from './pages/EmergencyContacts';

// Layout wrapper for dashboard commuter pages
function DashboardLayout({ sidebarOpen, setSidebarOpen }) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-blush-linen">
      {/* Left Navigation Sidebar Drawer */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      {/* Main App Layout Pane */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Toolbar Header */}
        <Header onMenuClick={() => setSidebarOpen(true)} />
        
        {/* Scrollable Router Viewport */}
        <main className="flex-1 overflow-y-auto p-2 sm:p-3 custom-scrollbar bg-blush-linen">
          <Outlet />
        </main>

        {/* Floating Chat Popup (visible when companion matched) */}
        <ChatPopup />
      </div>
    </div>
  );
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <SafetyProvider>
      <Router>
        <Routes>
          {/* Onboarding Explainer Landing Page (No Sidebar/Header) */}
          <Route path="/" element={<LandingPage />} />
          
          {/* Inner Commute Dashboard Console with Layout Wrapper */}
          <Route element={<DashboardLayout sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/companion-mode" element={<CompanionMode />} />
            <Route path="/chat" element={<Chatbox />} />
            <Route path="/sos" element={<SOS />} />
            <Route path="/journeys" element={<Journeys />} />
            <Route path="/rating" element={<Rating />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/contacts" element={<EmergencyContacts />} />
          </Route>
        </Routes>
      </Router>
    </SafetyProvider>
  );
}
