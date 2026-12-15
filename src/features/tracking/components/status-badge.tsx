import { CircleCheck, CircleX, Clock, Hourglass, Printer, Truck } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import type { OrderStatus } from "../view";

type Tone = "neutral" | "brand" | "success" | "warning" | "danger";

const tones: Record<OrderStatus, [Tone, ReactNode]> = {
  received: ["neutral", <Clock key="i" />],
  quote_ready: ["success", <CircleCheck key="i" />],
  quote_accepted: ["brand", <CircleCheck key="i" />],
  awaiting_payment: ["warning", <Hourglass key="i" />],
  payment_review: ["warning", <Hourglass key="i" />],
  payment_confirmed: ["success", <CircleCheck key="i" />],
  confirmed: ["success", <CircleCheck key="i" />],
  proofing: ["brand", <Printer key="i" />],
  printing: ["brand", <Printer key="i" />],
  packing: ["brand", <Printer key="i" />],
  ready: ["success", <CircleCheck key="i" />],
  dispatched: ["brand", <Truck key="i" />],
  delivered: ["success", <CircleCheck key="i" />],
  completed: ["success", <CircleCheck key="i" />],
  cancelled: ["danger", <CircleX key="i" />],
  declined: ["danger", <CircleX key="i" />],
  expired: ["danger", <CircleX key="i" />],
};

/** Order status chip: text + icon, colour only as a hint. */
export function StatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("tracking.status");
  const [tone, icon] = tones[status];
  return (
    <Badge variant={tone} icon={icon} data-status={status} className="text-body">
      {t(status)}
    </Badge>
  );
}
