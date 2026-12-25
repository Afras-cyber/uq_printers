/** Saves text the server returned as a file (browser only). */
export function downloadText(
  file: { name: string; content: string },
  type = "text/csv;charset=utf-8",
) {
  const url = URL.createObjectURL(new Blob([file.content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  URL.revokeObjectURL(url);
}
