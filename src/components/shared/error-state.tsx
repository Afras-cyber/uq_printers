import type { ReactNode } from "react";

type ErrorStateProps = {
  icon: ReactNode;
  title: string;
  description: string;
  /** Recovery actions (buttons / links). */
  children?: ReactNode;
  /** Small print under the actions, e.g. an error reference. */
  footnote?: ReactNode;
};

/** Full-page empty/error message used by 404, route error and global error pages. */
export function ErrorState({ icon, title, description, children, footnote }: ErrorStateProps) {
  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <span
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-full bg-brand-soft text-accent [&_svg]:size-8"
      >
        {icon}
      </span>
      <h1 className="text-h1 text-text-primary">{title}</h1>
      <p className="text-body text-text-secondary">{description}</p>
      {children && <div className="mt-2 flex flex-wrap justify-center gap-3">{children}</div>}
      {footnote && <p className="text-small text-text-secondary">{footnote}</p>}
    </main>
  );
}
