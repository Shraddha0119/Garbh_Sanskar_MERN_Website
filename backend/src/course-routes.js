const express = require("express"),
  path = require("path"),
  fs = require("fs"),
  crypto = require("crypto"),
  multer = require("multer");
const {
  Course,
  Lesson,
  ActivityCategory,
  Purchase,
  CourseEnrollment,
  ActivityProgress,
  VideoProgress,
  Announcement,
  AnnouncementReceipt,
} = require("./course-models");
const { User, Notification } = require("./models");
const {
  cleanTranslations,
  mergeTranslations,
  COURSE_FIELDS,
  ACTIVITY_FIELDS,
  CATEGORY_FIELDS,
  ANNOUNCEMENT_FIELDS,
} = require("./translations");
// Course days follow real weekdays: day 1 = Monday, day 7 = Sunday (India time).
// The journey starts on the Monday of the week the mother enrolled.
const IST_OFFSET = 330 * 60000;
const journeyStart = (date) => {
  const local = new Date(date).getTime() + IST_OFFSET;
  const dayNumber = Math.floor(local / 86400000);
  const mondayIndex = (dayNumber + 3) % 7;
  return new Date((dayNumber - mondayIndex) * 86400000 - IST_OFFSET);
};
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
const fileKey = (v) =>
  typeof v === "string" &&
  /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}$/.test(v) &&
  !v.includes("..");
const courseInput = (b) => ({
  title: b.title,
  description: b.description,
  benefits: b.benefits || [],
  priceMinor: b.priceMinor,
  currency: b.currency,
  durationWeeks: b.durationWeeks,
  videoCount: b.videoCount || 0,
  published: b.published === true,
  // Only replace stored translations when the form sent them.
  ...(b.translations !== undefined
    ? { translations: cleanTranslations(b.translations, COURSE_FIELDS) }
    : {}),
});
const validEmail = (v) =>
  typeof v === "string" &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) &&
  v.length <= 254;
const validPhone = (v) =>
  typeof v === "string" && /^\+?[\d\s()-]{7,20}$/.test(v);
// One file per kind for a day's activity: PDF, audio, video, image.
const MEDIA_KINDS = ["pdf", "audio", "video", "image"];
const MEDIA_SELECT = MEDIA_KINDS.map((k) => "+activities.media." + k).join(" ");
const mediaInvalid = (b) =>
  (b.media !== undefined &&
    (typeof b.media !== "object" ||
      !b.media ||
      MEDIA_KINDS.some((k) => b.media[k] && !fileKey(b.media[k])))) ||
  (b.mediaNames !== undefined && (typeof b.mediaNames !== "object" || !b.mediaNames));
const cleanMedia = (b) => {
  const out = {};
  if (b.media !== undefined)
    out.media = Object.fromEntries(MEDIA_KINDS.map((k) => [k, b.media[k] || ""]));
  if (b.mediaNames !== undefined)
    out.mediaNames = Object.fromEntries(
      MEDIA_KINDS.map((k) => [k, String(b.mediaNames[k] || "").slice(0, 200)]),
    );
  return out;
};
const cleanDate = (v) => (v ? new Date(v) : undefined);
const dateValid = (v) => !v || !Number.isNaN(new Date(v).getTime());
const orderId = () =>
  `GS-ORDER-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
const transactionId = () =>
  `UPI-TXN-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
const mediaRoot = path.resolve(
  process.env.COURSE_MEDIA_DIR || path.join(__dirname, "..", "private-media"),
);
fs.mkdirSync(mediaRoot, { recursive: true });
const allowedMedia = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["audio/mpeg", ".mp3"],
  ["audio/mp4", ".m4a"],
  ["video/mp4", ".mp4"],
  ["application/pdf", ".pdf"],
  ["text/vtt", ".vtt"],
]);
const mediaUpload = multer({
  storage: multer.diskStorage({
    destination: mediaRoot,
    filename: (req, file, cb) =>
      cb(
        null,
        `${Date.now().toString(36)}-${crypto.randomBytes(12).toString("hex")}${allowedMedia.get(file.mimetype) || ""}`,
      ),
  }),
  limits: { files: 1, fileSize: 100 * 1024 * 1024, fields: 2, parts: 3 },
  fileFilter: (req, file, cb) =>
    allowedMedia.has(file.mimetype)
      ? cb(null, true)
      : cb(new Error("Unsupported media type.")),
});

