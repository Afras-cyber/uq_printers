"use client";

import { RouteError, type RouteErrorProps } from "@/components/shared/route-error";

// Catches errors in route-group layouts (e.g. the customer shell itself); page errors
// are caught closer, by the group's own error.tsx, so the shell stays visible.
export default function RootError(props: RouteErrorProps) {
  return <RouteError {...props} />;
}
