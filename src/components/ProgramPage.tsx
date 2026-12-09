import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { pageMeta } from "@/lib/meta";
import { CONTACT, ist, PLANS_HREF } from "@/lib/config";
import { askToJoin, freeClassUrl, getProgramOffers, programAppUrl, rupees, shortDate, whatsappHref, type ModeKey, type Offer, type Program } from "@/lib/masterclass";
import { samplesFor } from "@/lib/masterclass-sample";
import { getAidmt } from "@/lib/aidmt";
import { getMentorData, toneOf } from "@/lib/mentors";
import { STORIES } from "@/lib/testimonials";
import { MentorCards } from "@/components/MentorCards";
import { VideoStories } from "@/components/VideoStories";
import { AidmtChallenge, AidmtFaqMore } from "@/components/AidmtPromo";
import { FeatureCard, SampleProvider } from "@/components/AidmtScorecard";
import { MasterclassLive } from "@/components/MasterclassLive";
import { MasterclassQuiz } from "@/components/MasterclassQuiz";
import { MasterclassReview } from "@/components/MasterclassReview";
import { MasterclassBuy } from "@/components/MasterclassBuy";
import { ExamCountdown, MasterclassBar, MockSwitch } from "@/components/MasterclassPromo";
import { InterestForm } from "@/components/InterestForm";

/* A final-stretch program's page (lib/masterclass), built like /aidmt/: the
   page shows the program instead of describing it. After the hero (the
   program's days as a sheet of squares, and the time left to the exam), a
   working copy of the app's live-class screen plays a sample class
   (MasterclassLive); the readiness check finds the visitor's gaps
   (MasterclassQuiz); the topics sit on real sheets from our batches; a
   sheet gets a mentor's review (MasterclassReview); the days are mapped; a
   made-up student's AIDMT scorecard climbs over the three mocks
   (AidmtScorecard cards); and one AIDMT question runs against a 60 second
   clock. Then results, the two modes, an interest form, FAQs and the close.

   The plans are the app's: every published paid plan of the course, named,
   ordered and priced as in the app (getProgramOffers). Every Enrol opens
   the buy dialog (MasterclassBuy): one tap, a mobile number (none when
   signed in to the app), Razorpay. Until the course's plans are published
   in the app, Enrol opens WhatsApp instead. */

const FAQS_SHOWN = 5;
/* Mock cards for the sample student, in this order. */
const MOCK_CARDS = ["rank", "progress", "skills", "parts"] as const;

const Arrow = () => <svg className="arr" width="16" height="16" aria-hidden="true"><use href="#arrow" /></svg>;
const Tick = () => <span className="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#tick" /></svg></span>;

export function programMeta(program: Program): Metadata {
  const meta = pageMeta({ title: program.meta.title, description: program.meta.description, path: program.path });
  return program.meta.noindex ? { ...meta, robots: { index: false, follow: true } } : meta;
}

const list = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : items[0] ?? "");

/* "NID AIR 52 and UCEED AIR 2, 4 and 8": the page's own exam first. */
function proofLine(toppers: { exam: string; rank: string }[], first: string): string {
  const byExam = (exam: string) => toppers.filter((t) => t.exam === exam).map((t) => t.rank.replace(/^AIR\s*/i, "")).slice(0, 3);
  const exams = [first, ...["UCEED", "NID"].filter((e) => e !== first)];
  return exams.map((e) => (byExam(e).length ? `${e} AIR ${list(byExam(e))}` : "")).filter(Boolean).join(" and ");
}

