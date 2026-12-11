import { vi } from "vitest";

// Next.js-only modules: 'use cache' is a no-op outside Next, so caching helpers become stubs.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));
vi.mock("next/server", () => ({ connection: async () => {} }));
