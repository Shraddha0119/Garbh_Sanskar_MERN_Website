import React, { useEffect, useState } from "react";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
async function api(path, token, options = {}) {
  const r = await fetch(API + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    }),
    d = await r.json();
  if (!r.ok) throw Error(d.error || "Please try again.");
  return d;
}
const categoryNames = [
  "Pratham Maas / Month-wise Guidance",
  "Story Time",
  "Garbh Samvad",
  "Drawing Activity",
  "Prarthana",
  "Yoga & Dhyan",
  "Jeevan Charitra",
  "Aahar Awareness",
  "Shlok Learning",
  "Educational Videos",
  "Brain Activities",
  "Garbh Satsang",
  "Reflection & Journaling",
];
export default function AdminContentManagement({ token }) {
  const [courses, setCourses] = useState([]),
    [course, setCourse] = useState(""),
    [week, setWeek] = useState(1),
    [lessons, setLessons] = useState([]),
    [categories, setCategories] = useState([]),
    [suggestions, setSuggestions] = useState([]),
    [uploadedKey, setUploadedKey] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const lesson = lessons.find((x) => x.week === week);
  async function load() {
    try {
      const [c, g] = await Promise.all([
        api("/admin/courses", token),
        api("/admin/activity-categories", token),
      ]);
      setCourses(c.courses);
      setCategories(g.categories);
      if (!course && c.courses[0]) setCourse(c.courses[0]._id);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, [token]);
  useEffect(() => {
    if (course)
      api(`/admin/courses/${course}/lessons`, token)
        .then((d) => setLessons(d.lessons))
        .catch((e) => setError(e.message));
  }, [course]);
  async function seedCategories() {
    try {
      for (const name of categoryNames.filter(
        (n) => !categories.some((c) => c.name === n),
      ))
        await api("/admin/activity-categories", token, {
          method: "POST",
          body: JSON.stringify({ name, enabled: true }),
        });
      await load();
      setMessage("Activity category library is ready.");
    } catch (e) {
      setError(e.message);
    }
  }
  async function uploadMedia(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    setError("");
    try {
      const response = await fetch(API + "/admin/media", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body,
        }),
        data = await response.json();
      if (!response.ok) throw Error(data.error || "Upload failed.");
      setUploadedKey(data.file);
      setMessage(`Protected media uploaded: ${data.file}`);
    } catch (err) {
      setError(err.message);
    } finally {
      e.target.value = "";
    }
  }
  async function toggleCategory(c) {
    try {
      await api("/admin/activity-categories/" + c._id, token, {
        method: "PATCH",
        body: JSON.stringify({ ...c, enabled: !c.enabled }),
      });
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  async function getSuggestions() {
    try {
      const d = await api(
        `/admin/activity-suggestions?courseId=${course}&week=${week}`,
        token,
      );
      setSuggestions(d.suggestions);
    } catch (e) {
      setError(e.message);
    }
  }
  async function saveVideo(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api(`/admin/courses/${course}/lessons/${week}/video`, token, {
        method: "PATCH",
        body: JSON.stringify({
          title: f.get("title"),
          description: f.get("description"),
          videoFile: f.get("videoFile"),
          durationMinutes: Number(f.get("duration")),
          language: f.get("language"),
          objectives: String(f.get("objectives")).split("\n").filter(Boolean),
          captionsFile: f.get("captionsFile"),
          thumbnailFile: f.get("thumbnailFile"),
          reviewStatus: f.get("reviewStatus"),
          releaseDate: f.get("releaseDate"),
          published: f.get("published") === "on",
        }),
      });
      setMessage("Weekly video saved.");
      const d = await api(`/admin/courses/${course}/lessons`, token);
      setLessons(d.lessons);
    } catch (e) {
      setError(e.message);
    }
  }
  async function addActivity(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api(`/admin/courses/${course}/lessons/${week}/activities`, token, {
        method: "POST",
        body: JSON.stringify({
          day: Number(f.get("day")),
          category: f.get("category") || undefined,
          title: f.get("title"),
          description: f.get("description"),
          instructions: String(f.get("instructions"))
            .split("\n")
            .filter(Boolean),
          durationMinutes: Number(f.get("duration")),
          language: f.get("language"),
          safetyNote: f.get("safetyNote"),
          professionalReview: f.get("professionalReview"),
          reviewStatus: f.get("reviewStatus"),
          translations: {
            hi: { title: f.get("titleHi") },
            mr: { title: f.get("titleMr") },
          },
          resource: {
            kind: f.get("resourceKind"),
            file: f.get("resourceFile"),
          },
          releaseDate: f.get("releaseDate") || undefined,
          status: f.get("status"),
        }),
      });
      setMessage("Daily activity saved.");
      e.currentTarget.reset();
      const d = await api(`/admin/courses/${course}/lessons`, token);
      setLessons(d.lessons);
    } catch (e) {
      setError(e.message);
    }
  }
  async function addAnnouncement(e) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    try {
      await api("/admin/announcements", token, {
        method: "POST",
        body: JSON.stringify({
          course: course || undefined,
          message: f.get("message"),
          startsAt: f.get("startsAt") || undefined,
          endsAt: f.get("endsAt") || undefined,
          published: true,
        }),
      });
      form.reset();
      setMessage("Announcement published.");
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className="content-manager">
      <div className="admin-box">
        <h2>Course Content Management</h2>
        <p>
          Manage the 9-month roadmap, weekly videos, daily activities,
          schedules, languages and preview.
        </p>
        {error && <p className="admin-alert">{error}</p>}
        {message && <p className="admin-success">{message}</p>}
        <div className="form-row">
          <label>
            Course
            <select value={course} onChange={(e) => setCourse(e.target.value)}>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Month / Week
            <select
              value={week}
              onChange={(e) => setWeek(Number(e.target.value))}
            >
              {Array.from({ length: 36 }, (_, i) => (
                <option key={i} value={i + 1}>
                  Month {Math.ceil((i + 1) / 4)} · Week {i + 1}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>
          Status: {lesson?.published ? "Published" : "Draft or not created"} ·{" "}
          {lesson?.activities?.length || 0} activities
        </p>
      </div>
      <div className="admin-box">
        <div className="admin-box-head">
          <div>
            <h2>Activity Category Library</h2>
            <p>Reusable categories for all 36 weeks.</p>
          </div>
          <button className="admin-primary" onClick={seedCategories}>
            Add initial categories
          </button>
        </div>
        <div className="category-grid">
          {categories.map((c) => (
            <button
              key={c._id}
              className={c.enabled ? "category-on" : "category-off"}
              onClick={() => toggleCategory(c)}
            >
              {c.name}
              <small>{c.enabled ? "Enabled" : "Disabled"}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="admin-box">
        <h2>Weekly Video Management</h2>
        <label>
          Protected media upload (image, audio, MP4, PDF or VTT; maximum 100 MB)
          <input type="file" accept="image/jpeg,image/png,image/webp,audio/mpeg,audio/mp4,video/mp4,application/pdf,text/vtt" onChange={uploadMedia} />
        </label>
        {uploadedKey && <p><strong>Latest private filename:</strong> {uploadedKey}</p>}
        {!lesson ? (
          <p>Create Week {week} in Courses & lessons first.</p>
        ) : (
          <form key={(lesson.updatedAt || "lesson") + uploadedKey} onSubmit={saveVideo}>
            <div className="form-row">
              <label>
                Video title
                <input name="title" defaultValue={lesson.video?.title} />
              </label>
              <label>
                Duration (minutes)
                <input
                  name="duration"
                  type="number"
                  min="0"
                  defaultValue={lesson.video?.durationMinutes || 0}
                />
              </label>
            </div>
            <label>
              Description
              <textarea name="description" defaultValue={lesson.description} />
            </label>
            <label>
              Learning objectives, one per line
              <textarea
                name="objectives"
                defaultValue={lesson.video?.objectives?.join("\n")}
              />
            </label>
            <div className="form-row">
              <label>
                Private video filename
                <input name="videoFile" defaultValue={uploadedKey || lesson.videoFile} />
              </label>
              <label>
                Thumbnail filename
                <input
                  name="thumbnailFile"
                  defaultValue={lesson.video?.thumbnailFile}
                />
              </label>
              <label>
                Captions filename
                <input
                  name="captionsFile"
                  defaultValue={lesson.video?.captionsFile}
                />
              </label>
            </div>
            <div className="form-row">
              <label>
                Language
                <select
                  name="language"
                  defaultValue={lesson.video?.language || "en"}
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="mr">Marathi</option>
                </select>
              </label>
              <label>
                Professional review
                <select
                  name="reviewStatus"
                  defaultValue={lesson.video?.reviewStatus || "pending"}
                >
                  <option value="pending">Pending</option>
                  <option value="reviewed">Reviewed</option>
                </select>
              </label>
              <label>
                Release date
                <input name="releaseDate" type="date" />
              </label>
            </div>
            <label className="check">
              <input
                name="published"
                type="checkbox"
                defaultChecked={lesson.published}
              />{" "}
              Publish weekly module
            </label>
            <button className="admin-primary">Save weekly video</button>
          </form>
        )}
      </div>
      <div className="admin-box">
        <div className="admin-box-head">
          <div>
            <h2>Activity Suggestions</h2>
            <p>Suggestions only; admin must review and assign.</p>
          </div>
          <button className="admin-outline" onClick={getSuggestions}>
            Suggest for Week {week}
          </button>
        </div>
        {suggestions.map((s) => (
          <p key={s.category._id}>
            <strong>{s.category.name}:</strong> {s.idea}{" "}
            {s.previouslyAssigned && "· Already used this week"}
          </p>
        ))}
      </div>
      <div className="admin-box">
        <h2>Daily Activity Builder</h2>
        {!lesson ? (
          <p>Create this weekly module first.</p>
        ) : (
          <form key={"activity-" + uploadedKey} onSubmit={addActivity}>
            <div className="form-row">
              <label>
                Day
                <select name="day">
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      Day {d}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Category
                <select name="category">
                  <option value="">Uncategorised</option>
                  {categories
                    .filter((c) => c.enabled)
                    .map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Estimated minutes
                <input name="duration" type="number" min="0" />
              </label>
            </div>
            <label>
              Title
              <input name="title" required />
            </label>
            <label>
              Description
              <textarea name="description" />
            </label>
            <label>
              Step-by-step instructions, one per line
              <textarea name="instructions" />
            </label>
            <div className="form-row">
              <label>
                Hindi title
                <input name="titleHi" />
              </label>
              <label>
                Marathi title
                <input name="titleMr" />
              </label>
            </div>
            <label>
              Safety note
              <textarea
                name="safetyNote"
                placeholder="Follow healthcare professional guidance where applicable."
              />
            </label>
            <label>
              Professional review information
              <input name="professionalReview" />
            </label>
            <div className="form-row">
              <label>
                Review status
                <select name="reviewStatus">
                  <option value="pending">Pending</option>
                  <option value="reviewed">Reviewed</option>
                </select>
              </label>
              <label>
                Content status
                <select name="status">
                  <option value="draft">Draft</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="published">Published</option>
                </select>
              </label>
              <label>
                Release date
                <input name="releaseDate" type="date" />
              </label>
            </div>
            <div className="form-row">
              <label>
                Resource type
                <select name="resourceKind">
                  <option value="none">None</option>
                  <option value="image">Image</option>
                  <option value="audio">Audio</option>
                  <option value="video">Video</option>
                  <option value="pdf">PDF</option>
                </select>
              </label>
              <label>
                Private resource filename
                <input name="resourceFile" placeholder="activity.pdf" defaultValue={uploadedKey} />
              </label>
              <label>
                Language
                <select name="language">
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="mr">Marathi</option>
                </select>
              </label>
            </div>
            <button className="admin-primary">Save activity</button>
          </form>
        )}
        <div className="content-preview">
          <h3>Mother preview · Week {week}</h3>
          {lesson?.activities
            ?.sort((a, b) => a.day - b.day || a.order - b.order)
            .map((a) => (
              <article key={a._id}>
                <small>
                  Day {a.day} · {a.status}
                </small>
                <strong>{a.title}</strong>
                <p>{a.description}</p>
              </article>
            ))}
        </div>
      </div>
      <div className="admin-box">
        <h2>Admin Announcements</h2>
        <p>Published announcements appear in the Mother User calendar.</p>
        <form onSubmit={addAnnouncement}>
          <label>
            Announcement
            <textarea name="message" required maxLength="500" />
          </label>
          <div className="form-row">
            <label>
              Starts at
              <input name="startsAt" type="datetime-local" />
            </label>
            <label>
              Ends at
              <input name="endsAt" type="datetime-local" />
            </label>
          </div>
          <button className="admin-primary">Publish announcement</button>
        </form>
      </div>
    </div>
  );
}
