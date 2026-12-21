// Hindi and Marathi versions of admin-managed content.
// Stored on each record as { hi: { field: value }, mr: { field: value } }.
// The English fields stay the source of truth; an empty translation falls back to English on the website.
const TRANSLATION_LANGUAGES = ["hi", "mr"];
const LIMITS = { title: 150, name: 100, videoTitle: 150, message: 500, safetyNote: 1000, description: 3000, category: 100, shortDescription: 300, howToUse: 3000, details: 3000, deliveryNote: 200 };

// fields: { title: "text", instructions: "list", ... }
function cleanTranslations(input, fields) {
  const out = {};
  if (!input || typeof input !== "object") return out;
  for (const lang of TRANSLATION_LANGUAGES) {
    const source = input[lang];
    if (!source || typeof source !== "object") continue;
    const clean = {};
    for (const [field, kind] of Object.entries(fields)) {
      const value = source[field];
      if (kind === "list") {
        if (!Array.isArray(value)) continue;
        const items = value.filter((v) => typeof v === "string").map((v) => v.trim().slice(0, 500)).filter(Boolean).slice(0, 30);
        if (items.length) clean[field] = items;
      } else if (typeof value === "string" && value.trim()) {
        clean[field] = value.trim().slice(0, LIMITS[field] || 2000);
      }
    }
    if (Object.keys(clean).length) out[lang] = clean;
  }
  return out;
}

// Replace only the fields one form edits, keeping the translations another form saved.
function mergeTranslations(existing, incoming, ownedFields) {
  const out = {};
  for (const lang of TRANSLATION_LANGUAGES) {
    const merged = { ...((existing && existing[lang]) || {}) };
    for (const field of ownedFields) delete merged[field];
    Object.assign(merged, (incoming && incoming[lang]) || {});
    if (Object.keys(merged).length) out[lang] = merged;
  }
  return out;
}

const COURSE_FIELDS = { title: "text", description: "text", benefits: "list" };
const LESSON_FIELDS = { title: "text", description: "text", videoTitle: "text", objectives: "list" };
const ACTIVITY_FIELDS = { title: "text", description: "text", instructions: "list", safetyNote: "text" };
const CATEGORY_FIELDS = { name: "text", description: "text" };
const ANNOUNCEMENT_FIELDS = { message: "text" };
const PRODUCT_FIELDS = { name: "text", category: "text", shortDescription: "text", description: "text", howToUse: "text", details: "text", deliveryNote: "text", highlights: "list" };

module.exports = { cleanTranslations, mergeTranslations, COURSE_FIELDS, LESSON_FIELDS, ACTIVITY_FIELDS, CATEGORY_FIELDS, ANNOUNCEMENT_FIELDS, PRODUCT_FIELDS };
