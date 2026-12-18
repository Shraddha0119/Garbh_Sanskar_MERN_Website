import React, { useEffect, useState } from "react";
import "./purchase.css";
import "./journey-reference.css";
import "./purchase-checkout.css";
import { useI18n, LANGUAGES } from "../i18n";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
async function api(path, token, options = {}) {
  const res = await fetch(API + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    }),
    data = await res.json();
  if (!res.ok) throw Error(data.error || "Please try again.");
  return data;
}
const money = (minor, currency = "INR") =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(
    minor / 100,
  );

export default function DemoPurchaseFlow({
  course,
  token,
  onClose,
  onDashboard = () => window.location.assign("/dashboard"),
}) {
  const { t, tc, lang, formatDate } = useI18n();
  const [step, setStep] = useState("details"),
    [me, setMe] = useState(null),
    [purchase, setPurchase] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [downloading, setDownloading] = useState(false),
    [failed, setFailed] = useState(false),
    [transactionId, setTransactionId] = useState("");
  useEffect(() => {
    Promise.all([
      api("/users/me", token),
      api(`/purchases/pending/${course._id}`, token).catch(() => ({
        purchase: null,
      })),
    ])
      .then(([userData, pendingData]) => {
        setMe(userData.user);
        if (pendingData.purchase) {
          setPurchase(pendingData.purchase);
          setFailed(pendingData.purchase.status === "failed");
          setStep("payment");
        }
      })
      .catch((e) => setError(e.message));
  }, [token, course._id]);
  async function proceed(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      const d = await api("/purchases", token, {
        method: "POST",
        body: JSON.stringify({
          courseId: course._id,
          fullName: f.get("fullName"),
          email: f.get("email"),
          mobile: f.get("mobile"),
          address: f.get("address"),
          language: f.get("language"),
          expectedDeliveryDate: f.get("expectedDeliveryDate"),
          lmpDate: f.get("lmpDate"),
          termsAccepted: f.get("termsAccepted") === "on",
          privacyAccepted: f.get("privacyAccepted") === "on",
        }),
      });
      setPurchase(d.purchase);
      setStep("payment");
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function submitQrPayment(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const d = await api(
        "/purchases/" + purchase._id + "/qr-payment",
        token,
        { method: "PATCH", body: JSON.stringify({ transactionId }) },
      );
      setPurchase(d.purchase);
      setStep("success");
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function downloadReceipt() {
    setDownloading(true);
    setError("");
    try {
      const { jsPDF } = await import("jspdf"),
        pdf = new jsPDF({ unit: "mm", format: "a4" }),
        paidDate = new Date(purchase.paidAt).toLocaleString("en-IN"),
        amount = new Intl.NumberFormat("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(purchase.amountMinor / 100);
      pdf.setTextColor(99, 59, 70);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(20);
      pdf.text("GARBH SANSKAR CENTRE", 20, 24);
      pdf.setFontSize(13);
      pdf.text("UPI PAYMENT RECEIPT", 20, 34);
      pdf.setDrawColor(197, 161, 107);
      pdf.line(20, 40, 190, 40);
      pdf.setTextColor(64, 51, 45);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      const rows = [
        ["Transaction ID", purchase.providerPaymentId],
        ["Order ID", purchase.providerOrderId],
        ["Course", course.title],
        ["Paid amount", `${purchase.currency} ${amount}`],
        ["Payment date", paidDate],
        ["Payment status", "Successful"],
        ["Course approval", "Pending Admin Approval"],
      ];
      let y = 53;
      rows.forEach(([label, value]) => {
        pdf.setFont("helvetica", "bold");
        pdf.text(label, 20, y);
        pdf.setFont("helvetica", "normal");
        const lines = pdf.splitTextToSize(String(value || "-"), 105);
        pdf.text(lines, 70, y);
        y += Math.max(11, lines.length * 5 + 5);
      });
      pdf.setFillColor(250, 245, 237);
      pdf.roundedRect(20, y + 3, 170, 30, 2, 2, "F");
      pdf.setFontSize(9);
      pdf.setTextColor(99, 59, 70);
      pdf.text(
        pdf.splitTextToSize(
          "Payment recorded via UPI QR. Course access begins after admin approval.",
          156,
        ),
        27,
        y + 13,
      );
      pdf.setTextColor(120, 105, 95);
      pdf.text("Generated from the Garbh Sanskar platform", 20, 282);
      pdf.save(`Garbh-Sanskar-Receipt-${purchase.providerOrderId}.pdf`);
    } catch (e) {
      setError("Receipt could not be generated. Please try again.");
    } finally {
      setDownloading(false);
    }
  }
  if (step === "success")
    return (
      <section className="purchase-screen ck-screen wrap">
        <div className="ck-top ck-top-center">
          <CheckoutSteps current={3} />
        </div>
        <div className="payment-success">
          <div className="success-celebration">
            <span className="success-icon">✓</span>
            <p className="home-kicker">{t("PAYMENT DETAILS SUBMITTED")}</p>
            <span className="ck-wait-pill" role="status">{t("Waiting for admin approval")}</span>
            <h2>{t("Thank you — we’re reviewing your payment")}</h2>
            <p>{t("Your UPI transaction ID has been submitted. Our care team will verify the payment before approving your course access.")}</p>
            <div className="approval-pending-message" role="status">
              <strong>{t("Verification and approval pending")}</strong>
              <span>{t("We’ll notify you when your activities are unlocked. You can safely return to your dashboard while you wait.")}</span>
            </div>
          </div>
          <div className="success-next-steps">
            <div className="done"><span>1</span><strong>{t("Registration")}</strong><small>{t("Details saved")}</small></div>
            <div className="done"><span>2</span><strong>{t("Payment details")}</strong><small>{t("Submitted for verification")}</small></div>
            <div><span>3</span><strong>{t("Admin approval")}</strong><small>{t("Access unlocks after review")}</small></div>
            <div><span>4</span><strong>{t("Journey begins")}</strong><small>{t("Daily activities unlock")}</small></div>
          </div>
          <dl>
            <div>
              <dt>{t("Transaction ID")}</dt>
              <dd>{purchase.providerPaymentId}</dd>
            </div>
            <div>
              <dt>{t("Order ID")}</dt>
              <dd>{purchase.providerOrderId}</dd>
            </div>
            <div>
              <dt>{t("Course")}</dt>
              <dd>{tc(course, "title")}</dd>
            </div>
            <div>
              <dt>{t("Amount submitted")}</dt>
              <dd>{money(purchase.amountMinor, purchase.currency)}</dd>
            </div>
            <div>
              <dt>{t("Submission date")}</dt>
              <dd>{formatDate(purchase.paidAt, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</dd>
            </div>
            <div>
              <dt>{t("Payment Status")}</dt>
              <dd>{t("Awaiting verification")}</dd>
            </div>
            <div>
              <dt>{t("Course Approval")}</dt>
              <dd>{t("Waiting for Admin Approval")}</dd>
            </div>
          </dl>
          {error && <p className="purchase-error" role="alert">{t(error)}</p>}
          <div className="receipt-actions">
            <button className="home-button" onClick={onDashboard}>
              {t("Go to My Dashboard")} →
            </button>
          </div>
          <p className="success-help">{t("Need help? WhatsApp our care team at")} <a href="https://wa.me/917588801255" target="_blank" rel="noreferrer">+91 75888 01255</a>.</p>
        </div>
      </section>
    );
  if (step === "payment")
    return (
      <section className="purchase-screen ck-screen wrap">
        <div className="ck-top">
          <button className="purchase-back" onClick={() => setStep("details")}>
            ← {t("Purchase details")}
          </button>
          <CheckoutSteps current={2} />
        </div>
        <div className="ck-pay">
          <div className="ck-pay-info">
            <p className="home-kicker">{t("GARBH SANSKAR CENTRE")}</p>
            <h2>{t("Pay securely with UPI")}</h2>
            <p className="ck-pay-lead">
              {t("Scan the QR and pay {amount}.", { amount: money(purchase.amountMinor, purchase.currency) })}
            </p>
            <dl className="ck-order">
              <div><dt>{t("Course")}</dt><dd>{tc(course, "title")}</dd></div>
              <div><dt>{t("Duration")}</dt><dd>{t("9 Months")}</dd></div>
              <div><dt>{t("Order ID")}</dt><dd><strong>{purchase.providerOrderId}</strong></dd></div>
              <div className="ck-order-total">
                <dt>{t("Total")}</dt>
                <dd>{money(purchase.amountMinor, purchase.currency)}</dd>
              </div>
            </dl>
            <ol className="ck-howto">
              <li><span>1</span>{t("Scan this QR with PhonePe, GPay or your UPI app.")}</li>
              <li><span>2</span>{t("Complete the payment and copy the UPI transaction ID.")}</li>
              <li><span>3</span>{t("Submit the transaction ID below for admin verification.")}</li>
            </ol>
          </div>
          <div className="ck-pay-qr">
            <div className="ck-qr-frame">
              <img
                src="/payment-qr.png"
                alt={t("Garbh Sanskar UPI payment QR code")}
              />
            </div>
            <small>{t("SCAN TO PAY WITH UPI")}</small>
            <span
              className={"ck-state " + (failed ? "failed" : "pending")}
            >
              {t(failed ? "Previous payment was not submitted" : "Waiting for payment confirmation")}
            </span>
            {failed && <p className="ck-failed-note">{t("Please complete your UPI payment and submit the transaction ID below.")}</p>}
            <form className="ck-tx-form" onSubmit={submitQrPayment}>
              <label htmlFor="upi-transaction-id">{t("UPI transaction ID")}</label>
              <input
                id="upi-transaction-id"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                placeholder={t("e.g. {example}", { example: "423456789012" })}
                minLength={4}
                maxLength={120}
                required
              />
              <button className="ck-gold-button" disabled={busy}>
                {t(busy ? "Submitting…" : "I’ve completed payment →")}
              </button>
            </form>
            {error && (
              <p className="purchase-error" role="alert">
                {t(error)}
              </p>
            )}
          </div>
        </div>
      </section>
    );
  return (
    <section className="purchase-screen ck-screen wrap">
      <div className="ck-head">
        <div>
          <button className="purchase-back" onClick={onClose}>
            ← {t("Courses")}
          </button>
          <h2>{t("Begin your nine-month journey")}</h2>
        </div>
        <CheckoutSteps current={1} />
      </div>
      <div className="ck-grid">
        <form className="ck-form" onSubmit={proceed}>
          <fieldset className="ck-fieldset">
            <legend>{t("About you")}</legend>
            <div className="ck-row ck-row-3">
              <label>
                {t("Full Name")}
                <input
                  name="fullName"
                  required
                  maxLength="100"
                  autoComplete="name"
                  defaultValue={me?.name || ""}
                />
              </label>
              <label>
                {t("Email Address")}
                <input
                  name="email"
                  type="email"
                  required
                  maxLength="254"
                  autoComplete="email"
                  defaultValue={me?.email || ""}
                />
              </label>
              <label>
                {t("Mobile Number")}
                <input
                  name="mobile"
                  type="tel"
                  required
                  maxLength="20"
                  autoComplete="tel"
                  defaultValue={me?.phone || ""}
                />
              </label>
            </div>
            <div className="ck-row ck-row-3">
              <label>
                {t("Preferred Language")}
                <select name="language" key={lang} defaultValue={lang}>
                  {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.native}</option>)}
                </select>
              </label>
              <label className="ck-span-2">
                {t("Full Address")}
                <textarea name="address" required maxLength="500" rows="1" autoComplete="street-address" />
              </label>
            </div>
          </fieldset>
          <fieldset className="ck-fieldset ck-dates">
            <legend>
              {t("Pregnancy dates")} <small>{t("optional · helps us place you on the right week")}</small>
            </legend>
            <div className="ck-row">
              <label>
                {t("Expected Delivery Date")}
                <input name="expectedDeliveryDate" type="date" />
              </label>
              <label>
                {t("Pregnancy Start Date / LMP")}
                <input name="lmpDate" type="date" />
              </label>
            </div>
          </fieldset>
          {error && (
            <p className="purchase-error" role="alert">
              {t(error)}
            </p>
          )}
          <div className="ck-form-foot">
            <div className="ck-consent">
              <label className="check">
                <input type="checkbox" name="termsAccepted" required />
                <span>{t("@accept-prefix")} <a href="/terms" target="_blank" rel="noreferrer">{t("Terms & Conditions")}</a>{t("@accept-suffix-plural")}</span>
              </label>
              <label className="check">
                <input type="checkbox" name="privacyAccepted" required />
                <span>{t("@accept-prefix")} <a href="/privacy" target="_blank" rel="noreferrer">{t("Privacy Policy")}</a>{t("@accept-suffix-single")}</span>
              </label>
            </div>
            <button className="ck-button" disabled={busy}>
              {t(busy ? "Creating order…" : "Continue to secure payment →")}
            </button>
          </div>
        </form>
        <aside className="ck-summary" aria-label={t("Your order")}>
          <p className="ck-summary-kicker">{t("YOUR ORDER")}</p>
          <h3>{tc(course, "title")}</h3>
          <p className="ck-summary-meta">{t("9 Months · 36 weekly sessions · 252 daily activity slots")}</p>
          <div className="ck-summary-total">
            <span>{t("Total")}</span>
            <strong>{money(course.priceMinor, course.currency)}</strong>
          </div>
          <p className="ck-summary-fine">{t("The price is fixed securely from the published course record.")}</p>
          <p className="ck-summary-next">{t("Next you’ll scan a UPI QR, then submit your transaction ID. Access begins after verification and admin approval.")}</p>
          <p className="ck-summary-help">
            {t("Need help?")} <a href="https://wa.me/917588801255" target="_blank" rel="noreferrer">WhatsApp +91 75888 01255</a>
          </p>
        </aside>
      </div>
    </section>
  );
}

function CheckoutSteps({ current }) {
  const { t } = useI18n();
  const steps = ["Your details", "UPI payment", "Admin approval"];
  return (
    <ol className="ck-steps" aria-label={t("Checkout progress")}>
      {steps.map((label, i) => {
        const n = i + 1,
          state = n < current ? "done" : n === current ? "active" : "todo";
        return (
          <li
            key={label}
            className={"ck-step " + state}
            aria-current={state === "active" ? "step" : undefined}
          >
            <span aria-hidden="true">{state === "done" ? "✓" : n}</span>
            {t(label)}
          </li>
        );
      })}
    </ol>
  );
}