/* Small drawings for the topics with no student sheet. */
function TopicArt({ kind }: { kind: string }) {
  if (kind === "colour") {
    return (
      <svg className="tb-art" viewBox="0 0 200 140" aria-hidden="true">
        {["#FFC500", "#F59E0B", "#E5484D", "#A855F7", "#209BD2", "#16A34A"].map((c, i) => {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2, b = ((i + 1) / 6) * Math.PI * 2 - Math.PI / 2;
          return <path key={c} d={`M100,70 L${100 + Math.cos(a) * 52},${70 + Math.sin(a) * 52} A52,52 0 0,1 ${100 + Math.cos(b) * 52},${70 + Math.sin(b) * 52} Z`} fill={c} />;
        })}
        <circle cx="100" cy="70" r="20" className="tb-hole" />
      </svg>
    );
  }
  if (kind === "solve") {
    return (
      <svg className="tb-art" viewBox="0 0 200 140" aria-hidden="true">
        <path className="tb-path" d="M28,112 C60,112 52,40 92,40 S128,100 160,64 S176,30 176,30" />
        <circle cx="28" cy="112" r="8" className="tb-a" />
        <path d="M168 22h16v16h-16z" className="tb-b" />
        <text x="22" y="134" className="tb-lab">brief</text>
        <text x="150" y="16" className="tb-lab">idea</text>
      </svg>
    );
  }
  return (
    <svg className="tb-art tb-art--exam" viewBox="0 0 240 140" aria-hidden="true">
      <circle cx="70" cy="76" r="44" className="tb-watch" />
      <path d="M70 76V48M70 76l18 12" className="tb-hand" />
      <path d="M62 24h16M70 24v8" className="tb-hand" />
      <g className="tb-mocks">{[0, 1, 2].map((i) => <g key={i} transform={`translate(${136 + i * 30} ${46 + i * 6})`}><rect width="44" height="56" rx="6" /><path d="M9 16h26M9 26h26M9 36h16" /></g>)}</g>
    </svg>
  );
}

/* A tiny live screen and a tiny player, for the mode cards. */
function ModeArt({ mode, face }: { mode: ModeKey; face: string | null }) {
  return (
    <div className={`pg-art pg-art--${mode}`} aria-hidden="true">
      <svg className="pg-board" viewBox="0 0 200 110" preserveAspectRatio="xMidYMid slice">
        <path d="M0 34H200" className="hl" />
        <circle cx="12" cy="34" r="3" className="vp" /><circle cx="188" cy="34" r="3" className="vp" />
        <path d="M86 58 12 34M86 58 188 34M86 92 12 34M86 92 188 34" className="g" />
        <path d="M86 58V92M86 58 63 51M63 51V73M86 92 63 73M86 58 128 48M128 48V73M86 92 128 73M63 51 101 44M128 48 101 44" className="k" />
        <path d="M70 52 112 46M74 55 116 49" className="k s" />
      </svg>
      {mode !== "recorded" ? (
        <>
          <span className="pg-live"><span className="lc-dot"></span>{mode === "mentor" ? "1:1" : "LIVE"}</span>
          {face ? <img className="pg-face" src={face} alt="" width="64" height="64" loading="lazy" /> : null}
          {mode === "mentor" ? (
            <>
              <span className="pg-bub b1">Can we go over my mock?</span>
              <span className="pg-bub b2 m">Sure. Part B first.</span>
            </>
          ) : (
            <>
              <span className="pg-bub b1">Do the slots go to VP2?</span>
              <span className="pg-bub b2 m">Yes, the long side.</span>
            </>
          )}
        </>
      ) : (
        <>
          <span className="pg-play"><svg width="18" height="18"><use href="#play" /></svg></span>
          <span className="pg-track"><b></b><i style={{ left: "22%" }}></i><i style={{ left: "46%" }}></i><i style={{ left: "70%" }}></i></span>
          <span className="pg-speed">1.5×</span>
        </>
      )}
    </div>
  );
}

