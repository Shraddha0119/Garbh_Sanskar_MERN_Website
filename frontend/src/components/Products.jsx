import React, { useEffect, useMemo, useState } from "react";
import { useI18n } from "../i18n";
import useReveal from "./useReveal";
import "./purchase.css";
import "./purchase-checkout.css";
import "./products.css";

/*
  Products: landing section, /products page, /products/:slug detail, /products/:slug/buy checkout
  and /my-orders. Everything shown comes from what the admin publishes in Admin → Products;
  nothing here invents a product or a price.
*/
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
export const productImage = (id) => (!id ? "" : /^https:\/\//i.test(String(id)) ? String(id) : `${API}/products/images/${id}`);
export const money = (minor, currency = "INR") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
    maximumFractionDigits: (minor || 0) % 100 ? 2 : 0,
  }).format((minor || 0) / 100);

async function api(path, token, options = {}) {
  const res = await fetch(API + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Please try again.");
  return data;
}

/* Landing page: the up to four products marked "Show on home page". */
/* Words between stars in a translated heading are shown in italics. */
const emphasis = (text) => String(text).split("*").map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part));

export function useHomeProducts(active) {
  const [products, setProducts] = useState([]);
  useEffect(() => {
    if (!active) return undefined;
    let live = true;
    api("/products?home=1")
      .then((d) => live && setProducts(d.products || []))
      .catch(() => live && setProducts([]));
    return () => { live = false; };
  }, [active]);
  return products;
}

function Placeholder({ label }) {
  return (
    <span className="gsp-ph" role={label ? "img" : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : "true"}>
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M32 54c0-14-7-24-17-29 4 13 8 22 17 29zM32 54c0-14 7-24 17-29-4 13-8 22-17 29zM32 54c-4-12-4-28 0-40 4 12 4 28 0 40zM12 54h40" />
      </svg>
    </span>
  );
}

export function ProductCard({ p, nav, showBuy = true, onBuy }) {
  const { t, tc } = useI18n();
  const href = `/products/${p.slug}`;
  const open = (e) => { e.preventDefault(); nav(href); };
  const name = tc(p, "name");
  return (
    <article className="gsp-card">
      <a className="gsp-card-media" href={href} onClick={open} tabIndex={-1} aria-hidden="true">
        {p.images?.[0] ? <img src={productImage(p.images[0])} alt="" loading="lazy" width="600" height="600" /> : <Placeholder />}
        {p.category && <span className="gsp-cat-badge">{tc(p, "category")}</span>}
      </a>
      <div className="gsp-card-body">
        <h3><a href={href} onClick={open}>{name}</a></h3>
        {p.shortDescription && <p className="gsp-short">{tc(p, "shortDescription")}</p>}
        <p className="gsp-price">{money(p.priceMinor, p.currency)}</p>
        <div className="gsp-actions">
          <a className="gsp-btn gsp-btn-line" href={href} onClick={open} aria-label={t("View details") + ": " + name}>{t("View details")}</a>
          {showBuy && p.allowBuy && (
            <button type="button" className="gsp-btn gsp-btn-fill" onClick={() => onBuy(p)} aria-label={t("Buy now") + ": " + name}>{t("Buy now")}</button>
          )}
        </div>
      </div>
    </article>
  );
}

/* Third section of the landing page. Hidden when nothing is published for the home page. */
export function ProductsSection({ products, nav }) {
  const { t } = useI18n();
  const ref = useReveal();
  if (!products.length) return null;
  return (
    <section id="products" className="gsp-home" aria-labelledby="gsp-home-title" ref={ref}>
      <div className="wrap">
        <div className="gsp-home-head" data-reveal>
          <div>
            <p className="gsp-kicker"><span aria-hidden="true" />{t("OUR PRODUCTS")}</p>
            <h2 id="gsp-home-title">{emphasis(t("Gentle essentials for your *nine-month* journey"))}</h2>
            <p className="gsp-lead">{t("Carefully chosen products that support the calm, the rituals and the rest your pregnancy deserves.")}</p>
          </div>
          <a className="gsp-all" href="/products" onClick={(e) => { e.preventDefault(); nav("/products"); }}>
            {t("View all products")}
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </a>
        </div>
        <div className="gsp-grid gsp-grid-home" data-reveal>
          {products.map((p) => <ProductCard key={p._id} p={p} nav={nav} showBuy={false} />)}
        </div>
      </div>
    </section>
  );
}

