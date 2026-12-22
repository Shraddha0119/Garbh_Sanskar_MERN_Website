// Products: public catalogue, admin management and UPI QR orders.
// Mounted under /api in index.js. Course routes and course purchases are not touched here.
const express = require("express"),
  crypto = require("crypto"),
  multer = require("multer");
const { Product, ProductImage, ProductOrder } = require("./product-models");
const { User, Notification } = require("./models");
const { cleanTranslations, PRODUCT_FIELDS } = require("./translations");

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const isId = (v) => typeof v === "string" && /^[a-f0-9]{24}$/i.test(v);
// An image link the admin pasted: plain https URL, no spaces or quotes.
const isImageUrl = (v) => {
  if (typeof v !== "string" || v.length > 1000 || /[\s"'<>`]/.test(v)) return false;
  try { const u = new URL(v); return u.protocol === "https:" && !u.username && !u.password; } catch { return false; }
};
const validEmail = (v) => typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254;
const validPhone = (v) => typeof v === "string" && /^\+?[\d\s()-]{7,20}$/.test(v);
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const orderId = () =>
  `GS-PROD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
const slugify = (name) =>
  String(name || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "product";

async function uniqueSlug(name, exceptId) {
  const base = slugify(name);
  for (let i = 0; i < 50; i++) {
    const slug = i ? `${base}-${i + 1}` : base;
    const taken = await Product.exists({ slug, ...(exceptId ? { _id: { $ne: exceptId } } : {}) });
    if (!taken) return slug;
  }
  return `${base}-${crypto.randomBytes(3).toString("hex")}`;
}

// Fields a visitor may see.
const PUBLIC_FIELDS =
  "name slug category shortDescription description howToUse details highlights deliveryNote priceMinor currency images allowBuy translations sortOrder createdAt";

function productInput(b) {
  const errors = [];
  const name = text(b.name, 100);
  if (!name) errors.push("name");
  const priceMinor = Number(b.priceMinor);
  if (!Number.isSafeInteger(priceMinor) || priceMinor < 1 || priceMinor > 100000000) errors.push("price");
  const images = Array.isArray(b.images) ? b.images.filter((v) => isId(v) || isImageUrl(v)).slice(0, 4) : [];
  const highlights = Array.isArray(b.highlights)
    ? b.highlights.filter((h) => typeof h === "string").map((h) => h.trim().slice(0, 200)).filter(Boolean).slice(0, 6)
    : [];
  return {
    errors,
    value: {
      name,
      category: text(b.category, 100),
      shortDescription: text(b.shortDescription, 300),
      description: text(b.description, 3000),
      howToUse: text(b.howToUse, 3000),
      details: text(b.details, 3000),
      deliveryNote: text(b.deliveryNote, 200),
      highlights,
      priceMinor,
      currency: "INR",
      images,
      status: b.status === "published" ? "published" : "draft",
      showOnHome: b.showOnHome === true,
      allowBuy: b.allowBuy === true,
      translations: cleanTranslations(b.translations, PRODUCT_FIELDS),
    },
  };
}

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: 3 * 1024 * 1024, fields: 2, parts: 3 },
  fileFilter: (req, file, cb) =>
    ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)
      ? cb(null, true)
      : cb(new Error("PRODUCT_IMAGE_TYPE")),
});

async function notifyAdmins(message) {
  const admins = await User.find({ role: "admin" }).select("_id");
  if (admins.length) await Notification.insertMany(admins.map((a) => ({ user: a._id, message })));
}

// What the admin may change an order to, from each status.
const NEXT_STATUS = {
  awaiting_payment: ["cancelled"],
  payment_submitted: ["confirmed", "rejected"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  rejected: [],
  cancelled: [],
};
const USER_MESSAGE = {
  confirmed: "Your product order is confirmed.",
  shipped: "Your product order has been shipped.",
  delivered: "Your product order has been delivered.",
  rejected: "Your product order could not be confirmed.",
  cancelled: "Your product order was cancelled.",
};

module.exports = function ({ auth, admin }) {
  const r = express.Router();

  /* ---------- Public ---------- */
  r.get(
    "/products",
    wrap(async (req, res) => {
      const home = req.query.home === "1";
      const query = { status: "published", ...(home ? { showOnHome: true } : {}) };
      const products = await Product.find(query)
        .select(PUBLIC_FIELDS)
        .sort({ sortOrder: 1, createdAt: -1 })
        .limit(home ? 4 : 10000)
        .lean();
      res.json({ products });
    }),
  );
  r.get(
    "/products/images/:id",
    wrap(async (req, res) => {
      if (!isId(req.params.id)) return res.status(404).end();
      const image = await ProductImage.findById(req.params.id).select("+data contentType size").lean();
      if (!image) return res.status(404).end();
      res.set({
        "Content-Type": image.contentType,
        "Cache-Control": "public, max-age=604800, immutable",
        "Cross-Origin-Resource-Policy": "cross-origin",
        "X-Content-Type-Options": "nosniff",
      });
      res.send(image.data.buffer ? Buffer.from(image.data.buffer) : image.data);
    }),
  );
  r.get(
    "/products/:slug",
    wrap(async (req, res) => {
      const slug = String(req.params.slug || "").toLowerCase().slice(0, 120);
      const product = await Product.findOne({ slug, status: "published" }).select(PUBLIC_FIELDS).lean();
      if (!product) return res.status(404).json({ error: "This product is not available." });
      const related = await Product.find({ status: "published", _id: { $ne: product._id } })
        .select(PUBLIC_FIELDS)
        .sort({ sortOrder: 1, createdAt: -1 })
        .limit(4)
        .lean();
      res.json({ product, related });
    }),
  );

  /* ---------- Mother: orders ---------- */
  r.post(
    "/product-orders",
    auth,
    wrap(async (req, res) => {
      if (req.user.role !== "user")
        return res.status(403).json({ error: "Please sign in with a mother's account to buy products." });
      const b = req.body || {};
      const quantity = Number(b.quantity);
      const fullName = text(b.fullName, 100),
        address = text(b.address, 500),
        city = text(b.city, 80),
        state = text(b.state, 80),
        pincode = text(b.pincode, 6);
      if (
        !isId(b.productId) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 10 ||
        !fullName ||
        !validEmail(b.email) ||
        !validPhone(b.mobile) ||
        !address ||
        !city ||
        !state ||
        !/^\d{6}$/.test(pincode)
      )
        return res.status(400).json({ error: "Please fill in all delivery details, including a 6-digit PIN code." });
      const product = await Product.findOne({ _id: b.productId, status: "published", allowBuy: true });
      if (!product) return res.status(404).json({ error: "This product cannot be bought online right now." });
      const details = {
        product: product._id,
        productName: product.name,
        unitPriceMinor: product.priceMinor,
        quantity,
        amountMinor: product.priceMinor * quantity,
        currency: product.currency || "INR",
        fullName,
        email: b.email.toLowerCase().trim(),
        mobile: b.mobile.trim(),
        address,
        city,
        state,
        pincode,
      };
      // Reuse an unpaid order for the same product instead of piling up new ones.
      const existing = await ProductOrder.findOne({ user: req.user._id, product: product._id, status: "awaiting_payment" });
      if (existing) {
        Object.assign(existing, details);
        await existing.save();
        return res.json({ order: existing });
      }
      const order = await ProductOrder.create({ ...details, user: req.user._id, orderId: orderId() });
      res.status(201).json({ order });
    }),
  );
  r.patch(
    "/product-orders/:id/payment",
    auth,
    wrap(async (req, res) => {
      const reference = text(req.body?.transactionId, 120);
      if (reference.length < 4) return res.status(400).json({ error: "Enter the UPI transaction ID from your payment app." });
      if (!isId(req.params.id)) return res.status(404).json({ error: "Order not found." });
      const order = await ProductOrder.findOne({ _id: req.params.id, user: req.user._id, status: "awaiting_payment" });
      if (!order) return res.status(409).json({ error: "This order is no longer waiting for payment." });
      if (await ProductOrder.exists({ transactionId: reference, _id: { $ne: order._id } }))
        return res.status(409).json({ error: "This UPI transaction ID was already used. Please check it and try again." });
      order.status = "payment_submitted";
      order.transactionId = reference;
      order.paidAt = new Date();
      await order.save();
      await notifyAdmins(`New product order awaiting payment check: ${order.fullName} · ${order.productName} × ${order.quantity} · ${order.transactionId}`);
      res.json({ order });
    }),
  );
  r.get(
    "/product-orders/mine",
    auth,
    wrap(async (req, res) => {
      const orders = await ProductOrder.find({ user: req.user._id })
        .populate("product", "slug images translations name")
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
      res.json({ orders });
    }),
  );

  /* ---------- Admin: products ---------- */
  r.get(
    "/admin/products",
    auth,
    admin,
    wrap(async (req, res) =>
      res.json({ products: await Product.find().sort({ sortOrder: 1, createdAt: -1 }).lean() }),
    ),
  );
  r.post(
    "/admin/products",
    auth,
    admin,
    wrap(async (req, res) => {
      const { errors, value } = productInput(req.body || {});
      if (errors.length) return res.status(400).json({ error: "Please add a product name and a price." });
      const last = await Product.findOne().sort({ sortOrder: -1 }).select("sortOrder").lean();
      const product = await Product.create({
        ...value,
        slug: await uniqueSlug(value.name),
        sortOrder: (last?.sortOrder || 0) + 1,
      });
      res.status(201).json({ product });
    }),
  );
  r.patch(
    "/admin/products/:id",
    auth,
    admin,
    wrap(async (req, res) => {
      if (!isId(req.params.id)) return res.status(404).json({ error: "Product not found." });
      const product = await Product.findById(req.params.id);
      if (!product) return res.status(404).json({ error: "Product not found." });
      const { errors, value } = productInput(req.body || {});
      if (errors.length) return res.status(400).json({ error: "Please add a product name and a price." });
      if (value.name !== product.name) product.slug = await uniqueSlug(value.name, product._id);
      Object.assign(product, value);
      product.markModified("translations");
      await product.save();
      res.json({ product });
    }),
  );
  r.delete(
    "/admin/products/:id",
    auth,
    admin,
    wrap(async (req, res) => {
      if (!isId(req.params.id)) return res.status(404).json({ error: "Product not found." });
      if (await ProductOrder.exists({ product: req.params.id }))
        return res.status(409).json({ error: "This product has orders, so it cannot be deleted. Set it to Draft to hide it." });
      const product = await Product.findByIdAndDelete(req.params.id);
      if (!product) return res.status(404).json({ error: "Product not found." });
      const uploaded = (product.images || []).map(String).filter(isId);
      if (uploaded.length) await ProductImage.deleteMany({ _id: { $in: uploaded } });
      res.json({ deleted: true });
    }),
  );
  r.post(
    "/admin/products/reorder",
    auth,
    admin,
    wrap(async (req, res) => {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter(isId).slice(0, 10000) : [];
      await Promise.all(ids.map((id, i) => Product.updateOne({ _id: id }, { $set: { sortOrder: i + 1 } })));
      res.json({ ok: true });
    }),
  );
  r.post(
    "/admin/products/images",
    auth,
    admin,
    (req, res, next) =>
      imageUpload.single("file")(req, res, (err) => {
        if (!err) return next();
        res.status(400).json({
          error: err.code === "LIMIT_FILE_SIZE" ? "The photo must be 3 MB or smaller." : "Choose a JPG, PNG or WebP photo.",
        });
      }),
    wrap(async (req, res) => {
      if (!req.file) return res.status(400).json({ error: "Choose a JPG, PNG or WebP photo." });
      const image = await ProductImage.create({
        data: req.file.buffer,
        contentType: req.file.mimetype,
        size: req.file.size,
        uploadedBy: req.user._id,
      });
      res.status(201).json({ image: { _id: image._id } });
    }),
  );

  /* ---------- Admin: orders ---------- */
  r.get(
    "/admin/product-orders",
    auth,
    admin,
    wrap(async (req, res) =>
      res.json({
        orders: await ProductOrder.find()
          .populate("user", "name email phone")
          .populate("product", "name slug images")
          .populate("reviewedBy", "name")
          .sort({ createdAt: -1 })
          .limit(300)
          .lean(),
      }),
    ),
  );
  r.patch(
    "/admin/product-orders/:id",
    auth,
    admin,
    wrap(async (req, res) => {
      const { status, message = "" } = req.body || {};
      if (!isId(req.params.id) || typeof message !== "string" || message.length > 500)
        return res.status(400).json({ error: "Invalid order update." });
      const order = await ProductOrder.findById(req.params.id);
      if (!order) return res.status(404).json({ error: "Order not found." });
      if (!(NEXT_STATUS[order.status] || []).includes(status))
        return res.status(409).json({ error: "This order cannot be moved to that step." });
      order.status = status;
      if (message.trim()) order.decisionMessage = message.trim();
      order.reviewedBy = req.user._id;
      order.reviewedAt = new Date();
      await order.save();
      await Notification.create({
        user: order.user,
        message: `${USER_MESSAGE[status]} ${order.orderId}${message.trim() ? " · " + message.trim() : ""}`,
      });
      res.json({ order });
    }),
  );

  return r;
};
