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
  const [gpsError, setGpsError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [useLeafletFallback, setUseLeafletFallback] = useState(false);
  
  // Consent and sharing states
  const [consentGranted, setConsentGranted] = useState(false);
  const [isLocSharing, setIsLocSharing] = useState(false);
  const [wsState, setWsState] = useState('DISCONNECTED'); // CONNECTING, CONNECTED, DISCONNECTED
  
  // Location details
  const [location, setLocation] = useState(null); // {latitude, longitude, accuracy, timestamp, speed, heading}
  const [lastUpdated, setLastUpdated] = useState(null); // Date object
  const [secondsAgo, setSecondsAgo] = useState(0);

  // Google Maps load state
  const [mapsLoaded, setMapsLoaded] = useState(false);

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
    cleanupWS();
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
  };

  // Determine user role
  const isOwner = session && session.user_id === user?.user_id;

  // Load Google Maps Script Dynamically
  useEffect(() => {
    window.gm_authFailure = () => {
      console.warn("Google Maps authentication failed. Falling back to Leaflet Map.");
      setUseLeafletFallback(true);
    };

    if (window.google && window.google.maps) {
      setMapsLoaded(true);
      return;
    }

    const existingScript = document.getElementById('google-maps-api-script');
    if (existingScript) {
      const handleLoad = () => setMapsLoaded(true);
      existingScript.addEventListener('load', handleLoad);
      return () => {
        existingScript.removeEventListener('load', handleLoad);
      };
    }

    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
    const script = document.createElement('script');
    script.id = 'google-maps-api-script';
    script.src = apiKey 
      ? `https://maps.googleapis.com/maps/api/js?key=${apiKey}`
      : `https://maps.googleapis.com/maps/api/js`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      setMapsLoaded(true);
    };
    script.onerror = (e) => {
      console.error("Google Maps failed to load", e);
    };
    document.head.appendChild(script);
  }, []);

  // Initialize Google Map
  useEffect(() => {
    if (!session || loading || error || !mapsLoaded || useLeafletFallback) return;

    if (!mapInstance.current && mapRef.current && window.google) {
      const initialLat = location?.latitude || 19.2056;
      const initialLng = location?.longitude || 72.8656;
      
      mapInstance.current = new window.google.maps.Map(mapRef.current, {
        center: { lat: initialLat, lng: initialLng },
        zoom: 15,
        mapTypeControl: false,
        fullscreenControl: false,
        streetViewControl: false,
        zoomControl: true,
        styles: [
          {
            "featureType": "all",
            "elementType": "labels.text.fill",
            "stylers": [{ "color": "#7c93a3" }]
          },
          {
            "featureType": "administrative.country",
            "elementType": "geometry.stroke",
            "stylers": [{ "color": "#e0e0e0" }]
          },
          {
            "featureType": "landscape",
            "elementType": "geometry.fill",
            "stylers": [{ "color": "#f8f9fa" }]
          },
          {
            "featureType": "poi",
            "elementType": "geometry.fill",
            "stylers": [{ "color": "#f1f3f4" }]
          },
          {
            "featureType": "road",
            "elementType": "geometry.fill",
            "stylers": [{ "color": "#ffffff" }]
          },
          {
            "featureType": "road.local",
            "elementType": "geometry.fill",
            "stylers": [{ "color": "#ffffff" }]
          },
          {
            "featureType": "water",
            "elementType": "geometry.fill",
            "stylers": [{ "color": "#e4f1fe" }]
          }
        ]
      });
    }

    return () => {
      if (userMarker.current) {
        userMarker.current.setMap(null);
        userMarker.current = null;
      }
      mapInstance.current = null;
    };
  }, [session, loading, error, mapsLoaded]);

  // Update map marker when location changes
  useEffect(() => {
    if (useLeafletFallback) {
      if (mapInstance.current && window.L && location) {
        const lat = location.latitude;
        const lng = location.longitude;
        mapInstance.current.setView([lat, lng]);
        if (userMarker.current) {
          userMarker.current.setLatLng([lat, lng]);
        }
      }
      return;
    }
    if (!mapInstance.current || !location || !window.google || !mapsLoaded) return;
    
    const lat = location.latitude;
    const lng = location.longitude;
    const position = { lat, lng };

    const svgIcon = {
      url: 'data:image/svg+xml;utf-8,' + encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="14" fill="rgba(244, 63, 94, 0.25)" />
          <circle cx="16" cy="16" r="7" fill="#F43F5E" stroke="#FFFFFF" stroke-width="2" />
        </svg>
      `),
      size: new window.google.maps.Size(32, 32),
      origin: new window.google.maps.Point(0, 0),
      anchor: new window.google.maps.Point(16, 16),
    };

    if (!userMarker.current) {
      userMarker.current = new window.google.maps.Marker({
        position: position,
        map: mapInstance.current,
        title: isOwner ? "Your Live Position" : `${session?.user_id || 'User'}'s Position`,
        icon: svgIcon
      });

      const infoWindow = new window.google.maps.InfoWindow({
        content: `<div style="font-family: inherit; font-size: 11px; font-weight: bold; color: #1e1b4b; padding: 4px;">${
          isOwner ? "Your Live Position" : `${session?.user_id || 'User'}'s Position`
        }</div>`
      });

      userMarker.current.addListener('click', () => {
        infoWindow.open(mapInstance.current, userMarker.current);
      });
      
      infoWindow.open(mapInstance.current, userMarker.current);
    } else {
      userMarker.current.setPosition(position);
    }

    mapInstance.current.panTo(position);
  }, [location, session, mapsLoaded]);

  // Initialize Leaflet Map as fallback
  useEffect(() => {
    if (!useLeafletFallback || !location || !mapRef.current) return;
    
    if (!window.L) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
      
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => {
        initLeafletMap();
      };
      document.head.appendChild(script);
    } else {
      initLeafletMap();
    }
    
    function initLeafletMap() {
      if (!mapInstance.current && window.L) {
        const lat = location.latitude || 19.2056;
        const lng = location.longitude || 72.8656;
        
        mapRef.current.innerHTML = '';
        const mapContainer = document.createElement('div');
        mapContainer.style.width = '100%';
        mapContainer.style.height = '100%';
        mapRef.current.appendChild(mapContainer);
        
        mapInstance.current = window.L.map(mapContainer).setView([lat, lng], 15);
        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap'
        }).addTo(mapInstance.current);
        
        userMarker.current = window.L.marker([lat, lng]).addTo(mapInstance.current)
          .bindPopup(isOwner ? "Your Live Position" : `${session?.user_id || 'User'}'s Position`)
          .openPopup();
      }
    }
  }, [useLeafletFallback, location, session]);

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

  // Start GPS Tracking & WebSocket with robust retry fallback
  const startLocationSharing = async () => {
    setIsLocSharing(true);
    setGpsError(null);
    
    // 1. Establish WebSocket Connection
    connectWS();

    const handleGpsSuccess = (position) => {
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
      setGpsError(null);

      // Send update via WebSocket if owner (NO credentials or tokens in data)
      if (isOwner && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify(coords));
      }
    };

    const handleGpsError = (err) => {
      console.error("GPS Watch Position Error:", err);
      let errorMsg = "Unable to retrieve GPS updates.";
      if (err.code === 1) {
        errorMsg = "Location permission denied. Please allow location access in your browser settings.";
      } else if (err.code === 2) {
        errorMsg = "Position unavailable. Please check that location services/GPS are enabled on your device.";
      } else if (err.code === 3) {
        errorMsg = "GPS connection timeout. Retrying with lower accuracy settings...";
        
        // Timeout: fallback to lower accuracy geolocation watch
        if (watchIdRef.current) {
          navigator.geolocation.clearWatch(watchIdRef.current);
        }
        watchIdRef.current = navigator.geolocation.watchPosition(
          handleGpsSuccess,
          (fallbackErr) => {
            console.error("Fallback GPS error:", fallbackErr);
            setGpsError("Unable to retrieve GPS updates. Position unavailable or timed out.");
          },
          {
            enableHighAccuracy: false,
            timeout: 25000,
            maximumAge: 5000
          }
        );
        setGpsError(errorMsg);
        return;
      }
      setGpsError(errorMsg);
    };

    // 2. Start navigator.geolocation.watchPosition()
    if (navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        handleGpsSuccess,
        handleGpsError,
        {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 0
        }
      );
    } else {
      setGpsError("Native Geolocation is not supported by this browser.");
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
            // Peer tracking disabled for privacy. Users track their own local coordinates.
            // setLocation(msg.location);
            // setLastUpdated(new Date());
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

  function cleanupWS() {
    if (wsRef.current) {
      wsRef.current.onclose = null; // prevent loops
      wsRef.current.close();
      wsRef.current = null;
    }
  }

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

  // Redundant companion websocket listener removed (now handled dynamically via consent)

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
      
      {/* Consent Popup Card */}
      {!consentGranted && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="rounded-[28px] border border-violet-100 bg-white p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 animate-in fade-in zoom-in duration-200">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-sunset-coral">
              <Compass className="h-6 w-6 animate-pulse" />
            </div>
            <div>
              <h3 className="text-lg font-serif font-extrabold text-dusk-plum">Share Live Location?</h3>
              <p className="text-xs text-slate-600 font-semibold leading-relaxed mt-2">
                Safe Woman needs your location while your journey is active to display your live position on the tracking map.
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

      {gpsError && (
        <div className="rounded-[20px] border border-amber-100 bg-amber-50 p-4 text-xs font-bold text-amber-800 flex items-center gap-2.5 shadow-xs">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 animate-pulse" />
          <div>
            <span className="font-extrabold uppercase mr-1.5">GPS Notice:</span>
            {gpsError}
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
                onClick={() => {
                  cleanupSharing();
                  navigate('/dashboard');
                }}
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

            {/* Styling overrides for Google Map components */}
            <style>{`
              .gm-style {
                font-family: inherit !important;
              }
            `}</style>
          </div>
        </div>

      </div>

    </div>
  );
}
