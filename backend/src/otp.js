/*
  6-digit email codes for sign up and Forgot Password.
  - Only a keyed hash of the code is stored, never the code itself.
  - A code works for 10 minutes, for 5 tries, and only once.
  - One email per address per minute, and at most 5 per hour.
  - Sign-up details wait here until the code is right; the account is created only then.
*/
const mongoose = require("mongoose"),
  crypto = require("crypto");

const CODE_MINUTES = 10,
  MAX_TRIES = 5,
  RESEND_SECONDS = 60,
  MAX_SENDS_PER_HOUR = 5;

const emailCodeSchema = new mongoose.Schema(
  {
    // The random id the browser keeps; it ties a code to the person who asked for it.
    requestId: { type: String, required: true, unique: true },
    purpose: { type: String, enum: ["signup", "reset"], required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    codeHash: { type: String, required: true },
    codeExpires: { type: Date, required: true },
    tries: { type: Number, default: 0 },
    sentAt: { type: [Date], default: [] },
    language: { type: String, enum: ["en", "hi", "mr"], default: "en" },
    // Sign up: the checked form (password already hashed). Reset: whose password to change.
    signup: { type: mongoose.Schema.Types.Mixed },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    // MongoDB removes the record by itself after an hour without a new email.
    removeAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true },
);
emailCodeSchema.index({ email: 1, purpose: 1 });
const EmailCode = mongoose.model("EmailCode", emailCodeSchema);

const hashCode = (requestId, code) =>
  crypto
    .createHmac("sha256", process.env.JWT_SECRET)
    .update(`email-code:${requestId}:${code}`)
    .digest("hex");
const newCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, "0");
const validRequestId = (v) => typeof v === "string" && /^[a-f0-9]{48}$/.test(v);
const validCode = (v) => typeof v === "string" && /^\d{6}$/.test(v);

/* Seconds to wait before another email may go to this address; 0 when it may go now. */
async function waitSeconds(email, purpose) {
  const hourAgo = Date.now() - 60 * 60 * 1000;
  const records = await EmailCode.find({ email, purpose }).select("sentAt");
  const sent = records
    .flatMap((r) => r.sentAt.map(Number))
    .filter((time) => time > hourAgo)
    .sort((a, b) => a - b);
  if (!sent.length) return 0;
  const untilNext = sent[sent.length - 1] + RESEND_SECONDS * 1000 - Date.now();
  const untilHour =
    sent.length >= MAX_SENDS_PER_HOUR
      ? sent[sent.length - MAX_SENDS_PER_HOUR] + 60 * 60 * 1000 - Date.now()
      : 0;
  return Math.max(0, Math.ceil(Math.max(untilNext, untilHour) / 1000));
}

