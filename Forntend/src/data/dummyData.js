export const initialUser = {
  name: "Priya Sharma",
  institution: "Thakur College of Engineering",
  institutionId: "TCET23045",
  verified: true,
  email: "priya.sharma@tcetmumbai.in",
  phone: "+91 98765 43210",
  avatar: "https://i.pravatar.cc/300?img=34"
};

export const initialCompanions = [
  {
    id: "comp1",
    name: "Ananya Iyer",
    institution: "TCET",
    institutionId: "TCET23CS56",
    routeMatch: 92,
    timeMatch: 95,
    rating: 4.8,
    status: "Online",
    departureTime: "05:30 PM",
    travelMode: "Local Train",
    from: "TCET College",
    to: "Kandivali Station",
    avatar: "https://i.pravatar.cc/300?img=32"
  },
  {
    id: "comp2",
    name: "Riya Mehta",
    institution: "TCET",
    institutionId: "TCET23ME22",
    routeMatch: 87,
    timeMatch: 90,
    rating: 4.7,
    status: "Online",
    departureTime: "05:45 PM",
    travelMode: "Auto Rickshaw",
    from: "TCET College",
    to: "Borivali Station",
    avatar: "https://i.pravatar.cc/300?img=47"
  },
  {
    id: "comp3",
    name: "Sneha Patel",
    institution: "TCET",
    institutionId: "TCET23IT89",
    routeMatch: 81,
    timeMatch: 85,
    rating: 4.6,
    status: "Offline",
    departureTime: "06:00 PM",
    travelMode: "Metro",
    from: "TCET College",
    to: "Malad Station",
    avatar: "https://i.pravatar.cc/300?img=49"
  },
  {
    id: "comp4",
    name: "Pooja Sharma",
    institution: "TCET",
    institutionId: "TCET23EC12",
    routeMatch: 75,
    timeMatch: 80,
    rating: 4.5,
    status: "Online",
    departureTime: "05:15 PM",
    travelMode: "Walking",
    from: "TCET College",
    to: "Kandivali Station",
    avatar: "https://i.pravatar.cc/300?img=45"
  }
];

export const initialChatHistory = {
  "Ananya Iyer": [
    { sender: "Ananya Iyer", text: "Hi! Where should we meet?", time: "05:20 PM" },
    { sender: "Priya Sharma", text: "Let's meet near Gate 2.", time: "05:22 PM" },
    { sender: "Ananya Iyer", text: "Perfect! I will reach around 5:25 PM.", time: "05:23 PM" }
  ],
  "Riya Mehta": [
    { sender: "Riya Mehta", text: "Hey! Ready to go?", time: "Yesterday" },
    { sender: "Priya Sharma", text: "Yes, I'm heading down in 5 mins.", time: "Yesterday" },
    { sender: "Riya Mehta", text: "Okay, I'm waiting near the canteen.", time: "Yesterday" }
  ],
  "Sneha Patel": [
    { sender: "Sneha Patel", text: "Hey, are you going towards Malad today?", time: "2 days ago" },
    { sender: "Priya Sharma", text: "Not today, Sneha. Maybe tomorrow!", time: "2 days ago" }
  ]
};

export const initialJourneys = [
  {
    id: "j1",
    from: "TCET College",
    to: "Kandivali Station",
    date: "13 Aug 2026",
    companion: "Ananya Iyer",
    status: "Completed",
    travelMode: "Local Train",
    departureTime: "05:30 PM"
  },
  {
    id: "j2",
    from: "TCET College",
    to: "Borivali Station",
    date: "12 Aug 2026",
    companion: "Riya Mehta",
    status: "Completed",
    travelMode: "Auto Rickshaw",
    departureTime: "05:45 PM"
  },
  {
    id: "j3",
    from: "TCET College",
    to: "Malad Station",
    date: "10 Aug 2026",
    companion: "Sneha Patel",
    status: "Completed",
    travelMode: "Metro",
    departureTime: "06:00 PM"
  }
];

export const initialEmergencyContacts = [
  { id: "c1", name: "Mother", phone: "+91 98989 89898", relation: "Mother" },
  { id: "c2", name: "Rohan (Friend)", phone: "+91 97979 79797", relation: "Friend" },
  { id: "c3", name: "Sister", phone: "+91 96969 69696", relation: "Sister" }
];

export const initialRecentActivity = [
  { id: "act_verify", event: "Portal Verification", time: "12:00 PM", detail: "Credentials verified for TCET campus access" }
];