function buyPath(p, qty = 1) {
  return `/products/${p.slug}/buy${qty > 1 ? "?qty=" + qty : ""}`;
}
/* Buying needs a mother's account: remember where she was going, then sign in. */
function startBuy(p, user, nav, qty) {
  const path = buyPath(p, qty);
  if (!user) {
    try { sessionStorage.setItem("afterLogin", path); } catch {}
    nav("/login");
    return;
  }
  nav(path);
}

const SORTS = [
  ["featured", "Featured"],
  ["low", "Price: low to high"],
  ["high", "Price: high to low"],
  ["new", "Newest"],
];

export function ProductsPage({ nav, user }) {
  const { t, tc } = useI18n();
  const [products, setProducts] = useState(null),
    [error, setError] = useState(""),
    [cat, setCat] = useState("all"),
    [sort, setSort] = useState("featured"),
    [q, setQ] = useState("");
  useEffect(() => {
    api("/products").then((d) => setProducts(d.products || [])).catch((e) => { setError(e.message); setProducts([]); });
  }, []);
  const cats = useMemo(() => {
    const seen = new Map();
    (products || []).forEach((p) => p.category && !seen.has(p.category) && seen.set(p.category, p));
    return [...seen.entries()];
  }, [products]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = (products || []).filter((p) => (cat === "all" || p.category === cat) &&
      (!needle || [tc(p, "name"), tc(p, "shortDescription"), tc(p, "category"), p.name].some((v) => String(v || "").toLowerCase().includes(needle))));
    if (sort === "low") return [...list].sort((a, b) => a.priceMinor - b.priceMinor);
    if (sort === "high") return [...list].sort((a, b) => b.priceMinor - a.priceMinor);
    if (sort === "new") return [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return list;
  }, [products, cat, sort, q, tc]);
  const heroPics = useMemo(() => (products || []).filter((p) => p.images?.[0]).slice(0, 3), [products]);
  return (
    <div className="gsp-page">
      <section className="gsp-hero gsp-hero2">
        <div className="wrap gsp-hero2-inner">
          <div className="gsp-hero2-copy">
            <nav className="gsp-crumbs" aria-label={t("Breadcrumb")}>
              <a href="/" onClick={(e) => { e.preventDefault(); nav("/"); }}>{t("Home")}</a> / <span aria-current="page">{t("Products")}</span>
            </nav>
            <p className="gsp-kicker"><span aria-hidden="true" />{t("THE GARBH SANSKAR SHOP")}</p>
            <h1>{emphasis(t("Our *Products*"))}</h1>
            <p className="gsp-lead">{t("Gentle essentials that support the calm, the rituals and the rest of your Garbh Sanskar journey.")}</p>
            <ul className="gsp-trust">
              <li><span aria-hidden="true">✦</span>{t("Chosen by our care team")}</li>
              <li><span aria-hidden="true">✦</span>{t("Pay by UPI QR")}</li>
              <li><span aria-hidden="true">✦</span>{t("Help on WhatsApp")}</li>
            </ul>
            {user && user.role !== "admin" && (
              <a className="gsp-myorders" href="/my-orders" onClick={(e) => { e.preventDefault(); nav("/my-orders"); }}>{t("My orders")} →</a>
            )}
          </div>
          <div className={"gsp-hero2-art n" + heroPics.length} aria-hidden="true">
            {heroPics.length ? heroPics.map((p, i) => (
              <span key={p._id} className={"gsp-hero2-pic p" + i}><img src={productImage(p.images[0])} alt="" /></span>
            )) : (
              <svg className="gsp-lotus" viewBox="0 0 150 110" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M75 100C75 70 60 48 40 38c10 26 18 46 35 62zM75 100c0-30 15-52 35-62-10 26-18 46-35 62zM75 100C66 74 66 40 75 14c9 26 9 60 0 86zM20 100h110" /><circle cx="75" cy="8" r="2.5" fill="currentColor" /></svg>
            )}
          </div>
        </div>
      </section>
      <div className="wrap gsp-body">
        {products === null && <p className="gsp-status" role="status">{t("Loading products…")}</p>}
        {products && products.length > 0 && (
          <div className="gsp-toolbar">
            <label className="gsp-search">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search products")} aria-label={t("Search products")} />
            </label>
            <div className="gsp-chips" role="group" aria-label={t("Filter by category")}>
              <button type="button" aria-pressed={cat === "all"} className={cat === "all" ? "on" : ""} onClick={() => setCat("all")}>{t("All")}</button>
              {cats.map(([key, p]) => (
                <button type="button" key={key} aria-pressed={cat === key} className={cat === key ? "on" : ""} onClick={() => setCat(key)}>{tc(p, "category")}</button>
              ))}
            </div>
            <div className="gsp-sort">
              <span>{t(shown.length === 1 ? "{n} product" : "{n} products", { n: shown.length })}</span>
              <label>{t("Sort")}
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  {SORTS.map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
                </select>
              </label>
            </div>
          </div>
        )}
        {products && products.length === 0 && (
          <div className="gsp-empty">
            <Placeholder />
            <h2>{t("Products are coming soon")}</h2>
            <p>{t(error ? "We could not load products right now. Please try again a little later." : "We are preparing a small, thoughtful collection. Please check back soon.")}</p>
          </div>
        )}
        {products && products.length > 0 && shown.length === 0 && (
          <div className="gsp-empty gsp-noresult">
            <h2>{t("No products found")}</h2>
            <p>{t("Try another word or category.")}</p>
            <button type="button" className="gsp-btn gsp-btn-line" onClick={() => { setQ(""); setCat("all"); }}>{t("Show all products")}</button>
          </div>
        )}
        {shown.length > 0 && (
          <div className="gsp-grid">
            {shown.map((p) => <ProductCard key={p._id} p={p} nav={nav} onBuy={(x) => startBuy(x, user, nav)} />)}
          </div>
        )}
      </div>
      <HelpBand nav={nav} />
    </div>
  );
}

function HelpBand({ nav }) {
  const { t } = useI18n();
  return (
    <section className="gsp-help">
      <div className="wrap gsp-help-inner">
        <div>
          <h2>{t("Not sure what is right for you?")}</h2>
          <p>{t("Write to us and our team will guide you.")}</p>
        </div>
        <a className="gsp-btn gsp-btn-fill" href="/#contact" onClick={(e) => { e.preventDefault(); nav("/#contact"); }}>{t("Contact us")}</a>
      </div>
    </section>
  );
}

export function ProductDetail({ slug, nav, user }) {
  const { t, tc } = useI18n();
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [sel, setSel] = useState(0),
    [tab, setTab] = useState(0),
    [qty, setQty] = useState(1);
  useEffect(() => {
    setData(null); setError(""); setSel(0); setTab(0); setQty(1);
    api("/products/" + encodeURIComponent(slug)).then(setData).catch((e) => setError(e.message));
  }, [slug]);
  if (error)
    return (
      <div className="gsp-page wrap gsp-body">
        <div className="gsp-empty">
          <Placeholder />
          <h2>{t("This product is not available.")}</h2>
          <a className="gsp-btn gsp-btn-line" href="/products" onClick={(e) => { e.preventDefault(); nav("/products"); }}>{t("All products")}</a>
        </div>
      </div>
    );
  if (!data) return <div className="gsp-page wrap gsp-body"><p className="gsp-status" role="status">{t("Loading products…")}</p></div>;
  const p = data.product;
  const images = p.images || [];
  const highlights = tc(p, "highlights") || [];
  const tabs = [["description", "Description"], ["howToUse", "How to use"], ["details", "Details"]].filter(([f]) => p[f]);
  const current = tabs[Math.min(tab, tabs.length - 1)];
  return (
    <div className="gsp-page">
      <div className="wrap gsp-detail-wrap">
        <nav className="gsp-crumbs" aria-label={t("Breadcrumb")}>
          <a href="/" onClick={(e) => { e.preventDefault(); nav("/"); }}>{t("Home")}</a> /{" "}
          <a href="/products" onClick={(e) => { e.preventDefault(); nav("/products"); }}>{t("Products")}</a> /{" "}
          <span aria-current="page">{tc(p, "name")}</span>
        </nav>
        <div className="gsp-detail">
          <div className="gsp-gallery">
            <div className="gsp-main-img" key={sel}>
              {images[sel] ? <img src={productImage(images[sel])} alt={tc(p, "name")} width="900" height="900" /> : <Placeholder label={tc(p, "name")} />}
            </div>
            {images.length > 1 && (
              <div className="gsp-thumbs">
                {images.map((id, i) => (
                  <button type="button" key={id} className={i === sel ? "on" : ""} aria-pressed={i === sel} aria-label={t("Show photo {n}", { n: i + 1 })} onClick={() => setSel(i)}>
                    <img src={productImage(id)} alt="" loading="lazy" width="160" height="160" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="gsp-info">
            {p.category && <p className="gsp-cat">{tc(p, "category")}</p>}
            <h1>{tc(p, "name")}</h1>
            <p className="gsp-detail-price">{money(p.priceMinor, p.currency)}</p>
            {p.shortDescription && <p className="gsp-detail-lead">{tc(p, "shortDescription")}</p>}
            {highlights.length > 0 && (
              <ul className="gsp-highlights">
                {highlights.map((h, i) => (
                  <li key={i}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{h}</li>
                ))}
              </ul>
            )}
            {p.allowBuy && (
              <div className="gsp-buy-row">
                <div className="gsp-qty" role="group" aria-label={t("Quantity")}>
                  <button type="button" aria-label={t("Less")} onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                  <span aria-live="polite">{qty}</span>
                  <button type="button" aria-label={t("More")} onClick={() => setQty(Math.min(10, qty + 1))}>+</button>
                </div>
                <button type="button" className="gsp-btn gsp-btn-fill gsp-btn-big" onClick={() => startBuy(p, user, nav, qty)}>{t("Buy now")}</button>
              </div>
            )}
            <a className="gsp-btn gsp-btn-line gsp-btn-big" href="/#contact" onClick={(e) => { e.preventDefault(); nav("/#contact"); }}>{t("Ask a question about this product")}</a>
            {p.deliveryNote && <div className="gsp-pills"><span>{tc(p, "deliveryNote")}</span></div>}
            <ul className="gsp-assure">
              <li><b aria-hidden="true">₹</b><span><strong>{t("Pay by UPI QR")}</strong>{t("Scan and share your payment reference")}</span></li>
              <li><b aria-hidden="true">✓</b><span><strong>{t("Confirmed by our team")}</strong>{t("We check every order by hand")}</span></li>
              <li><b aria-hidden="true">✆</b><span><strong>{t("Help on WhatsApp")}</strong>{t("Ask us anything before you buy")}</span></li>
            </ul>
          </div>
        </div>
        {tabs.length > 0 && (
          <section className="gsp-tabs">
            <div role="tablist" aria-label={t("Product information")}>
              {tabs.map(([f, label], i) => (
                <button type="button" role="tab" key={f} aria-selected={current[0] === f} className={current[0] === f ? "on" : ""} onClick={() => setTab(i)}>{t(label)}</button>
              ))}
            </div>
            <div role="tabpanel" className="gsp-tab-text">{tc(p, current[0])}</div>
          </section>
        )}
      </div>
      {data.related?.length > 0 && (
        <section className="gsp-related">
          <div className="wrap">
            <div className="gsp-related-head">
              <h2>{t("You may also like")}</h2>
              <a href="/products" onClick={(e) => { e.preventDefault(); nav("/products"); }}>{t("All products")}</a>
            </div>
            <div className="gsp-grid">
              {data.related.map((x) => <ProductCard key={x._id} p={x} nav={nav} showBuy={false} />)}
            </div>
          </div>
        </section>
      )}
      {p.allowBuy && (
        <div className="gsp-sticky-buy">
          <a className="gsp-sticky-ask" href="/#contact" aria-label={t("Ask a question about this product")} onClick={(e) => { e.preventDefault(); nav("/#contact"); }}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
          </a>
          <button type="button" className="gsp-btn gsp-btn-fill" onClick={() => startBuy(p, user, nav, qty)}>{t("Buy now")} · {money(p.priceMinor * qty, p.currency)}</button>
        </div>
      )}
    </div>
  );
}

const ORDER_LABEL = {
  awaiting_payment: "Waiting for payment",
  payment_submitted: "Payment check",
  confirmed: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  rejected: "Not confirmed",
  cancelled: "Cancelled",
};
const ORDER_FLOW = ["payment_submitted", "confirmed", "shipped", "delivered"];

function OrderProgress({ status }) {
  const { t } = useI18n();
  if (!ORDER_FLOW.includes(status)) return <span className={"gsp-order-state " + status}>{t(ORDER_LABEL[status] || status)}</span>;
  const at = ORDER_FLOW.indexOf(status);
  return (
    <ol className="gsp-progress" aria-label={t("Order progress")}>
      {ORDER_FLOW.map((s, i) => (
        <li key={s} className={i < at ? "done" : i === at ? "now" : ""} aria-current={i === at ? "step" : undefined}>{t(ORDER_LABEL[s])}</li>
      ))}
    </ol>
  );
}

export function ProductCheckout({ slug, nav, token, user }) {
  const { t, tc } = useI18n();
  const qty0 = Math.min(10, Math.max(1, Number(new URLSearchParams(window.location.search).get("qty")) || 1));
  const [product, setProduct] = useState(null),
    [qty, setQty] = useState(qty0),
    [order, setOrder] = useState(null),
    [step, setStep] = useState("details"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [tx, setTx] = useState("");
  useEffect(() => {
    api("/products/" + encodeURIComponent(slug)).then((d) => setProduct(d.product)).catch((e) => setError(e.message));
  }, [slug]);
  if (!user || user.role === "admin")
    return (
      <div className="gsp-page wrap gsp-body"><div className="gsp-empty"><h2>{t("Please sign in with a mother's account to buy products.")}</h2>
        <button type="button" className="gsp-btn gsp-btn-fill" onClick={() => { try { sessionStorage.setItem("afterLogin", window.location.pathname + window.location.search); } catch {} nav("/login"); }}>{t("Sign In")}</button></div></div>
    );
  if (!product)
    return <div className="gsp-page wrap gsp-body">{error ? <div className="gsp-empty"><h2>{t(error)}</h2></div> : <p className="gsp-status" role="status">{t("Loading products…")}</p>}</div>;
  if (!product.allowBuy)
    return <div className="gsp-page wrap gsp-body"><div className="gsp-empty"><h2>{t("This product cannot be bought online right now.")}</h2><a className="gsp-btn gsp-btn-line" href="/#contact" onClick={(e) => { e.preventDefault(); nav("/#contact"); }}>{t("Contact us")}</a></div></div>;
  const total = (order?.amountMinor ?? product.priceMinor * qty);
  async function createOrder(e) {
    e.preventDefault();
    setBusy(true); setError("");
    const f = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const d = await api("/product-orders", token, { method: "POST", body: JSON.stringify({ ...f, productId: product._id, quantity: qty }) });
      setOrder(d.order); setStep("payment"); window.scrollTo(0, 0);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function submitPayment(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const d = await api(`/product-orders/${order._id}/payment`, token, { method: "PATCH", body: JSON.stringify({ transactionId: tx }) });
      setOrder(d.order); setStep("done"); window.scrollTo(0, 0);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  const steps = ["Delivery details", "Pay by UPI", "Confirmation"];
  const current = step === "details" ? 1 : step === "payment" ? 2 : 3;
  const stepper = (
    <ol className="ck-steps" aria-label={t("Checkout progress")}>
      {steps.map((label, i) => {
        const n = i + 1, state = n < current ? "done" : n === current ? "active" : "todo";
        return <li key={label} className={"ck-step " + state} aria-current={state === "active" ? "step" : undefined}><span aria-hidden="true">{state === "done" ? "✓" : n}</span>{t(label)}</li>;
      })}
    </ol>
  );
  const summary = (
    <aside className="ck-summary" aria-label={t("Your order")}>
      <p className="ck-summary-kicker">{t("YOUR ORDER")}</p>
      <div className="gsp-sum-item">
        <span className="gsp-sum-img">{product.images?.[0] ? <img src={productImage(product.images[0])} alt="" width="80" height="80" /> : <Placeholder />}</span>
        <div><h3>{tc(product, "name")}</h3><p className="ck-summary-meta">{t("Qty {n}", { n: order?.quantity ?? qty })} · {money(product.priceMinor, product.currency)}</p></div>
      </div>
      {product.deliveryNote && <p className="ck-summary-fine">{tc(product, "deliveryNote")}</p>}
      <div className="ck-summary-total"><span>{t("Total")}</span><strong>{money(total, product.currency)}</strong></div>
      <p className="ck-summary-next">{t("Next you’ll scan a UPI QR, then submit your transaction ID. Our team confirms the order after checking the payment.")}</p>
      <p className="ck-summary-help">{t("Need help?")} <a href="https://wa.me/917588801255" target="_blank" rel="noreferrer">WhatsApp +91 75888 01255</a></p>
    </aside>
  );
  if (step === "done")
    return (
      <section className="purchase-screen ck-screen wrap gsp-checkout">
        <div className="ck-top ck-top-center">{stepper}</div>
        <div className="gsp-done">
          <span className="gsp-done-icon" aria-hidden="true">✓</span>
          <h2>{t("Order received")}</h2>
          <p>{t("Our team will check your payment and confirm the order. You can follow it in My orders.")}</p>
          <p className="gsp-done-id">{t("Order ID")}: <strong>{order.orderId}</strong></p>
          <OrderProgress status={order.status} />
          <div className="gsp-done-actions">
            <a className="gsp-btn gsp-btn-fill" href="/my-orders" onClick={(e) => { e.preventDefault(); nav("/my-orders"); }}>{t("My orders")}</a>
            <a className="gsp-btn gsp-btn-line" href="/products" onClick={(e) => { e.preventDefault(); nav("/products"); }}>{t("Back to products")}</a>
          </div>
        </div>
      </section>
    );
  if (step === "payment")
    return (
      <section className="purchase-screen ck-screen wrap gsp-checkout">
        <div className="ck-top">
          <button className="purchase-back" onClick={() => setStep("details")}>← {t("Delivery details")}</button>
          {stepper}
        </div>
        <div className="ck-pay">
          <div className="ck-pay-info">
            <p className="home-kicker">{t("GARBH SANSKAR CENTRE")}</p>
            <h2>{t("Pay securely with UPI")}</h2>
            <p className="ck-pay-lead">{t("Scan the QR and pay {amount}.", { amount: money(order.amountMinor, order.currency) })}</p>
            <dl className="ck-order">
              <div><dt>{t("Product")}</dt><dd>{tc(product, "name")} × {order.quantity}</dd></div>
              <div><dt>{t("Order ID")}</dt><dd><strong>{order.orderId}</strong></dd></div>
              <div className="ck-order-total"><dt>{t("Total")}</dt><dd>{money(order.amountMinor, order.currency)}</dd></div>
            </dl>
            <ol className="ck-howto">
              <li><span>1</span>{t("Scan this QR with PhonePe, GPay or your UPI app.")}</li>
              <li><span>2</span>{t("Complete the payment and copy the UPI transaction ID.")}</li>
              <li><span>3</span>{t("Submit the transaction ID below for admin verification.")}</li>
            </ol>
          </div>
          <div className="ck-pay-qr">
            <div className="ck-qr-frame"><img src="/payment-qr.png" alt={t("Garbh Sanskar UPI payment QR code")} /></div>
            <small>{t("SCAN TO PAY WITH UPI")}</small>
            <form className="ck-tx-form" onSubmit={submitPayment}>
              <label htmlFor="product-upi-id">{t("UPI transaction ID")}</label>
              <input id="product-upi-id" value={tx} onChange={(e) => setTx(e.target.value)} placeholder={t("e.g. {example}", { example: "423456789012" })} minLength={4} maxLength={120} required />
              <button className="ck-gold-button" disabled={busy}>{t(busy ? "Submitting…" : "I’ve completed payment →")}</button>
            </form>
            {error && <p className="purchase-error" role="alert">{t(error)}</p>}
          </div>
        </div>
      </section>
    );
  return (
    <section className="purchase-screen ck-screen wrap gsp-checkout">
      <div className="ck-head">
        <div>
          <button className="purchase-back" onClick={() => nav(`/products/${product.slug}`)}>← {tc(product, "name")}</button>
          <h2>{t("Checkout")}</h2>
        </div>
        {stepper}
      </div>
      <div className="ck-grid">
        <form className="ck-form" onSubmit={createOrder}>
          <fieldset className="ck-fieldset">
            <legend>{t("Delivery details")}</legend>
            <div className="ck-row ck-row-3">
              <label>{t("Full Name")}<input name="fullName" required maxLength="100" autoComplete="name" defaultValue={user?.name || ""} /></label>
              <label>{t("Email Address")}<input name="email" type="email" required maxLength="254" autoComplete="email" defaultValue={user?.email || ""} /></label>
              <label>{t("Mobile Number")}<input name="mobile" type="tel" required maxLength="20" autoComplete="tel" defaultValue={user?.phone || ""} /></label>
            </div>
            <label>{t("Full Address")}<textarea name="address" required maxLength="500" rows="2" autoComplete="street-address" /></label>
            <div className="ck-row ck-row-3">
              <label>{t("City")}<input name="city" required maxLength="80" autoComplete="address-level2" /></label>
              <label>{t("State")}<input name="state" required maxLength="80" autoComplete="address-level1" /></label>
              <label>{t("PIN code")}<input name="pincode" required inputMode="numeric" pattern="[0-9]{6}" maxLength="6" autoComplete="postal-code" /></label>
            </div>
            <div className="gsp-qty-line">
              <span>{t("Quantity")}</span>
              <div className="gsp-qty" role="group" aria-label={t("Quantity")}>
                <button type="button" aria-label={t("Less")} onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                <span aria-live="polite">{qty}</span>
                <button type="button" aria-label={t("More")} onClick={() => setQty(Math.min(10, qty + 1))}>+</button>
              </div>
            </div>
          </fieldset>
          {error && <p className="purchase-error" role="alert">{t(error)}</p>}
          <div className="ck-form-foot">
            <div className="ck-consent">
              <label className="check"><input type="checkbox" required /><span>{t("@accept-prefix")} <a href="/terms" target="_blank" rel="noreferrer">{t("Terms & Conditions")}</a>{t("@accept-suffix-plural")}</span></label>
              <label className="check"><input type="checkbox" required /><span>{t("@accept-prefix")} <a href="/privacy" target="_blank" rel="noreferrer">{t("Privacy Policy")}</a>{t("@accept-suffix-single")}</span></label>
            </div>
            <button className="ck-button" disabled={busy}>{t(busy ? "Creating order…" : "Continue to payment →")}</button>
          </div>
        </form>
        {summary}
      </div>
    </section>
  );
}

export function MyOrders({ nav, token, user }) {
  const { t, tc, formatDate } = useI18n();
  const [orders, setOrders] = useState(null), [error, setError] = useState("");
  useEffect(() => {
    if (!token) return;
    api("/product-orders/mine", token).then((d) => setOrders(d.orders || [])).catch((e) => { setError(e.message); setOrders([]); });
  }, [token]);
  if (!user)
    return (
      <div className="gsp-page wrap gsp-body"><div className="gsp-empty"><h2>{t("Please sign in to see your orders.")}</h2>
        <button type="button" className="gsp-btn gsp-btn-fill" onClick={() => { try { sessionStorage.setItem("afterLogin", "/my-orders"); } catch {} nav("/login"); }}>{t("Sign In")}</button></div></div>
    );
  return (
    <div className="gsp-page wrap gsp-body gsp-orders">
      <nav className="gsp-crumbs" aria-label={t("Breadcrumb")}>
        <a href="/products" onClick={(e) => { e.preventDefault(); nav("/products"); }}>{t("Products")}</a> / <span aria-current="page">{t("My orders")}</span>
      </nav>
      <h1>{t("My orders")}</h1>
      {orders === null && <p className="gsp-status" role="status">{t("Loading your orders…")}</p>}
      {error && <p className="purchase-error" role="alert">{t(error)}</p>}
      {orders && orders.length === 0 && !error && (
        <div className="gsp-empty"><h2>{t("No orders yet.")}</h2><a className="gsp-btn gsp-btn-fill" href="/products" onClick={(e) => { e.preventDefault(); nav("/products"); }}>{t("Browse products")}</a></div>
      )}
      <ul className="gsp-order-list">
        {(orders || []).map((o) => (
          <li key={o._id} className="gsp-order">
            <span className="gsp-sum-img">{o.product?.images?.[0] ? <img src={productImage(o.product.images[0])} alt="" width="80" height="80" /> : <Placeholder />}</span>
            <div className="gsp-order-main">
              <h2>{o.product ? tc(o.product, "name") : o.productName} <small>× {o.quantity}</small></h2>
              <p>{money(o.amountMinor, o.currency)} · {t("Order ID")}: {o.orderId} · {formatDate(o.createdAt, { day: "numeric", month: "short", year: "numeric" })}</p>
              <OrderProgress status={o.status} />
              {o.decisionMessage && <p className="gsp-order-note">“{o.decisionMessage}”</p>}
              {o.status === "awaiting_payment" && o.product?.slug && (
                <a className="gsp-btn gsp-btn-line" href={`/products/${o.product.slug}/buy`} onClick={(e) => { e.preventDefault(); nav(`/products/${o.product.slug}/buy`); }}>{t("Finish payment")}</a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

