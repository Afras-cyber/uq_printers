"use client";

import { RouteError, type RouteErrorProps } from "@/components/shared/route-error";

// Renders inside the admin shell, so the navigation stays usable after a page error.
export default function AdminError(props: RouteErrorProps) {
  return <RouteError {...props} />;
}
