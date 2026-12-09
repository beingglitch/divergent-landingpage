import { fromPrice, PLANS_HREF } from "@/lib/config";
import { getCourses, isMainCourse, type SiteCourse } from "@/lib/courses";
import { NID_21, NIFT_30, UCEED_45 } from "@/lib/masterclass";

/* A program with a page of its own here: its card opens that page, the same
   one the home page's posters open, rather than the app. */
const PROGRAM_PAGES: Record<string, string> = Object.fromEntries([NIFT_30, NID_21, UCEED_45].map((p) => [p.course, p.path]));

/* The course cards, exactly the courses the app shows on its own course
   list (LMS admin, Content > Courses) with "Show on divergentclasses.com"
   on, in that list's order. A card is the course's thumbnail, title,
   subtitle and price. The 75-day course sells through the plans on the
   home page; a course sold elsewhere opens its link in a new tab. */

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

function CourseCard({ c }: { c: SiteCourse }) {
  const main = isMainCourse(c);
  const page = PROGRAM_PAGES[c.slug];
  const href = main ? PLANS_HREF : page ?? c.href;
  const ext = !main && !page && c.external ? { target: "_blank", rel: "noopener" } : {};
  const free = c.price === 0 && !c.priceFrom;
  return (
    <li className={"ccard" + (main ? " ccard--feat" : "")} data-exams={c.exams.join(" ")} data-classes={(c.classes ?? []).join(" ")}>
      <a className={"ccard-art" + (c.thumbnail ? " ccard-art--img" : "")} href={href} {...ext} tabIndex={-1} aria-hidden="true">
        {c.thumbnail ? (
          <img src={c.thumbnail} alt="" width="640" height="360" loading="lazy" />
        ) : main ? (
          <>
            <b>75</b>
            <span>days to UCEED and NID</span>
          </>
        ) : null}
      </a>
      <div className="ccard-b">
        <h3>
          <a href={href} {...ext}>{c.title}</a>
        </h3>
        {c.subtitle ? <p className="ccard-m">{c.subtitle}</p> : null}
        <div className="ccard-f">
          <p className="ccard-p">
            {main ? (
              /* The 75-day price follows the date; site.ts keeps it current. */
              <b data-crash-from="">From {inr(fromPrice(new Date()))}</b>
            ) : (
              <b>{free ? "Free" : (c.priceFrom ? "From " : "") + inr(c.price)}</b>
            )}
            {!main && c.originalPrice ? <s>{inr(c.originalPrice)}</s> : null}
          </p>
          <a className="btn btn--sm" href={href} {...ext}>{main ? "See plans" : page ? "See the program" : free ? "Enrol free" : c.external ? "See courses" : "Buy now"}</a>
        </div>
      </div>
    </li>
  );
}

export async function CourseCards() {
  const courses = await getCourses().catch(() => [] as SiteCourse[]);
  return (
    <>
      {courses.map((c) => (
        <CourseCard key={c.slug} c={c} />
      ))}
    </>
  );
}
