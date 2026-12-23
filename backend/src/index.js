require("dotenv").config();
const express = require("express"),
  mongoose = require("mongoose"),
  bcrypt = require("bcryptjs"),
  jwt = require("jsonwebtoken"),
  cors = require("cors"),
  helmet = require("helmet"),
  rateLimit = require("express-rate-limit");
const { User, Contact, Notification } = require("./models");
const crypto = require("crypto"),
  nodemailer = require("nodemailer");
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
/* Email goes out through Brevo's HTTPS API when BREVO_API_KEY is set
   (Render's free plan blocks SMTP ports), otherwise through SMTP. */
const brevoConfigured = () =>
  Boolean(process.env.BREVO_API_KEY && process.env.MAIL_FROM);
const mailConfigured = () => brevoConfigured() || smtpConfigured();
const parseAddress = (value) => {
  const text = String(value || "").trim();
  const match = text.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return match
    ? { name: match[1].trim() || undefined, email: match[2].trim() }
    : { email: text };
};
async function sendEmail({ to, subject, text, html, replyTo }) {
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
const escapeHtml = (v) =>
  String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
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
    const user = await User.create({
      name,
      email,
      phone: normalizePhone(phone),
      password: await bcrypt.hash(password, 12),
      language,
      consentAt: new Date(),
    });
    res.status(201).json({ token: tokenFor(user), user: safe(user) });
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
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (user) {
      const raw = crypto.randomBytes(32).toString("hex");
      user.resetTokenHash = crypto
        .createHash("sha256")
        .update(raw)
        .digest("hex");
      user.resetExpires = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();
      const link =
        (configuredOrigins[0] || "http://localhost:5173") +
        "/reset-password?token=" +
        raw;
      try {
        await sendEmail({
          to: user.email,
          subject: "Reset your Garbh Sanskar password",
          text:
            "Use this link within 30 minutes to reset your password: " +
            link +
            "\nIf you did not request this, you can ignore this email.",
          html:
            '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#463b37">' +
            '<h2 style="color:#633b46;font-family:Georgia,serif;font-weight:normal">Reset your password</h2>' +
            "<p>We received a request to reset the password of your Garbh Sanskar account.</p>" +
            '<p style="margin:28px 0"><a href="' + escapeHtml(link) + '" style="background:#633b46;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:bold">Choose a new password</a></p>' +
            '<p style="font-size:13px;color:#6b5f5a">This link works for 30 minutes. If you did not ask for this, you can ignore this email.</p>' +
            "</div>",
        });
      } catch (err) {
        console.error("Password reset email delivery failed", err.message);
        user.resetTokenHash = undefined;
        user.resetExpires = undefined;
        await user.save();
      }
    }
    res.json({
      message:
        "If an account exists for that email, a reset link will be sent.",
    });
  }),
);
app.post(
  "/api/auth/reset-password",
  authLimit,
  asyncRoute(async (req, res) => {
    const { token, password } = req.body;
    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/.test(token) ||
      !strongPassword(password)
    )
      return res
        .status(400)
        .json({
          error:
            "Invalid link or password. Use at least 8 characters with uppercase, lowercase and a number.",
        });
    const hash = crypto.createHash("sha256").update(token).digest("hex");
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.findOneAndUpdate(
      { resetTokenHash: hash, resetExpires: { $gt: new Date() } },
      {
        $set: { password: passwordHash },
        $unset: { resetTokenHash: 1, resetExpires: 1 },
        $inc: { tokenVersion: 1 },
      },
      { new: true },
    );
    if (!user)
      return res
        .status(400)
        .json({ error: "This reset link is invalid or expired." });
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
