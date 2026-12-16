export function csvCell(value: string | number | boolean | null | undefined) {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export function csvDownload(name: string, header: string[], rows: Array<Array<string | number | boolean | null>>) {
  const bom = "\uFEFF";
  const body = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  return { bom, body, name: `${name}.csv`, download: bom + body };
}
