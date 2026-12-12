// Default site setup. Everything here can be edited live from the ⚙ Customize panel.
export const DEFAULTS = {
  title: "AKTU Notes",
  footer: "One Platform for Notes • PYQs • Quantum • Important Questions · Made for B.Tech Students",
  palette: "sunset",
  custom: { bg: "#111111", a: "#ffd60a", t: ["#800000", "#a3380f", "#5c1a1a"] },
  effects: { aurora: true, floaters: true, glow: true, tilt: true, beam: true, trail: false },
  layout: {},
  categories: [
    { id: "pyq", label: "PYQ", emoji: "📄", keys: ["pyq", "previous", "paper"] },
    { id: "notes", label: "Notes", emoji: "✍", keys: ["note"] },
    { id: "quantum", label: "Quantum", emoji: "📕", keys: ["quantum"] },
    { id: "paid", label: "Paid Courses", emoji: "💰", keys: ["paid", "course"] },
    { id: "important", label: "Important Questions", emoji: "⭐", keys: ["important"] },
    { id: "syllabus", label: "Syllabus", emoji: "📋", keys: ["syllabus"], flat: true }
  ],
  years: {
    "1st Year": ["Math-1","Math-2","Physics","Chemistry","Electrical","Electronics","Mechanical","PPS","EVS","Soft Skills"],
    "2nd Year": ["Math-3","DS","OOP","DBMS","Electrical-II","Electronics-II","Mechanics","COA","Microprocessors","Communication Skills"],
    "3rd Year": ["AI","ML","Compiler","OS","Networks","Cloud","Software Engg","Cybersecurity","Data Science","IoT"],
    "4th Year": ["Project","Internship","Advanced AI","Robotics","Big Data","Entrepreneurship","Ethics","Cloud Apps","VLSI","Electives"]
  }
};

// Colour grades: bg = page, a = accent/glow, t = three icon-tile tones
export const PALETTES = {
  sunset: { name: "Sunset Gold", bg: "#111111", a: "#ffd60a", t: ["#800000", "#a3380f", "#5c1a1a"] },
  ocean:  { name: "Ocean", bg: "#07131f", a: "#38d6ff", t: ["#0b5d8f", "#0e7490", "#1e3a8a"] },
  neon:   { name: "Neon Purple", bg: "#0d0a1f", a: "#e879f9", t: ["#6d28d9", "#be185d", "#4338ca"] },
  forest: { name: "Forest", bg: "#07140d", a: "#a3e635", t: ["#166534", "#3f6212", "#0f766e"] },
  rose:   { name: "Rose", bg: "#1a0b12", a: "#fda4af", t: ["#9f1239", "#be123c", "#831843"] },
  mono:   { name: "Mono", bg: "#0e0e0e", a: "#ffffff", t: ["#3f3f46", "#52525b", "#27272a"] }
};
export const EFFECTS = [
  { id: "aurora", label: "Aurora glow" }, { id: "floaters", label: "Floating study icons" },
  { id: "glow", label: "Cursor light" }, { id: "tilt", label: "3D icon tilt" },
  { id: "beam", label: "Lamp light beam (login)" }, { id: "trail", label: "Sparkle cursor trail" }
];
