import { NIFT_30 } from "@/lib/masterclass";
import { ProgramPage, programMeta } from "@/components/ProgramPage";

/* The 30 Days NIFT Masterclass 2027. The page is components/ProgramPage;
   its words, dates and plan slugs are NIFT_30 in lib/masterclass.ts. */
export const metadata = programMeta(NIFT_30);

export const revalidate = 60;

export default function NiftMasterclassPage() {
  return <ProgramPage program={NIFT_30} />;
}
