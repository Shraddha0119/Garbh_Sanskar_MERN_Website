require("dotenv").config();
const express = require("express"),
  mongoose = require("mongoose"),
  bcrypt = require("bcryptjs"),
  jwt = require("jsonwebtoken"),
  cors = require("cors"),
  helmet = require("helmet"),
  rateLimit = require("express-rate-limit");
const { User, Contact, Notification } = require("./models");
const {
  EmailCode,
  RESEND_SECONDS,
  validRequestId,
  waitSeconds,
  createCode,
  renewCode,
  checkCode,
  codeEmail,
} = require("./otp");
const nodemailer = require("nodemailer");
const { OAuth2Client } = require("google-auth-library");
const app = express();
const contactRecipient =
  process.env.CONTACT_EMAIL || "garbhsanskarcenter@gmail.com";
const smtpConfigured = () =>
  Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.MAIL_FROM,
  );
const createMailTransport = () =>
  nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
/* Render's free plan blocks SMTP ports, so email goes out over HTTPS: through the
   centre's own Gmail (backend/scripts/gmail-mailer.gs) when GMAIL_SCRIPT_URL is set,
   or Brevo's API when BREVO_API_KEY is set. Otherwise SMTP is used. */
const gmailScriptConfigured = () =>
  Boolean(process.env.GMAIL_SCRIPT_URL && process.env.GMAIL_SCRIPT_SECRET);
const brevoConfigured = () =>
  Boolean(process.env.BREVO_API_KEY && process.env.MAIL_FROM);
const mailConfigured = () =>
  gmailScriptConfigured() || brevoConfigured() || smtpConfigured();
const parseAddress = (value) => {
  const text = String(value || "").trim();
  const match = text.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return match
    ? { name: match[1].trim() || undefined, email: match[2].trim() }
    : { email: text };
};
async function sendEmail({ to, subject, text, html, replyTo }) {
  if (gmailScriptConfigured()) {
    const res = await fetch(process.env.GMAIL_SCRIPT_URL.trim(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        secret: process.env.GMAIL_SCRIPT_SECRET.trim(),
        to,
        subject,
        text,
        html,
        replyTo,
      }),
      signal: AbortSignal.timeout(30000),
    });
    // The script answers 200 even when it could not send, so read what it says. A web
    // page instead of JSON means the deployment is not open to "Anyone".
    const result = await res.json().catch(() => null);
    if (!result?.ok)
      throw new Error(
        "Gmail script " +
          res.status +
          " " +
          (result?.error || "did not answer; check its URL and access setting"),
      );
    return;
  }
  if (brevoConfigured()) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: parseAddress(process.env.MAIL_FROM),
        to: [{ email: to }],
        ...(replyTo ? { replyTo: { email: replyTo } } : {}),
        subject,
        textContent: text,
        ...(html ? { htmlContent: html } : {}),
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error("Brevo " + res.status + " " + detail.slice(0, 200));
    }
    return;
  }
  await createMailTransport().sendMail({
    from: process.env.MAIL_FROM,
    to,
    ...(replyTo ? { replyTo } : {}),
    subject,
    text,
    ...(html ? { html } : {}),
  });
}
const configuredOrigins = String(
  process.env.CLIENT_URL || "http://localhost:5173",
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const developmentOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
];
const allowedOrigins = new Set([
  ...configuredOrigins,
  ...(process.env.NODE_ENV === "production" ? [] : developmentOrigins),
]);
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      callback(new Error("This website origin is not allowed."));
    },
  }),
);
// Product forms carry long Hindi and Marathi text, so they get a larger (still small) body limit.
const smallJson = express.json({ limit: "20kb" }),
  productJson = express.json({ limit: "200kb" });
