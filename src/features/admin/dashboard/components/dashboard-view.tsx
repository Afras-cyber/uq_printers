import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/card";
import { roleAtLeast } from "@/features/admin/auth/rules";
import type { Staff } from "@/features/admin/auth/session";
import { formatLKR } from "@/lib/money";
import { getDashboardData } from "../queries";
import { CounterGrid } from "./counter-grid";
import { DashboardAlerts } from "./dashboard-alerts";
import { LowStockCard } from "./low-stock-card";
import { QuickToggles } from "./quick-toggles";
import { RevenueCards } from "./revenue-cards";

/** Plan §11.6: useful at a glance on a phone — alerts and counters first, then the rest. */
export async function DashboardView({ staff }: { staff: Staff }) {
  const [data, t] = await Promise.all([
    getDashboardData(staff),
    getTranslations("admin.dashboard"),
  ]);
  const canManage = roleAtLeast(staff.role, "manager");

  return (
    <div className="flex flex-col gap-6">
      <DashboardAlerts
        failedEmails={data.failedEmails}
        closuresMissing={data.closuresMissing}
        canEditClosures={canManage}
      />
      <section aria-labelledby="needs-action" className="flex flex-col gap-3">
        <h2 id="needs-action" className="text-h2 text-text-primary">
          {t("needsAction")}
        </h2>
        <CounterGrid counters={data.counters} />
      </section>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="flex min-w-0 flex-col gap-3 p-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-h3 text-text-primary">{t("toggles")}</h2>
            {!canManage && <p className="text-body text-text-secondary">{t("togglesViewOnly")}</p>}
          </div>
          <QuickToggles
            toggles={data.toggles}
            codFee={formatLKR(data.toggles.codFeeCents, { cents: "auto" })}
            canEdit={canManage}
          />
        </Card>
        <div className="flex min-w-0 flex-col gap-4">
          {data.revenue && <RevenueCards today={data.revenue.today} week={data.revenue.week} />}
          <LowStockCard items={data.lowStock.items} total={data.lowStock.total} />
        </div>
      </div>
    </div>
  );
}
