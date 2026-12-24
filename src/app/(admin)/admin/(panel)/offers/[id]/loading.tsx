import { Skeleton } from "@/components/ui/skeleton";

export default function OfferEditorLoading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-6 lg:px-6"
    >
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-9 w-48" />
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-48 rounded-2xl" />
      ))}
    </main>
  );
}
