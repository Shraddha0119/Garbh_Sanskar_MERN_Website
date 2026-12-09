import React, { useEffect, useMemo, useState } from "react";
import "./purchase.css";
import "./journey-reference.css";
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

function DummyQr({ order }) {
  const cells = useMemo(
    () =>
      Array.from({ length: 225 }, (_, i) => {
        const c = order.charCodeAt(i % order.length);
        return (i * 17 + c * 7 + (i % 11)) % 5 < 2;
      }),
    [order],
  );
  return (
    <div
      className="demo-qr"
      role="img"
      aria-label="Dummy demonstration QR code"
    >
      {cells.map((on, i) => (
        <i key={i} className={on ? "on" : ""} />
      ))}
    </div>
  );
}

export default function DemoPurchaseFlow({
  course,
  token,
  onClose,
  onDashboard = () => window.location.assign("/dashboard"),
}) {
  const [step, setStep] = useState("details"),
    [me, setMe] = useState(null),
    [purchase, setPurchase] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [downloading, setDownloading] = useState(false),
    [failed, setFailed] = useState(false);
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
  async function simulate(result) {
    setBusy(true);
    setError("");
    try {
      const d = await api(
        "/purchases/" + purchase._id + "/demo-payment",
        token,
        { method: "PATCH", body: JSON.stringify({ result }) },
      );
      setPurchase(d.purchase);
      if (result === "success") {
        setStep("success");
        window.scrollTo(0, 0);
      } else setFailed(true);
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
      pdf.text("DEMO PAYMENT RECEIPT", 20, 34);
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
          "DEMONSTRATION ONLY: No real money was transferred. This receipt is not a tax invoice. Course access begins only after admin approval.",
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
      <section className="purchase-screen wrap">
        <div className="payment-success">
          <div className="success-celebration">
            <span className="success-icon">✓</span>
            <p className="home-kicker">PAYMENT RECEIVED</p>
            <h2>Welcome to your Garbh Sanskar journey</h2>
            <p>Your registration and payment are complete. We have safely saved your place in the nine-month program.</p>
          </div>
          <div className="success-next-steps">
            <div className="done"><span>1</span><strong>Registration</strong><small>Details saved</small></div>
            <div className="done"><span>2</span><strong>Payment</strong><small>Successfully received</small></div>
            <div><span>3</span><strong>Centre approval</strong><small>Usually reviewed shortly</small></div>
            <div><span>4</span><strong>Journey begins</strong><small>Daily activities unlock</small></div>
          </div>
          <dl>
            <div>
              <dt>Transaction ID</dt>
              <dd>{purchase.providerPaymentId}</dd>
            </div>
            <div>
              <dt>Order ID</dt>
              <dd>{purchase.providerOrderId}</dd>
            </div>
            <div>
              <dt>Course</dt>
              <dd>{course.title}</dd>
            </div>
            <div>
              <dt>Paid Amount</dt>
              <dd>{money(purchase.amountMinor, purchase.currency)}</dd>
            </div>
            <div>
              <dt>Payment Date</dt>
              <dd>{new Date(purchase.paidAt).toLocaleString()}</dd>
            </div>
            <div>
              <dt>Payment Status</dt>
              <dd>Successful</dd>
            </div>
            <div>
              <dt>Course Approval</dt>
              <dd>Pending Admin Approval</dd>
            </div>
          </dl>
          {error && <p className="purchase-error" role="alert">{error}</p>}
          <div className="receipt-actions">
            <button
              className="outline"
              disabled={downloading}
              onClick={downloadReceipt}
            >
              {downloading ? "Preparing receipt…" : "Download Receipt ↓"}
            </button>
            <button className="home-button" onClick={onDashboard}>
              Go to My Dashboard →
            </button>
          </div>
          <p className="success-help">Need help? WhatsApp our care team at <a href="https://wa.me/917588801255" target="_blank" rel="noreferrer">+91 75888 01255</a>.</p>
        </div>
      </section>
    );
  if (step === "payment")
    return (
      <section className="purchase-screen wrap">
        <button className="purchase-back" onClick={() => setStep("details")}>
          ← Purchase details
        </button>
        <div className="payment-card">
          <div>
            <p className="home-kicker">GARBH SANSKAR CENTRE</p>
            <h2>Demo QR Payment</h2>
            <p className="demo-warning">
              DEMO PAYMENT – NO REAL MONEY TRANSFERRED.
            </p>
            <h3>{course.title}</h3>
            <p>Course duration: 9 Months</p>
            <p>
              Order ID: <strong>{purchase.providerOrderId}</strong>
            </p>
            <p className="payment-total">
              Total: {money(purchase.amountMinor, purchase.currency)}
            </p>
            <ol>
              <li>View or scan this demonstration QR.</li>
              <li>No UPI PIN, OTP or banking details are required.</li>
              <li>
                Use one of the simulation buttons to choose the demo result.
              </li>
            </ol>
          </div>
          <div className="qr-area">
            <DummyQr order={purchase.providerOrderId} />
            <small>DUMMY QR · DEMONSTRATION ONLY</small>
            <span
              className={"payment-state " + (failed ? "failed" : "pending")}
            >
              {failed ? "Demo payment failed" : "Waiting for demo confirmation"}
            </span>
            {failed && <p>You can retry the demonstration payment.</p>}
            <button
              className="home-button"
              disabled={busy}
              onClick={() => simulate("success")}
            >
              {busy
                ? "Processing…"
                : failed
                  ? "Retry: Simulate Successful Payment"
                  : "Simulate Successful Payment"}
            </button>
            <button
              className="admin-outline"
              disabled={busy}
              onClick={() => simulate("failed")}
            >
              Simulate Failed Payment
            </button>
            {error && (
              <p className="purchase-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
      </section>
    );
  return (
    <section className="purchase-screen wrap">
      <button className="purchase-back" onClick={onClose}>
        ← Courses
      </button>
      <div className="purchase-heading">
        <p className="home-kicker">✦ COURSE PURCHASE DETAILS</p>
        <h2>Begin your nine-month journey</h2>
        <p>
          {course.title} · 9 Months · 36 weekly sessions · 252 daily activity
          slots
        </p>
      </div>
      <form className="purchase-form panel" onSubmit={proceed}>
        <div className="purchase-summary">
          <h3>{course.title}</h3>
          <strong>{money(course.priceMinor, course.currency)}</strong>
          <p>The price is fixed securely from the published course record.</p>
        </div>
        <div className="form-row">
          <label>
            Full Name
            <input
              name="fullName"
              required
              maxLength="100"
              defaultValue={me?.name || ""}
            />
          </label>
          <label>
            Email Address
            <input
              name="email"
              type="email"
              required
              maxLength="254"
              defaultValue={me?.email || ""}
            />
          </label>
        </div>
        <div className="form-row">
          <label>
            Mobile Number
            <input
              name="mobile"
              required
              maxLength="20"
              defaultValue={me?.phone || ""}
            />
          </label>
          <label>
            Preferred Language
            <select name="language" defaultValue={me?.language || "en"}>
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="mr">Marathi</option>
            </select>
          </label>
        </div>
        <label>
          Full Address
          <textarea name="address" required maxLength="500" rows="3" />
        </label>
        <div className="form-row">
          <label>
            Expected Delivery Date <small>(optional)</small>
            <input name="expectedDeliveryDate" type="date" />
          </label>
          <label>
            Pregnancy Start Date / LMP <small>(optional)</small>
            <input name="lmpDate" type="date" />
          </label>
        </div>
        <label className="check">
          <input type="checkbox" name="termsAccepted" required />
          <span>I accept the Terms &amp; Conditions.</span>
        </label>
        <label className="check">
          <input type="checkbox" name="privacyAccepted" required />
          <span>I accept the Privacy Policy.</span>
        </label>
        {error && (
          <p className="purchase-error" role="alert">
            {error}
          </p>
        )}
        <button className="home-button" disabled={busy}>
          {busy ? "Creating demo order…" : "Proceed to Payment →"}
        </button>
      </form>
    </section>
  );
}
