"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { APP_URL } from "@/lib/config";
import { rupees, type Offer } from "@/lib/masterclass";
import { track } from "@/lib/pixel";
import { savedUtm } from "@/lib/utm";

/* A program (lib/masterclass) bought right here, in one tap, as AIDMT is on
   /aidmt/ (components/AidmtBuy): every Enrol on a program page is a link to
   the course in the app marked data-mc-buy (its mode, or empty), and this
   opens the dialog instead. The program's plans as the app sells them
   (lib/masterclass getProgramOffers), a mobile number, then Razorpay.
   Signed in to the app as a student, there is no number to type: the order
   goes on that account. The order belongs to that number (app lib/guest-checkout and
   api/public/course-checkout), so after paying the buyer signs in with it
   and the course is there. Checkout works the prices out again either way.

   The Pixel: ViewContent when the dialog opens, InitiateCheckout on Pay,
   Purchase once paid, with the Razorpay order id the app sends Meta too. */

const CHECKOUT = `${APP_URL}/api/public/course-checkout`;
const VERIFY = `${APP_URL}/api/public/course-checkout/verify`;
const RZP_SRC = "https://checkout.razorpay.com/v1/checkout.js";

type Rzp = { open: () => void; on: (e: string, f: (r: { error?: { description?: string } }) => void) => void };
declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => Rzp } }

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = RZP_SRC;
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

type Step = { k: "pick" } | { k: "paying" } | { k: "done"; next: string; phone: string; mine: boolean };

/* Signed in to a student account on the app (api/public/session): the order
   goes on that account, so the dialog asks for no number. */
const SESSION_URL = `${APP_URL}/api/public/session`;

/* course: the app's course slug. name: the program, as the buyer reads it.
   includes: one line on what every mode has. */
/* The session check, once per page: the dialog waits on it before asking
   for a number, so a signed-in student never sees the box. */
