const DEFAULT_NEXT = "/dashboard";

// Only same-origin paths. Browsers read "//host" and "/\\host" as another site, and drop tabs and
// newlines first, so "/<tab>/host" would become "//host" too.
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return DEFAULT_NEXT;
  if (/[\u0000-\u001f\\]/.test(raw)) return DEFAULT_NEXT;
  return raw;
}