const freshCode = (requestId) => {
  const code = newCode();
  return {
    code,
    fields: {
      codeHash: hashCode(requestId, code),
      codeExpires: new Date(Date.now() + CODE_MINUTES * 60 * 1000),
      tries: 0,
      removeAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  };
};

async function createCode({ purpose, email, language, signup, user }) {
  const requestId = crypto.randomBytes(24).toString("hex");
  const { code, fields } = freshCode(requestId);
  const record = await EmailCode.create({
    requestId,
    purpose,
    email,
    language,
    signup,
    user,
    sentAt: [new Date()],
    ...fields,
  });
  return { record, code };
}

async function renewCode(record) {
  const { code, fields } = freshCode(record.requestId);
  await EmailCode.updateOne(
    { _id: record._id },
    { $set: fields, $push: { sentAt: new Date() } },
  );
  return code;
}

/* Checks a code. Each check uses up one try first, so parallel guesses cannot go past the limit. */
async function checkCode({ purpose, requestId, code }) {
  if (!validRequestId(requestId) || !validCode(code))
    return { error: "Enter the 6-digit code from your email." };
  const record = await EmailCode.findOneAndUpdate(
    {
      requestId,
      purpose,
      codeExpires: { $gt: new Date() },
      tries: { $lt: MAX_TRIES },
    },
    { $inc: { tries: 1 } },
    { new: true },
  );
  if (!record)
    return { error: "This code has expired. Please ask for a new code." };
  const given = Buffer.from(hashCode(requestId, code)),
    expected = Buffer.from(record.codeHash);
  if (!crypto.timingSafeEqual(given, expected))
    return {
      error:
        record.tries >= MAX_TRIES
          ? "Too many wrong tries. Please ask for a new code."
          : "This code is not correct. Please check your email and try again.",
    };
  // Deleting is what claims the code, so it can be used only once.
  const claimed = await EmailCode.findOneAndDelete({
    _id: record._id,
    codeHash: record.codeHash,
  });
  return claimed
    ? { record: claimed }
    : { error: "This code has expired. Please ask for a new code." };
}

const MAIL_TEXT = {
  signup: {
    en: ["Verify your email", "Welcome to Garbh Sanskar. Enter this code on the website to create your account."],
    hi: ["अपना ईमेल सत्यापित करें", "गर्भ संस्कार में आपका स्वागत है। अपना खाता बनाने के लिए यह कोड वेबसाइट पर लिखें।"],
    mr: ["तुमचा ईमेल पडताळा", "गर्भसंस्कारमध्ये तुमचे स्वागत आहे. तुमचे खाते तयार करण्यासाठी हा कोड वेबसाइटवर लिहा."],
  },
  reset: {
    en: ["Reset your password", "Enter this code on the website to choose a new password."],
    hi: ["अपना पासवर्ड रीसेट करें", "नया पासवर्ड चुनने के लिए यह कोड वेबसाइट पर लिखें।"],
    mr: ["तुमचा पासवर्ड रीसेट करा", "नवीन पासवर्ड निवडण्यासाठी हा कोड वेबसाइटवर लिहा."],
  },
};
const MAIL_COMMON = {
  en: {
    subject: (code) => `${code} is your Garbh Sanskar code`,
    note: `This code works for ${CODE_MINUTES} minutes. Do not share it with anyone. If you did not ask for it, you can ignore this email.`,
  },
  hi: {
    subject: (code) => `${code} आपका गर्भ संस्कार कोड है`,
    note: `यह कोड ${CODE_MINUTES} मिनट तक चलेगा। इसे किसी के साथ साझा न करें। अगर आपने यह कोड नहीं माँगा, तो इस ईमेल को अनदेखा करें।`,
  },
  mr: {
    subject: (code) => `${code} हा तुमचा गर्भसंस्कार कोड आहे`,
    note: `हा कोड ${CODE_MINUTES} मिनिटे चालेल. तो कोणालाही सांगू नका. तुम्ही हा कोड मागितला नसेल तर या ईमेलकडे दुर्लक्ष करा.`,
  },
};
function codeEmail({ purpose, language, code }) {
  const lang = MAIL_COMMON[language] ? language : "en";
  const [title, intro] = MAIL_TEXT[purpose][lang];
  const { subject, note } = MAIL_COMMON[lang];
  return {
    subject: subject(code),
    text: `${title}\n\n${intro}\n\n${code}\n\n${note}`,
    html:
      `<div lang="${lang}" style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#463b37">` +
      '<p style="margin:0 0 20px;font-size:12px;letter-spacing:2px;color:#9a6a3c;font-weight:bold">GARBH SANSKAR</p>' +
      `<h2 style="margin:0 0 12px;color:#633b46;font-family:Georgia,serif;font-weight:normal">${title}</h2>` +
      `<p style="line-height:1.6">${intro}</p>` +
      `<p style="margin:24px 0;padding:18px;background:#f8eee3;border-radius:10px;text-align:center;font-size:32px;letter-spacing:8px;font-weight:bold;color:#7a263a">${code}</p>` +
      `<p style="font-size:13px;line-height:1.6;color:#6b5f5a">${note}</p>` +
      "</div>",
  };
}

module.exports = {
  EmailCode,
  RESEND_SECONDS,
  validRequestId,
  waitSeconds,
  createCode,
  renewCode,
  checkCode,
  codeEmail,
};