let session: Promise<boolean> | null = null;
function signedInStudent(): Promise<boolean> {
  session ??= fetch(SESSION_URL, { credentials: "include" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => !!d?.signedIn && !!d?.student)
    .catch(() => false);
  return session;
}

export function MasterclassBuy({ course, name, includes, offers, enrolUrl }: { course: string; name: string; includes: string; offers: Offer[]; enrolUrl: string }) {
  const CONTENT = useMemo(() => ({ content_type: "product", content_ids: [course], content_name: name }), [course, name]);
  const ref = useRef<HTMLDialogElement>(null);
  const telRef = useRef<HTMLInputElement>(null);
  const sellable = useMemo(() => offers.filter((o) => o.price), [offers]);
  const [picked, setPicked] = useState<string | null>(sellable[0]?.id ?? null);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState<Step>({ k: "pick" });
  const mode = sellable.find((o) => o.id === picked) ?? null;
  const price = mode?.price ?? null;
  const digits = phone.replace(/\D/g, "").slice(-10);
  /* null until the app answers. */
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    void signedInStudent().then((v) => { if (live) setSignedIn(v); });
    return () => { live = false; };
  }, []);

  /* Every Enrol on the page opens this, its own program picked. */
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest<HTMLElement>("[data-mc-buy]");
      // A browser with no <dialog> (Safari before iOS 15.4) follows the link to the course in the app instead.
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || typeof ref.current?.showModal !== "function") return;
      e.preventDefault();
      const want = a.dataset.mcBuy || "";
      if (want && sellable.some((o) => o.id === want)) setPicked(want);
      setError("");
      setStep({ k: "pick" });
      ref.current?.showModal();
      // The question, not the close button, takes focus.
      ref.current?.querySelector<HTMLElement>("h2")?.focus();
      track("ViewContent", CONTENT);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [sellable, CONTENT]);

  /* After paying, on to the app: sign in with the same number, then the course. */
  useEffect(() => {
    if (step.k !== "done") return;
    const t = window.setTimeout(() => { location.href = step.next; }, 6000);
    return () => window.clearTimeout(t);
  }, [step]);

  async function pay() {
    setError("");
    if (!mode || !price) return setError("Pick a plan.");
    // Tapped before the app answered: wait for it, so a signed-in student is not asked for a number.
    const mine = signedIn ?? (await signedInStudent());
    if (signedIn === null) setSignedIn(mine);
    if (!mine && !/^[6-9]\d{9}$/.test(digits)) {
      // On a short phone the field can sit under the Pay bar: bring it up.
      telRef.current?.scrollIntoView({ block: "center" });
      telRef.current?.focus({ preventScroll: true });
      return setError("Enter your 10-digit mobile number.");
    }
    setStep({ k: "paying" });
    track("InitiateCheckout", { ...CONTENT, currency: "INR", value: price.price, num_items: 1 });
    try {
      const [ready, res] = await Promise.all([
        loadRazorpay(),
        fetch(CHECKOUT, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...(mine ? {} : { phone: digits }), course, plan: mode.plan, utm: savedUtm() }) }),
      ]);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setStep({ k: "pick" });
        // Signed out since the dialog loaded: ask for the number after all.
        if (mine && /mobile number/i.test(json?.error || "")) setSignedIn(false);
        return setError(json?.error || "Could not start the payment. Please try again.");
      }
      if (!ready || !window.Razorpay) {
        setStep({ k: "pick" });
        return setError("The payment window did not load. Check your connection and try again.");
      }
      const { orderId, amount, currency, keyId } = json.data as { orderId: string; amount: number; currency: string; keyId: string };
      // The dialog steps aside: Razorpay draws its own window on the page.
      ref.current?.close();
      const rzp = new window.Razorpay({
        key: keyId, order_id: orderId, amount, currency,
        name: "Divergent Classes",
        description: `${name} · ${mode.short}`,
        ...(mine ? {} : { prefill: { contact: `+91${digits}` } }),
        theme: { color: "#209bd2" },
        modal: { ondismiss: () => { setStep({ k: "pick" }); ref.current?.showModal(); } },
        handler: async (r: Record<string, string>) => {
          ref.current?.showModal();
          const v = await fetch(VERIFY, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r) }).then((x) => x.json()).catch(() => null);
          track("Purchase", { ...CONTENT, currency: "INR", value: amount / 100, num_items: 1 }, orderId);
          // Paid either way: the gateway also tells the app. Only the next step differs.
          setStep({ k: "done", next: v?.data?.next || enrolUrl, phone: digits, mine });
        },
      });
      rzp.on("payment.failed", (r) => setError(r.error?.description ? `Payment failed: ${r.error.description}. No money was taken; try again.` : "Payment failed. No money was taken; try again."));
      rzp.open();
    } catch {
      setStep({ k: "pick" });
      setError("Could not start the payment. Check your connection and try again.");
    }
  }

  const close = () => ref.current?.close();
  return (
    <dialog className="buy-dlg" ref={ref} aria-labelledby="mc-buy-h" onClick={(e) => { if (e.target === ref.current && step.k !== "paying") close(); }}>
      {step.k === "done" ? (
        <div className="buy-in buy-done" role="status">
          <h2 id="mc-buy-h">You’re in.</h2>
          {step.mine ? (
            <p>The {name} is on your account. Open your classes and register for your 3 AIDMT mocks. Taking you there now.</p>
          ) : (
            <p>The {name} is on <b>+91 {step.phone.slice(0, 5)} {step.phone.slice(5)}</b>. Sign in with this number to see your classes and register for your 3 AIDMT mocks. Taking you there now.</p>
          )}
          <a className="btn" href={step.next}>Go to my classes <svg className="arr" width="16" height="16" aria-hidden="true"><use href="#arrow" /></svg></a>
        </div>
      ) : (
        <form className="buy-in mcb-in" onSubmit={(e) => { e.preventDefault(); void pay(); }}>
          <div className="buy-top">
            <h2 id="mc-buy-h" tabIndex={-1}>Join the {name}</h2>
            <button type="button" className="buy-x" aria-label="Close" onClick={close}><span aria-hidden="true">×</span></button>
          </div>
          <fieldset className="mcb-modes">
            <legend className="buy-k">Choose your plan</legend>
            {sellable.map((m) => {
              const p = m.price!;
              return (
                <label key={m.id} className={"buy-row buy-pick mcb-mode" + (picked === m.id ? " on" : "")}>
                  <input type="radio" name="mc-mode" checked={picked === m.id} onChange={() => setPicked(m.id)} />
                  <span className="buy-name"><b>{m.name}</b><span>{m.line}</span></span>
                  <span className="mcb-price">
                    <b>{rupees(p.price)}</b>
                    {p.listPrice > p.price ? <s>{rupees(p.listPrice)}</s> : null}
                  </span>
                </label>
              );
            })}
          </fieldset>
          <p className="mcb-incl">{includes}</p>

          {signedIn === null ? null : signedIn ? <p className="mcb-hint mcb-acct">You’re signed in. The course goes on your account.</p> : <div className="book-f buy-phone">
            <label htmlFor="mc-buy-tel">Mobile number</label>
            <div className="book-tel">
              <span aria-hidden="true">+91</span>
              <input ref={telRef} id="mc-buy-tel" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" maxLength={16} value={phone} onChange={(e) => { setPhone(e.target.value); setError(""); }} />
            </div>
            <small className="mcb-hint">No sign-up. The course goes on this number; sign in with it after paying.</small>
          </div>}

          {error ? <p className="buy-err" role="alert">{error}</p> : null}
          <div className="buy-foot">
            <p className="buy-total">
              <b>{price ? rupees(price.price) : "₹0"}</b>
              {price && price.listPrice > price.price ? <s>{rupees(price.listPrice)}</s> : null}
              <span>{price?.offer ? `${price.offer} applied` : mode ? mode.name : "Pick a plan"}</span>
            </p>
            <button type="submit" className="btn" disabled={!mode || step.k === "paying"}>
              {step.k === "paying" ? "Opening payment…" : price ? `Pay ${rupees(price.price)}` : "Pay"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
