"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

/** Loaded on demand (§14 rule 6), at the height the chart will have. */
export const Chart = dynamic(() => import("./column-chart"), {
  loading: () => <Skeleton className="h-72" />,
});
