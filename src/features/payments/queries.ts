import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type BankDetails = {
  bankName: string;
  branch: string | null;
  accountName: string;
  accountNumber: string;
};

/**
 * The shop's account for transfers. `bank_details` is staff-only under RLS, so it is read here
 * with the service role and shown only to a browser holding the order cookie (Plan §6).
 * Not cached: the owner's edits (S11.3) must show at once and the page is per request anyway.
 */
export async function getBankDetails(): Promise<BankDetails | null> {
  const { data, error } = await createAdminClient()
    .from("bank_details")
    .select("bank_name, branch, account_name, account_number")
    .maybeSingle();
  if (error) throw error;
  return (
    data && {
      bankName: data.bank_name,
      branch: data.branch,
      accountName: data.account_name,
      accountNumber: data.account_number,
    }
  );
}
