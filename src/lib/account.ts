"use client";

import { useEffect, useState } from "react";
import { APP_URL } from "./config";

/* Who is visiting, from the app (api/public/session), asked once per page
   and shared by every form. Never who: only whether they are signed in, as a
   student, and whether the account has a mobile number.

   Signed in with a number on the account: no form asks for one. The buy
   dialogs (MasterclassBuy, AidmtBuy, students only) put the order on the
   account; the call and interest forms (LeadForm, InterestForm,
   ContactPopup) send no number and the app's api/leads uses the account's.
   Signed in with no number on the account: the number is asked, once. A
   purchase saves it to the account. */
export type Account = { signedIn: boolean; student: boolean; hasPhone: boolean };

const NOBODY: Account = { signedIn: false, student: false, hasPhone: false };
let asked: Promise<Account> | null = null;

export function getAccount(): Promise<Account> {
  asked ??= fetch(`${APP_URL}/api/public/session`, { credentials: "include" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d): Account => (d?.signedIn ? { signedIn: true, student: !!d.student, hasPhone: !!d.hasPhone } : NOBODY))
    .catch(() => NOBODY);
  return asked;
}

/* null until the app answers. */
export function useAccount(): Account | null {
  const [account, setAccount] = useState<Account | null>(null);
  useEffect(() => {
    let live = true;
    void getAccount().then((a) => { if (live) setAccount(a); });
    return () => { live = false; };
  }, []);
  return account;
}
