// Products shown on the website (/products) and orders placed for them.
// Product photos are stored in MongoDB (ProductImage) so they survive server restarts and redeploys.
const mongoose = require("mongoose");
const { Schema } = mongoose;

const productImageSchema = new Schema(
  {
    data: { type: Buffer, required: true, select: false },
    contentType: { type: String, enum: ["image/jpeg", "image/png", "image/webp"], required: true },
    size: { type: Number, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    category: { type: String, trim: true, maxlength: 100, default: "" },
    shortDescription: { type: String, trim: true, maxlength: 300, default: "" },
    description: { type: String, maxlength: 3000, default: "" },
    howToUse: { type: String, maxlength: 3000, default: "" },
    details: { type: String, maxlength: 3000, default: "" },
    highlights: { type: [String], default: [] },
    deliveryNote: { type: String, trim: true, maxlength: 200, default: "" },
    priceMinor: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
    currency: { type: String, default: "INR", uppercase: true, match: /^[A-Z]{3}$/ },
    // Each entry is an uploaded ProductImage id or an https image link.
    images: [{ type: Schema.Types.Mixed }],
    status: { type: String, enum: ["draft", "published"], default: "draft" },
    showOnHome: { type: Boolean, default: false },
    allowBuy: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    translations: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);
productSchema.index({ status: 1, sortOrder: 1, createdAt: -1 });

const ORDER_STATUSES = ["awaiting_payment", "payment_submitted", "confirmed", "shipped", "delivered", "rejected", "cancelled"];
const productOrderSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    productName: { type: String, required: true, maxlength: 100 },
    unitPriceMinor: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1, max: 10, validate: Number.isInteger },
    amountMinor: { type: Number, required: true },
    currency: { type: String, required: true },
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    mobile: { type: String, required: true, trim: true, maxlength: 20 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    state: { type: String, required: true, trim: true, maxlength: 80 },
    pincode: { type: String, required: true, trim: true, match: /^\d{6}$/ },
    orderId: { type: String, required: true, unique: true },
    status: { type: String, enum: ORDER_STATUSES, default: "awaiting_payment" },
    transactionId: { type: String, trim: true, maxlength: 120 },
    paidAt: Date,
    decisionMessage: { type: String, maxlength: 500, default: "" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,
  },
  { timestamps: true },
);
productOrderSchema.index({ user: 1, createdAt: -1 });
productOrderSchema.index({ transactionId: 1 }, { unique: true, partialFilterExpression: { transactionId: { $type: "string" } } });

module.exports = {
  Product: mongoose.model("Product", productSchema),
  ProductImage: mongoose.model("ProductImage", productImageSchema),
  ProductOrder: mongoose.model("ProductOrder", productOrderSchema),
  ORDER_STATUSES,
};