export async function ProgramPage({ program: P }: { program: Program }) {
  const [{ mentors, categories }, offers, aidmt] = await Promise.all([getMentorData(), getProgramOffers(P), getAidmt()]);
  const builtAt = Date.now();
  const appUrl = programAppUrl(P);
  const team = mentors.filter((m) => m.categories.includes(P.mentors.category));
  const faces = team.filter((m) => m.photo).slice(0, 3);
  const lead = team.find((m) => m.photo) ?? null;
  const closed = P.enrolEnds ? ist(P.enrolEnds) < new Date() : false;
  /* The dialog sells once the app has a price for a plan. */
  const sold = offers.filter((o) => o.price);
  const buy = !closed && sold.length > 0;
  const priced = sold.map((o) => o.price!);
  const from = priced.length ? priced.reduce((a, b) => (b.price < a.price ? b : a)) : null;
  const fromLabel = from ? `${priced.length > 1 ? "From " : ""}${rupees(from.price)}` : null;
  const ask = whatsappHref(`Hi, I have a question about the ${P.name}.`);
  const toppers = [...aidmt.madeBy.toppers].sort((a, b) => Number(b.exam === P.exam) - Number(a.exam === P.exam));
  const proof = proofLine(aidmt.madeBy.toppers, P.exam);
  const proofFaces = toppers.filter((t) => t.photo).slice(0, 3);
  /* "Both" for two plans, "Every plan" for more. */
  const every = offers.length > 2 ? "Every plan includes" : "Both include";
  const includes = `${every} ${list(P.both.slice(0, 3).map((b, i) => (i ? b.charAt(0).toLowerCase() + b.slice(1) : b)))}.`;

  /* Every Enrol: the buy dialog for its mode when selling, else WhatsApp. */
  const enrol = (offer: Offer | null) => (buy
    ? { href: appUrl, "data-mc-buy": offer?.id ?? "" }
    : { href: offer ? askToJoin(P, offer) : ask, target: "_blank", rel: "noopener" });
  /* The card with the flag: mentorship when the app sells it, else Live. */
  const feat = offers.find((o) => o.kind === "mentor") ?? offers.find((o) => o.kind === "live") ?? null;
  let dayNo = 0;
  let mockNo = 0;
  /* NIFT 30 has no AIDMT mocks: those sections stay off its page. */
  const mocks = P.aidmt !== false;

  return (
    <div className="am mc">
      <section className="hero phero hero--split am-hero mc-hero" id="top" data-dot="Top" aria-labelledby="hero-h">
        <div className="stage">
          <div className="arc">
            <div className="wrap hero-grid">
              <div className="hero-copy">
                <p className="pills">
                  {P.hero.pills.map((pill, n) => n === P.hero.pills.length - 1
                    ? <span key={pill} className="pill pill--dark"><span className="dot" aria-hidden="true"></span>{pill}</span>
                    : <span key={pill} className="pill">{pill}</span>)}
                </p>
                <h1 className="h1" id="hero-h">{P.hero.title} <span className="hl">{P.hero.highlight}<svg viewBox="0 0 240 20" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M4 13C52 6 104 16 150 10S214 7 236 11" /></svg></span></h1>
                <p className="hero-sub">{P.hero.sub}</p>
                <div className="hero-ctas" id="hero-enrol">
                  {closed ? <span className="btn btn--dark" aria-disabled="true">Enrolment closed</span> : <a className="btn btn--dark" {...enrol(null)}>{buy ? "Enrol now" : "Enrol on WhatsApp"} <Arrow /></a>}
                  {P.freeTrial
                    ? <a className="btn btn--ghost" href={freeClassUrl(P)}>Attend a free live class</a>
                    : <a className="btn btn--ghost" href="#class">See a class</a>}
                </div>
                <div className="mc-meta">
                  {fromLabel ? <p className="mc-price-h"><b>{fromLabel}</b>{from && from.listPrice > from.price ? <s>{rupees(from.listPrice)}</s> : null}{from?.offer ? <span>{from.offer}</span> : null}</p> : null}
                  {P.startsOn ? <p className="mc-starts">Starts {shortDate(P.startsOn)}</p> : null}
                  <ExamCountdown builtAt={builtAt} day={P.examDay} exam={P.examName} />
                </div>
                {proof ? (
                  <p className="am-proof">
                    <span className="am-proof-faces" aria-hidden="true">{proofFaces.map((t) => <img key={t.name} src={t.photo} alt="" width="36" height="36" />)}</span>
                    <span>From the team behind {proof}</span>
                  </p>
                ) : null}
              </div>
              <div className="hero-media">
                <div className="mc-sheet" role="img" aria-label={`${P.days} days of masterclasses leading to ${P.examName}`}>
                  <p className="mc-sheet-k">Your final {P.days} days</p>
                  <ol className="mc-days" aria-hidden="true" style={{ "--cols": String(P.dayCols), "--step": `${Math.round(1470 / P.days)}ms` } as CSSProperties}>
                    {Array.from({ length: P.days }, (_, i) => <li key={i} style={{ "--d": String(i) } as CSSProperties}>{i + 1}</li>)}
                  </ol>
                  <p className="mc-exam" aria-hidden="true"><span>{P.exam === "NID" ? "NID DAT" : P.exam}</span><Arrow /></p>
                  <dl className="mc-facts">
                    {P.facts.map((f) => <div key={f.k}><dt>{f.k}</dt><dd>{f.n}</dd></div>)}
                  </dl>
                  <p className="mc-from"><span>Mentors from</span>{P.mentors.from.map((s) => <b key={s}>{s}</b>)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section mc-class" id="class" data-dot="A class" aria-labelledby="class-h">
        <div className="wrap">
          <div className="am-head am-head--c">
            <h2 className="h2" id="class-h">Step inside a masterclass.</h2>
            <p className="am-head-p">This is the class screen in the app, playing a sample class. Switch to Recording to see how replays work.</p>
          </div>
          <MasterclassLive mentor={lead ? { name: lead.name, line: lead.line, photo: lead.photo } : null} enrolHref={buy ? "#modes" : ask} program={P.name.toUpperCase()} classes={P.classes} />
        </div>
      </section>

      {mocks ? (
      <section className="section tint mc-check" id="check" data-dot="Readiness" aria-labelledby="check-h">
        <div className="wrap">
          <div className="am-head am-head--c">
            <h2 className="h2" id="check-h">How ready are you for {P.exam} 2027?</h2>
            <p className="am-head-p">Eight quick questions. Get your readiness score and the masterclasses to start with.</p>
          </div>
          <MasterclassQuiz exam={P.exam} days={P.days} enrolHref="#modes" whatsapp={CONTACT.whatsapp} />
        </div>
      </section>
      ) : null}

      <section className="section" id="topics" data-dot="What you learn" aria-labelledby="topics-h">
        <div className="wrap">
          <div className="am-head am-head--row">
            <div>
              <h2 className="h2" id="topics-h">What you’ll master in {P.days} days.</h2>
              <p className="am-head-p">One masterclass per area the {P.exam} paper tests. The sheets are real work from our batches.</p>
            </div>
            <a className="btn btn--ghost" href="/results/#work">See more sheets</a>
          </div>
          <ul className="tb">
            {P.topics.map((t, i) => (
              <li key={t.name} className={`tb-c tb-${t.size || "sq"}${t.img ? " has-img" : ""}`}>
                {t.img ? <img src={t.img} alt={`A student sheet for ${t.name.toLowerCase()}`} width={t.w} height={t.h} loading="lazy" /> : <TopicArt kind={t.size} />}
                {t.img ? <span className="tb-tag">From our batch</span> : null}
                <div className="tb-t">
                  <span className="tb-n">{String(i + 1).padStart(2, "0")}</span>
                  <h3>{t.name}</h3>
                  <p>{t.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="men-wrap section" id="mentors" data-dot="Mentors" aria-labelledby="men-h" style={{ paddingBlock: "0" }}>
        <div className="stage-m on-dark">
          <div className="wrap">
            <div className="men-head">
              <div>
                <h2 className="h2" id="men-h">{P.mentors.heading}</h2>
                <p className="lede">{P.mentors.lede}</p>
                <ul className="mc-inst">{P.mentors.from.map((s) => <li key={s}>{s}</li>)}</ul>
              </div>
            </div>
            <MentorCards mentors={team} tone={toneOf(categories, P.mentors.category)} stagger />
          </div>
        </div>
      </section>

      <section className="section" id="review" data-dot="Feedback" aria-labelledby="review-h">
        <div className="wrap">
          <div className="am-head">
            <h2 className="h2" id="review-h">Every sheet gets a mentor’s eye.</h2>
            <p className="am-head-p">In live review rounds your mentor marks what works, what to fix and how. Tap a note to find it on the sheet.</p>
          </div>
          <MasterclassReview img={P.review.img} w={P.review.w} h={P.review.h} notes={P.review.notes} mark={P.review.mark} after={P.review.after} />
        </div>
      </section>

      <section className="section tint" id="plan" data-dot={`${P.days} days`} aria-labelledby="plan-h">
        <div className="wrap">
          <div className="am-head">
            <h2 className="h2" id="plan-h">{P.journey.heading}</h2>
            <p className="am-head-p">{P.journey.lede}</p>
          </div>
          <ol className="jr">
            {P.journey.phases.map((w) => (
              <li key={w.label} className="jr-w">
                <p className="jr-k">{w.label}</p>
                <h3>{w.title}</h3>
                <ul className="jr-topics">{w.topics.map((t) => <li key={t}>{t}</li>)}</ul>
                <ol className="jr-days" style={{ "--cols": String(P.journey.cols) } as CSSProperties}>
                  {w.days.map((d) => {
                    const day = ++dayNo;
                    const label = d === "mc" ? "Class" : d === "mock" ? `AIDMT ${++mockNo}` : d === "work" ? "Assignment" : "Review";
                    return <li key={day} className={`jr-d ${d}`}><b>{day}</b><small>{label}</small></li>;
                  })}
                </ol>
              </li>
            ))}
          </ol>
          <p className="jr-foot">
            <span className="jr-key mc">Masterclass</span><span className="jr-key review">Review and feedback</span>{mocks ? <span className="jr-key mock">AIDMT mock</span> : <span className="jr-key work">Assignment</span>}
            <small>{P.journey.note}</small>
          </p>
        </div>
      </section>

      {mocks && P.exam !== "NIFT" ? (
      <>
      <SampleProvider samples={samplesFor(P.exam)}>
        <section className="sct-ch sct-ch--dark mk" id="mocks" data-dot="Mocks" aria-labelledby="mocks-h">
          <div className="sct-ch-in">
            <div className="wrap">
              <div className="mk-head">
                <div>
                  <p className="mc-badge mc-badge--y">3 AIDMT mocks included</p>
                  <h2 className="h2" id="mocks-h">Watch your rank climb, mock by mock.</h2>
                  <p className="lede">After every AIDMT you get a full scorecard. Here is a sample {P.exam} student across all three. Made up, to show what yours looks like.</p>
                </div>
                <MockSwitch />
              </div>
              <ol className="mk-grid">
                {MOCK_CARDS.map((id) => <li key={id} className={`mk-${id}`}><FeatureCard id={id} /></li>)}
              </ol>
            </div>
          </div>
        </section>
      </SampleProvider>

      <section className="ft-end mk-end" aria-labelledby="mk-end-h">
        <div className="wrap">
          <div className="ft-end-in">
            <h2 className="h2" id="mk-end-h">{P.firstMock}</h2>
            {closed ? null : <a className="btn btn--dark" {...enrol(null)}>{buy ? "Enrol now" : "Enrol on WhatsApp"} <Arrow /></a>}
          </div>
        </div>
      </section>

      {closed ? null : (
        <section className="section tint am-try" id="try" data-dot="Try one" aria-labelledby="try-h">
          <div className="wrap">
            <h2 className="h2" id="try-h">An AIDMT question. You have 60 seconds.</h2>
            <AidmtChallenge enrolUrl={buy ? appUrl : ask} register={buy ? "Get all 3 mocks" : "Ask about the mocks"} only={P.questions} buy={buy ? { "data-mc-buy": "" } : {}} />
          </div>
        </section>
      )}
      </>
      ) : null}

      <section className="section" id="results" data-dot="Results" aria-labelledby="by-h">
        <div className="wrap">
          <div className="am-head am-head--row">
            <h2 className="h2" id="by-h">The team behind the toppers.</h2>
            <a className="btn btn--ghost" href="/results/">See every result</a>
          </div>
          {toppers.length ? (
            <ul className="toppers">
              {toppers.map((t) => (
                <li key={`${t.name}-${t.rank}`} className="tcard">{t.photo ? <img src={t.photo} alt={t.name} width="480" height="480" loading="lazy" /> : null}{t.exam ? <span className="tk">{t.exam}</span> : null}<b>{t.rank}</b><span className="tn">{t.name}</span></li>
              ))}
            </ul>
          ) : null}
          <div className="am-stories">
            <h3 className="am-stories-h">Students on our mocks and mentors</h3>
            <VideoStories stories={STORIES.filter((s) => s.mocks)} reveal={false} />
          </div>
        </div>
      </section>

      <section className="section tint" id="modes" data-dot="Programs" aria-labelledby="modes-h">
        <div className="wrap">
          <div className="am-head am-head--c">
            <h2 className="h2" id="modes-h">Pick your program.</h2>
            <p className="am-head-p">The same masterclasses{mocks ? " and mocks" : ""} in {offers.length > 2 ? "every plan" : "both"}. The difference is how you’re taught.</p>
          </div>
          <ul className="pg">
            {offers.map((mode) => {
              const p = mode.price;
              const isFeat = mode === feat;
              return (
                <li key={mode.id} className={`pg-c${isFeat ? " pg-c--feat" : ""}`}>
                  {isFeat ? <span className="pg-flag">{mode.kind === "mentor" ? "Most personal" : "Most interactive"}</span> : null}
                  <ModeArt mode={mode.kind} face={lead?.photo ?? null} />
                  <div className="pg-b">
                    <h3>{mode.name}</h3>
                    <p className="pg-line">{mode.line}</p>
                    {mode.points.length ? <ul className="mc-list">{mode.points.map((pt) => <li key={pt}><Tick />{pt}</li>)}</ul> : null}
                    <div className="pg-f">
                      {p ? <p className="mc-price"><b>{rupees(p.price)}</b>{p.listPrice > p.price ? <s>{rupees(p.listPrice)}</s> : null}{p.offer ? <span>{p.offer}</span> : null}</p> : null}
                      {closed ? <span className="btn btn--dark" aria-disabled="true">Enrolment closed</span> : (
                        <a className={isFeat ? "btn" : "btn btn--dark"} {...enrol(mode)}>{buy && p ? `Enrol in ${mode.short}` : `Ask to join ${mode.short}`} <Arrow /></a>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="pg-both"><span>{every}</span>{P.both.map((b) => <b key={b}>{b}</b>)}</p>
          <p className="pg-full"><a className="mc-link" href={PLANS_HREF}>Want a full course instead? See the 75-day plans <Arrow /></a></p>
        </div>
      </section>

      <section className="section if-band" id="interest" data-dot="Timetable" aria-labelledby="if-h">
        <div className="wrap if-band-in">
          <div>
            <h2 className="h2" id="if-h">Not ready to enrol yet?</h2>
            <p className="lede">Leave your number. We’ll WhatsApp you the class timetable, the fee{mocks ? " and the mock dates" : ""}, and a mentor can answer your questions.</p>
            <ul className="mc-list">
              <li><Tick />The full timetable on WhatsApp</li>
              <li><Tick />A call back if you want one</li>
              <li><Tick />Free, no payment needed</li>
            </ul>
          </div>
          <InterestForm exam={P.exam} plan={P.lead.plan} source={P.lead.source} title="Get the timetable" sub={`For the ${P.name}.`} submit="Send me the timetable" done="We’ll send the timetable and the fee on WhatsApp." />
        </div>
      </section>

      <section className="section tint" id="faqs" data-dot="FAQs" aria-labelledby="faq-h">
        <div className="wrap faq-grid">
          <div className="faq-side"><div className="stick">
            <h2 className="h2" id="faq-h">Asked, <span className="hb">answered.</span></h2>
            <div className="am-ask">
              {faces.length ? <p className="am-ask-faces" aria-hidden="true">{faces.map((m) => <img key={m.id} src={m.photo} alt="" width="44" height="44" loading="lazy" />)}</p> : null}
              <p className="am-ask-h">Still unsure? Ask a mentor.</p>
              <div className="am-ask-acts">
                <a className="btn btn--sm am-ask-wa" href={ask} target="_blank" rel="noopener"><svg width="18" height="18" aria-hidden="true"><use href="#i-chat" /></svg>WhatsApp us</a>
                <a className="btn btn--sm btn--ghost" href={`tel:${CONTACT.phone}`}><svg width="18" height="18" aria-hidden="true"><use href="#i-phone" /></svg>Call</a>
              </div>
              <a className="am-ask-guide" href={P.guide.href}><span>{P.guide.label}</span><Arrow /></a>
            </div>
          </div></div>
          <div>
            <div className="faq-group" id="mc-faqs">
              {P.faqs.map((faq) => (
                <div className="faq" key={faq.q}><h4><button className="faq-q" type="button" aria-expanded="false">{faq.q}<span className="ic" aria-hidden="true"></span></button></h4><div className="faq-a"><div className="clip"><div className="in"><p>{faq.a}</p></div></div></div></div>
              ))}
            </div>
            {P.faqs.length > FAQS_SHOWN ? <AidmtFaqMore group="mc-faqs" total={P.faqs.length} /> : null}
          </div>
        </div>
      </section>

      <section className="enrol-wrap" id="start" data-dot="Enrol" aria-labelledby="start-h" style={{ paddingTop: "var(--inset)" }}>
        <div className="stage-e">
          <div className="arc">
            <div className="wrap">
              <h2 className="h2" id="start-h">{closed ? "Enrolment is closed." : P.close.heading}</h2>
              <p className="lede">{P.close.lede}</p>
              <ExamCountdown builtAt={builtAt} day={P.examDay} exam={P.examName} big />
              {closed ? null : (
                <div className="acts" id="end-enrol">
                  {offers.map((mode, n) => {
                    const p = mode.price;
                    return (
                      <a key={mode.id} className={n ? "btn btn--light" : "btn btn--dark"} {...enrol(mode)}>
                        {buy && p ? `Enrol in ${mode.short} · ${rupees(p.price)}` : `Ask to join ${mode.short}`} {n ? null : <Arrow />}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {buy ? <MasterclassBuy course={P.course} name={P.name} includes={includes} offers={sold} enrolUrl={appUrl} /> : null}
      {closed ? null : <MasterclassBar away={["#hero-enrol", "#end-enrol", "#modes", "#interest", "footer"]} builtAt={builtAt} day={P.examDay} exam={P.examName} label={P.short} price={fromLabel} href={buy ? appUrl : ask} buy={buy} />}
    </div>
  );
}
