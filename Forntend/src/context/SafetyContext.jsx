import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import axios from 'axios';
const emptyUser = {
  name: "",
  email: "",
  phone: "",
  verified: false,
  average_rating: 0,
  total_ratings: 0,
  institution: "",
  institutionId: ""
};

const SafetyContext = createContext();

export const useSafety = () => {
  const context = useContext(SafetyContext);
  if (!context) {
    throw new Error('useSafety must be used within a SafetyProvider');
  }
  return context;
};

// Create Axios Instance
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  }
});

// Request interceptor to attach bearer token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const SafetyProvider = ({ children }) => {
  const [user, setUser] = useState(emptyUser);
  const [companions, setCompanions] = useState([]);
  const [matchedCompanion, setMatchedCompanion] = useState(null);
  const [activeJourney, setActiveJourney] = useState(null);
  const [sosActivated, setSosActivated] = useState(false);
  const [activeSosId, setActiveSosId] = useState(null);
  const [sosMessage, setSosMessage] = useState(
    "EMERGENCY ALERT: I am in danger and need help immediately! My live coordinates are being shared with you."
  );
  const [emergencyContacts, setEmergencyContacts] = useState([]);
  const [chatHistory, setChatHistory] = useState({});
  const [journeys, setJourneys] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [isRealAuth, setIsRealAuth] = useState(false);
  const [authLoading, setAuthLoading] = useState(!!localStorage.getItem('access_token'));
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [ws, setWs] = useState(null);
  const [notification, setNotification] = useState(null);

  const [gpsError, setGpsError] = useState(null);
  const [companionLocationSharingStarted, setCompanionLocationSharingStarted] = useState(false);
  const [companionLocation, setCompanionLocation] = useState(null);
  const watchIdRef = useRef(null);

  const startGpsTracking = (journeyId) => {
    if (watchIdRef.current) return;
    
    if (!navigator.geolocation) {
      setGpsError("Geolocation is not supported by this browser.");
      return;
    }
    
    setIsSharingLocation(true);
    setGpsError(null);
    
    const handleSuccess = async (position) => {
      const coords = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      };
      
      try {
        await api.post(`/journeys/${journeyId}/location`, coords);
        setGpsError(null);
      } catch (err) {
        console.error("Failed to upload location coordinates:", err);
      }
    };
    
    const handleError = (err) => {
      console.error("GPS watchPosition error:", err);
      if (err.code === 1) {
        setGpsError("Location permission denied. Please allow location access in your browser settings.");
      } else {
        setGpsError("Unable to retrieve GPS updates.");
      }
    };
    
    watchIdRef.current = navigator.geolocation.watchPosition(
      handleSuccess,
      handleError,
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  };

  const stopGpsTracking = () => {
    if (watchIdRef.current) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsSharingLocation(false);
  };

  const showToast = (type, message, title = "") => {
    setNotification({ type, message, title });
    setTimeout(() => {
      setNotification(null);
    }, 5000);
  };

  const fetchRequests = async () => {
    if (!localStorage.getItem('access_token')) return;
    try {
      const incomingRes = await api.get('/companion-requests?type=incoming');
      setIncomingRequests(incomingRes.data);
      const outgoingRes = await api.get('/companion-requests?type=outgoing');
      setOutgoingRequests(outgoingRes.data);
    } catch (err) {
      console.error("Failed fetching companion requests:", err);
    }
  };

  const acceptRequest = async (requestId) => {
    try {
      const res = await api.put(`/companion-requests/${requestId}`, { status: "accepted" });
      addActivity("Request Accepted", `You accepted ${res.data.sender_name}'s request`);
      await fetchRequests();
      // Find matching companion from state and set as matched
      const comp = companions.find(c => c.id === res.data.sender_id);
      if (comp) {
        setMatchedCompanion(comp);
        setActiveJourney(prev => prev ? { ...prev, status: "Companion Matched" } : null);
      } else {
        if (activeJourney) await fetchMatchesForJourney(activeJourney.id);
      }
    } catch (err) {
      console.error("Failed accepting request:", err);
      showToast("error", "Unable to accept request. Please try again.", "Error");
    }
  };

  const rejectRequest = async (requestId) => {
    try {
      const res = await api.put(`/companion-requests/${requestId}`, { status: "rejected" });
      addActivity("Request Rejected", `You rejected ${res.data.sender_name}'s request`);
      await fetchRequests();
    } catch (err) {
      console.error("Failed rejecting request:", err);
      showToast("error", "Unable to reject request. Please try again.", "Error");
    }
  };

  const cancelRequest = async (requestId) => {
    try {
      const res = await api.put(`/companion-requests/${requestId}`, { status: "cancelled" });
      addActivity("Request Cancelled", `Cancelled request to ${res.data.receiver_name}`);
      await fetchRequests();
    } catch (err) {
      console.error("Failed cancelling request:", err);
      showToast("error", "Unable to cancel request. Please try again.", "Error");
    }
  };

  const saveSosMessage = (msg) => {
    setSosMessage(msg);
    addActivity("Emergency Message Saved", "Custom SOS message updated for emergency contacts");
  };

  // Helper to add timeline activity
  const addActivity = (event, detail) => {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setRecentActivity(prev => [
      {
        id: `act_${Date.now()}`,
        event,
        time,
        detail
      },
      ...prev
    ]);
  };

  // Load Real Data from Backend
  const loadBackendData = async () => {
    setAuthLoading(true);
    try {
      // 1. Profile me check
      const profileRes = await api.get('/auth/me');
      const backendUser = {
        name: profileRes.data.name,
        user_id: profileRes.data.user_id,
        email: profileRes.data.email,
        phone: profileRes.data.phone,
        verified: profileRes.data.is_verified,
        average_rating: profileRes.data.average_rating,
        total_ratings: profileRes.data.total_ratings,
        institution: "Thakur College of Engineering",
      };
      setUser(backendUser);
      setIsRealAuth(true);

      // 2. Fetch Contacts
      const contactsRes = await api.get('/auth/contacts');
      setEmergencyContacts(contactsRes.data);

      // 3. Fetch Journeys
      const journeysRes = await api.get('/journeys');
      const mappedJourneys = journeysRes.data.map(j => ({
        id: j.id,
        from: j.source,
        to: j.destination,
        date: new Date(j.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        companion: "None",
        status: j.is_active ? "Active" : "Completed",
        travelMode: j.segments[0]?.transport || "Train",
        departureTime: j.departure_time,
        stages: j.segments.map((seg, idx) => ({
          id: idx + 1,
          from: seg.from_location || seg.from,
          to: seg.to_location || seg.to,
          travelMode: seg.transport
        }))
      }));
      setJourneys(mappedJourneys);

      // Extract Active Journey if present
      const active = journeysRes.data.find(j => j.is_active);
      if (active) {
        setActiveJourney({
          id: active.id,
          from: active.source,
          to: active.destination,
          departureTime: active.departure_time,
          travelMode: active.segments[0]?.transport || "Train",
          status: active.location_sharing_prompted ? "Journey Started" : "Journey Scheduled",
          location_sharing_prompted: active.location_sharing_prompted,
          location_sharing_enabled: active.location_sharing_enabled,
          public_tracking_token: active.public_tracking_token,
          latitude: active.latitude,
          longitude: active.longitude,
          location_timestamp: active.location_timestamp,
          stages: active.segments.map((seg, idx) => ({
            id: idx + 1,
            from: seg.from_location || seg.from,
            to: seg.to_location || seg.to,
            travelMode: seg.transport
          }))
        });
        
        if (active.location_sharing_enabled) {
          startGpsTracking(active.id);
        }
        
        // Load matches
        await fetchMatchesForJourney(active.id);
      } else {
        // Clear mock companions when authenticated user has no active journey
        setCompanions([]);
      }

      await fetchRequests();
      await recoverActiveSession();
      addActivity("Sync Complete", "Loaded user credentials and journeys from database");
    } catch (err) {
      console.error("Error loading backend data:", err);
      const isAuthError = err.response && (err.response.status === 401 || err.response.status === 403);
      if (isAuthError) {
        console.warn("Authentication failed, logging out.");
        await logout();
      } else {
        console.warn("Temporary network or server error encountered.");
        showToast("error", "Unable to load your data. Please check your network connection and try again.", "Network Error");
      }
    } finally {
      setAuthLoading(false);
    }
  };

  // Auth Operations
  const login = async (userId, password) => {
    try {
      const res = await api.post('/auth/login', { user_id: userId, password });
      localStorage.setItem('access_token', res.data.access_token);
      localStorage.setItem('user_id', res.data.user_id);
      localStorage.setItem('user_name', res.data.name);
      await loadBackendData();
      return true;
    } catch (err) {
      const msg = err.response?.data?.detail || "Invalid login credentials";
      throw new Error(msg);
    }
  };

  const register = async (userData) => {
    try {
      await api.post('/auth/register', userData);
      return true;
    } catch (err) {
      const msg = err.response?.data?.detail || "User Registration failed";
      throw new Error(msg);
    }
  };

  const logout = async () => {
    if (isRealAuth) {
      try {
        await api.post('/presence/logout');
      } catch (err) {
        console.error("Logout notification failed:", err);
      }
    }
    localStorage.removeItem('access_token');
    localStorage.removeItem('user_id');
    localStorage.removeItem('user_name');
    setUser(emptyUser);
    setCompanions([]);
    setMatchedCompanion(null);
    setActiveJourney(null);
    setActiveTrackingSession(null);
    setTrackingRole(null);
    setIsSharingLocation(false);
    setSosActivated(false);
    setJourneys([]);
    setEmergencyContacts([]);
    setChatHistory({});
    setRecentActivity([]);
    setRatingsSubmitted([]);
    setIsRealAuth(false);
    setAuthLoading(false);
    setIncomingRequests([]);
    setOutgoingRequests([]);
    if (ws) {
      try {
        ws.close();
      } catch (e) {}
      setWs(null);
    }
    addActivity("Logged Out", "Successfully signed out of profile session");
  };

  // Emergency Contacts CRUD
  const addContact = async (contact) => {
    if (isRealAuth) {
      try {
        await api.post('/auth/contacts', {
          name: contact.name,
          phone: contact.phone,
          relation: contact.relation
        });
        const contactsRes = await api.get('/auth/contacts');
        setEmergencyContacts(contactsRes.data);
        addActivity("Contact Added", `${contact.name} added to emergency list`);
      } catch (err) {
        console.error("Failed storing emergency contact:", err);
      }
    } else {
      const newContact = {
        id: `contact_${Date.now()}`,
        ...contact
      };
      setEmergencyContacts(prev => [...prev, newContact]);
      addActivity("Contact Added (Simulated)", `${contact.name} added to emergency list`);
    }
  };

  const updateContact = (id, updatedFields) => {
    setEmergencyContacts(prev =>
      prev.map(c => c.id === id || c._id === id ? { ...c, ...updatedFields } : c)
    );
    addActivity("Contact Updated", `Emergency contact modified`);
  };

  const deleteContact = async (id) => {
    if (isRealAuth) {
      try {
        await api.delete(`/auth/contacts/${id}`);
        const contactsRes = await api.get('/auth/contacts');
        setEmergencyContacts(contactsRes.data);
        addActivity("Contact Removed", "Emergency contact removed from database");
      } catch (err) {
        console.error("Failed deleting emergency contact:", err);
      }
    } else {
      setEmergencyContacts(prev => prev.filter(c => c.id !== id && c._id !== id));
      addActivity("Contact Removed (Simulated)", "Contact removed from emergency list");
    }
  };



  // Matches Calculation Fetching
  const fetchMatchesForJourney = async (journeyId) => {
    try {
      await api.post('/matches/find', { journey_id: journeyId });
      const matchesRes = await api.get('/matches');
      const mappedCompanions = matchesRes.data.map((m, idx) => ({
        id: m.user_2_id,
        name: m.user_2_name || "Companion User",
        institution: "TCET",
        institutionId: m.user_2_id,
        routeMatch: Math.round(m.compatibility_score),
        timeMatch: 100 - Math.min(100, Math.round(m.time_difference_minutes)),
        rating: m.user_2_rating || 5.0,
        status: m.user_2_online ? "Online" : "Offline",
        matchStatus: m.status, // Preserve match status for persistence checks
        departureTime: m.time_difference_minutes ? `Diff: ${m.time_difference_minutes}m` : "Same Time",
        travelMode: m.matched_transport_modes[0] || "Train",
        from: m.shared_source ? "Shared Start" : "Nearby Start",
        to: m.shared_destination ? "Shared End" : "Nearby End",
        avatar: `https://i.pravatar.cc/300?img=${(idx % 70) + 1}`,
        journeyId: m.journey_2_id,
        matchId: m.id
      }));
      setCompanions(mappedCompanions);

      // Reconstruct accepted companion match if it exists
      const acceptedMatch = matchesRes.data.find(m => m.status === "ACCEPTED");
      if (acceptedMatch) {
        const comp = mappedCompanions.find(c => c.id === acceptedMatch.user_2_id);
        if (comp) {
          setMatchedCompanion(comp);
          setActiveJourney(prev => prev ? { ...prev, status: "Companion Matched" } : null);
        }
      } else {
        setMatchedCompanion(null);
      }
    } catch (err) {
      console.error("Failed fetching companion matches:", err);
    }
  };

  // Publish Journey
  const publishJourneyAndFindMatches = async (stages, date, time) => {
    if (!isRealAuth) {
      addActivity("Search Scheduled (Simulated)", `Found route overlaps for commute`);
      return;
    }
    try {
      const source = stages[0]?.from || "TCET College";
      const destination = stages[stages.length - 1]?.to || "Borivali";
      const departure_time = time || "19:00";
      
      const payload = {
        source,
        destination,
        departure_time,
        segments: stages.map(st => ({
          from: st.from,
          to: st.to,
          transport: st.travelMode || "Train"
        }))
      };

      const res = await api.post('/journeys', payload);
      const journeyId = res.data.id;
      
      setActiveJourney({
        id: journeyId,
        from: source,
        to: destination,
        departureTime: departure_time,
        travelMode: stages[0]?.travelMode || "Train",
        status: "Journey Scheduled",
        stages
      });

      await fetchMatchesForJourney(journeyId);
      
      // Refresh journeys list
      const journeysRes = await api.get('/journeys');
      const mappedJourneys = journeysRes.data.map(j => ({
        id: j.id,
        from: j.source,
        to: j.destination,
        date: new Date(j.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        companion: "None",
        status: j.is_active ? "Active" : "Completed",
        travelMode: j.segments[0]?.transport || "Train",
        departureTime: j.departure_time,
        stages: j.segments.map((seg, idx) => ({
          id: idx + 1,
          from: seg.from_location || seg.from,
          to: seg.to_location || seg.to,
          travelMode: seg.transport
        }))
      }));
      setJourneys(mappedJourneys);
    } catch (err) {
      console.error("Failed publishing journey itinerary:", err);
      alert("Failed publishing journey: " + (err.response?.data?.detail || err.message));
    }
  };

  // Chat Synchronization
  const fetchChatHistory = async (companionId, companionName) => {
    if (!isRealAuth) return;
    try {
      const res = await api.get(`/chat/history/${companionId}`);
      const history = res.data.map(msg => ({
        sender_id: msg.sender_id,
        sender: msg.sender_id === user.user_id ? user.name : companionName,
        text: msg.content,
        time: new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }));
      setChatHistory(prev => ({
        ...prev,
        [companionName]: history
      }));
    } catch (err) {
      console.error("Failed fetching chat logs:", err);
    }
  };

  const sendChatMessage = async (companionName, text) => {
    const companion = companions.find(c => c.name === companionName) || matchedCompanion;
    const companionId = companion?.id;

    if (isRealAuth && companionId) {
      try {
        await api.post('/chat/send', {
          receiver_id: companionId,
          content: text
        });
        await fetchChatHistory(companionId, companionName);
        addActivity("Message Dispatched", `Sent to ${companionName}`);
      } catch (err) {
        console.error("Failed sending message:", err);
      }
    } else {
      const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setChatHistory(prev => {
        const companionChat = prev[companionName] ? [...prev[companionName]] : [];
        return {
          ...prev,
          [companionName]: [...companionChat, { sender: user.name, text, time }]
        };
      });
      addActivity("Message Sent (Simulated)", `Chat text sent to ${companionName}`);

      setTimeout(() => {
        const replies = [
          "Sounds good! I'm near the gate.",
          "Okay, I am on my way now.",
          "Got it! Sharing my live status with you too.",
          "Awesome! Let me know when you reach.",
          "Sure, let's stick together."
        ];
        const randomReply = replies[Math.floor(Math.random() * replies.length)];
        const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        setChatHistory(prev => {
          const companionChat = prev[companionName] ? [...prev[companionName]] : [];
          return {
            ...prev,
            [companionName]: [...companionChat, { sender: companionName, text: randomReply, time: replyTime }]
          };
        });
      }, 1200);
    }
  };

  // Booking Simulation
  const requestCompanion = async (companion, stages = []) => {
    if (isRealAuth) {
      try {
        const res = await api.post('/companion-requests', { receiver_id: companion.id });
        if (res.data.status === "accepted") {
          showToast("success", "You are connected with this companion.", "Connected");
          setMatchedCompanion(companion);
          setActiveJourney(prev => prev ? { ...prev, status: "Companion Matched" } : null);
        } else if (res.data.status === "pending") {
          showToast("info", "Travel request already sent. The companion has not responded yet.", "Request Pending");
        } else {
          showToast("success", `Travel request sent to ${companion.name}`, "Request Sent");
        }
        addActivity("Request Sent", `Travel request sent to ${companion.name}`);
        await fetchRequests();
      } catch (err) {
        console.error("Failed sending companion request:", err);
        showToast("error", "Unable to send the travel request. Please try again.", "Error");
      }
    } else {
      // Simulate sending request: show a toast, set temporary pending status
      showToast("success", `Travel request sent to ${companion.name}`, "Request Sent");
      addActivity("Request Sent (Simulated)", `Travel request sent to ${companion.name}`);
      
      const mockRequest = {
        id: `req_${Date.now()}`,
        sender_id: user.user_id || "TCET001",
        sender_name: user.name || "Priya Sharma",
        receiver_id: companion.id,
        receiver_name: companion.name,
        status: "pending",
        created_at: new Date().toISOString()
      };
      setOutgoingRequests(prev => [mockRequest, ...prev]);

      // After 5 seconds, simulate companion accepting request
      setTimeout(() => {
        setOutgoingRequests(prev => {
          const req = prev.find(r => r.receiver_id === companion.id && r.status === "pending");
          if (req) {
            showToast("success", `${companion.name} accepted your travel request!`, "Connected");
            setMatchedCompanion(companion);
            setActiveJourney(prevJourney => {
              const finalStages = stages.length > 0 ? stages : [
                { id: 1, from: companion.from || "TCET College", to: companion.to || "Destination", travelMode: companion.travelMode || "Local Train" }
              ];
              return {
                ...prevJourney,
                status: "Companion Matched",
                stages: finalStages
              };
            });
            addActivity("Companion Matched (Simulated)", `Connected with ${companion.name}`);
            return prev.map(r => r.receiver_id === companion.id ? { ...r, status: "accepted" } : r);
          }
          return prev;
        });
      }, 5000);
    }
  };

  const startJourney = async (shareLocation = false) => {
    if (!activeJourney) return;
    try {
      if (shareLocation) {
        const res = await api.post(`/journeys/${activeJourney.id}/location-sharing/start`);
        const public_token = res.data.public_tracking_token;
        startGpsTracking(activeJourney.id);
        setActiveJourney(prev => ({ 
          ...prev, 
          status: "Journey Started",
          location_sharing_prompted: true,
          location_sharing_enabled: shareLocation,
          public_tracking_token: public_token
        }));
      } else {
        await api.post(`/journeys/${activeJourney.id}/location-sharing/stop`);
        setActiveJourney(prev => ({ 
          ...prev, 
          status: "Journey Started",
          location_sharing_prompted: true,
          location_sharing_enabled: shareLocation
        }));
      }
      addActivity("Journey Started", `Headed towards ${activeJourney.to}`);
    } catch (err) {
      console.error("Failed starting journey location sharing:", err);
    }
  };

  const endJourney = async (completed = true) => {
    stopGpsTracking();
    if (isRealAuth && activeJourney && activeJourney.id) {
      try {
        await api.post(`/journeys/${activeJourney.id}/location-sharing/stop`).catch(() => {});
        await api.delete(`/journeys/${activeJourney.id}`);
        const journeysRes = await api.get('/journeys');
        const mappedJourneys = journeysRes.data.map(j => ({
          id: j.id,
          from: j.source,
          to: j.destination,
          date: new Date(j.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
          companion: matchedCompanion ? matchedCompanion.name : "None",
          status: "Completed",
          travelMode: j.segments[0]?.transport || "Train",
          departureTime: j.departure_time,
          stages: j.segments.map((seg, idx) => ({
            id: idx + 1,
            from: seg.from_location || seg.from,
            to: seg.to_location || seg.to,
            travelMode: seg.transport
          }))
        }));
        setJourneys(mappedJourneys);
        addActivity("Journey Completed", `Arrived safely at ${activeJourney.to}`);
      } catch (err) {
        console.error("Failed ending active journey:", err);
      }
    } else {
      addActivity("Journey Cancelled (Simulated)", `Route sharing stopped`);
    }
    setActiveJourney(null);
    setMatchedCompanion(null);
  };

  // SOS Trigger
  const triggerSOS = async (status) => {
    setSosActivated(status);
    if (isRealAuth) {
      if (status) {
        try {
          const payload = {
            latitude: 19.2063,
            longitude: 72.8459,
            location_address: "Thakur College of Engineering & Technology Campus",
            alert_message: sosMessage,
            journey_id: activeJourney?.id || null
          };
          const res = await api.post('/sos/trigger', payload);
          setActiveSosId(res.data.id);
          addActivity("SOS Activated", "Emergency alert broadcasted securely to database & emergency contacts");
        } catch (err) {
          console.error("Failed triggering SOS alert:", err);
        }
      } else {
        if (activeSosId) {
          try {
            await api.put(`/sos/${activeSosId}/resolve`);
            setActiveSosId(null);
            addActivity("SOS Resolved", "Safety confirmed, distress alert cancelled");
          } catch (err) {
            console.error("Failed resolving SOS alert:", err);
          }
        }
      }
    } else {
      if (status) {
        addActivity("SOS Activated (Simulated)", "Emergency alert broadcasted (Simulated)");
      } else {
        addActivity("SOS Resolved (Simulated)", "Safety confirmed, alert cancelled (Simulated)");
      }
    }
  };

  // Rating Submission
  const submitRating = async (companionName, stars, experience, feedback) => {
    if (isRealAuth && matchedCompanion) {
      try {
        const companionId = matchedCompanion.id;
        const journeyId = activeJourney?.id || "65cc1234567890abcdef1234";
        const res = await api.post('/ratings', {
          companion_id: companionId,
          journey_id: journeyId,
          rating: stars,
          review: feedback,
          tags: [experience]
        });
        
        const feedbackRecord = {
          id: res.data.id || `rating_${Date.now()}`,
          companionName,
          stars,
          experience,
          feedback,
          date: new Date().toLocaleDateString('en-GB')
        };
        setRatingsSubmitted(prev => [feedbackRecord, ...prev]);
        addActivity("Rating Submitted", `Rated companion ${companionName} ${stars} Stars`);
      } catch (err) {
        console.error("Failed submitting rating:", err);
      }
    } else {
      const feedbackRecord = {
        id: `rating_${Date.now()}`,
        companionName,
        stars,
        experience,
        feedback,
        date: new Date().toLocaleDateString()
      };
      setRatingsSubmitted(prev => [feedbackRecord, ...prev]);
      addActivity("Rating Submitted (Simulated)", `Rated ${companionName} ${stars} Stars`);
    }
  };

  const completeJourneyWithRating = async (stars, experience, feedback) => {
    if (activeJourney && matchedCompanion) {
      await submitRating(matchedCompanion.name, stars, experience, feedback);
      await endJourney(true);
    }
  };

  const [ratingsSubmitted, setRatingsSubmitted] = useState([]);

  const [feedbacks, setFeedbacks] = useState([
    {
      id: "f1",
      name: "Ananya R.",
      college: "Thakur College",
      quote: "I stopped avoiding the late lecture slot once I could see a verified companion on my route home.",
      rating: 5,
      date: "14 Aug 2026"
    }
  ]);

  const addFeedback = (name, college, quote, rating) => {
    const newFeedback = {
      id: `fb_${Date.now()}`,
      name: name || user.name,
      college: college || user.institution || "TCET",
      quote,
      rating: Number(rating) || 5,
      date: new Date().toLocaleDateString()
    };
    setFeedbacks(prev => [newFeedback, ...prev]);
    addActivity("Feedback Submitted", `Posted community feedback: "${quote.substring(0, 30)}..."`);
  };

  // Color Palette Theme Management
  const [theme, setTheme] = useState('plum');

  const changeTheme = (newTheme) => {
    setTheme(newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
    addActivity("Theme Changed", `Color palette set to ${newTheme.toUpperCase()}`);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    // Auto-load session if token exists
    const token = localStorage.getItem('access_token');
    if (token) {
      loadBackendData();
    }
  }, [theme]);

  // Handle presence heartbeat & WebSocket real-time channel
  useEffect(() => {
    let heartbeatInterval = null;
    let wsInstance = null;
    let reconnectTimeout = null;

    const startHeartbeat = () => {
      // Send heartbeat immediately, then every 10 seconds
      api.post('/presence/heartbeat').catch(err => console.error("Heartbeat error:", err));
      heartbeatInterval = setInterval(() => {
        api.post('/presence/heartbeat').catch(err => console.error("Heartbeat error:", err));
      }, 10000);
    };

    const connectWebSocket = () => {
      if (!isRealAuth) return;
      const token = localStorage.getItem('access_token');
      if (!token) return;

      // Construct WS URL from Base API URL
      const baseApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1';
      const wsProtocol = baseApiUrl.startsWith('https') ? 'wss://' : 'ws://';
      const cleanHost = baseApiUrl.replace(/^https?:\/\//, '');
      const wsUrl = `${wsProtocol}${cleanHost}/presence/ws?token=${token}`;

      console.log("Connecting WebSocket to:", wsUrl);
      wsInstance = new WebSocket(wsUrl);
      setWs(wsInstance);

      wsInstance.onopen = () => {
        console.log("WebSocket Connection Established.");
      };

      wsInstance.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log("[WS RECEIVED]", data);
          
          if (data.type === "presence_change") {
            // Update companions list online status in-place
            setCompanions(prev => prev.map(c => 
              c.id === data.user_id 
                ? { ...c, status: data.status === "online" ? "Online" : "Offline" } 
                : c
            ));
          } 
          else if (data.type === "companion_request") {
            // Add incoming request
            setIncomingRequests(prev => {
              if (prev.some(r => r.id === data.request.id)) return prev;
              return [data.request, ...prev];
            });
            addActivity("New Companion Request", `${data.request.sender_name} wants to connect with you.`);
          } 
          else if (data.type === "request_status_update") {
            // Update requests lists
            fetchRequests();
            
            if (data.status === "accepted") {
              addActivity("Match Accepted", `Companion request accepted`);
              // Find matching companion from state and set as matched
              const compId = data.sender_id === user.user_id ? data.receiver_id : data.sender_id;
              setCompanions(prev => {
                const companion = prev.find(c => c.id === compId);
                if (companion) {
                  setMatchedCompanion(companion);
                  setActiveJourney(prevJourney => {
                    if (!prevJourney) return null;
                    return { ...prevJourney, status: "Companion Matched" };
                  });
                }
                return prev;
              });
            } else if (data.status === "rejected") {
              addActivity("Match Rejected", `Request was rejected`);
            }
          }
          else if (data.type === "chat_message") {
            const msg = data.message;
            const companionName = msg.sender_name;
            const formattedMsg = {
              sender_id: msg.sender_id,
              sender: msg.sender_name,
              text: msg.content,
              time: new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            };
            setChatHistory(prev => {
              const companionChat = prev[companionName] ? [...prev[companionName]] : [];
              if (companionChat.some(m => m.text === formattedMsg.text && m.time === formattedMsg.time)) return prev;
              return {
                ...prev,
                [companionName]: [...companionChat, formattedMsg]
              };
            });
            addActivity("Message Received", `New text from ${companionName}`);
          }
          else if (data.type === "companion_location_sharing_started") {
            addActivity("Companion Location Sharing Started", "Companion started location sharing");
            setCompanionLocationSharingStarted(true);
            setActiveJourney(prev => {
              if (!prev) return null;
              return { ...prev, status: "Journey Started" };
            });
          }
          else if (data.type === "companion_location_update") {
            setCompanionLocation({
              latitude: data.latitude,
              longitude: data.longitude,
              timestamp: data.timestamp
            });
          }
        } catch (e) {
          console.error("Error parsing WS message:", e);
        }
      };

      wsInstance.onclose = (event) => {
        console.log(`WebSocket closed (code: ${event.code}). Attempting reconnect...`);
        wsInstance = null;
        setWs(null);
        if (isRealAuth) {
          reconnectTimeout = setTimeout(connectWebSocket, 5000);
        }
      };

      wsInstance.onerror = (err) => {
        console.error("WebSocket encountered error:", err);
      };
    };

    if (isRealAuth) {
      startHeartbeat();
      connectWebSocket();
      fetchRequests();
    }

    return () => {
      if (heartbeatInterval) clearInterval(heartbeatInterval);
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (wsInstance) {
        wsInstance.onclose = null; // Prevent reconnect on explicit teardown
        wsInstance.close();
      }
    };
  }, [isRealAuth]);

  // Admin Misconduct Reports State
  const [reportsSubmitted, setReportsSubmitted] = useState([]);

  const reportCompanion = (companionName, reason, details) => {
    const newReport = {
      id: `report_${Date.now()}`,
      companionName,
      reason,
      details,
      date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    };
    setReportsSubmitted(prev => [newReport, ...prev]);
    addActivity("Report Submitted", `Misconduct report filed for ${companionName} (${reason})`);
  };

  // Live location tracking states
  const [activeTrackingSession, setActiveTrackingSession] = useState(null);
  const [trackingRole, setTrackingRole] = useState(null); // 'owner' or 'companion'
  const [isSharingLocation, setIsSharingLocation] = useState(false);

  const recoverActiveSession = async () => {
    if (!localStorage.getItem('access_token')) return null;
    try {
      const res = await api.get('/tracking/active');
      if (res.data) {
        setActiveTrackingSession(res.data);
        const currentUserId = localStorage.getItem('user_id');
        if (res.data.user_id === currentUserId) {
          setTrackingRole('owner');
        } else {
          setTrackingRole('companion');
        }
        return res.data;
      } else {
        setActiveTrackingSession(null);
        setTrackingRole(null);
        return null;
      }
    } catch (err) {
      console.error("Failed to recover active tracking session:", err);
      return null;
    }
  };

  const startTrackingSession = async (companionId, journeyId, destination) => {
    try {
      const res = await api.post('/tracking/start', {
        companion_id: companionId,
        journey_id: journeyId,
        destination: destination
      });
      setActiveTrackingSession(res.data);
      setTrackingRole('owner');
      addActivity("Live Location Sharing Initialized", `Journey path set for destination: ${destination}`);
      return res.data;
    } catch (err) {
      console.error("Failed to start tracking session:", err);
      throw err;
    }
  };

  const stopTrackingSession = async (sessionId) => {
    try {
      const res = await api.post(`/tracking/${sessionId}/stop`);
      setActiveTrackingSession(null);
      setTrackingRole(null);
      setIsSharingLocation(false);
      addActivity("Live Location Sharing Stopped", "Sharing session terminated successfully");
      return res.data;
    } catch (err) {
      console.error("Failed to stop tracking session:", err);
      throw err;
    }
  };

  const generateTrackingToken = async (sessionId) => {
    try {
      const res = await api.post(`/tracking/${sessionId}/token`);
      return res.data; // { tracking_token, expires_at }
    } catch (err) {
      console.error("Failed to generate tracking token:", err);
      throw err;
    }
  };

  return (
    <SafetyContext.Provider value={{
      isRealAuth,
      authLoading,
      user,
      companions,
      matchedCompanion,
      activeJourney,
      sosActivated,
      sosMessage,
      saveSosMessage,
      emergencyContacts,
      chatHistory,
      journeys,
      recentActivity,
      triggerSOS,
      addContact,
      updateContact,
      deleteContact,
      sendChatMessage,
      requestCompanion,
      startJourney,
      endJourney,
      submitRating,
      ratingsSubmitted,
      completeJourneyWithRating,
      theme,
      changeTheme,
      reportsSubmitted,
      reportCompanion,
      feedbacks,
      addFeedback,
      login,
      register,
      logout,
      publishJourneyAndFindMatches,
      fetchChatHistory,
      ws,
      notification,
      setNotification,
      showToast,
      incomingRequests,
      outgoingRequests,
      acceptRequest,
      rejectRequest,
      cancelRequest,
      fetchRequests,
      activeTrackingSession,
      setActiveTrackingSession,
      trackingRole,
      setTrackingRole,
      isSharingLocation,
      setIsSharingLocation,
      startTrackingSession,
      stopTrackingSession,
      generateTrackingToken,
      recoverActiveSession,
      gpsError,
      companionLocationSharingStarted,
      setCompanionLocationSharingStarted,
      companionLocation,
      startGpsTracking,
      stopGpsTracking
    }}>
      {children}
    </SafetyContext.Provider>
  );
};
