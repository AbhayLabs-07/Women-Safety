import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSafety } from '../context/SafetyContext';
import { 
  MapPin, 
  Clock, 
  Compass, 
  Navigation, 
  AlertTriangle, 
  CheckCircle, 
  Map as MapIcon, 
  Power,
  ShieldCheck,
  RefreshCw,
  ChevronLeft
} from 'lucide-react';
import axios from 'axios';

export default function LiveTracking() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { 
    user, 
    generateTrackingToken, 
    stopTrackingSession,
    activeTrackingSession,
    setActiveTrackingSession
  } = useSafety();

  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Consent and sharing states
  const [consentGranted, setConsentGranted] = useState(false);
  const [isLocSharing, setIsLocSharing] = useState(false);
  const [wsState, setWsState] = useState('DISCONNECTED'); // CONNECTING, CONNECTED, DISCONNECTED
  
  // Location details
  const [location, setLocation] = useState(null); // {latitude, longitude, accuracy, timestamp, speed, heading}
  const [lastUpdated, setLastUpdated] = useState(null); // Date object
  const [secondsAgo, setSecondsAgo] = useState(0);

  // References
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const userMarker = useRef(null);
  const watchIdRef = useRef(null);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const reconnectCountRef = useRef(0);

  // Base API configuration (derived for WebSockets)
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1';

  // Fetch session details on mount
  useEffect(() => {
    const fetchSession = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('access_token');
        const res = await axios.get(`${apiBaseUrl}/tracking/${sessionId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setSession(res.data);
        if (res.data.last_location) {
          setLocation(res.data.last_location);
          setLastUpdated(new Date(res.data.last_location_at || new Date()));
        }
        setError(null);
      } catch (err) {
        console.error("Failed to load tracking session details:", err);
        setError(err.response?.data?.detail || "Unauthorized to view this journey.");
      } finally {
        setLoading(false);
      }
    };
    fetchSession();

    return () => {
      cleanupSharing();
    };
  }, [sessionId]);

  // Clean up sharing when component unmounts
  const cleanupSharing = () => {
    if (watchIdRef.current) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
  };

  // Determine user role
  const isOwner = session && session.user_id === user?.user_id;

  // Initialize Leaflet Map
  useEffect(() => {
    if (!session || loading || error) return;

    // Check if Leaflet is loaded
    if (!window.L) {
      console.error("Leaflet is not loaded on the window object.");
      return;
    }

    if (!mapInstance.current && mapRef.current) {
      // Map initial center: Mumbai coordinates or last known location
      const initialLat = location?.latitude || 19.2056;
      const initialLng = location?.longitude || 72.8656;
      
      mapInstance.current = window.L.map(mapRef.current, {
        zoomControl: true
      }).setView([initialLat, initialLng], 15);

      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(mapInstance.current);
    }

    return () => {
      // Clean up map instance on destruction
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
  }, [session, loading, error]);

  // Update map marker when location changes
  useEffect(() => {
    if (!mapInstance.current || !location || !window.L) return;
    
    const lat = location.latitude;
    const lng = location.longitude;
    const position = [lat, lng];

    if (!userMarker.current) {
      // Create a premium custom styling dot marker
      const customIcon = window.L.divIcon({
        className: 'custom-gps-marker',
        html: `<div class="relative flex h-5 w-5">
          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
          <span class="relative inline-flex rounded-full h-5 w-5 bg-sunset-coral border-2 border-white shadow-md"></span>
        </div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      });

      userMarker.current = window.L.marker(position, { icon: customIcon }).addTo(mapInstance.current);
      userMarker.current.bindPopup(isOwner ? "Your Live Position" : `${session.user_id}'s Position`).openPopup();
    } else {
      userMarker.current.setLatLng(position);
    }

    // Auto-pan map view to recenter on current location
    mapInstance.current.panTo(position);
  }, [location, session]);

  // Keep track of how many seconds ago the location updated
  useEffect(() => {
    if (!lastUpdated) return;
    const interval = setInterval(() => {
      const diff = Math.floor((new Date() - lastUpdated) / 1000);
      setSecondsAgo(diff);
    }, 1000);
    return () => clearInterval(interval);
  }, [lastUpdated]);

  // Connection/Location Freshness State
  const getFreshnessState = () => {
    if (session?.status === 'COMPLETED') return { label: 'JOURNEY COMPLETED', color: 'bg-emerald-600 text-white border-emerald-700' };
    if (session?.status === 'EXPIRED') return { label: 'SESSION EXPIRED', color: 'bg-red-600 text-white border-red-700' };
    
    if (wsState === 'CONNECTING') return { label: 'CONNECTING...', color: 'bg-amber-500 text-white border-amber-600 animate-pulse' };
    if (wsState === 'DISCONNECTED') return { label: 'CONNECTION LOST', color: 'bg-rose-600 text-white border-rose-700 animate-pulse' };

    if (!location) return { label: 'WAITING FOR GPS...', color: 'bg-slate-500 text-white border-slate-600 animate-pulse' };
    if (secondsAgo <= 15) return { label: '🟢 LIVE', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
    if (secondsAgo <= 60) return { label: '🟡 CONNECTION UNSTABLE', color: 'bg-amber-100 text-amber-800 border-amber-200 animate-pulse' };
    return { label: '🔴 LOCATION UNAVAILABLE', color: 'bg-red-100 text-red-800 border-red-200' };
  };

  const freshness = getFreshnessState();

  // Explicit location sharing start
  const handleConsentConfirm = () => {
    setConsentGranted(true);
    startLocationSharing();
  };

  // Start GPS Tracking & WebSocket
  const startLocationSharing = async () => {
    if (!isOwner) return;
    setIsLocSharing(true);
    
    // 1. Establish WebSocket Connection
    connectWS();

    // 2. Start navigator.geolocation.watchPosition()
    if (navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const coords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: new Date(position.timestamp).toISOString(),
            speed: position.coords.speed,
            heading: position.coords.heading
          };

          // Update local state
          setLocation(coords);
          setLastUpdated(new Date());

          // Send update via WebSocket (NO credentials or tokens in data)
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(coords));
          }
        },
        (err) => {
          console.error("GPS Watch Position Error:", err);
          setError("Unable to retrieve GPS updates. Please verify device location services are enabled.");
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      );
    } else {
      setError("Native Geolocation is not supported by this browser.");
    }
  };

  // Connect WebSocket with temporary tracking token
  const connectWS = async () => {
    cleanupWS();
    setWsState('CONNECTING');

    try {
      // 1. Request temporary tracking token from REST API
      const res = await generateTrackingToken(sessionId);
      const token = res.tracking_token;

      // 2. Construct WS URL
      const wsProtocol = apiBaseUrl.startsWith('https') ? 'wss://' : 'ws://';
      const cleanHost = apiBaseUrl.replace(/^https?:\/\//, '');
      const wsUrl = `${wsProtocol}${cleanHost}/tracking/ws/${sessionId}?token=${token}`;

      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onopen = () => {
        setWsState('CONNECTED');
        reconnectCountRef.current = 0; // reset retry counter
      };

      wsRef.current.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'location_update') {
            setLocation(msg.location);
            setLastUpdated(new Date());
          } else if (msg.type === 'session_ended') {
            setSession(prev => prev ? { ...prev, status: 'COMPLETED' } : null);
            cleanupSharing();
          }
        } catch (e) {
          console.error("Error parsing socket JSON:", e);
        }
      };

      wsRef.current.onclose = () => {
        setWsState('DISCONNECTED');
        attemptReconnect();
      };

      wsRef.current.onerror = (e) => {
        console.error("WebSocket Connection Error:", e);
        setWsState('DISCONNECTED');
      };

    } catch (err) {
      console.error("Failed to generate WebSocket credentials:", err);
      setWsState('DISCONNECTED');
      attemptReconnect();
    }
  };

  const cleanupWS = () => {
    if (wsRef.current) {
      wsRef.current.onclose = null; // prevent loops
      wsRef.current.close();
      wsRef.current = null;
    }
  };

  // WebSocket Connection Backoff Strategy (2s, 5s, 10s, 20s)
  const attemptReconnect = () => {
    // If completed/expired, or owner has stopped sharing, do not reconnect
    if (session?.status === 'COMPLETED' || session?.status === 'EXPIRED') return;
    
    // Stop reconnecting after 10 failed attempts to prevent resource leaks
    if (reconnectCountRef.current >= 10) {
      console.error("WebSocket reconnection attempts exceeded maximum limit.");
      return;
    }

    const intervals = [2000, 5000, 10000, 20000];
    const delay = intervals[Math.min(reconnectCountRef.current, intervals.length - 1)];
    reconnectCountRef.current += 1;

    console.log(`Scheduling WebSocket reconnect in ${delay / 1000}s... (Attempt #${reconnectCountRef.current})`);
    
    reconnectTimeoutRef.current = setTimeout(() => {
      // Reconnect requires a fresh token (which is fetched inside connectWS)
      connectWS();
    }, delay);
  };

  // Triggered for non-sharing user (Companion) on mount to connect WebSocket
  useEffect(() => {
    if (!session || loading || error || isOwner) return;
    // Companion just connects to receive coordinates
    connectWS();
    return () => {
      cleanupWS();
    };
  }, [session, isOwner]);

  // Stop sharing location
  const handleStopSharing = async () => {
    if (!session) return;
    try {
      cleanupSharing();
      await stopTrackingSession(session.session_id);
      setActiveTrackingSession(null);
      navigate('/dashboard');
    } catch (err) {
      console.error("Failed to stop tracking session:", err);
      alert("Error ending location sharing: " + (err.response?.data?.detail || err.message));
    }
  };

  if (loading) {
    return (
      <div className="flex h-[80vh] flex-col items-center justify-center text-dusk-plum">
        <RefreshCw className="animate-spin h-10 w-10 mb-3" />
        <p className="text-xs font-bold font-mono">Loading Live Location Tracking Console...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-xl mx-auto mt-10 rounded-[28px] border border-violet-100 bg-white p-8 text-center shadow-warm-card space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-rose-600 mx-auto">
          <AlertTriangle size={24} />
        </div>
        <h3 className="text-lg font-bold text-slate-800">Authorization Failure</h3>
        <p className="text-xs text-slate-500 font-semibold leading-relaxed">
          {error}
        </p>
        <button
          onClick={() => navigate('/dashboard')}
          className="rounded-full bg-dusk-plum hover:bg-brand-600 text-white px-6 py-2.5 text-xs font-bold transition-all flex items-center justify-center gap-1 mx-auto cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Back to Dashboard</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-10">
      
      {/* Consent Popup Card for Owner */}
      {isOwner && !consentGranted && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="rounded-[28px] border border-violet-100 bg-white p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 animate-in fade-in zoom-in duration-200">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-sunset-coral">
              <Compass className="h-6 w-6 animate-pulse" />
            </div>
            <div>
              <h3 className="text-lg font-serif font-extrabold text-dusk-plum">Share Live Location?</h3>
              <p className="text-xs text-slate-600 font-semibold leading-relaxed mt-2">
                Safe Woman needs your location while your journey is active so your selected companion ({session.companion_id}) can follow your journey in real time on a live map.
              </p>
              <p className="text-[10px] text-slate-400 font-medium leading-relaxed mt-2.5">
                Note: GPS updates are sent securely over WebSockets and stored transiently (only latest point kept). Sharing ceases completely when stopped.
              </p>
            </div>
            <div className="flex gap-3 border-t border-slate-100 pt-4">
              <button
                onClick={handleConsentConfirm}
                className="flex-1 rounded-full bg-sunset-coral hover:bg-rose-500 text-white py-2.5 text-xs font-bold shadow-md transition-colors cursor-pointer"
              >
                Consent & Start Sharing
              </button>
              <button
                onClick={() => navigate('/dashboard')}
                className="rounded-full border border-slate-200 hover:bg-slate-50 text-slate-600 px-5 py-2.5 text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Console Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Left Control Panel */}
        <div className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-sm space-y-4 h-fit">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">Journey Tracker</h3>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-extrabold border ${freshness.color}`}>
              {freshness.label}
            </span>
          </div>

          <div className="space-y-3.5">
            <div>
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Destination</p>
              <h4 className="font-bold text-slate-700 text-xs mt-1.5 truncate flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-sunset-coral shrink-0" />
                {session.destination}
              </h4>
            </div>

            <div>
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none">Matched Companion</p>
              <h4 className="font-bold text-slate-700 text-xs mt-1.5 truncate flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-meadow-green shrink-0" />
                {isOwner ? session.companion_id : session.user_id}
              </h4>
            </div>

            {location && (
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-[10px] font-bold text-slate-400 font-mono">
                {location.speed !== null && (
                  <div>Speed: {Math.round(location.speed * 3.6)} km/h</div>
                )}
                {location.accuracy !== null && (
                  <div>Accuracy: ±{Math.round(location.accuracy)}m</div>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 text-[11px] font-bold text-slate-500 flex justify-between items-center">
              <span>Last updated:</span>
              <span className="font-mono text-slate-600">
                {lastUpdated ? `${secondsAgo}s ago` : 'Never'}
              </span>
            </div>

            {/* Privacy note */}
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 text-[10px] font-semibold text-slate-400 leading-relaxed">
              <strong>Device Notice:</strong> Keep Safe Woman active during your journey for continuous live location sharing. Location sharing ceases completely when stopped.
            </div>

            {isOwner ? (
              <button
                onClick={handleStopSharing}
                className="w-full mt-2 rounded-full bg-sunset-coral hover:bg-rose-500 text-white py-2.5 text-xs font-bold shadow-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Power className="h-4 w-4" />
                <span>Stop Sharing Location</span>
              </button>
            ) : (
              <button
                onClick={() => navigate('/dashboard')}
                className="w-full mt-2 rounded-full border border-slate-200 hover:bg-slate-50 text-slate-600 py-2.5 text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Back to Dashboard</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Map View */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-[28px] border border-violet-100 bg-white p-3 shadow-warm-card relative overflow-hidden">
            
            {/* Embedded Live Map Div */}
            <div 
              ref={mapRef} 
              id="map-container"
              className="w-full rounded-[20px] bg-slate-100 overflow-hidden relative border border-slate-100"
              style={{ height: '480px', zIndex: 1 }}
            />

            {/* Custom styling override stylesheet injected dynamically to guarantee leaflet CSS renders custom div markers beautifully */}
            <style>{`
              .custom-gps-marker {
                background: transparent;
                border: none;
              }
              .leaflet-container {
                font-family: inherit;
              }
            `}</style>
          </div>
        </div>

      </div>

    </div>
  );
}
