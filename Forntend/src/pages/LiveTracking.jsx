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
  ChevronLeft,
  Target
} from 'lucide-react';
import axios from 'axios';

// Haversine formula to calculate approximate straight-line distance in meters
function getHaversineDistance(lat1, lon1, lat2, lon2) {
  if (lat1 === undefined || lon1 === undefined || lat2 === undefined || lon2 === undefined) return null;
  if (lat1 === null || lon1 === null || lat2 === null || lon2 === null) return null;
  const R = 6371e3; // Earth radius in meters
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaPhi = (lat2 - lat1) * Math.PI / 180;
  const deltaLambda = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // distance in meters
}

export default function LiveTracking() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { 
    user, 
    generateTrackingToken, 
    stopTrackingSession,
    activeTrackingSession,
    setActiveTrackingSession,
    showToast
  } = useSafety();

  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);
  const [gpsError, setGpsError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [useLeafletFallback, setUseLeafletFallback] = useState(false);
  
  // Consent and sharing states
  const [myConsent, setMyConsent] = useState(false);
  const [peerConsent, setPeerConsent] = useState(false);
  const [wsState, setWsState] = useState('DISCONNECTED'); // CONNECTING, CONNECTED, DISCONNECTED
  
  // Location details
  const [myLocation, setMyLocation] = useState(null); 
  const [peerLocation, setPeerLocation] = useState(null); 
  const [meetingPoint, setMeetingPoint] = useState(null); 

  // Location timestamps and freshness indicators
  const [myLastUpdated, setMyLastUpdated] = useState(null); 
  const [peerLastUpdated, setPeerLastUpdated] = useState(null); 
  const [mySecondsAgo, setMySecondsAgo] = useState(0);
  const [peerSecondsAgo, setPeerSecondsAgo] = useState(0);

  // Google Maps load state
  const [mapsLoaded, setMapsLoaded] = useState(false);

  // References
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const watchIdRef = useRef(null);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const reconnectCountRef = useRef(0);
  const lastSentTimeRef = useRef(0);

  const googleMarkers = useRef({ user: null, peer: null, meeting: null });
  const leafletMarkers = useRef({ user: null, peer: null, meeting: null });

  // Base API configuration (derived for WebSockets)
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1';
  const currentUserId = localStorage.getItem('user_id');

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
        
        const owner = res.data.user_id === currentUserId;
        setMyConsent(owner ? res.data.user_location_sharing : res.data.companion_location_sharing);
        setPeerConsent(owner ? res.data.companion_location_sharing : res.data.user_location_sharing);
        
        setMyLocation(owner ? res.data.user_location : res.data.companion_location);
        setPeerLocation(owner ? res.data.companion_location : res.data.user_location);
        setMeetingPoint(res.data.meeting_point);

        if (owner && res.data.user_location_updated_at) {
          setMyLastUpdated(new Date(res.data.user_location_updated_at));
        } else if (!owner && res.data.companion_location_updated_at) {
          setMyLastUpdated(new Date(res.data.companion_location_updated_at));
        }

        if (owner && res.data.companion_location_updated_at) {
          setPeerLastUpdated(new Date(res.data.companion_location_updated_at));
        } else if (!owner && res.data.user_location_updated_at) {
          setPeerLastUpdated(new Date(res.data.user_location_updated_at));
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
  const isOwner = session && session.user_id === currentUserId;

  // Load Google Maps Script Dynamically
  useEffect(() => {
    window.gm_authFailure = () => {
      console.warn("Google Maps authentication failed. Falling back to Leaflet Map.");
      window.googleMapsAuthFailed = true;
      setUseLeafletFallback(true);
    };

    if (window.googleMapsAuthFailed) {
      setUseLeafletFallback(true);
      return;
    }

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
      ? `https://maps.googleapis.com/maps/api/js?key=${apiKey}&loading=async`
      : `https://maps.googleapis.com/maps/api/js?loading=async`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      setMapsLoaded(true);
    };
    script.onerror = (e) => {
      console.error("Google Maps failed to load", e);
      window.googleMapsAuthFailed = true;
      setUseLeafletFallback(true);
    };
    document.head.appendChild(script);
  }, []);

  // Initialize Map
  useEffect(() => {
    if (!session || loading || error) return;

    if (!useLeafletFallback && mapsLoaded && !mapInstance.current && mapRef.current && window.google) {
      const initialLat = myLocation?.latitude || peerLocation?.latitude || meetingPoint?.latitude || 19.2056;
      const initialLng = myLocation?.longitude || peerLocation?.longitude || meetingPoint?.longitude || 72.8656;
      
      try {
        mapInstance.current = new window.google.maps.Map(mapRef.current, {
          center: { lat: initialLat, lng: initialLng },
          zoom: 15,
          mapTypeControl: false,
          fullscreenControl: false,
          streetViewControl: false,
          zoomControl: true,
          styles: [
            { "featureType": "all", "elementType": "labels.text.fill", "stylers": [{ "color": "#7c93a3" }] },
            { "featureType": "administrative.country", "elementType": "geometry.stroke", "stylers": [{ "color": "#e0e0e0" }] },
            { "featureType": "landscape", "elementType": "geometry.fill", "stylers": [{ "color": "#f8f9fa" }] },
            { "featureType": "poi", "elementType": "geometry.fill", "stylers": [{ "color": "#f1f3f4" }] },
            { "featureType": "road", "elementType": "geometry.fill", "stylers": [{ "color": "#ffffff" }] },
            { "featureType": "road.local", "elementType": "geometry.fill", "stylers": [{ "color": "#ffffff" }] },
            { "featureType": "water", "elementType": "geometry.fill", "stylers": [{ "color": "#e4f1fe" }] }
          ]
        });

        // Add map click listener to set meeting point
        mapInstance.current.addListener('click', (e) => {
          if (e.latLng) {
            handleSetMeetingPoint(e.latLng.lat(), e.latLng.lng());
          }
        });
      } catch (err) {
        console.error("Error creating Google Map instance:", err);
        window.googleMapsAuthFailed = true;
        setUseLeafletFallback(true);
      }
    }

    return () => {
      if (googleMarkers.current.user) googleMarkers.current.user.setMap(null);
      if (googleMarkers.current.peer) googleMarkers.current.peer.setMap(null);
      if (googleMarkers.current.meeting) googleMarkers.current.meeting.setMap(null);
      googleMarkers.current = { user: null, peer: null, meeting: null };
      mapInstance.current = null;
    };
  }, [session, loading, error, mapsLoaded, useLeafletFallback]);

  // Leaflet Map Initialization Fallback
  useEffect(() => {
    if (!useLeafletFallback || !mapRef.current || loading || error) return;
    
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
        const initialLat = myLocation?.latitude || peerLocation?.latitude || meetingPoint?.latitude || 19.2056;
        const initialLng = myLocation?.longitude || peerLocation?.longitude || meetingPoint?.longitude || 72.8656;
        
        mapRef.current.innerHTML = '';
        const mapContainer = document.createElement('div');
        mapContainer.style.width = '100%';
        mapContainer.style.height = '100%';
        mapRef.current.appendChild(mapContainer);
        
        mapInstance.current = window.L.map(mapContainer).setView([initialLat, initialLng], 15);
        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap'
        }).addTo(mapInstance.current);

        mapInstance.current.on('click', (e) => {
          handleSetMeetingPoint(e.latlng.lat, e.latlng.lng);
        });
      }
    }

    return () => {
      if (leafletMarkers.current.user) leafletMarkers.current.user.remove();
      if (leafletMarkers.current.peer) leafletMarkers.current.peer.remove();
      if (leafletMarkers.current.meeting) leafletMarkers.current.meeting.remove();
      leafletMarkers.current = { user: null, peer: null, meeting: null };
      mapInstance.current = null;
    };
  }, [useLeafletFallback, loading, error]);

  // Update Map Markers & fit bounds conditionally
  useEffect(() => {
    if (!mapInstance.current) return;

    if (useLeafletFallback && window.L) {
      // Leaflet marker updates
      
      // 1. User
      if (myLocation && myConsent) {
        const latlng = [myLocation.latitude, myLocation.longitude];
        if (!leafletMarkers.current.user) {
          const userIcon = window.L.divIcon({
            className: 'custom-leaflet-marker',
            html: `<div class="flex flex-col items-center">
                     <div class="h-4.5 w-4.5 bg-emerald-500 rounded-full border-2 border-white shadow-md animate-pulse"></div>
                     <div class="bg-emerald-600 text-white font-extrabold text-[9px] px-1.5 py-0.5 rounded shadow-sm mt-0.5 whitespace-nowrap">🟢 You</div>
                   </div>`,
            iconSize: [40, 40],
            iconAnchor: [20, 20]
          });
          leafletMarkers.current.user = window.L.marker(latlng, { icon: userIcon }).addTo(mapInstance.current);
        } else {
          leafletMarkers.current.user.setLatLng(latlng);
        }
      } else {
        if (leafletMarkers.current.user) {
          leafletMarkers.current.user.remove();
          leafletMarkers.current.user = null;
        }
      }

      // 2. Peer (Companion)
      if (peerLocation && peerConsent) {
        const latlng = [peerLocation.latitude, peerLocation.longitude];
        if (!leafletMarkers.current.peer) {
          const peerIcon = window.L.divIcon({
            className: 'custom-leaflet-marker',
            html: `<div class="flex flex-col items-center">
                     <div class="h-4.5 w-4.5 bg-blue-500 rounded-full border-2 border-white shadow-md animate-pulse"></div>
                     <div class="bg-blue-600 text-white font-extrabold text-[9px] px-1.5 py-0.5 rounded shadow-sm mt-0.5 whitespace-nowrap">🔵 Companion</div>
                   </div>`,
            iconSize: [40, 40],
            iconAnchor: [20, 20]
          });
          leafletMarkers.current.peer = window.L.marker(latlng, { icon: peerIcon }).addTo(mapInstance.current);
        } else {
          leafletMarkers.current.peer.setLatLng(latlng);
        }
      } else {
        if (leafletMarkers.current.peer) {
          leafletMarkers.current.peer.remove();
          leafletMarkers.current.peer = null;
        }
      }

      // 3. Meeting point
      if (meetingPoint) {
        const latlng = [meetingPoint.latitude, meetingPoint.longitude];
        if (!leafletMarkers.current.meeting) {
          const meetingIcon = window.L.divIcon({
            className: 'custom-leaflet-marker',
            html: `<div class="flex flex-col items-center">
                     <div class="text-xl">📍</div>
                     <div class="bg-rose-600 text-white font-extrabold text-[9px] px-1.5 py-0.5 rounded shadow-sm mt-0.5 whitespace-nowrap">Meeting Point</div>
                   </div>`,
            iconSize: [40, 40],
            iconAnchor: [20, 30]
          });
          leafletMarkers.current.meeting = window.L.marker(latlng, { icon: meetingIcon }).addTo(mapInstance.current);
        } else {
          leafletMarkers.current.meeting.setLatLng(latlng);
        }
      } else {
        if (leafletMarkers.current.meeting) {
          leafletMarkers.current.meeting.remove();
          leafletMarkers.current.meeting = null;
        }
      }

    } else if (window.google && mapsLoaded) {
      // Google map marker updates
      
      // 1. User
      if (myLocation && myConsent) {
        const pos = { lat: myLocation.latitude, lng: myLocation.longitude };
        if (!googleMarkers.current.user) {
          googleMarkers.current.user = new window.google.maps.Marker({
            position: pos,
            map: mapInstance.current,
            title: "You",
            icon: {
              url: 'data:image/svg+xml;utf-8,' + encodeURIComponent(`
                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42">
                  <circle cx="16" cy="16" r="14" fill="rgba(16, 185, 129, 0.25)" />
                  <circle cx="16" cy="16" r="7" fill="#10B981" stroke="#FFFFFF" stroke-width="2" />
                  <text x="16" y="38" font-size="8" font-weight="bold" fill="#047857" text-anchor="middle">🟢 YOU</text>
                </svg>
              `),
              size: new window.google.maps.Size(32, 42),
              anchor: new window.google.maps.Point(16, 16)
            }
          });
        } else {
          googleMarkers.current.user.setPosition(pos);
        }
      } else {
        if (googleMarkers.current.user) {
          googleMarkers.current.user.setMap(null);
          googleMarkers.current.user = null;
        }
      }

      // 2. Peer (Companion)
      if (peerLocation && peerConsent) {
        const pos = { lat: peerLocation.latitude, lng: peerLocation.longitude };
        if (!googleMarkers.current.peer) {
          googleMarkers.current.peer = new window.google.maps.Marker({
            position: pos,
            map: mapInstance.current,
            title: "Companion",
            icon: {
              url: 'data:image/svg+xml;utf-8,' + encodeURIComponent(`
                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42">
                  <circle cx="16" cy="16" r="14" fill="rgba(59, 130, 246, 0.25)" />
                  <circle cx="16" cy="16" r="7" fill="#3B82F6" stroke="#FFFFFF" stroke-width="2" />
                  <text x="16" y="38" font-size="8" font-weight="bold" fill="#1D4ED8" text-anchor="middle">🔵 COMPANION</text>
                </svg>
              `),
              size: new window.google.maps.Size(32, 42),
              anchor: new window.google.maps.Point(16, 16)
            }
          });
        } else {
          googleMarkers.current.peer.setPosition(pos);
        }
      } else {
        if (googleMarkers.current.peer) {
          googleMarkers.current.peer.setMap(null);
          googleMarkers.current.peer = null;
        }
      }

      // 3. Meeting point
      if (meetingPoint) {
        const pos = { lat: meetingPoint.latitude, lng: meetingPoint.longitude };
        if (!googleMarkers.current.meeting) {
          googleMarkers.current.meeting = new window.google.maps.Marker({
            position: pos,
            map: mapInstance.current,
            title: "Meeting Point",
            icon: {
              url: 'data:image/svg+xml;utf-8,' + encodeURIComponent(`
                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42">
                  <text x="16" y="24" font-size="20" text-anchor="middle">📍</text>
                  <text x="16" y="38" font-size="8" font-weight="bold" fill="#E11D48" text-anchor="middle">MEETING</text>
                </svg>
              `),
              size: new window.google.maps.Size(32, 42),
              anchor: new window.google.maps.Point(16, 30)
            }
          });
        } else {
          googleMarkers.current.meeting.setPosition(pos);
        }
      } else {
        if (googleMarkers.current.meeting) {
          googleMarkers.current.meeting.setMap(null);
          googleMarkers.current.meeting = null;
        }
      }
    }
  }, [myLocation, peerLocation, meetingPoint, myConsent, peerConsent, mapsLoaded, useLeafletFallback]);

  // Connect WebSocket to listen to events
  useEffect(() => {
    if (!session || session.status !== 'ACTIVE') return;
    
    connectWS();
    
    return () => {
      cleanupWS();
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };
  }, [sessionId, session?.status]);

  // Connect WS with token
  const connectWS = async () => {
    cleanupWS();
    setWsState('CONNECTING');

    try {
      const res = await generateTrackingToken(sessionId);
      const token = res.tracking_token;

      const wsProtocol = apiBaseUrl.startsWith('https') ? 'wss://' : 'ws://';
      const cleanHost = apiBaseUrl.replace(/^https?:\/\//, '');
      const wsUrl = `${wsProtocol}${cleanHost}/tracking/ws/${sessionId}?token=${token}`;

      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onopen = () => {
        setWsState('CONNECTED');
        reconnectCountRef.current = 0;
      };

      wsRef.current.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'location_update') {
            setPeerLocation(msg.location);
            setPeerLastUpdated(new Date());
          } else if (msg.type === 'sharing_status_update') {
            const owner = session?.user_id === currentUserId;
            setMyConsent(owner ? msg.user_location_sharing : msg.companion_location_sharing);
            setPeerConsent(owner ? msg.companion_location_sharing : msg.user_location_sharing);
          } else if (msg.type === 'meeting_point_update') {
            setMeetingPoint(msg.meeting_point);
          } else if (msg.type === 'session_ended') {
            setSession(prev => prev ? { ...prev, status: 'COMPLETED' } : null);
            cleanupSharing();
          }
        } catch (e) {
          console.error("Error parsing WS message:", e);
        }
      };

      wsRef.current.onclose = () => {
        setWsState('DISCONNECTED');
        attemptReconnect();
      };

      wsRef.current.onerror = (e) => {
        console.error("WebSocket encountered error:", e);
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
      wsRef.current.onclose = null;
      wsRef.current.close();
      wsRef.current = null;
    }
  }

  const attemptReconnect = () => {
    if (session?.status === 'COMPLETED' || session?.status === 'EXPIRED') return;
    if (reconnectCountRef.current >= 10) {
      console.error("WebSocket reconnection attempts exceeded limit.");
      return;
    }

    const intervals = [2000, 5000, 10000, 20000];
    const delay = intervals[Math.min(reconnectCountRef.current, intervals.length - 1)];
    reconnectCountRef.current += 1;

    reconnectTimeoutRef.current = setTimeout(() => {
      connectWS();
    }, delay);
  };

  // GPS geolocation watch code triggered when user grants local consent
  useEffect(() => {
    if (!myConsent || !session || session.status !== 'ACTIVE') {
      if (watchIdRef.current) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    const handleGpsSuccess = (position) => {
      const coords = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: new Date(position.timestamp).toISOString(),
        speed: position.coords.speed,
        heading: position.coords.heading
      };

      setMyLocation(coords);
      setMyLastUpdated(new Date());
      setGpsError(null);

      // Throttled transmission
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        const now = Date.now();
        if (!lastSentTimeRef.current || (now - lastSentTimeRef.current >= 4000)) {
          wsRef.current.send(JSON.stringify(coords));
          lastSentTimeRef.current = now;
        }
      }
    };

    const handleGpsError = (err) => {
      console.error("GPS watch position error:", err);
      let errorMsg = "Unable to retrieve GPS updates.";
      if (err.code === 1) {
        errorMsg = "Location permission denied. Please allow location access in your browser settings.";
      } else {
        errorMsg = "Position unavailable. Verify that GPS/location services are enabled on your device.";
      }
      setGpsError(errorMsg);
    };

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

    return () => {
      if (watchIdRef.current) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [myConsent, session?.status]);

  // Compute freshness counts
  useEffect(() => {
    const interval = setInterval(() => {
      if (myLastUpdated) {
        setMySecondsAgo(Math.floor((new Date() - myLastUpdated) / 1000));
      }
      if (peerLastUpdated) {
        setPeerSecondsAgo(Math.floor((new Date() - peerLastUpdated) / 1000));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [myLastUpdated, peerLastUpdated]);

  const getParticipantFreshness = (consent, secondsAgo, location) => {
    if (!consent) return { label: 'SHARING INACTIVE', color: 'bg-slate-100 text-slate-500 border-slate-200' };
    if (!location) return { label: 'WAITING FOR GPS...', color: 'bg-slate-500 text-white border-slate-600 animate-pulse' };
    if (secondsAgo <= 15) return { label: '🟢 LIVE', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
    if (secondsAgo <= 60) return { label: '🟡 CONNECTION UNSTABLE', color: 'bg-amber-100 text-amber-800 border-amber-200 animate-pulse' };
    return { label: '🔴 LOCATION UNAVAILABLE', color: 'bg-red-100 text-red-800 border-red-200' };
  };

  const handleToggleConsent = async () => {
    if (!session) return;
    try {
      const token = localStorage.getItem('access_token');
      const action = myConsent ? 'stop' : 'start';
      const res = await axios.post(`${apiBaseUrl}/tracking/${session.session_id}/sharing/${action}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const owner = res.data.user_id === currentUserId;
      setMyConsent(owner ? res.data.user_location_sharing : res.data.companion_location_sharing);
      setPeerConsent(owner ? res.data.companion_location_sharing : res.data.user_location_sharing);
      showToast("success", `Location sharing ${action === 'start' ? 'enabled' : 'disabled'}!`, "Consent Updated");
    } catch (err) {
      console.error("Failed to toggle sharing:", err);
      alert("Error: " + (err.response?.data?.detail || err.message));
    }
  };

  const handleSetMeetingPoint = async (latitude, longitude) => {
    if (!session) return;
    try {
      const token = localStorage.getItem('access_token');
      const res = await axios.post(`${apiBaseUrl}/tracking/${session.session_id}/meeting-point`, {
        latitude,
        longitude
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMeetingPoint(res.data.meeting_point);
      showToast("success", "Meeting point updated successfully!", "Meeting Point Set");
    } catch (err) {
      console.error("Failed to set meeting point:", err);
      alert("Failed to set meeting point: " + (err.response?.data?.detail || err.message));
    }
  };

  const handleUseCurrentLocationForMeeting = () => {
    if (!myLocation) {
      alert("Unable to fetch your current location. Please wait for GPS to initialize or allow permissions.");
      return;
    }
    handleSetMeetingPoint(myLocation.latitude, myLocation.longitude);
  };

  const handleCenterOnMe = () => {
    if (!mapInstance.current || !myLocation) return;
    if (useLeafletFallback) {
      mapInstance.current.setView([myLocation.latitude, myLocation.longitude], 16);
    } else {
      mapInstance.current.setCenter({ lat: myLocation.latitude, lng: myLocation.longitude });
      mapInstance.current.setZoom(16);
    }
  };

  const handleShowBoth = () => {
    if (!mapInstance.current) return;
    
    if (useLeafletFallback && window.L) {
      const points = [];
      if (myLocation && myConsent) points.push([myLocation.latitude, myLocation.longitude]);
      if (peerLocation && peerConsent) points.push([peerLocation.latitude, peerLocation.longitude]);
      if (meetingPoint) points.push([meetingPoint.latitude, meetingPoint.longitude]);
      
      if (points.length > 0) {
        const bounds = window.L.latLngBounds(points);
        mapInstance.current.fitBounds(bounds.pad(0.15));
      }
    } else if (window.google && mapsLoaded) {
      const bounds = new window.google.maps.LatLngBounds();
      let hasPoints = false;
      if (myLocation && myConsent) {
        bounds.extend({ lat: myLocation.latitude, lng: myLocation.longitude });
        hasPoints = true;
      }
      if (peerLocation && peerConsent) {
        bounds.extend({ lat: peerLocation.latitude, lng: peerLocation.longitude });
        hasPoints = true;
      }
      if (meetingPoint) {
        bounds.extend({ lat: meetingPoint.latitude, lng: meetingPoint.longitude });
        hasPoints = true;
      }
      if (hasPoints) {
        mapInstance.current.fitBounds(bounds);
      }
    }
  };

  const handleEndMeeting = async () => {
    if (!session) return;
    if (!window.confirm("Are you sure you want to end this live meeting? This will terminate location sharing for both users.")) return;
    
    try {
      cleanupSharing();
      await stopTrackingSession(session.session_id);
      setActiveTrackingSession(null);
      navigate('/dashboard');
    } catch (err) {
      console.error("Failed to stop tracking session:", err);
      alert("Error ending meeting: " + (err.response?.data?.detail || err.message));
    }
  };

  // Calculate straight line distance to meeting point
  const myDistanceToMeeting = (myLocation && myConsent && meetingPoint)
    ? getHaversineDistance(myLocation.latitude, myLocation.longitude, meetingPoint.latitude, meetingPoint.longitude)
    : null;

  const peerDistanceToMeeting = (peerLocation && peerConsent && meetingPoint)
    ? getHaversineDistance(peerLocation.latitude, peerLocation.longitude, meetingPoint.latitude, meetingPoint.longitude)
    : null;

  const myFreshness = getParticipantFreshness(myConsent, mySecondsAgo, myLocation);
  const peerFreshness = getParticipantFreshness(peerConsent, peerSecondsAgo, peerLocation);

  const getOverallFreshnessState = () => {
    if (session?.status === 'COMPLETED') return { label: 'MEETING ENDED', color: 'bg-emerald-600 text-white border-emerald-700' };
    if (session?.status === 'EXPIRED') return { label: 'SESSION EXPIRED', color: 'bg-red-600 text-white border-red-700' };
    if (wsState === 'CONNECTING') return { label: 'CONNECTING...', color: 'bg-amber-500 text-white border-amber-600 animate-pulse' };
    if (wsState === 'DISCONNECTED') return { label: 'CONNECTION LOST', color: 'bg-rose-600 text-white border-rose-700 animate-pulse' };
    return { label: 'LIVE MEETING ACTIVE', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  };

  const overallFreshness = getOverallFreshnessState();
  const companionId = session ? (isOwner ? session.companion_id : session.user_id) : 'Companion';

  if (loading) {
    return (
      <div className="flex h-[80vh] flex-col items-center justify-center text-dusk-plum">
        <RefreshCw className="animate-spin h-10 w-10 mb-3" />
        <p className="text-xs font-bold font-mono">Loading Live Meeting Tracking Console...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-xl mx-auto mt-10 rounded-[28px] border border-violet-100 bg-white p-8 text-center shadow-warm-card space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-rose-600 mx-auto">
          <AlertTriangle size={24} />
        </div>
        <h3 className="text-lg font-bold text-slate-800">Access Denied / Not Found</h3>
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
            <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">Live Meeting</h3>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-extrabold border ${overallFreshness.color}`}>
              {overallFreshness.label}
            </span>
          </div>

          <div className="space-y-4">
            
            {/* Status of Self sharing */}
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Your Location Sharing</span>
                <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${myFreshness.color}`}>
                  {myFreshness.label}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-700 mt-2 font-mono">
                Status: {myConsent ? "🟢 Sharing Allowed" : "🔴 Sharing Stopped"}
              </p>
              
              {myDistanceToMeeting !== null && (
                <p className="text-[11px] font-bold text-sunset-coral mt-1">
                  Approximate distance to meeting point: <span className="font-mono">{Math.round(myDistanceToMeeting)} m</span>
                </p>
              )}

              <button
                onClick={handleToggleConsent}
                className={`w-full mt-3 rounded-full py-2 text-xs font-bold shadow-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                  myConsent 
                    ? "bg-slate-200 hover:bg-slate-300 text-slate-700" 
                    : "bg-emerald-600 hover:bg-emerald-700 text-white"
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                <span>{myConsent ? "Stop Sharing My Location" : "Start Sharing My Location"}</span>
              </button>
            </div>

            {/* Status of Companion sharing */}
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Companion Location ({companionId})</span>
                <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${peerFreshness.color}`}>
                  {peerFreshness.label}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-700 mt-2 font-mono">
                Status: {peerConsent ? "🟢 Sharing Allowed" : "🔴 Sharing Stopped"}
              </p>
              
              {peerDistanceToMeeting !== null && (
                <p className="text-[11px] font-bold text-dusk-plum mt-1">
                  Approximate distance to meeting point: <span className="font-mono">{Math.round(peerDistanceToMeeting)} m</span>
                </p>
              )}
            </div>

            {/* Set Meeting Point Control Block */}
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 space-y-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none block font-mono">Meeting Point (Click Map to Set)</span>
              
              {meetingPoint ? (
                <div className="text-xs text-slate-700 font-semibold space-y-1">
                  <p className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-rose-500 animate-bounce" />
                    <span>📍 Configured Meeting Point:</span>
                  </p>
                  <p className="font-mono text-[10px] text-slate-400 ml-4.5">
                    Lat: {meetingPoint.latitude.toFixed(5)}, Lng: {meetingPoint.longitude.toFixed(5)}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500 font-medium">
                  No meeting point configured. Click anywhere on the map above or select your location.
                </p>
              )}

              <button
                onClick={handleUseCurrentLocationForMeeting}
                className="w-full mt-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 py-1.5 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Target className="h-3.5 w-3.5 text-sunset-coral animate-pulse" />
                <span>Use My Current Location</span>
              </button>
            </div>

            {/* Map Centering Helpers */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleCenterOnMe}
                disabled={!myLocation || !myConsent}
                className="rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 py-2 text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-1"
              >
                <Compass className="h-3.5 w-3.5 text-dusk-plum" />
                <span>Center on Me</span>
              </button>
              <button
                onClick={handleShowBoth}
                className="rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 py-2 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1"
              >
                <MapIcon className="h-3.5 w-3.5 text-dusk-plum" />
                <span>Show Both</span>
              </button>
            </div>

            {/* End Complete Meeting Session */}
            <button
              onClick={handleEndMeeting}
              className="w-full mt-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white py-2.5 text-xs font-bold shadow-md transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Power className="h-4 w-4" />
              <span>End Meeting</span>
            </button>
            
          </div>
        </div>

        {/* Right Map View */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-[28px] border border-violet-100 bg-white p-3 shadow-warm-card relative overflow-hidden">
            
            {/* Embedded Live Map Div */}
            <div 
              ref={mapRef} 
              id="map-container"
              className="w-full rounded-[20px] bg-slate-100 overflow-hidden relative border border-slate-100 shadow-inner"
              style={{ height: '520px', zIndex: 1 }}
            />

            {/* Styling overrides for Google Map / Leaflet components */}
            <style>{`
              .gm-style {
                font-family: inherit !important;
              }
              .custom-leaflet-marker {
                background: none !important;
                border: none !important;
              }
            `}</style>
          </div>
        </div>

      </div>

    </div>
  );
}
