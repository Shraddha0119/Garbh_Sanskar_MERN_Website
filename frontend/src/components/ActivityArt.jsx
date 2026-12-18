import React, { useState } from "react";

// Simple illustrations in the website palette (ivory, plum, gold, sage, peach).
const ART = {
  samvad: (
    <><ellipse cx="60" cy="58" rx="54" ry="44" fill="#F6E1D5"/><path d="M48 24c9-4 19 1 20 11 1 8-4 13-11 14-9 1-15-6-14-14 0-5 2-9 5-11z" fill="#463B37"/><circle cx="56" cy="36" r="9" fill="#E9C2A6"/><path d="M42 98c-2-20 2-38 14-46 10 2 16 10 16 20 8 2 12 8 10 16-2 6-8 9-14 10z" fill="#633B46"/><ellipse cx="72" cy="80" rx="13" ry="12" fill="#8a5a64"/><path d="M64 80c4-5 10-5 12 0-2 4-6 7-6 7s-4-3-6-7z" fill="#E9BDAF"/><path d="M82 26h22a5 5 0 0 1 5 5v12a5 5 0 0 1-5 5H92l-6 6v-6h-4a5 5 0 0 1-5-5V31a5 5 0 0 1 5-5z" fill="#fff" stroke="#C5A16B" strokeWidth="1.5"/><path d="M93 41c-5-3-7-5-7-8 0-2 2-3 3.5-3s2.5 1 3.5 2c1-1 2-2 3.5-2s3.5 1 3.5 3c0 3-2 5-7 8z" fill="#c45d6e"/></>
  ),
  art: (
    <><ellipse cx="60" cy="58" rx="54" ry="44" fill="#F5EAD2"/><path d="M60 30c26 0 42 14 40 30-1 10-10 10-16 9-6-1-8 4-6 9 3 7-3 12-14 12-24 0-40-14-40-31s16-29 36-29z" fill="#fff" stroke="#C5A16B" strokeWidth="1.5"/><circle cx="42" cy="50" r="6" fill="#c45d6e"/><circle cx="58" cy="42" r="6" fill="#C5A16B"/><circle cx="76" cy="46" r="6" fill="#7f9874"/><circle cx="40" cy="68" r="6" fill="#5b7fa6"/><circle cx="58" cy="76" r="7" fill="#FAF5ED" stroke="#e2cfb2"/><path d="M92 14l6 4-26 44-6-4z" fill="#9a7440"/><path d="M66 58l6 4-5 8c-2 3-6 1-5-2z" fill="#633B46"/></>
  ),
  story: (
    <><ellipse cx="60" cy="58" rx="54" ry="44" fill="#E3E9DC"/><path d="M18 46c14-6 28-6 42 2v42c-14-8-28-8-42-2z" fill="#fff" stroke="#9a7440" strokeWidth="1.5"/><path d="M102 46c-14-6-28-6-42 2v42c14-8 28-8 42-2z" fill="#FAF5ED" stroke="#9a7440" strokeWidth="1.5"/><path d="M26 56c8-2 16-1 26 3M26 64c8-2 16-1 26 3M26 72c8-2 16-1 26 3M68 59c10-4 18-5 26-3M68 67c10-4 18-5 26-3" stroke="#c8b49a" strokeWidth="1.5"/><circle cx="60" cy="26" r="9" fill="#C5A16B"/><path d="M60 10v6M60 36v4M44 26h6M70 26h6M48 15l4 4M72 15l-4 4" stroke="#C5A16B" strokeWidth="2" strokeLinecap="round"/></>
  ),
  shlok: (
    <><ellipse cx="60" cy="58" rx="54" ry="44" fill="#F6E1D5"/><rect x="30" y="24" width="60" height="68" rx="6" fill="#fff" stroke="#C5A16B" strokeWidth="1.5"/><path d="M26 24h68M26 92h68" stroke="#9a7440" strokeWidth="5" strokeLinecap="round"/><text x="60" y="64" textAnchor="middle" fontSize="30" fill="#633B46" fontFamily="Noto Sans Devanagari">ॐ</text><path d="M42 76h36M46 83h28" stroke="#d9c4a8" strokeWidth="2" strokeLinecap="round"/><circle cx="98" cy="40" r="3" fill="#C5A16B"/><circle cx="102" cy="50" r="3" fill="#C5A16B"/><circle cx="100" cy="60" r="3" fill="#C5A16B"/><circle cx="94" cy="68" r="3" fill="#C5A16B"/></>
  ),
  video: (
    <><ellipse cx="60" cy="58" rx="54" ry="44" fill="#E9E3EE"/><rect x="22" y="30" width="76" height="50" rx="8" fill="#633B46"/><rect x="27" y="35" width="66" height="40" rx="5" fill="#8a5a64"/><path d="M54 46l16 9-16 9z" fill="#fff"/><path d="M48 88h24" stroke="#633B46" strokeWidth="4" strokeLinecap="round"/></>
  ),
  brain: (
    <><ellipse cx="60" cy="58" rx="54" ry="44" fill="#E3E9DC"/><path d="M30 34h22v8a6 6 0 1 0 12 0v-8h22v22h-8a6 6 0 1 0 0 12h8v22H64v-8a6 6 0 1 0-12 0v8H30V68h8a6 6 0 1 0 0-12h-8z" fill="#fff" stroke="#7f9874" strokeWidth="1.5"/><path d="M58 34h28v22h-8a6 6 0 1 0 0 12h8v22H64v-8a6 6 0 1 0-12 0" fill="#A2B09A" opacity=".55"/><text x="44" y="56" fontSize="14" fontWeight="700" fill="#633B46" fontFamily="DM Sans">1+2</text><text x="88" y="30" fontSize="18" fontWeight="700" fill="#C5A16B" fontFamily="DM Sans">?</text></>
  ),
  satsang: (
    <><ellipse cx="60" cy="58" rx="54" ry="44" fill="#F5EAD2"/><path d="M34 86l26-18 26 18" stroke="#9a7440" strokeWidth="4" strokeLinecap="round" fill="none"/><path d="M28 56c11-5 22-5 32 1v20c-10-6-21-6-32-1z" fill="#c45d6e"/><path d="M92 56c-11-5-22-5-32 1v20c10-6 21-6 32-1z" fill="#a84a5b"/><text x="44" y="70" fontSize="9" fill="#fff" fontFamily="Noto Sans Devanagari" textAnchor="middle">गीता</text><path d="M84 18c-6 10-8 22-4 36" stroke="#3f6b5a" strokeWidth="2" fill="none"/><ellipse cx="85" cy="20" rx="6" ry="9" fill="#2f6f7a" transform="rotate(20 85 20)"/><ellipse cx="85" cy="20" rx="3" ry="4.5" fill="#C5A16B" transform="rotate(20 85 20)"/><circle cx="85" cy="20" r="1.6" fill="#1d3550"/></>
  ),
  prayer: (
    <><ellipse cx="60" cy="58" rx="54" ry="44" fill="#F6E1D5"/><circle cx="60" cy="48" r="22" fill="#FCE9C8" opacity=".8"/><path d="M60 26c7 9 9 16 4 22-3 3-6 3-8 0-5-6-3-13 4-22z" fill="#E8A23A"/><path d="M60 34c3 5 4 9 1 12-1 1-2 1-3 0-2-3-1-7 2-12z" fill="#FCE38A"/><path d="M30 60h60c-2 14-14 22-30 22S32 74 30 60z" fill="#C5A16B"/><path d="M30 60h60" stroke="#9a7440" strokeWidth="3" strokeLinecap="round"/><path d="M40 70c6 4 14 6 20 6s14-2 20-6" stroke="#9a7440" strokeWidth="1.5" fill="none"/><path d="M48 90h24" stroke="#9a7440" strokeWidth="4" strokeLinecap="round"/></>
  ),
  yoga: (
    <><ellipse cx="60" cy="58" rx="54" ry="44" fill="#E3E9DC"/><circle cx="60" cy="26" r="8" fill="#E9C2A6"/><path d="M53 22c3-7 13-7 15 0-4-2-10-2-15 0z" fill="#463B37"/><path d="M50 38h20l4 26H46z" fill="#7f9874"/><ellipse cx="60" cy="60" rx="9" ry="8" fill="#93ab87"/><path d="M50 40l-14 18 10 4M70 40l14 18-10 4" stroke="#E9C2A6" strokeWidth="5" strokeLinecap="round" fill="none"/><path d="M30 80c10-10 50-10 60 0-6 6-54 6-60 0z" fill="#633B46"/><path d="M22 92h76" stroke="#C5A16B" strokeWidth="3" strokeLinecap="round"/></>
  ),
  food: (
    <><ellipse cx="60" cy="58" rx="54" ry="44" fill="#F5EAD2"/><ellipse cx="60" cy="62" rx="40" ry="26" fill="#d9c4a8"/><ellipse cx="60" cy="60" rx="36" ry="22" fill="#efe3d2"/><circle cx="44" cy="54" r="8" fill="#E8A23A"/><circle cx="62" cy="50" r="8" fill="#7f9874"/><circle cx="78" cy="58" r="8" fill="#c45d6e"/><ellipse cx="52" cy="70" rx="12" ry="6" fill="#fff"/><path d="M70 70c4-4 12-4 14 0-4 3-10 3-14 0z" fill="#C5A16B"/></>
  ),
  letter: (
    <><ellipse cx="60" cy="58" rx="54" ry="44" fill="#F6E1D5"/><rect x="24" y="36" width="72" height="50" rx="6" fill="#fff" stroke="#C5A16B" strokeWidth="1.5"/><path d="M24 40l36 26 36-26" stroke="#C5A16B" strokeWidth="1.5" fill="none"/><path d="M60 30c-8-5-12-9-12-14 0-4 3-6 6-6s5 2 6 4c1-2 3-4 6-4s6 2 6 6c0 5-4 9-12 14z" fill="#c45d6e"/></>
  ),
};