async function ensureJourney(course) {
  const weeks = Math.min(36, course.durationWeeks || 36);
  for (let week = 1; week <= weeks; week++) {
    const existing = await Lesson.findOne({ course: course._id, week });
    if (!existing) {
      await Lesson.create({
        course: course._id,
        week,
        title: `Week ${week}`,
        description: "Weekly guidance and activities for your pregnancy journey.",
        activities: [],
        published: true,
      });
      continue;
    }
  }
}

module.exports = function ({ auth, admin }) {
  const r = express.Router();
  r.post(
    "/admin/media",
    auth,
    admin,
    mediaUpload.single("file"),
    (req, res) => {
      if (!req.file)
        return res
          .status(400)
          .json({
            error:
              "Choose an image, audio, MP4 video, PDF or VTT captions file.",
          });
      res
        .status(201)
        .json({
          file: req.file.filename,
          mimeType: req.file.mimetype,
          size: req.file.size,
        });
    },
  );
  // Lets the admin preview a file they uploaded (PDF, audio, video, image).
  r.get(
    "/admin/media/:file",
    auth,
    admin,
    (req, res) => {
      if (!fileKey(req.params.file))
        return res.status(400).json({ error: "Invalid file." });
      let root, resolved;
      try {
        root = fs.realpathSync(mediaRoot);
        resolved = fs.realpathSync(path.join(root, req.params.file));
      } catch {
        return res.status(404).json({ error: "File not found." });
      }
      if (path.dirname(resolved) !== root)
        return res.status(403).json({ error: "Invalid media location." });
      res.set("Cache-Control", "private, no-store");
      res.sendFile(resolved);
    },
  );
  r.get(
    "/courses",
    wrap(async (req, res) =>
      res.json({
        courses: await Course.find({ published: true })
          .sort({ createdAt: -1 })
          .select("-__v")
          .lean(),
      }),
    ),
  );
  r.get(
    "/courses/:id",
    wrap(async (req, res) => {
      const course = await Course.findOne({
        _id: req.params.id,
        published: true,
      })
        .select("-__v")
        .lean();
      if (!course) return res.status(404).json({ error: "Course not found." });
      res.json({ course });
    }),
  );
  r.post(
    "/purchases",
    auth,
    wrap(async (req, res) => {
      if (req.user.role !== "user")
        return res
          .status(403)
          .json({ error: "Only user accounts can purchase courses." });
      const {
        courseId,
        fullName,
        email,
        mobile,
        address,
        language,
        expectedDeliveryDate,
        lmpDate,
        termsAccepted,
        privacyAccepted,
      } = req.body;
      if (
        typeof fullName !== "string" ||
        !fullName.trim() ||
        fullName.length > 100 ||
        !validEmail(email) ||
        !validPhone(mobile) ||
        typeof address !== "string" ||
        !address.trim() ||
        address.length > 500 ||
        !["en", "hi", "mr"].includes(language) ||
        termsAccepted !== true ||
        privacyAccepted !== true ||
        !dateValid(expectedDeliveryDate) ||
        !dateValid(lmpDate)
      )
        return res.status(400).json({
          error:
            "Please complete all required purchase details and accept both policies.",
        });
      const course = await Course.findOne({ _id: courseId, published: true });
      if (!course)
        return res.status(404).json({ error: "Course is unavailable." });
      const existing = await Purchase.findOne({
        user: req.user._id,
        course: course._id,
        status: { $in: ["pending", "failed", "paid"] },
      }).sort({ createdAt: -1 });
      if (existing?.status === "paid")
        return res.status(409).json({
          error: "Payment has already been recorded for this course.",
          purchase: existing,
        });
      const now = new Date();
      if (existing) {
        existing.fullName = fullName.trim();
        existing.email = email.toLowerCase().trim();
        existing.mobile = mobile;
        existing.address = address.trim();
        existing.language = language;
        existing.expectedDeliveryDate = cleanDate(expectedDeliveryDate);
        existing.lmpDate = cleanDate(lmpDate);
        existing.termsAcceptedAt = now;
        existing.privacyAcceptedAt = now;
        existing.status = "pending";
        existing.amountMinor = course.priceMinor;
        existing.currency = course.currency;
        await existing.save();
        return res.json({ purchase: existing, course, reused: true });
      }
      const purchase = await Purchase.create({
        user: req.user._id,
        course: course._id,
        fullName: fullName.trim(),
        email: email.toLowerCase().trim(),
        mobile,
        address: address.trim(),
        language,
        expectedDeliveryDate: cleanDate(expectedDeliveryDate),
        lmpDate: cleanDate(lmpDate),
        termsAcceptedAt: now,
        privacyAcceptedAt: now,
        amountMinor: course.priceMinor,
        currency: course.currency,
        provider: "DEMO_QR",
        providerOrderId: orderId(),
      });
      res.status(201).json({ purchase, course });
    }),
  );
  r.get(
    "/purchases/pending/:courseId",
    auth,
    wrap(async (req, res) => {
      const purchase = await Purchase.findOne({
        user: req.user._id,
        course: req.params.courseId,
        status: { $in: ["pending", "failed"] },
      })
        .sort({ updatedAt: -1 })
        .lean();
      res.json({ purchase: purchase || null });
    }),
  );
  r.get(
    "/purchases/:id",
    auth,
    wrap(async (req, res) => {
      const purchase = await Purchase.findOne({
        _id: req.params.id,
        user: req.user._id,
      }).populate("course", "title durationWeeks");
      if (!purchase)
        return res.status(404).json({ error: "Purchase not found." });
      res.json({ purchase });
    }),
  );
  r.patch(
    "/purchases/:id/demo-payment",
    auth,
    wrap(async (req, res) => {
      if (!["success", "failed"].includes(req.body.result))
        return res
          .status(400)
          .json({ error: "Choose a valid demo payment result." });
      const purchase = await Purchase.findOne({
        _id: req.params.id,
        user: req.user._id,
        status: { $in: ["pending", "failed"] },
      }).populate("course", "title");
      if (!purchase)
        return res
          .status(409)
          .json({ error: "This demo payment can no longer be changed." });
      if (req.body.result === "failed") {
        purchase.status = "failed";
        purchase.providerPaymentId = undefined;
        purchase.paidAt = undefined;
        await purchase.save();
        return res.json({ purchase });
      }
      purchase.status = "paid";
      purchase.providerPaymentId = transactionId();
      purchase.paidAt = new Date();
      purchase.approvalStatus = "pending";
      purchase.decisionMessage = "";
      await purchase.save();
      const admins = await User.find({ role: "admin" }).select("_id");
      if (admins.length)
        await Notification.insertMany(
          admins.map((a) => ({
            user: a._id,
            message: `New paid course purchase awaiting approval: ${purchase.fullName} · ${purchase.course.title} · ${purchase.providerOrderId}`,
          })),
        );
      res.json({ purchase });
    }),
  );
  r.patch(
    "/purchases/:id/qr-payment",
    auth,
    wrap(async (req, res) => {
      const reference = typeof req.body.transactionId === "string"
        ? req.body.transactionId.trim()
        : "";
      if (reference.length < 4 || reference.length > 120)
        return res.status(400).json({ error: "Enter the UPI transaction ID from your payment app." });
      const purchase = await Purchase.findOne({
        _id: req.params.id,
        user: req.user._id,
        status: { $in: ["pending", "failed"] },
      }).populate("course", "title");
      if (!purchase)
        return res.status(409).json({ error: "This payment request is no longer pending." });
      purchase.status = "paid";
      purchase.providerPaymentId = reference;
      purchase.paidAt = new Date();
      purchase.approvalStatus = "pending";
      purchase.decisionMessage = "";
      await purchase.save();
      const admins = await User.find({ role: "admin" }).select("_id");
      if (admins.length)
        await Notification.insertMany(
          admins.map((a) => ({
            user: a._id,
            message: `New UPI QR payment awaiting approval: ${purchase.fullName} · ${purchase.course.title} · ${purchase.providerPaymentId}`,
          })),
        );
      res.json({ purchase });
    }),
  );
  r.get(
    "/my-courses",
    auth,
    wrap(async (req, res) => {
      const purchases = await Purchase.find({ user: req.user._id })
        .populate("course", "title description durationWeeks videoCount")
        .sort({ createdAt: -1 })
        .lean();
      res.json({ purchases: purchases.filter((p) => p.course) });
    }),
  );
  const access = wrap(async (req, res, next) => {
    const enrollment = await CourseEnrollment.findOne({
      user: req.user._id,
      course: req.params.courseId,
      status: "active",
    });
    if (!enrollment)
      return res.status(403).json({
        error:
          "Successful payment and admin approval are required to start this course.",
      });
    req.enrollment = enrollment;
    next();
  });
  r.get(
    "/my-courses/:courseId",
    auth,
    access,
    wrap(async (req, res) => {
      const course = await Course.findById(req.params.courseId).select(
        "title description durationWeeks videoCount translations",
      );
      if (!course) return res.status(404).json({ error: "Course not found." });
      const lessons = await Lesson.find({ course: course._id, published: true })
        .select(
          "-videoFile -video.captionsFile -video.thumbnailFile -resources.file -activities.resource.file -activities.media",
        )
        .populate("activities.category", "name translations")
        .sort({ week: 1 })
        .lean();
      const [progress, videoProgress, purchase, announcements, announcementReceipts] =
        await Promise.all([
          ActivityProgress.find({ user: req.user._id, course: course._id })
            .select("lesson activity startedAt completedAt")
            .lean(),
          VideoProgress.find({ user: req.user._id, course: course._id })
            .select("lesson watchedSeconds completedAt")
            .lean(),
          Purchase.findById(req.enrollment.purchase)
            .select("expectedDeliveryDate lmpDate language")
            .lean(),
          Announcement.find({
            $and: [
              { $or: [{ course: course._id }, { course: null }] },
              { published: true },
              { startsAt: { $lte: new Date() } },
              { $or: [{ endsAt: null }, { endsAt: { $gte: new Date() } }] },
            ],
          })
            .sort({ createdAt: -1 })
            .lean(),
          AnnouncementReceipt.find({ user: req.user._id })
            .select("announcement readAt dismissedAt")
            .lean(),
        ]);
      const receiptMap = new Map(
        announcementReceipts.map((item) => [String(item.announcement), item]),
      );
      const visibleAnnouncements = announcements
        .filter((item) => !receiptMap.get(String(item._id))?.dismissedAt)
        .map((item) => ({ ...item, readAt: receiptMap.get(String(item._id))?.readAt }));
      const elapsed = Math.max(
          0,
          Date.now() - journeyStart(req.enrollment.startDate).getTime(),
        ),
        currentWeek = Math.min(
          req.enrollment.totalWeeks,
          Math.floor(elapsed / (7 * 86400000)) + 1,
        ),
        now = new Date();
      const visible = lessons.map((l) => {
        const releaseDate =
          l.releaseDate ||
          new Date(
            journeyStart(req.enrollment.startDate).getTime() + (l.week - 1) * 7 * 86400000,
          );
        return {
          ...l,
          activities: l.activities.filter(
            (a) =>
              a.status === "published" ||
              (a.status === "scheduled" &&
                a.releaseDate &&
                new Date(a.releaseDate) <= now),
          ),
          released: new Date(releaseDate) <= now,
          releaseDate,
        };
      });
      const todayNumber = Math.min(7, (Math.floor(elapsed / 86400000) % 7) + 1),
        todayCount =
          visible
            .find((l) => l.week === currentWeek)
            ?.activities.filter((a) => a.day === todayNumber).length || 0;
      await Promise.all([
        Notification.updateOne(
          {
            user: req.user._id,
            key: `course-${course._id}-week-${currentWeek}`,
          },
          {
            $setOnInsert: {
              user: req.user._id,
              key: `course-${course._id}-week-${currentWeek}`,
              message: `Course Week ${currentWeek} is now available.`,
            },
          },
          { upsert: true },
        ),
        todayCount
          ? Notification.updateOne(
              {
                user: req.user._id,
                key: `course-${course._id}-week-${currentWeek}-day-${todayNumber}`,
              },
              {
                $setOnInsert: {
                  user: req.user._id,
                  key: `course-${course._id}-week-${currentWeek}-day-${todayNumber}`,
                  message: `${todayCount} daily learning ${todayCount === 1 ? "activity is" : "activities are"} available today.`,
                },
              },
              { upsert: true },
            )
          : Promise.resolve(),
      ]);
      res.json({
        course,
        enrollment: req.enrollment,
        currentWeek,
        expectedDeliveryDate: purchase?.expectedDeliveryDate,
        lmpDate: purchase?.lmpDate,
        preferredLanguage: purchase?.language,
        lessons: visible,
        progress,
        videoProgress,
        announcements: visibleAnnouncements,
      });
    }),
  );
  r.put(
    "/my-courses/:courseId/announcements/:announcementId",
    auth,
    access,
    wrap(async (req, res) => {
      const announcement = await Announcement.findOne({
        _id: req.params.announcementId,
        $or: [{ course: req.params.courseId }, { course: null }],
        published: true,
      });
      if (!announcement)
        return res.status(404).json({ error: "Announcement not found." });
      const update = {};
      if (req.body.read === true) update.readAt = new Date();
      if (req.body.dismissed === true) {
        update.readAt = new Date();
        update.dismissedAt = new Date();
      }
      if (!Object.keys(update).length)
        return res.status(400).json({ error: "Choose read or dismissed." });
      const receipt = await AnnouncementReceipt.findOneAndUpdate(
        { user: req.user._id, announcement: announcement._id },
        { $set: update },
        { upsert: true, new: true },
      );
      res.json({ receipt });
    }),
  );
  r.put(
    "/my-courses/:courseId/lessons/:lessonId/activities/:activityId",
    auth,
    access,
    wrap(async (req, res) => {
      if (typeof req.body.completed !== "boolean" && req.body.started !== true)
        return res.status(400).json({
          error: "Specify whether the activity is started or completed.",
        });
      const lesson = await Lesson.findOne({
        _id: req.params.lessonId,
        course: req.params.courseId,
        published: true,
      });
      const activity = lesson?.activities.id(req.params.activityId);
      if (!activity || !["published", "scheduled"].includes(activity.status))
        return res.status(404).json({ error: "Activity not found." });
      const release =
        lesson.releaseDate ||
        new Date(
          journeyStart(req.enrollment.startDate).getTime() + (lesson.week - 1) * 7 * 86400000,
        );
      if (
        release > new Date() ||
        (activity.releaseDate && activity.releaseDate > new Date())
      )
        return res
          .status(403)
          .json({ error: "This activity has not been released yet." });
      const todayIndex = Math.floor(
        (Date.now() - journeyStart(req.enrollment.startDate).getTime()) / 86400000,
      );
      if ((lesson.week - 1) * 7 + (activity.day || 1) - 1 > todayIndex)
        return res
          .status(403)
          .json({ error: "This activity opens on its scheduled day." });
      const filter = {
        user: req.user._id,
        course: lesson.course,
        lesson: lesson._id,
        activity: req.params.activityId,
      };
      const set = { startedAt: new Date() };
      if (req.body.completed === true) set.completedAt = new Date();
      if (req.body.completed === false) set.completedAt = null;
      const record = await ActivityProgress.findOneAndUpdate(
        filter,
        { $set: set },
        { upsert: true, new: true },
      );
      res.json({ progress: record });
    }),
  );
  r.put(
    "/my-courses/:courseId/lessons/:lessonId/video-progress",
    auth,
    access,
    wrap(async (req, res) => {
      const lesson = await Lesson.findOne({
        _id: req.params.lessonId,
        course: req.params.courseId,
        published: true,
      });
      if (!lesson) return res.status(404).json({ error: "Lesson not found." });
      const release =
        lesson.releaseDate ||
        new Date(
          journeyStart(req.enrollment.startDate).getTime() + (lesson.week - 1) * 7 * 86400000,
        );
      if (release > new Date())
        return res
          .status(403)
          .json({ error: "This video has not been released yet." });
      const watchedSeconds = Math.max(
          0,
          Math.min(86400, Number(req.body.watchedSeconds) || 0),
        ),
        set = { watchedSeconds };
      if (req.body.completed === true) set.completedAt = new Date();
      const progress = await VideoProgress.findOneAndUpdate(
        { user: req.user._id, course: lesson.course, lesson: lesson._id },
        { $set: set },
        { upsert: true, new: true },
      );
      res.json({ progress });
    }),
  );
  r.get(
    "/my-courses/:courseId/lessons/:lessonId/media/:kind/:resourceId",
    auth,
    access,
    wrap(async (req, res) => {
      const lesson = await Lesson.findOne({
        _id: req.params.lessonId,
        course: req.params.courseId,
        published: true,
      }).select("+videoFile +resources.file +activities.resource.file " + MEDIA_SELECT);
      if (!lesson) return res.status(404).json({ error: "Lesson not found." });
      const currentWeek =
        Math.floor(
          Math.max(0, Date.now() - journeyStart(req.enrollment.startDate).getTime()) /
            (7 * 86400000),
        ) + 1;
      if (lesson.week > currentWeek)
        return res
          .status(403)
          .json({ error: "This week has not been released yet." });
      const key =
        req.params.kind === "video" && req.params.resourceId === "file"
          ? lesson.videoFile
          : req.params.kind === "resource"
            ? lesson.resources.id(req.params.resourceId)?.file
            : req.params.kind === "activity"
              ? lesson.activities.id(req.params.resourceId)?.resource?.file
              : req.params.kind.startsWith("activity-") &&
                  MEDIA_KINDS.includes(req.params.kind.slice(9))
                ? lesson.activities.id(req.params.resourceId)?.media?.[req.params.kind.slice(9)]
                : null;
      if (!fileKey(key))
        return res.status(404).json({
          error:
            "Media is unavailable. The centre has not uploaded this item yet.",
        });
      let root, resolved;
      try {
        root = fs.realpathSync(mediaRoot);
        resolved = fs.realpathSync(path.join(root, key));
      } catch {
        return res.status(404).json({ error: "Media is unavailable." });
      }
      if (path.dirname(resolved) !== root)
        return res.status(403).json({ error: "Invalid media location." });
      res.set("Cache-Control", "private, no-store");
      res.sendFile(resolved);
    }),
  );
  r.get(
    "/admin/courses",
    auth,
    admin,
    wrap(async (req, res) =>
      res.json({ courses: await Course.find().sort({ createdAt: -1 }).lean() }),
    ),
  );
  r.post(
    "/admin/courses",
    auth,
    admin,
    wrap(async (req, res) =>
      res
        .status(201)
        .json({ course: await Course.create(courseInput(req.body)) }),
    ),
  );
  r.patch(
    "/admin/courses/:id",
    auth,
    admin,
    wrap(async (req, res) => {
      const course = await Course.findById(req.params.id);
      if (!course) return res.status(404).json({ error: "Course not found." });
      course.set(courseInput(req.body));
      await course.save();
      res.json({ course });
    }),
  );
  r.get(
    "/admin/courses/:courseId/lessons",
    auth,
    admin,
    wrap(async (req, res) =>
      res.json({
        lessons: await Lesson.find({ course: req.params.courseId })
          .select(
            "+videoFile +video.captionsFile +video.thumbnailFile +resources.file +activities.resource.file " + MEDIA_SELECT,
          )
          .populate("activities.category", "name translations")
          .sort({ week: 1 })
          .lean(),
      }),
    ),
  );
  r.put(
    "/admin/courses/:courseId/lessons/:week",
    auth,
    admin,
    wrap(async (req, res) => {
      const course = await Course.findById(req.params.courseId),
        week = Number(req.params.week);
      if (
        !course ||
        !Number.isInteger(week) ||
        week < 1 ||
        week > course.durationWeeks
      )
        return res.status(400).json({ error: "Invalid course or week." });
      const {
        title,
        description = "",
        videoFile = "",
        resources = [],
        activities = [],
        published = false,
        translations,
      } = req.body;
      if (
        (videoFile && !fileKey(videoFile)) ||
        !Array.isArray(resources) ||
        resources.some((x) => !fileKey(x.file)) ||
        !Array.isArray(activities) ||
        activities.length > 7
      )
        return res
          .status(400)
          .json({ error: "Invalid media filename or activities." });
      let lesson = await Lesson.findOne({ course: course._id, week }).select(
        "+videoFile +resources.file",
      );
      if (!lesson) lesson = new Lesson({ course: course._id, week });
      lesson.set({
        title,
        description,
        videoFile,
        resources,
        activities: activities.map((a) =>
          a && a.translations !== undefined
            ? { ...a, translations: cleanTranslations(a.translations, ACTIVITY_FIELDS) }
            : a,
        ),
        published: published === true,
      });
      if (translations !== undefined) {
        lesson.translations = mergeTranslations(
          lesson.translations,
          cleanTranslations(translations, { title: "text", description: "text" }),
          ["title", "description"],
        );
        lesson.markModified("translations");
      }
      await lesson.save();
      res.json({ lesson });
    }),
  );
  r.get(
    "/admin/purchases",
    auth,
    admin,
    wrap(async (req, res) =>
      res.json({
        purchases: await Purchase.find()
          .populate("user", "name email phone")
          .populate("course", "title durationWeeks")
          .populate("reviewedBy", "name email")
          .sort({ createdAt: -1 })
          .limit(200)
          .lean(),
      }),
    ),
  );
  r.patch(
    "/admin/purchases/:id/approval",
    auth,
    admin,
    wrap(async (req, res) => {
      const { status, message = "" } = req.body;
      if (
        !["approved", "rejected"].includes(status) ||
        typeof message !== "string" ||
        message.length > 500
      )
        return res.status(400).json({ error: "Invalid approval decision." });
      const purchase = await Purchase.findOne({
        _id: req.params.id,
        status: "paid",
      }).populate("course");
      if (!purchase)
        return res
          .status(409)
          .json({ error: "Only a successful QR payment can be reviewed." });
      if (purchase.approvalStatus === "approved")
        return res.json({
          purchase,
          enrollment: await CourseEnrollment.findOne({
            user: purchase.user,
            course: purchase.course._id,
          }),
          alreadyApproved: true,
        });
      if (purchase.approvalStatus === "rejected")
        return res
          .status(409)
          .json({ error: "This request was already rejected." });
      if (status === "rejected") {
        purchase.approvalStatus = "rejected";
        purchase.decisionMessage = message;
        purchase.reviewedBy = req.user._id;
        purchase.reviewedAt = new Date();
        await purchase.save();
        await Notification.create({
          user: purchase.user,
          message: `Your course purchase request was rejected.${message ? " " + message : ""}`,
        });
        return res.json({ purchase });
      }
      await ensureJourney(purchase.course);
      const startDate = new Date();
      const enrollment = await CourseEnrollment.findOneAndUpdate(
        { user: purchase.user, course: purchase.course._id },
        {
          $setOnInsert: {
            purchase: purchase._id,
            status: "active",
            startDate,
            totalWeeks: Math.min(36, purchase.course.durationWeeks || 36),
            totalActivitySlots: 252,
          },
        },
        { upsert: true, new: true },
      );
      purchase.approvalStatus = "approved";
      purchase.decisionMessage = message;
      purchase.reviewedBy = req.user._id;
      purchase.reviewedAt = new Date();
      purchase.courseStartDate = enrollment.startDate;
      await purchase.save();
      await Notification.create({
        user: purchase.user,
        message: `Your 9-month Garbh Sanskar course is approved and active.${message ? " " + message : ""}`,
      });
      res.json({ purchase, enrollment });
    }),
  );
  r.get(
    "/admin/activity-categories",
    auth,
    admin,
    wrap(async (req, res) =>
      res.json({
        categories: await ActivityCategory.find().sort({ name: 1 }).lean(),
      }),
    ),
  );
  r.post(
    "/admin/activity-categories",
    auth,
    admin,
    wrap(async (req, res) => {
      const { name, description = "", enabled = true, translations } = req.body;
      if (typeof name !== "string" || !name.trim() || name.length > 100)
        return res.status(400).json({ error: "Enter a valid category name." });
      res.status(201).json({
        category: await ActivityCategory.create({
          name: name.trim(),
          description,
          enabled: enabled === true,
          translations: cleanTranslations(translations, CATEGORY_FIELDS),
        }),
      });
    }),
  );
  r.patch(
    "/admin/activity-categories/:id",
    auth,
    admin,
    wrap(async (req, res) => {
      const category = await ActivityCategory.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            name: req.body.name,
            description: req.body.description || "",
            enabled: req.body.enabled === true,
            ...(req.body.translations !== undefined
              ? { translations: cleanTranslations(req.body.translations, CATEGORY_FIELDS) }
              : {}),
          },
        },
        { new: true, runValidators: true },
      );
      if (!category)
        return res.status(404).json({ error: "Category not found." });
      res.json({ category });
    }),
  );
  r.get(
    "/admin/activity-suggestions",
    auth,
    admin,
    wrap(async (req, res) => {
      const week = Math.max(1, Math.min(36, Number(req.query.week) || 1)),
        month = Math.ceil(week / 4),
        categories = await ActivityCategory.find({ enabled: true })
          .sort({ name: 1 })
          .lean(),
        assigned = await Lesson.findOne({ course: req.query.courseId, week })
          .select("activities.title activities.category")
          .lean();
      res.json({
        month,
        week,
        suggestions: categories.map((c) => ({
          category: c,
          idea: `Plan a Month ${month}, Week ${week} ${c.name} activity using reviewed content from the centre.`,
          previouslyAssigned:
            assigned?.activities.some(
              (a) => String(a.category) === String(c._id),
            ) || false,
        })),
      });
    }),
  );
  r.patch(
    "/admin/courses/:courseId/lessons/:week/video",
    auth,
    admin,
    wrap(async (req, res) => {
      const lesson = await Lesson.findOne({
        course: req.params.courseId,
        week: Number(req.params.week),
      }).select("+videoFile +video.captionsFile +video.thumbnailFile");
      if (!lesson)
        return res
          .status(404)
          .json({ error: "Create the weekly module first." });
      const {
        title = "",
        description,
        videoFile = "",
        durationMinutes = 0,
        language = "en",
        objectives = [],
        captionsFile = "",
        thumbnailFile = "",
        reviewStatus = "pending",
        releaseDate,
        published,
        translations,
      } = req.body;
      if (
        [videoFile, captionsFile, thumbnailFile].some(
          (v) => v && !fileKey(v),
        ) ||
        !["en", "hi", "mr"].includes(language) ||
        !["pending", "reviewed"].includes(reviewStatus)
      )
        return res.status(400).json({ error: "Invalid video details." });
      lesson.videoFile = videoFile;
      lesson.video = {
        title,
        durationMinutes: Number(durationMinutes) || 0,
        language,
        objectives: Array.isArray(objectives) ? objectives : [],
        captionsFile,
        thumbnailFile,
        reviewStatus,
      };
      if (typeof description === "string") lesson.description = description;
      if (translations !== undefined) {
        // The lesson title is set in Courses, so this form keeps its translation.
        lesson.translations = mergeTranslations(
          lesson.translations,
          cleanTranslations(translations, { description: "text", videoTitle: "text", objectives: "list" }),
          ["description", "videoTitle", "objectives"],
        );
        lesson.markModified("translations");
      }
      if (releaseDate) lesson.releaseDate = new Date(releaseDate);
      if (typeof published === "boolean") lesson.published = published;
      await lesson.save();
      res.json({ lesson });
    }),
  );
  r.post(
    "/admin/courses/:courseId/lessons/:week/activities",
    auth,
    admin,
    wrap(async (req, res) => {
      const lesson = await Lesson.findOne({
        course: req.params.courseId,
        week: Number(req.params.week),
      }).select("+activities.resource.file " + MEDIA_SELECT);
      if (!lesson)
        return res
          .status(404)
          .json({ error: "Create the weekly module first." });
      const a = req.body;
      if (
        !Number.isInteger(Number(a.day)) ||
        a.day < 1 ||
        a.day > 7 ||
        typeof a.title !== "string" ||
        !a.title.trim() ||
        !["draft", "published", "scheduled"].includes(a.status || "draft") ||
        !["pending", "reviewed"].includes(a.reviewStatus || "pending") ||
        (a.resource?.file && !fileKey(a.resource.file)) ||
        mediaInvalid(a)
      )
        return res.status(400).json({ error: "Invalid activity details." });
      if (a.status === "published" && a.reviewStatus !== "reviewed")
        return res.status(409).json({
          error: "Professional review is required before publishing.",
        });
      lesson.activities.push({
        ...a,
        translations: cleanTranslations(a.translations, ACTIVITY_FIELDS),
        ...cleanMedia(a),
        day: Number(a.day),
        title: a.title.trim(),
        order:
          Number(a.order) ||
          lesson.activities.filter((x) => x.day === Number(a.day)).length + 1,
      });
      await lesson.save();
      res
        .status(201)
        .json({ activity: lesson.activities[lesson.activities.length - 1] });
    }),
  );
  r.patch(
    "/admin/courses/:courseId/lessons/:week/activities/:activityId",
    auth,
    admin,
    wrap(async (req, res) => {
      const lesson = await Lesson.findOne({
        course: req.params.courseId,
        week: Number(req.params.week),
      }).select("+activities.resource.file " + MEDIA_SELECT);
      const activity = lesson?.activities.id(req.params.activityId);
      if (!activity)
        return res.status(404).json({ error: "Activity not found." });
      if (
        req.body.status === "published" &&
        (req.body.reviewStatus || activity.reviewStatus) !== "reviewed"
      )
        return res.status(409).json({
          error: "Professional review is required before publishing.",
        });
      if (req.body.resource?.file && !fileKey(req.body.resource.file))
        return res.status(400).json({ error: "Invalid resource filename." });
      if (mediaInvalid(req.body))
        return res.status(400).json({ error: "Invalid media file." });
      const { media, mediaNames, ...rest } = req.body;
      activity.set(
        req.body.translations !== undefined
          ? { ...rest, translations: cleanTranslations(req.body.translations, ACTIVITY_FIELDS) }
          : rest,
      );
      const m = cleanMedia(req.body);
      if (m.media) for (const k of MEDIA_KINDS) activity.set("media." + k, m.media[k]);
      if (m.mediaNames) for (const k of MEDIA_KINDS) activity.set("mediaNames." + k, m.mediaNames[k]);
      await lesson.save();
      res.json({ activity });
    }),
  );
  r.get(
    "/admin/announcements",
    auth,
    admin,
    wrap(async (req, res) =>
      res.json({
        announcements: await Announcement.find().populate("course", "title").sort({ createdAt: -1 }).lean(),
      }),
    ),
  );
  r.post(
    "/admin/announcements",
    auth,
    admin,
    wrap(async (req, res) => {
      if (
        typeof req.body.message !== "string" ||
        !req.body.message.trim() ||
        req.body.message.length > 500
      )
        return res.status(400).json({ error: "Enter an announcement." });
      const announcement = await Announcement.create({
        course: req.body.audience === "all" ? undefined : req.body.course || undefined,
        message: req.body.message.trim(),
        priority: ["normal", "important", "urgent"].includes(req.body.priority)
          ? req.body.priority
          : "normal",
        published: req.body.published !== false,
        startsAt: req.body.startsAt || new Date(),
        endsAt: req.body.endsAt || undefined,
        translations: cleanTranslations(req.body.translations, ANNOUNCEMENT_FIELDS),
      });
      res.status(201).json({ announcement });
    }),
  );
  return r;
};
