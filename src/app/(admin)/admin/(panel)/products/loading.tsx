import { Skeleton } from "@/components/ui/skeleton";

export default function ProductsLoading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 lg:px-6"
    >
      <span className="sr-only" role="status">
        Loading products
      </span>
      <h1 className="text-h1 text-text-primary">Products</h1>
      <Skeleton className="h-11 w-full" />
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-11 w-28 shrink-0 rounded-full" />
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-16 rounded-2xl" />
        ))}
      </div>
    </main>
  );
}
