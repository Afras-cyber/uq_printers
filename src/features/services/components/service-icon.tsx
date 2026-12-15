import { Award, Copy, FileText, Mail, Printer, Smartphone, type LucideIcon } from "lucide-react";

const icons: Record<string, LucideIcon> = {
  invitations: Mail,
  certificates: Award,
  "photocopy-laminating": Copy,
  "other-printing": FileText,
  "mobile-reload": Smartphone,
};

/** Decorative service icon in a soft brand tile (services landing rows). */
export function ServiceIcon({ slug }: { slug: string }) {
  const Icon = icons[slug] ?? Printer;
  return (
    <span
      aria-hidden="true"
      className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-accent [&_svg]:size-6"
    >
      <Icon />
    </span>
  );
}