app.use((req, res, next) =>
  (req.path.startsWith("/api/admin/products") ? productJson : smallJson)(req, res, next),
);
// Keep the lightweight health check outside the shared API limiter so uptime
// checks never consume the same request budget as signed-in users.
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
// Garbh Satsang recordings are kept in the centre's Google Drive. Drive refuses to
// serve them straight into a web page's audio player, so the server streams them.
// Only recordings that are set on a course activity can be streamed.
const satsangAudioLimit = rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false });
let satsangAudioIds = { at: 0, ids: new Set() };
const allowedSatsangAudio = async (id) => {
  if (Date.now() - satsangAudioIds.at > 5 * 60 * 1000 || !satsangAudioIds.ids.has(id)) {
    const { Lesson } = require("./course-models");
    const rows = await Lesson.collection
      .aggregate([{ $unwind: "$activities" }, { $match: { "activities.audioUrl": { $type: "string", $ne: "" } } }, { $project: { u: "$activities.audioUrl" } }])
      .toArray();
    const ids = new Set();
    rows.forEach((r) => { const m = /[?&]id=([\w-]{20,})/.exec(r.u); if (m) ids.add(m[1]); });
    satsangAudioIds = { at: Date.now(), ids };
  }
  return satsangAudioIds.ids.has(id);
};
app.get("/api/satsang-audio/:id", satsangAudioLimit, async (req, res) => {
  try {
    const id = String(req.params.id || "");
    if (!/^[\w-]{20,80}$/.test(id) || !(await allowedSatsangAudio(id))) return res.status(404).json({ error: "Recording not found." });
    const headers = {};
    if (req.headers.range) headers.Range = req.headers.range;
    const upstream = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download`, { headers, redirect: "follow" });
    const type = upstream.headers.get("content-type") || "";
    if (!upstream.ok || !/^audio\//.test(type)) return res.status(502).json({ error: "This recording could not be opened." });
    res.status(upstream.status);
    res.setHeader("Content-Type", type);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader("Content-Disposition", "inline");
    for (const h of ["content-length", "content-range"]) { const v = upstream.headers.get(h); if (v) res.setHeader(h, v); }
    const { Readable } = require("stream");
    Readable.fromWeb(upstream.body).on("error", () => res.destroy()).pipe(res);
    req.on("close", () => upstream.body?.cancel?.().catch(() => {}));
  } catch {
    if (!res.headersSent) res.status(502).json({ error: "This recording could not be opened." });
  }
});
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    // The admin and member dashboards load several resources in parallel.
    // Authentication still has its own much stricter limiter below.
    limit: process.env.NODE_ENV === "production" ? 600 : 3000,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({
      error:
        "Too many sign-in attempts. Please wait 15 minutes, then try again or reset your password.",
    }),
});
// Checking and resending codes has its own allowance, so typing a code never uses up
// the sign-in attempts. Each code also has its own limit of 5 tries (see otp.js).
const codeLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({
      error: "Too many tries. Please wait 15 minutes, then try again.",
    }),
});
const asyncRoute = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
const tokenFor = (u) =>
  jwt.sign(
    { sub: String(u._id), ver: u.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
const auth = asyncRoute(async (req, res, next) => {
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(payload.sub);
    if (!req.user || (payload.ver || 0) !== req.user.tokenVersion)
      return res.status(401).json({ error: "Please sign in again." });
    next();
  } catch {
    res.status(401).json({ error: "Please sign in again." });
  }
});
const admin = (req, res, next) =>
  req.user.role === "admin"
    ? next()
    : res.status(403).json({ error: "Admin access required." });
const safe = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  language: u.language,
  theme: u.theme,
  role: u.role,
  requestStatus: u.requestStatus,
  decisionMessage: u.decisionMessage,
  courseStartDate: u.courseStartDate,
});
const strongPassword = (s) =>
  typeof s === "string" &&
  s.length >= 8 &&
  Buffer.byteLength(s, "utf8") <= 72 &&
  /[a-z]/.test(s) &&
  /[A-Z]/.test(s) &&
  /[0-9]/.test(s);
const normalizePhone = (s) => {
  const digits = String(s || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
};
const phoneLoginCandidates = (value) => {
  const phone = normalizePhone(value);
  if (!phone) return [];
  return [...new Set([phone, `+91${phone}`, `91${phone}`, `0${phone}`])];
};
const validEmail = (s) =>
  typeof s === "string" &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) &&
  s.length <= 254;
const languageOr = (v, fallback) =>
  ["en", "hi", "mr"].includes(v) ? v : fallback;
const waitError = (res, seconds) =>
  res.status(429).json({
    error:
      seconds > RESEND_SECONDS
        ? "Too many codes were sent to this email. Please try again after an hour."
        : "A code was just sent. Please wait a minute before asking for another one.",
    retryAfter: seconds,
  });
const sendCode = (record, code) =>
  sendEmail({
    to: record.email,
    ...codeEmail({ purpose: record.purpose, language: record.language, code }),
  });
app.post(
  "/api/auth/register",
  authLimit,
  asyncRoute(async (req, res) => {
    const { name, email, phone, password, language, consent } = req.body;
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 100 ||
      !validEmail(email) ||
      typeof phone !== "string" ||
      !/^\+?[\d\s()-]{7,20}$/.test(phone) ||
      !strongPassword(password) ||
      !["en", "hi", "mr"].includes(language) ||
      consent !== true
    )
      return res
        .status(400)
        .json({
          error:
            "Please check your details and accept the privacy notice. Passwords must have 8 or more characters, uppercase, lowercase and a number (maximum 72 bytes).",
        });
    const address = email.toLowerCase().trim();
    const details = {
      name: name.trim(),
      email: address,
      phone: normalizePhone(phone),
      language,
      consentAt: new Date(),
    };
    // Until email is set up on the server, sign up works without a code.
    if (!mailConfigured()) {
      const user = await User.create({
        ...details,
        password: await bcrypt.hash(password, 12),
      });
      return res.status(201).json({ token: tokenFor(user), user: safe(user) });
    }
    if (await User.exists({ email: address }))
      return res
        .status(409)
        .json({ error: "An account with this email already exists." });
    const wait = await waitSeconds(address, "signup");
    if (wait) return waitError(res, wait);
    const { record, code } = await createCode({
      purpose: "signup",
      email: address,
      language,
      signup: { ...details, password: await bcrypt.hash(password, 12) },
    });
    try {
      await sendCode(record, code);
    } catch (err) {
      console.error("Sign-up code email delivery failed", err.message);
      await EmailCode.deleteOne({ _id: record._id });
      return res.status(502).json({
        error: "We could not send the code to this email. Please check the address and try again.",
      });
    }
    res.status(202).json({
      verification: {
        requestId: record.requestId,
        email: address,
        resendIn: RESEND_SECONDS,
      },
    });
  }),
);
app.post(
  "/api/auth/register/verify",
  codeLimit,
  asyncRoute(async (req, res) => {
    const { requestId, code } = req.body || {};
    const { record, error } = await checkCode({
      purpose: "signup",
      requestId,
      code,
    });
    if (error) return res.status(400).json({ error });
    const user = await User.create(record.signup);
    res.status(201).json({ token: tokenFor(user), user: safe(user) });
  }),
);
// "Send again" for both sign up and Forgot Password.
app.post(
  "/api/auth/resend-code",
  codeLimit,
  asyncRoute(async (req, res) => {
    const { requestId } = req.body || {};
    const record = validRequestId(requestId)
      ? await EmailCode.findOne({ requestId })
      : null;
    if (!record)
      return res
        .status(400)
        .json({ error: "This request has expired. Please start again." });
    const wait = await waitSeconds(record.email, record.purpose);
    if (wait) return waitError(res, wait);
    const code = await renewCode(record);
    if (record.purpose === "reset") {
      // Same answer whether or not the account exists.
      if (record.user)
        sendCode(record, code).catch((err) =>
          console.error("Password code email delivery failed", err.message),
        );
    } else {
      try {
        await sendCode(record, code);
      } catch (err) {
        console.error("Sign-up code email delivery failed", err.message);
        return res.status(502).json({
          error: "We could not send the code to this email. Please check the address and try again.",
        });
      }
    }
    res.json({
      message: "A new code has been sent.",
      resendIn: RESEND_SECONDS,
    });
  }),
);
app.post(
  "/api/auth/login",
  authLimit,
  asyncRoute(async (req, res) => {
    const { email, password } = req.body;
    if (typeof email !== "string" || typeof password !== "string")
      return res
        .status(400)
        .json({ error: "Enter your email or mobile number and password." });
    const identifier = email.trim();
    const emailLogin = validEmail(identifier);
    const query = emailLogin
      ? { email: identifier.toLowerCase() }
      : { phone: { $in: phoneLoginCandidates(identifier) } };
    const matches = await User.find(query).select("+password").limit(2);
    if (matches.length === 1 && !matches[0].password)
      return res.status(409).json({
        error: "This account uses Google sign-in. Choose Continue with Google below.",
      });
    if (matches.length !== 1 || !(await matches[0].checkPassword(password)))
      return res
        .status(401)
        .json({
          error:
            matches.length > 1
              ? "This mobile number is linked to more than one account. Please sign in with your email address."
              : "Email/mobile number or password is incorrect. Please try again or reset your password.",
        });
    const user = matches[0];
    res.json({ token: tokenFor(user), user: safe(user) });
  }),
);
app.post(
  "/api/auth/google",
  authLimit,
  asyncRoute(async (req, res) => {
    if (!process.env.GOOGLE_CLIENT_ID)
      return res
        .status(503)
        .json({ error: "Google sign-in is not configured yet." });
    if (typeof req.body.credential !== "string")
      return res.status(400).json({ error: "Google credential is required." });
    let profile;
    try {
      const ticket = await new OAuth2Client(
        process.env.GOOGLE_CLIENT_ID,
      ).verifyIdToken({
        idToken: req.body.credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      profile = ticket.getPayload();
    } catch {
      return res
        .status(401)
        .json({
          error: "Google sign-in could not be verified. Please try again.",
        });
    }
    if (!profile.email_verified || !validEmail(profile.email) || !profile.sub)
      return res
        .status(401)
        .json({ error: "A verified Google email is required." });
    let user = await User.findOne({ googleId: profile.sub }).select(
      "+googleId",
    );
    if (!user) {
      const existing = await User.findOne({
        email: profile.email.toLowerCase(),
      });
      if (existing) {
        existing.googleId = profile.sub;
        if (!existing.picture && profile.picture) existing.picture = profile.picture;
        await existing.save();
        user = existing;
      }
      if (!user && req.body.consent !== true)
        return res
          .status(400)
          .json({
            error: "Please accept the terms before creating an account.",
          });
      if (!user) user = await User.create({
        name: (profile.name || profile.email.split("@")[0]).slice(0, 100),
        email: profile.email,
        googleId: profile.sub,
        picture: profile.picture || "",
        language: ["en", "hi", "mr"].includes(req.body.language)
          ? req.body.language
          : "en",
        consentAt: new Date(),
        role: "user",
      });
    }
    res.json({ token: tokenFor(user), user: safe(user) });
  }),
);
app.post(
  "/api/auth/forgot-password",
  authLimit,
  asyncRoute(async (req, res) => {
    const { email } = req.body;
    if (!validEmail(email))
      return res.status(400).json({ error: "Enter a valid email address." });
    if (!mailConfigured())
      return res
        .status(503)
        .json({
          error:
            "Password recovery is not configured. Please contact the centre.",
        });
    const address = email.toLowerCase().trim();
    const wait = await waitSeconds(address, "reset");
    if (wait) return waitError(res, wait);
    const user = await User.findOne({ email: address });
    // A record is made even without an account, and the email is not waited for, so
    // nobody can use this form to find out who has an account.
    const { record, code } = await createCode({
      purpose: "reset",
      email: address,
      language: languageOr(req.body.language, user?.language || "en"),
      user: user?._id,
    });
    if (user)
      sendCode(record, code).catch((err) =>
        console.error("Password code email delivery failed", err.message),
      );
    res.json({
      verification: {
        requestId: record.requestId,
        email: address,
        resendIn: RESEND_SECONDS,
      },
    });
  }),
);
app.post(
  "/api/auth/reset-password",
  codeLimit,
  asyncRoute(async (req, res) => {
    const { requestId, code, password } = req.body || {};
    // Checked before the code, so a weak password does not use the code up.
    if (!strongPassword(password))
      return res.status(400).json({
        error:
          "Use 8+ characters, including uppercase, lowercase and a number (maximum 72 bytes).",
      });
    const { record, error } = await checkCode({
      purpose: "reset",
      requestId,
      code,
    });
    if (error) return res.status(400).json({ error });
    const user =
      record.user &&
      (await User.findByIdAndUpdate(record.user, {
        $set: { password: await bcrypt.hash(password, 12) },
        $inc: { tokenVersion: 1 },
      }));
    if (!user)
      return res
        .status(400)
        .json({ error: "This code has expired. Please ask for a new code." });
    // Any other code still open for this address stops working too.
    await EmailCode.deleteMany({ email: record.email, purpose: "reset" });
    res.json({ message: "Your password has been reset. Please log in." });
  }),
);
app.post(
  "/api/auth/logout",
  auth,
  asyncRoute(async (req, res) => {
    await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
    res.json({ message: "Logged out." });
  }),
);
app.get("/api/users/me", auth, (req, res) =>
  res.json({ user: safe(req.user) }),
);
// Saves the website language a signed-in person chose, so it follows her to every device.
app.patch(
  "/api/users/me/language",
  auth,
  asyncRoute(async (req, res) => {
    const { language } = req.body || {};
    if (!["en", "hi", "mr"].includes(language))
      return res.status(400).json({ error: "Choose English, Hindi or Marathi." });
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { language } },
      { new: true, runValidators: true },
    );
    if (!user) return res.status(404).json({ error: "Please sign in again." });
    res.json({ user: safe(user) });
  }),
);
// Saves the Day/Night (light/dark) mode a signed-in person chose, so it follows her to every device.
app.patch(
  "/api/users/me/theme",
  auth,
  asyncRoute(async (req, res) => {
    const { theme } = req.body || {};
    if (!["light", "dark"].includes(theme))
      return res.status(400).json({ error: "Choose Day or Night mode." });
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { theme } },
      { new: true, runValidators: true },
    );
    if (!user) return res.status(404).json({ error: "Please sign in again." });
    res.json({ user: safe(user) });
  }),
);
app.post(
  "/api/course-requests",
  auth,
  asyncRoute(async (req, res) => {
    if (req.user.role !== "user")
      return res
        .status(403)
        .json({ error: "Only user accounts can request access." });
    const user = await User.findOneAndUpdate(
      { _id: req.user._id, requestStatus: { $in: ["none", "rejected"] } },
      { $set: { requestStatus: "pending", decisionMessage: "" } },
      { new: true },
    );
    if (!user)
      return res
        .status(409)
        .json({ error: "Your request has already been submitted." });
    const admins = await User.find({ role: "admin" }).select("_id");
    await Notification.insertMany(
      admins.map((a) => ({
        user: a._id,
        message: "A new course request is awaiting review.",
      })),
    );
    res.json({ user: safe(user) });
  }),
);
app.get(
  "/api/admin/course-requests",
  auth,
  admin,
  asyncRoute(async (req, res) => {
    const users = await User.find({
      role: "user",
      requestStatus: { $ne: "none" },
    })
      .sort({ updatedAt: -1 })
      .limit(200);
    res.json({ requests: users.map(safe) });
  }),
);
app.patch(
  "/api/admin/course-requests/:id",
  auth,
  admin,
  asyncRoute(async (req, res) => {
    const { status, message = "" } = req.body;
    if (
      !["approved", "rejected"].includes(status) ||
      typeof message !== "string" ||
      message.length > 500
    )
      return res.status(400).json({ error: "Invalid decision." });
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, role: "user", requestStatus: "pending" },
      {
        $set: {
          requestStatus: status,
          decisionMessage: message,
          courseStartDate: status === "approved" ? new Date() : null,
        },
      },
      { new: true },
    );
    if (!user)
      return res.status(404).json({ error: "Pending request not found." });
    await Notification.create({
      user: user._id,
      message: `Your course request was ${status}.${message ? " " + message : ""}`,
    });
    res.json({ user: safe(user) });
  }),
);
app.get(
  "/api/notifications",
  auth,
  asyncRoute(async (req, res) =>
    res.json({
      notifications: await Notification.find({ user: req.user._id })
        .sort({ createdAt: -1 })
        .limit(50),
    }),
  ),
);
app.patch(
  "/api/notifications/:id/read",
  auth,
  asyncRoute(async (req, res) => {
    const n = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { readAt: new Date() },
      { new: true },
    );
    if (!n) return res.status(404).json({ error: "Notification not found." });
    res.json({ notification: n });
  }),
);
app.post(
  "/api/contact",
  authLimit,
  asyncRoute(async (req, res) => {
    const {
      name,
      phone,
      email = "",
      contactReason,
      message,
      consent,
    } = req.body;
    const reasons = {
      course: "Course enquiry",
      appointment: "Appointment request",
      wellness: "Pregnancy wellness question",
      support: "Payment or account support",
      other: "Other enquiry",
    };
    const normalizedPhone =
      typeof phone === "string" ? normalizePhone(phone.trim()) : "";
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 100 ||
      (!normalizedPhone && !email) ||
      (normalizedPhone &&
        (normalizedPhone.length < 7 || normalizedPhone.length > 16)) ||
      (email && !validEmail(email)) ||
      !reasons[contactReason] ||
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 1500 ||
      !["on", true, "true"].includes(consent)
    )
      return res
        .status(400)
        .json({ error: "Please complete all fields with valid information." });
    const subject = reasons[contactReason];
    await Contact.create({
      name: name.trim(),
      phone: normalizedPhone,
      email: email ? email.toLowerCase().trim() : "",
      contactReason,
      subject: subject.trim(),
      message: message.trim(),
      consentAt: new Date(),
    });
    if (mailConfigured()) {
      try {
        const safeSubject = subject.replace(/[\r\n]+/g, " ").trim();
        await sendEmail({
          to: contactRecipient,
          ...(email ? { replyTo: email.toLowerCase().trim() } : {}),
          subject: `Garbh Sanskar website: ${safeSubject}`,
          text: [
            "A new message was submitted through the Garbh Sanskar website.",
            "",
            `Name: ${name.trim()}`,
            `Phone / WhatsApp: ${normalizedPhone}`,
            `Email: ${email ? email.toLowerCase().trim() : "Not provided"}`,
            `Subject: ${safeSubject}`,
            "",
            "Message:",
            message.trim(),
          ].join("\n"),
        });
      } catch (err) {
        console.error("Contact email delivery failed", err.message);
      }
    }
    res
      .status(201)
      .json({ message: "Thank you. Your message has been received." });
  }),
);
app.get(
  "/api/admin/overview",
  auth,
  admin,
  asyncRoute(async (req, res) => {
    const { Course, Lesson, Purchase } = require("./course-models");
    const [users, pending, approved, courses, lessons, messages, purchases] =
      await Promise.all([
        User.countDocuments({ role: "user" }),
        User.countDocuments({ role: "user", requestStatus: "pending" }),
        User.countDocuments({ role: "user", requestStatus: "approved" }),
        Course.countDocuments(),
        Lesson.countDocuments({ published: true }),
        Contact.countDocuments(),
        Purchase.countDocuments({ status: "paid" }),
      ]);
    res.json({
      users,
      pending,
      approved,
      courses,
      lessons,
      messages,
      purchases,
    });
  }),
);
app.get(
  "/api/admin/users",
  auth,
  admin,
  asyncRoute(async (req, res) => {
    const page = Math.max(
      1,
      Math.min(10000, Number.parseInt(req.query.page, 10) || 1),
    );
    const limit = 50;
    const [users, total] = await Promise.all([
      User.find({ role: "user" })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments({ role: "user" }),
    ]);
    res.json({ users: users.map(safe), total, page, limit });
  }),
);
app.get(
  "/api/admin/contact-messages",
  auth,
  admin,
  asyncRoute(async (req, res) =>
    res.json({
      messages: await Contact.find().sort({ createdAt: -1 }).limit(200),
    }),
  ),
);
app.use("/api", require("./product-routes")({ auth, admin }));
app.use("/api", require("./course-routes")({ auth, admin }));
app.use((err, req, res, next) => {
  if (err.code === 11000)
    return res
      .status(409)
      .json({ error: "An account with this email already exists." });
  if (err.name === "ValidationError")
    return res.status(400).json({
      error: req.path.startsWith("/api/auth")
        ? "Please check your details and try again."
        : "Please check the course details.",
    });
  if (err.name === "CastError")
    return res.status(400).json({ error: "Invalid identifier." });
  if (err.name === "MulterError" || err.message === "Unsupported media type.")
    return res
      .status(400)
      .json({
        error:
          err.code === "LIMIT_FILE_SIZE"
            ? "The media file must be 100 MB or smaller."
            : "Choose a supported image, audio, MP4 video, PDF or VTT captions file.",
      });
  console.error(err.message);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});
async function start() {
  if (
    !process.env.MONGODB_URI ||
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 32
  )
    throw new Error(
      "Set MONGODB_URI and a JWT_SECRET of at least 32 characters.",
    );
  await mongoose.connect(process.env.MONGODB_URI);
  app.listen(process.env.PORT || 5000, () => console.log("API listening"));
}
if (require.main === module)
  start().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
module.exports = app;
