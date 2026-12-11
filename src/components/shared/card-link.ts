// "Stretched link" cards: the title link covers the card via ::after, so the card is
// clickable without nesting buttons inside links. The card shows the focus ring instead.
export const cardFocusClass =
  "relative has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-brand";

export const stretchedLinkClass =
  "after:absolute after:inset-0 after:content-[''] focus-visible:outline-none";
