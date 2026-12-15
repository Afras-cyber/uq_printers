export type PickerOption = { value: string; label: string };

/** One single-choice group (size, paper, network…); `key` is also its URL search param. */
export type PickerGroup = {
  key: string;
  legend: string;
  /** Visually hidden legend, e.g. the occasion chips under the page title. */
  hideLegend?: boolean;
  /** Legend styled as a section heading (reload "Choose network") instead of an overline. */
  headingLegend?: boolean;
  variant?: "chip" | "card";
  options: PickerOption[];
};