const KINDS = [
  ["samvad", ["garbh samvad", "samvad", "गर्भसंवाद"]],
  ["art", ["drawing", "craft", "music", "प्रवृत्ति"]],
  ["story", ["jeevan", "charitra", "story", "कहानी"]],
  ["shlok", ["shlok", "श्लोक", "mantra"]],
  ["video", ["video", "educational"]],
  ["brain", ["brain", "puzzle", "कोडे"]],
  ["satsang", ["satsang", "lecture", "gita", "सत्संग"]],
  ["prayer", ["prarthana", "prayer", "प्रार्थना"]],
  ["yoga", ["yoga", "dhyan", "breath", "योग"]],
  ["food", ["aahar", "diet", "food", "आहार"]],
  ["letter", ["pratham maas", "month-wise", "message", "संदेश", "reflection", "journal"]],
];

export const TILE_INFO = {
  samvad: { label: "Garbh Samvad", verb: "Practice" },
  art: { label: "Creative activity", verb: "Create" },
  story: { label: "Life story", verb: "Begin" },
  shlok: { label: "Shlok", verb: "Recite" },
  video: { label: "Video", verb: "Watch" },
  brain: { label: "Brain puzzle", verb: "Solve" },
  satsang: { label: "Garbh Satsang", verb: "Listen" },
  prayer: { label: "Prayer", verb: "Pray" },
  yoga: { label: "Yoga & Pranayama", verb: "Practice" },
  food: { label: "Aahar", verb: "Follow" },
  letter: { label: "Guidance", verb: "Read" },
};

export const activityKind = (activity) => {
  const category = (activity?.category?.name || "").toLowerCase();
  const title = (activity?.title || "").toLowerCase();
  const match = (text) => KINDS.find(([, words]) => words.some((word) => text.includes(word)))?.[0];
  if (category.includes("story")) return "story";
  return match(category) || match(title) || "samvad";
};

// Put a picture at public/activity-art/<kind>.png (for example samvad.png, shlok.png)
// and it shows instead of the drawing. Without a file, the drawing below is used.
export default function ActivityArt({ kind }) {
  const [useImage, setUseImage] = useState(true);
  const safeKind = ART[kind] ? kind : "samvad";
  if (useImage) {
    return (
      <img
        className="journey-tile-art journey-tile-photo"
        src={`/activity-art/${safeKind}.png`}
        alt=""
        onError={() => setUseImage(false)}
      />
    );
  }
  return (
    <svg className="journey-tile-art" viewBox="0 0 120 106" aria-hidden="true" focusable="false">
      {ART[safeKind]}
    </svg>
  );
}
