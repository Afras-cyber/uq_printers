"use client";

import { RouteError, type RouteErrorProps } from "@/components/shared/route-error";

// Renders inside the customer shell, so navigation stays usable after a page error.
export default function PublicError(props: RouteErrorProps) {
  return <RouteError {...props} />;
}
