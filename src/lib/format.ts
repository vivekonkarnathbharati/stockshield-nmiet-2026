/** Shared Indian Rupee, rounding, and client file-download helpers. */
export function fmtInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function fmtLakh(amount: number): string {
  return `₹${(amount / 100000).toFixed(1)}L`;
}

export function roundTo(value: number, decimals = 1): number {
  return Number(value.toFixed(decimals));
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = "text/csv;charset=utf-8;"
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
