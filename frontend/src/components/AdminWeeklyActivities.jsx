import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../i18n";

/* Weekly Activities: one box per weekday for the chosen week.
   Each box edits that day's main activity (the first one that is not
   daily information such as baby message, yoga or aahar). Weeks are
   saved separately, so editing one week never touches another. */

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
async function api(path, token, options = {}) {
  const r = await fetch(API + path, {
    ...options,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(d.error || "Please try again.");
  return d;
}

export const DAYS = [
  null,
  { name: "Monday", theme: "Garbh Samvad", category: "Garbh Samvad" },
  { name: "Tuesday", theme: "RF Brain Activity", category: "Brain Activities" },
  { name: "Wednesday", theme: "Jivan Charitra / Story", category: "Story Time" },
  { name: "Thursday", theme: "Shlok / Video", category: "Shlok Learning" },
  { name: "Friday", theme: "BrainLF Activity", category: "Brain Activities" },
  { name: "Saturday", theme: "Lecture", category: "Garbh Satsang" },
  { name: "Sunday", theme: "Prarthana", category: "Prarthana" },
];
const INFO = new Set(["Pratham Maas / Month-wise Guidance", "Yoga & Dhyan", "Aahar Awareness", "Reflection & Journaling"]);

export const KINDS = [
  { id: "pdf", label: "PDF", accept: "application/pdf", hint: "Worksheet or reading" },
  { id: "audio", label: "Audio", accept: "audio/mpeg,audio/mp4", hint: "MP3 or M4A for listening" },
  { id: "video", label: "Video", accept: "video/mp4", hint: "MP4 video" },
  { id: "image", label: "Image", accept: "image/jpeg,image/png,image/webp", hint: "JPG, PNG or WebP" },
];

export function KindIcon({ kind, size = 18 }) {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (kind === "pdf") return <svg {...p}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 13h8M8 17h5" /></svg>;
  if (kind === "audio") return <svg {...p}><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></svg>;
  if (kind === "video") return <svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M10 9v6l5-3z" /></svg>;
  return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5L5 20" /></svg>;
}

/* The day's main activity: first by order that is not daily information. */
export function mainActivity(lesson, day) {
  const list = (lesson?.activities || []).filter((a) => a.day === day).sort((a, b) => (a.order || 0) - (b.order || 0));
  return list.find((a) => !INFO.has(a.category?.name)) || null;
}

function useAdminFile(token, file) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) { setUrl(""); return; }
    let live = true, made = "";
    fetch(`${API}/admin/media/${file}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => { if (b && live) { made = URL.createObjectURL(b); setUrl(made); } })
      .catch(() => {});
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [token, file]);
  return url;
}

function Preview({ token, kind, file }) {
  const url = useAdminFile(token, file);
  if (!file) return null;
  if (!url) return <p className="wa-preview-wait">Loading preview…</p>;
  if (kind === "pdf") return <iframe className="wa-preview pdf" src={url} title="PDF preview" />;
  if (kind === "audio") return <audio className="wa-preview" src={url} controls />;
  if (kind === "video") return <video className="wa-preview" src={url} controls playsInline />;
  return <img className="wa-preview img" src={url} alt="Uploaded" />;
}

function DayForm({ token, courseId, week, day, activity, categories, onClose, onSaved }) {
  const { t } = useI18n();
  const plan = DAYS[day];
  const [title, setTitle] = useState(activity?.title || "");
  const [description, setDescription] = useState(activity?.description || "");
  const [steps, setSteps] = useState((activity?.instructions || []).join("\n"));
  const [media, setMedia] = useState(() => Object.fromEntries(KINDS.map((k) => [k.id, activity?.media?.[k.id] || ""])));
  const [names, setNames] = useState(() => Object.fromEntries(KINDS.map((k) => [k.id, activity?.mediaNames?.[k.id] || ""])));
  const [show, setShow] = useState(activity ? activity.status !== "draft" : true);
  const [busy, setBusy] = useState(""), [error, setError] = useState("");
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);
  async function upload(kind, file) {
    if (!file) return;
    setError("");
    setBusy(kind);
    try {
      const body = new FormData();
      body.append("file", file);
      const r = await fetch(API + "/admin/media", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(d.error || "Upload failed.");
      setMedia((m) => ({ ...m, [kind]: d.file }));
      setNames((n) => ({ ...n, [kind]: file.name }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  async function save(e) {
    e.preventDefault();
    if (!title.trim()) { setError(t("Please enter the activity title.")); return; }
    setError("");
    setBusy("save");
    const body = {
      title: title.trim(),
      description: description.trim(),
      instructions: steps.split("\n").map((s) => s.trim()).filter(Boolean),
      media,
      mediaNames: names,
      ...(show ? { status: "published", reviewStatus: "reviewed" } : { status: "draft" }),
    };
    try {
      if (activity) {
        await api(`/admin/courses/${courseId}/lessons/${week}/activities/${activity._id}`, token, { method: "PATCH", body: JSON.stringify(body) });
      } else {
        const category = categories.find((c) => c.name === plan.category)?._id;
        await api(`/admin/courses/${courseId}/lessons/${week}/activities`, token, { method: "POST", body: JSON.stringify({ ...body, day, order: 0.5, ...(category ? { category } : {}) }) });
      }
      onSaved(activity ? "Activity updated." : "Activity added.");
    } catch (err) {
      setError(err.message);
      setBusy("");
    }
  }
  /* Rendered on the admin shell so the page's animation cannot shift the window. */
  return createPortal(
    <div className="admin-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form className="admin-modal wide wa-form" role="dialog" aria-modal="true" aria-label={`${plan.name} activity`} onSubmit={save}>
        <div className="admin-modal-head">
          <div><small className="wa-kicker">{t("Week {n}", { n: week })} · {t(plan.name)}</small><h2>{t(plan.theme)}</h2></div>
          <button type="button" className="admin-icon-btn" aria-label={t("Close")} onClick={onClose} disabled={!!busy}>×</button>
        </div>
        <label>{t("Activity title")}
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} placeholder={t("For example: Talk to your baby about the morning")} autoFocus />
        </label>
        <label>{t("Short description")}
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={2000} placeholder={t("One or two lines the mother will read first")} />
        </label>
        <label>{t("Instructions")} <small>{t("one step per line")}</small>
          <textarea value={steps} onChange={(e) => setSteps(e.target.value)} rows={3} placeholder={t("Sit comfortably\nPlay the audio\nSpeak to your baby")} />
        </label>
        <p className="wa-files-title">{t("Files")} <small>{t("Add only what this activity needs")}</small></p>
        <div className="wa-files">
          {KINDS.map((k) => (
            <div key={k.id} className={"wa-file" + (media[k.id] ? " has" : "")}>
              <div className="wa-file-head">
                <span className={"wa-kind " + k.id}><KindIcon kind={k.id} /></span>
                <div><strong>{t(k.label)}</strong><small>{media[k.id] ? names[k.id] || t("Uploaded") : t(k.hint)}</small></div>
                <label className="admin-outline wa-upload">
                  {busy === k.id ? t("Uploading…") : t(media[k.id] ? "Replace" : "Upload")}
                  <input type="file" accept={k.accept} disabled={!!busy} onChange={(e) => { upload(k.id, e.target.files?.[0]); e.target.value = ""; }} />
                </label>
                {media[k.id] && <button type="button" className="admin-ghost wa-remove" disabled={!!busy} onClick={() => { setMedia((m) => ({ ...m, [k.id]: "" })); setNames((n) => ({ ...n, [k.id]: "" })); }}>{t("Remove")}</button>}
              </div>
              <Preview token={token} kind={k.id} file={media[k.id]} />
            </div>
          ))}
        </div>
        <label className="wa-show"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> {t("Show this activity to mothers")}</label>
        {error && <p className="admin-alert" role="alert">{t(error)}</p>}
        <div className="admin-actions end">
          <button type="button" className="admin-ghost" onClick={onClose} disabled={!!busy}>{t("Cancel")}</button>
          <button className="admin-primary" disabled={!!busy}>{busy === "save" ? t("Saving…") : t(activity ? "Update activity" : "Save activity")}</button>
        </div>
      </form>
    </div>,
    document.querySelector(".admin-shell") || document.body,
  );
}

export default function AdminWeeklyActivities({ token, courseId, weeks = 36, week, onWeek, lessons, categories, onChanged, advanced, onAdvanced }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(0);
  const [note, setNote] = useState("");
  const [creating, setCreating] = useState(false);
  const lesson = lessons.find((l) => l.week === week);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(""), 3500); return () => clearTimeout(id); }, [note]);
  async function createWeek() {
    setCreating(true);
    try {
      await api(`/admin/courses/${courseId}/lessons/${week}`, token, { method: "PUT", body: JSON.stringify({ title: `Week ${week}`, published: true, activities: [] }) });
      await onChanged();
    } catch (e) {
      setNote(e.message);
    } finally {
      setCreating(false);
    }
  }
  const added = [1, 2, 3, 4, 5, 6, 7].filter((d) => { const a = mainActivity(lesson, d); return a && a.status !== "draft"; }).length;
  return (
    <section className="admin-box wa" aria-label={t("Weekly Activities")}>
      <div className="wa-head">
        <div>
          <h2>{t("Weekly Activities")}</h2>
          <p>{t("{n} of 7 days added for this week", { n: added })}</p>
        </div>
        <div className="wa-week" role="group" aria-label={t("Choose a week")}>
          <button type="button" className="admin-outline" disabled={week <= 1} onClick={() => onWeek(week - 1)} aria-label={t("Previous week")}>‹</button>
          <select value={week} onChange={(e) => onWeek(Number(e.target.value))} aria-label={t("Week")}>
            {Array.from({ length: weeks }, (_, i) => i + 1).map((w) => <option key={w} value={w}>{t("Week {n}", { n: w })} · {t("Month {n}", { n: Math.ceil(w / 4) })}</option>)}
          </select>
          <button type="button" className="admin-outline" disabled={week >= weeks} onClick={() => onWeek(week + 1)} aria-label={t("Next week")}>›</button>
        </div>
      </div>
      {note && <p className="admin-success" role="status">{t(note)}</p>}
      {!lesson ? (
        <div className="wa-empty">
          <p>{t("Week {n} is not created yet.", { n: week })}</p>
          <button type="button" className="admin-primary" onClick={createWeek} disabled={creating}>{creating ? t("Creating…") : t("Create Week {n}", { n: week })}</button>
        </div>
      ) : (
        <div className="wa-grid">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => {
            const a = mainActivity(lesson, d);
            const on = a && a.status !== "draft";
            const files = KINDS.filter((k) => a?.media?.[k.id] || (a?.resource?.kind === k.id && a?.resource?.file));
            return (
              <button type="button" key={d} className={"wa-day" + (on ? " added" : "")} onClick={() => setEditing(d)}>
                <span className="wa-day-top"><strong>{t(DAYS[d].name)}</strong><span className={"wa-status " + (on ? "ok" : a ? "draft" : "no")}>{on ? "✓ " + t("Added") : a ? t("Hidden") : t("Not added")}</span></span>
                <span className="wa-theme">{t(DAYS[d].theme)}</span>
                <span className="wa-title">{a ? a.title : t("No activity yet")}</span>
                <span className="wa-icons">{KINDS.map((k) => { const has = files.includes(k); return <i key={k.id} className={"wa-kind " + k.id + (has ? "" : " off")} title={t(k.label) + " · " + t(has ? "Uploaded" : "Not added")}><KindIcon kind={k.id} size={15} /><b>{t(k.label)}</b></i>; })}</span>
                <span className="wa-edit">{a ? t("Edit") : "+ " + t("Add")}</span>
              </button>
            );
          })}
        </div>
      )}
      <button type="button" className="admin-link wa-advanced" onClick={() => onAdvanced(!advanced)}>{advanced ? t("Hide advanced editor") : t("Advanced editor (extra activities, translations)")}</button>
      {editing > 0 && lesson && (
        <DayForm
          key={week + "-" + editing}
          token={token}
          courseId={courseId}
          week={week}
          day={editing}
          activity={mainActivity(lesson, editing)}
          categories={categories}
          onClose={() => setEditing(0)}
          onSaved={async (msg) => { setEditing(0); await onChanged(); setNote(msg); }}
        />
      )}
    </section>
  );
}
