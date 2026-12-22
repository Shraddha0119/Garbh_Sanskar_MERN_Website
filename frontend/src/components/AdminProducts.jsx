import React, { useEffect, useState } from "react";
import { useI18n } from "../i18n";
import TranslationFields, { readTranslations } from "./TranslationFields";
import { productImage, money } from "./Products";
import "./admin-products.css";

/*
  Admin "Products" page: add, edit, order and hide products, and handle product orders
  (UPI payment check → confirmed → shipped → delivered). Nothing here is shown on the
  website until the admin sets a product to Published.
*/
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
async function call(path, token, options = {}) {
  const isForm = options.body instanceof FormData;
  const response = await fetch(API + path, {
    ...options,
    headers: { ...(isForm ? {} : { "Content-Type": "application/json" }), Authorization: `Bearer ${token}` },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Please try again.");
  return data;
}

const PRODUCT_TRANSLATION_FIELDS = [
  { name: "name", label: "Product name", maxLength: 100 },
  { name: "category", label: "Category", maxLength: 100 },
  { name: "shortDescription", label: "Short description", multiline: true, maxLength: 300 },
  { name: "description", label: "Full description", multiline: true, maxLength: 3000 },
  { name: "howToUse", label: "How to use", multiline: true, maxLength: 3000 },
  { name: "details", label: "Details", multiline: true, maxLength: 3000 },
  { name: "highlights", label: "Highlights, one per line", list: true },
  { name: "deliveryNote", label: "Delivery note", maxLength: 200 },
];

const ORDER_LABEL = {
  awaiting_payment: "Waiting for payment",
  payment_submitted: "Payment check",
  confirmed: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  rejected: "Not confirmed",
  cancelled: "Cancelled",
};
const ORDER_TONE = { awaiting_payment: "none", payment_submitted: "pending", confirmed: "approved", shipped: "approved", delivered: "approved", rejected: "rejected", cancelled: "rejected" };
const ORDER_ACTIONS = {
  awaiting_payment: [["cancelled", "Cancel order", "decline"]],
  payment_submitted: [["confirmed", "Payment received, confirm", "approve"], ["rejected", "Payment not found", "decline"]],
  confirmed: [["shipped", "Mark as shipped", "primary"], ["cancelled", "Cancel order", "decline"]],
  shipped: [["delivered", "Mark as delivered", "approve"]],
};

/* Make a photo smaller in the browser before upload (max 1400 px, JPEG), so big phone photos fit the 3 MB limit. */
function shrinkImage(file) {
  return new Promise((resolve) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return resolve(file);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
      if (scale === 1 && file.size < 900 * 1024) return resolve(file);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#FAF5ED";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => resolve(blob ? new File([blob], "product.jpg", { type: "image/jpeg" }) : file), "image/jpeg", 0.86);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

function Badge({ tone, children }) {
  return <span className={"admin-status " + tone}>{children}</span>;
}

function ProductForm({ token, product, homeCount, onSaved, onCancel }) {
  const { t } = useI18n();
  const [images, setImages] = useState(product?.images || []);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const homeFull = !product?.showOnHome && homeCount >= 4;

  async function addImages(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    return uploadFiles(files);
  }
  // A photo copied to the clipboard (right-click → Copy image, or a screenshot) and pasted with Ctrl+V.
  function pasteImage(e) {
    const files = Array.from(e.clipboardData?.files || []).filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type));
    if (!files.length) return;
    e.preventDefault();
    uploadFiles(files);
  }
  async function uploadFiles(all) {
    const files = all.slice(0, 4 - images.length);
    if (!files.length) return;
    setUploading(true);
    setError("");
    try {
      const added = [];
      for (const f of files) {
        const body = new FormData();
        body.append("file", await shrinkImage(f));
        const { image } = await call("/admin/products/images", token, { method: "POST", body });
        added.push(image._id);
      }
      setImages((x) => [...x, ...added].slice(0, 4));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }
  const [link, setLink] = useState("");
  function addLink() {
    const v = link.trim();
    let ok = false;
    try { ok = new URL(v).protocol === "https:" && !/[\s"'<>`]/.test(v); } catch { ok = false; }
    if (!ok) return setError("Please paste a full image link starting with https://");
    if (images.includes(v)) return setLink("");
    setError("");
    setImages((x) => [...x, v].slice(0, 4));
    setLink("");
  }
  const move = (i, d) => setImages((x) => { const y = [...x]; const j = i + d; if (j < 0 || j >= y.length) return x; [y[i], y[j]] = [y[j], y[i]]; return y; });

  async function save(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const price = Number(f.get("price"));
    if (!(price > 0)) return setError("Please add a product name and a price.");
    const body = {
      name: f.get("name"),
      category: f.get("category"),
      priceMinor: Math.round(price * 100),
      shortDescription: f.get("shortDescription"),
      description: f.get("description"),
      howToUse: f.get("howToUse"),
      details: f.get("details"),
      deliveryNote: f.get("deliveryNote"),
      highlights: String(f.get("highlights") || "").split("\n").map((x) => x.trim()).filter(Boolean),
      images,
      status: f.get("status") === "published" ? "published" : "draft",
      showOnHome: f.get("showOnHome") === "on",
      allowBuy: f.get("allowBuy") === "on",
      translations: readTranslations(f, PRODUCT_TRANSLATION_FIELDS),
    };
    setSaving(true);
    setError("");
    try {
      await call(product ? "/admin/products/" + product._id : "/admin/products", token, { method: product ? "PATCH" : "POST", body: JSON.stringify(body) });
      onSaved(product ? "Product saved." : "Product added.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="admin-card gspa-form" onSubmit={save} onPaste={(e) => { if (e.target.tagName !== "TEXTAREA" && e.target.type !== "url" && images.length < 4) pasteImage(e); }}>
      <div className="admin-card-head">
        <div>
          <h2>{t(product ? "Edit product" : "Add a product")}</h2>
          <p>{t("Only real products with real prices. Keep it as Draft until everything is ready.")}</p>
        </div>
        <button type="button" className="admin-ghost" onClick={onCancel}>{t("Back to products")}</button>
      </div>
      {error && <p className="gspa-error" role="alert">{t(error)}</p>}

      <div className="gspa-grid">
        <label className="wide">{t("Product name")}<input name="name" required maxLength="100" defaultValue={product?.name || ""} /></label>
        <label>{t("Category")} <small>{t("(optional)")}</small><input name="category" maxLength="100" defaultValue={product?.category || ""} /></label>
        <label>{t("Price (INR)")}<input name="price" type="number" min="1" step="0.01" required defaultValue={product ? product.priceMinor / 100 : ""} /></label>
        <label>{t("Status")}
          <select name="status" defaultValue={product?.status || "draft"}>
            <option value="draft">{t("Draft (hidden)")}</option>
            <option value="published">{t("Published")}</option>
          </select>
        </label>
      </div>

      <fieldset className="gspa-photos">
        <legend>{t("Photos")} <small>{t("Up to 4. The first photo is the main one. Square photos look best.")}</small></legend>
        <div className="gspa-photo-row">
          {images.map((id, i) => (
            <figure key={id}>
              <img src={productImage(id)} alt="" />
              <figcaption>
                <button type="button" aria-label={t("Move left")} disabled={i === 0} onClick={() => move(i, -1)}>‹</button>
                <button type="button" aria-label={t("Remove photo")} onClick={() => setImages((x) => x.filter((y) => y !== id))}>✕</button>
                <button type="button" aria-label={t("Move right")} disabled={i === images.length - 1} onClick={() => move(i, 1)}>›</button>
              </figcaption>
              {i === 0 && <span>{t("Main")}</span>}
            </figure>
          ))}
          {images.length < 4 && (
            <label className="gspa-add-photo">
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={addImages} disabled={uploading} />
              <b>+</b>{t(uploading ? "Uploading…" : "Add photo")}
            </label>
          )}
        </div>
        {images.length < 4 && (
          <div className="gspa-link-row">
            <input type="url" inputMode="url" placeholder={t("Paste an image link (https://...) or a copied image (Ctrl+V)")} onPaste={pasteImage} aria-label={t("Image link")} value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.keyCode === 13) { e.preventDefault(); addLink(); } }} />
            <button type="button" className="admin-ghost" onClick={addLink} disabled={!link.trim()}>{t("Add link")}</button>
          </div>
        )}
      </fieldset>

      <label>{t("Short description")} <small>{t("Shown on the product card")}</small><textarea name="shortDescription" rows="2" maxLength="300" defaultValue={product?.shortDescription || ""} /></label>
      <label>{t("Full description")}<textarea name="description" rows="5" maxLength="3000" defaultValue={product?.description || ""} /></label>
      <label>{t("Highlights, one per line")} <small>{t("(optional)")}</small><textarea name="highlights" rows="3" defaultValue={(product?.highlights || []).join("\n")} /></label>
      <div className="gspa-grid two">
        <label>{t("How to use")} <small>{t("(optional)")}</small><textarea name="howToUse" rows="4" maxLength="3000" defaultValue={product?.howToUse || ""} /></label>
        <label>{t("Details")} <small>{t("(optional)")}</small><textarea name="details" rows="4" maxLength="3000" defaultValue={product?.details || ""} /></label>
      </div>
      <label>{t("Delivery note")} <small>{t("(optional)")}</small><input name="deliveryNote" maxLength="200" defaultValue={product?.deliveryNote || ""} /></label>

      <div className="gspa-checks">
        <label className="check">
          <input type="checkbox" name="showOnHome" defaultChecked={product?.showOnHome} disabled={homeFull} />
          <span>{t("Show on home page")}<small>{t(homeFull ? "4 products are already on the home page. Remove one first." : "Up to 4 products appear on the home page.")}</small></span>
        </label>
        <label className="check">
          <input type="checkbox" name="allowBuy" defaultChecked={product ? product.allowBuy : true} />
          <span>{t("Allow Buy now")}<small>{t("Mothers pay by UPI QR and you confirm the payment. Turn off to show the product without buying.")}</small></span>
        </label>
      </div>

      <TranslationFields fields={PRODUCT_TRANSLATION_FIELDS} values={product?.translations} />

      <div className="admin-actions end">
        <button type="button" className="admin-ghost" onClick={onCancel}>{t("Cancel")}</button>
        <button className="admin-primary" disabled={saving || uploading}>{t(saving ? "Saving…" : product ? "Save product" : "Add product")}</button>
      </div>
    </form>
  );
}

function OrderCard({ o, busy, onUpdate }) {
  const { t, tc, formatDate } = useI18n();
  const [action, setAction] = useState(null);
  const [note, setNote] = useState("");
  const actions = ORDER_ACTIONS[o.status] || [];
  const name = (o.product && tc(o.product, "name")) || o.productName;
  const img = o.product?.images?.[0];
  return (
    <article className="admin-card gspa-order">
      <div className="gspa-order-top">
        <div className="gspa-thumb">{img ? <img src={productImage(img)} alt="" /> : <span aria-hidden="true">✿</span>}</div>
        <div className="gspa-order-main">
          <strong>{name} × {o.quantity}</strong>
          <small>{o.fullName} · {o.mobile}{o.email ? " · " + o.email : ""}</small>
        </div>
        <Badge tone={ORDER_TONE[o.status] || "none"}>{t(ORDER_LABEL[o.status] || o.status)}</Badge>
      </div>
      <dl className="admin-pay-facts">
        <div><dt>{t("Amount")}</dt><dd><strong>{money(o.amountMinor, o.currency)}</strong></dd></div>
        <div><dt>{t("Transaction ID")}</dt><dd className="mono">{o.transactionId || "—"}</dd></div>
        <div><dt>{t("Order ID")}</dt><dd className="mono">{o.orderId}</dd></div>
        <div><dt>{t("Ordered on")}</dt><dd>{formatDate(o.createdAt, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</dd></div>
      </dl>
      <p className="gspa-address"><b>{t("Deliver to")}</b> {o.address}, {o.city}, {o.state} {o.pincode}</p>
      {o.decisionMessage && <p className="admin-note">“{o.decisionMessage}”</p>}
      {actions.length > 0 && !action && (
        <div className="admin-row-actions">
          {actions.map(([status, label, kind]) => (
            <button key={status} className={"admin-" + kind} disabled={!!busy} onClick={() => { setAction([status, label, kind]); setNote(""); }}>{t(label)}</button>
          ))}
        </div>
      )}
      {action && (
        <form className="gspa-confirm" onSubmit={(e) => { e.preventDefault(); onUpdate(o._id, action[0], note); setAction(null); }}>
          <label>{t("Message to mother")} <small>{t("(optional)")}</small>
            <textarea rows="2" maxLength="500" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t(action[0] === "shipped" ? "For example: courier name and tracking number" : "Short note she will see")} autoFocus />
          </label>
          <div className="admin-actions end">
            <button type="button" className="admin-ghost" onClick={() => setAction(null)}>{t("Back")}</button>
            <button className={action[2] === "decline" ? "admin-decline solid" : "admin-" + action[2]} disabled={!!busy}>{t(action[1])}</button>
          </div>
        </form>
      )}
    </article>
  );
}

export default function AdminProducts({ token, tab = "products", onTab, onOrdersChange }) {
  const { t, tc } = useI18n();
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // null = list, "new" or a product
  const [orderTab, setOrderTab] = useState("waiting");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const [p, o] = await Promise.all([call("/admin/products", token), call("/admin/product-orders", token)]);
      setProducts(p.products);
      setOrders(o.orders);
      onOrdersChange?.(o.orders.filter((x) => x.status === "payment_submitted").length);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, [token]);
  useEffect(() => {
    if (!success && !error) return;
    const id = window.setTimeout(() => { setSuccess(""); setError(""); }, error ? 8000 : 4000);
    return () => window.clearTimeout(id);
  }, [success, error]);

  async function run(id, fn, done) {
    setBusy(id);
    setError("");
    try {
      await fn();
      await load();
      if (done) setSuccess(done);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  const reorder = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= products.length) return;
    const next = [...products];
    [next[i], next[j]] = [next[j], next[i]];
    setProducts(next);
    run("order", () => call("/admin/products/reorder", token, { method: "POST", body: JSON.stringify({ ids: next.map((p) => p._id) }) }));
  };
  const remove = (p) => run(p._id, () => call("/admin/products/" + p._id, token, { method: "DELETE" }), "Product deleted.");
  const togglePublish = (p) => run(p._id, () => call("/admin/products/" + p._id, token, { method: "PATCH", body: JSON.stringify({ ...p, status: p.status === "published" ? "draft" : "published" }) }), p.status === "published" ? "Product hidden from the website." : "Product published.");
  const updateOrder = (id, status, message) => run(id, () => call("/admin/product-orders/" + id, token, { method: "PATCH", body: JSON.stringify({ status, message }) }), "Order updated. The mother has been notified.");

  const homeCount = products.filter((p) => p.showOnHome).length;
  const waiting = orders.filter((o) => o.status === "payment_submitted");
  const active = orders.filter((o) => o.status === "confirmed" || o.status === "shipped");
  const shownOrders = orderTab === "waiting" ? waiting : orderTab === "active" ? active : orders;

  return (
    <div className="gspa">
      <div className="admin-segments" role="tablist" aria-label={t("Products")}>
        {[["products", "Products", 0], ["orders", "Orders", waiting.length]].map(([id, label, n]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => { onTab?.(id); setEditing(null); }}>
            {t(label)}{n > 0 && <b>{n}</b>}
          </button>
        ))}
      </div>

      {tab === "products" && editing && (
        <ProductForm
          key={editing === "new" ? "new" : editing._id}
          token={token}
          product={editing === "new" ? null : editing}
          homeCount={homeCount}
          onCancel={() => setEditing(null)}
          onSaved={(msg) => { setEditing(null); setSuccess(msg); load(); }}
        />
      )}

      {tab === "products" && !editing && (
        <>
          <div className="gspa-head">
            <p>{t(products.length === 1 ? "{n} product" : "{n} products", { n: products.length })} · {t("{n} of 4 on the home page", { n: homeCount })}</p>
            <button className="admin-primary" onClick={() => setEditing("new")}>+ {t("Add product")}</button>
          </div>
          {!loading && products.length === 0 && (
            <div className="admin-card gspa-empty">
              <h2>{t("No products yet")}</h2>
              <p>{t("Add your first product. The Products section appears on the website only after a product is Published.")}</p>
              <button className="admin-primary" onClick={() => setEditing("new")}>+ {t("Add product")}</button>
            </div>
          )}
          <div className="gspa-list">
            {products.map((p, i) => (
              <article className="admin-card gspa-item" key={p._id}>
                <div className="gspa-thumb">{p.images?.[0] ? <img src={productImage(p.images[0])} alt="" /> : <span aria-hidden="true">✿</span>}</div>
                <div className="gspa-item-main">
                  <strong>{tc(p, "name")}</strong>
                  <small>{[tc(p, "category"), money(p.priceMinor, p.currency)].filter(Boolean).join(" · ")}</small>
                  <div className="gspa-tags">
                    <Badge tone={p.status === "published" ? "approved" : "none"}>{t(p.status === "published" ? "Published" : "Draft")}</Badge>
                    {p.showOnHome && <Badge tone="pending">{t("On home page")}</Badge>}
                    {!p.allowBuy && <Badge tone="none">{t("Buy now off")}</Badge>}
                  </div>
                </div>
                <div className="gspa-item-actions">
                  <button className="admin-icon-btn" aria-label={t("Move up")} disabled={i === 0 || !!busy} onClick={() => reorder(i, -1)}>↑</button>
                  <button className="admin-icon-btn" aria-label={t("Move down")} disabled={i === products.length - 1 || !!busy} onClick={() => reorder(i, 1)}>↓</button>
                  <button className="admin-ghost" disabled={!!busy} onClick={() => togglePublish(p)}>{t(p.status === "published" ? "Hide" : "Publish")}</button>
                  <button className="admin-outline" onClick={() => setEditing(p)}>{t("Edit")}</button>
                  {confirmDelete === p._id ? (
                    <>
                      <button className="admin-decline solid" disabled={!!busy} onClick={() => { setConfirmDelete(null); remove(p); }}>{t("Yes, delete")}</button>
                      <button className="admin-ghost" onClick={() => setConfirmDelete(null)}>{t("Cancel")}</button>
                    </>
                  ) : (
                    <button className="admin-decline" disabled={!!busy} onClick={() => setConfirmDelete(p._id)}>{t("Delete")}</button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {tab === "orders" && (
        <>
          <div className="admin-filter-row">
            <div className="admin-tabs" role="tablist" aria-label={t("Filter orders")}>
              {[["waiting", "Payment check", waiting.length], ["active", "To ship", active.length], ["all", "All", orders.length]].map(([id, label, n]) => (
                <button key={id} role="tab" aria-selected={orderTab === id} className={orderTab === id ? "active" : ""} onClick={() => setOrderTab(id)}>{t(label)}<b>{n}</b></button>
              ))}
            </div>
          </div>
          {!loading && shownOrders.length === 0 && <div className="admin-card"><p className="admin-empty">{t(orders.length ? "No orders in this view." : "No product orders yet.")}</p></div>}
          <div className="admin-purchase-list">
            {shownOrders.map((o) => <OrderCard key={o._id} o={o} busy={busy} onUpdate={updateOrder} />)}
          </div>
        </>
      )}

      <div className="admin-toasts" aria-live="polite">
        {error && <p className="admin-toast error" role="alert">{t(error)}</p>}
        {success && <p className="admin-toast" role="status">{t(success)}</p>}
      </div>
    </div>
  );
}
