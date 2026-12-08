/** Shared Indian Rupee formatting helpers. */
export function fmtInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function fmtLakh(amount: number): string {
  return `₹${(amount / 100000).toFixed(1)}L`;
}
