import { permanentRedirect } from "next/navigation";

/* The NIFT 2027 interest form stood in until the NIFT program was on sale.
   It is now: the 30 Days NIFT Masterclass, so old links and ads go there. */
export default function NiftInterestPage() {
  permanentRedirect("/nift-30-days/");
}
