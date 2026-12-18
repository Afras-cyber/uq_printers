import { Skeleton } from "@/components/ui/skeleton";

export default function ProductEditorLoading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 lg:px-6"
    >
      <span className="sr-only" role="status">
        Loading product
      </span>
      <Skeleton className="h-9 w-48" />
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
        <Skeleton className="h-32 lg:col-span-2" />
      </div>
    </main>
  );
}
