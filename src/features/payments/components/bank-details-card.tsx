import { getTranslations } from "next-intl/server";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Card } from "@/components/ui/card";
import { CopyCodeButton } from "@/features/checkout/components/copy-code-button";
import type { BankDetails } from "../queries";
import { groupAccountNumber } from "../state";

/** "Bank details" section of Bank transfer – Upload slip – Light.png. */
export async function BankDetailsCard({ bank, code }: { bank: BankDetails | null; code: string }) {
  const t = await getTranslations("payment.bank");
  return (
    <section aria-labelledby="bank-heading" className="flex flex-col gap-3">
      <h2 id="bank-heading" className="text-h2 text-text-primary">
        {t("heading")}
      </h2>
      {bank ? (
        <Card className="px-5">
          <dl className="flex flex-col divide-y divide-border text-body-lg">
            <BankRow label={t("accountName")}>{bank.accountName}</BankRow>
            <BankRow label={t("bank")}>{bank.bankName}</BankRow>
            {bank.branch && <BankRow label={t("branch")}>{bank.branch}</BankRow>}
            <BankRow label={t("accountNumber")}>
              <span className="flex items-center justify-end gap-2">
                <span
                  data-testid="account-number"
                  className="whitespace-nowrap font-medium tabular-nums"
                >
                  {groupAccountNumber(bank.accountNumber)}
                </span>
                <CopyCodeButton
                  code={bank.accountNumber.replace(/\s/g, "")}
                  label={t("copy")}
                  copied={t("copied")}
                />
              </span>
            </BankRow>
          </dl>
        </Card>
      ) : (
        <Card className="flex flex-col gap-4 p-5">
          <p className="text-body-lg text-text-primary">{t("missing")}</p>
          <WhatsAppButton message={t("missingMessage", { code })} block />
        </Card>
      )}
      {bank && <p className="text-body text-text-secondary">{t("reference", { code })}</p>}
    </section>
  );
}

function BankRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 py-3">
      <dt className="whitespace-nowrap text-text-secondary">{label}</dt>
      <dd className="text-right font-medium text-text-primary">{children}</dd>
    </div>
  );
}
