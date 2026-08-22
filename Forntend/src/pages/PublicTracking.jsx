import React, { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { 
  MapPin, 
  Clock, 
  Compass, 
  ShieldCheck, 
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import axios from 'axios';

export default function PublicTracking() {
  const { journeyId } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [locationData, setLocationData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [secondsAgo, setSecondsAgo] = useState(0);
  const [useLeafletFallback, setUseLeafletFallback] = useState(false);

  // Google Maps state
  const [mapsLoaded, setMapsLoaded] = useState(false);
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const userMarker = useRef(null);

  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1';

  // Fetch coordinates on interval
  useEffect(() => {
    const fetchLocation = async () => {
      try {
        const res = await axios.get(`${apiBaseUrl}/journeys/${journeyId}/location`, {
          params: { token }
        });
        setLocationData(res.data);
        if (res.data.latitude && res.data.longitude) {
          setLastUpdated(new Date(res.data.timestamp || new Date()));
        }
        setError(null);
      } catch (err) {
        console.error("Failed to load tracking location details:", err);
        setError(err.response?.data?.detail || "Unauthorized to view this location sharing session.");
      } finally {
        setLoading(false);
      }
    };

    fetchLocation();
    const interval = setInterval(fetchLocation, 5000);

    return () => clearInterval(interval);
  }, [journeyId, token]);

  // Handle last updated seconds counting
  useEffect(() => {
    if (!lastUpdated) return;
    const interval = setInterval(() => {
      const diff = Math.floor((new Date() - lastUpdated) / 1000);
      setSecondsAgo(diff);
    }, 1000);
    return () => clearInterval(interval);
  }, [lastUpdated]);

  // Load Google Maps Script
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
    script.onload = () => setMapsLoaded(true);
    script.onerror = (e) => {
      console.error("Google Maps failed to load", e);
      window.googleMapsAuthFailed = true;
      setUseLeafletFallback(true);
    };
    document.head.appendChild(script);
  }, []);

  // Initialize Map
  useEffect(() => {
    if (loading || error || !mapsLoaded || !mapRef.current || useLeafletFallback) return;

    if (!mapInstance.current && window.google) {
      const initialLat = locationData?.latitude || 19.2056;
      const initialLng = locationData?.longitude || 72.8656;

      try {
        mapInstance.current = new window.google.maps.Map(mapRef.current, {
          center: { lat: initialLat, lng: initialLng },
          zoom: 16,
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
      } catch (err) {
        console.error("Error creating Google Map instance:", err);
        window.googleMapsAuthFailed = true;
        setUseLeafletFallback(true);
      }
    }

    return () => {
      if (userMarker.current) {
        userMarker.current.setMap(null);
        userMarker.current = null;
      }
      mapInstance.current = null;
    };
  }, [loading, error, mapsLoaded, useLeafletFallback]);

  // Update map marker
  useEffect(() => {
    if (useLeafletFallback) {
      if (mapInstance.current && window.L && locationData && locationData.latitude) {
        const lat = locationData.latitude;
        const lng = locationData.longitude;
        mapInstance.current.setView([lat, lng]);
        if (userMarker.current) {
          userMarker.current.setLatLng([lat, lng]);
        }
      }
      return;
    }
    if (!mapInstance.current || !locationData || !locationData.latitude || !window.google || !mapsLoaded) return;

    const lat = locationData.latitude;
    const lng = locationData.longitude;
    const position = { lat, lng };

    const svgIcon = {
      url: 'data:image/svg+xml;utf-8,' + encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="14" fill="rgba(16, 185, 129, 0.25)" />
          <circle cx="16" cy="16" r="7" fill="#10B981" stroke="#FFFFFF" stroke-width="2" />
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
        title: "Live Position",
        icon: svgIcon
      });

      const infoWindow = new window.google.maps.InfoWindow({
        content: `<div style="font-family: inherit; font-size: 11px; font-weight: bold; color: #065f46; padding: 4px;">Live Location</div>`
      });

      userMarker.current.addListener('click', () => {
        infoWindow.open(mapInstance.current, userMarker.current);
      });

      infoWindow.open(mapInstance.current, userMarker.current);
    } else {
      userMarker.current.setPosition(position);
    }

    mapInstance.current.panTo(position);
  }, [locationData, mapsLoaded]);

  // Initialize Leaflet Map as fallback
  useEffect(() => {
    if (!useLeafletFallback || !locationData || !locationData.latitude || !mapRef.current) return;
    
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
        const lat = locationData.latitude || 19.2056;
        const lng = locationData.longitude || 72.8656;
        
        mapRef.current.innerHTML = '';
        const mapContainer = document.createElement('div');
        mapContainer.style.width = '100%';
        mapContainer.style.height = '100%';
        mapRef.current.appendChild(mapContainer);
        
        mapInstance.current = window.L.map(mapContainer).setView([lat, lng], 16);
        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap'
        }).addTo(mapInstance.current);
        
        userMarker.current = window.L.marker([lat, lng]).addTo(mapInstance.current)
          .bindPopup("Live Location")
          .openPopup();
      }
    }
  }, [useLeafletFallback, locationData]);

  const getFreshnessState = () => {
    if (error) return { label: 'ACCESS DENIED', color: 'bg-red-600 text-white' };
    if (!locationData) return { label: 'WAITING FOR DATA...', color: 'bg-slate-500 text-white animate-pulse' };
    if (!locationData.is_active) return { label: 'JOURNEY ENDED', color: 'bg-slate-600 text-white' };
    if (!locationData.sharing_enabled) return { label: 'SHARING DISABLED', color: 'bg-amber-600 text-white' };
    if (secondsAgo <= 15) return { label: '🟢 LIVE TRACKING', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
    return { label: '🟡 CONNECTION STALE', color: 'bg-amber-100 text-amber-800 border-amber-200 animate-pulse' };
  };

  const freshness = getFreshnessState();

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-slate-50 text-dusk-plum">
        <RefreshCw className="animate-spin h-10 w-10 mb-3 text-sunset-coral" />
        <p className="text-xs font-bold font-mono">Loading emergency live location feed...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-xl mx-auto mt-20 rounded-[28px] border border-violet-100 bg-white p-8 text-center shadow-lg space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-rose-600 mx-auto">
          <AlertTriangle size={24} />
        </div>
        <h3 className="text-lg font-bold text-slate-800">Tracking Unauthorized</h3>
        <p className="text-xs text-slate-500 font-semibold leading-relaxed">
          {error}
        </p>
        <p className="text-[10px] text-slate-400">
          Note: Location links are only valid while the journey is actively running.
        </p>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-50">
      
      {/* Top Banner */}
      <header className="bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between shadow-xs shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-sunset-coral flex items-center justify-center text-white font-extrabold shadow-sm">
            SW
          </div>
          <div>
            <h1 className="text-sm font-extrabold text-dusk-plum flex items-center gap-1.5">
              <span>Safe Woman</span>
              <span className="text-[9px] bg-rose-50 text-sunset-coral border border-rose-100 px-1.5 py-0.5 rounded-full uppercase tracking-wider font-mono">
                Emergency Link
              </span>
            </h1>
            <p className="text-[10px] font-semibold text-slate-400">Live Companion Commute Tracking</p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold border ${freshness.color}`}>
          {freshness.label}
        </span>
      </header>

      {/* Map Content */}
      <div className="flex-1 relative">
        <div ref={mapRef} className="absolute inset-0 w-full h-full bg-slate-200" />
        
        {/* Floating location card */}
        {locationData && locationData.latitude && (
          <div className="absolute top-4 left-4 z-10 max-w-sm w-full bg-white/90 backdrop-blur-md rounded-[20px] border border-violet-100/50 p-4 shadow-xl space-y-3">
            <h3 className="text-xs font-extrabold text-dusk-plum uppercase tracking-wider flex items-center gap-1.5">
              <Compass className="h-4 w-4 text-sunset-coral animate-spin" style={{ animationDuration: '4s' }} />
              <span>Location Details</span>
            </h3>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <MapPin className="h-4 w-4 text-sunset-coral" />
                <span className="font-mono">Lat: {locationData.latitude.toFixed(6)}, Lng: {locationData.longitude.toFixed(6)}</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <Clock className="h-4 w-4 text-slate-400" />
                <span>Last updated: {secondsAgo}s ago</span>
              </div>
            </div>
            <div className="text-[10px] text-slate-400 leading-normal border-t border-slate-100/50 pt-2 font-medium">
              You are authorized to view this companion live feed. Coordinates update automatically.
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
