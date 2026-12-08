import type { BookingFormData } from "./types";

export const COLOR_PRESETS = [
  "#253C7D",
  "#7C3AED",
  "#059669",
  "#DC2626",
  "#D97706",
  "#0891B2",
  "#BE185D",
  "#16A34A",
  "#9333EA",
  "#1D4ED8",
];

export const AMENITY_ITEMS = [
  { label: "4K Display TV", icon: "ri-tv-line" },
  { label: "High-speed Wi-Fi", icon: "ri-wifi-line" },
  { label: "AC Climate", icon: "ri-temp-cold-line" },
  { label: "Whiteboard", icon: "ri-artboard-line" },
  { label: "Polycom Conference Mic", icon: "ri-mic-line" },
  { label: 'Dual 75" 4K Displays', icon: "ri-tv-2-line" },
  { label: "Cisco Video Conf System", icon: "ri-vidicon-line" },
  { label: "Interactive Smartboard", icon: "ri-dashboard-3-line" },
  { label: "Conference Mic Array", icon: "ri-mic-2-line" },
  { label: "Dual 4K Projector & Screens", icon: "ri-projector-2-line" },
  { label: "Wireless Mics & Audio PA", icon: "ri-volume-up-line" },
  { label: "Modular Desks & Chairs", icon: "ri-layout-grid-line" },
  { label: "Trainer Podium & Clicker", icon: "ri-presentation-line" },
  { label: "Video Conference (Zoom/Teams)", icon: "ri-video-chat-line" },
  { label: "Extra Power Outlets", icon: "ri-plug-line" },
  { label: "Extra Chairs", icon: "ri-armchair-line" },
];



export const SPECIAL_REQUIREMENTS_OPTIONS = [
  { label: "IT Support Assistance", icon: "ri-customer-service-2-line" },
  { label: "4K Camera & Conf Mic", icon: "ri-camera-line" },
  { label: "Projector & Screen", icon: "ri-tv-line" },
  { label: "Video Conference (Zoom/Teams)", icon: "ri-vidicon-line" },
  { label: "Whiteboard & Markers", icon: "ri-artboard-line" },
  { label: "Extra Power Outlets", icon: "ri-plug-line" },
  { label: "Extra Chairs", icon: "ri-armchair-line" },
  { label: "Wireless Presenter Clicker", icon: "ri-remote-control-line" },
];

export const REFRESHMENTS_OPTIONS = [
  { label: "Bottled Drinking Water", icon: "ri-drop-line" },
  { label: "Hot Coffee & Tea", icon: "ri-cup-line" },
  { label: "Fresh Pastries & Snacks", icon: "ri-restaurant-line" },
  { label: "Fresh Fruit Platter", icon: "ri-cake-line" },
];

export const PRESET_CANCELLATION_REASONS = [
  "Executive management urgent priority meeting",
  "Technical maintenance / AV equipment repair in room",
  "Room schedule reallocation for corporate event",
  "Facility maintenance & air conditioning servicing",
  "Double booked / scheduling conflict",
];

export const TIMELINE_HOURS = Array.from({ length: 13 }, (_, i) => i + 8); // 8:00 to 20:00

export const INITIAL_BOOKING_FORM: BookingFormData = {
  title: "",
  date: "",
  start_time: "",
  end_time: "",
  attendees_count: 1,
  selected_requirements: [],
  custom_requirements: "",
  selected_refreshments: [],
  custom_refreshments: "",
};
