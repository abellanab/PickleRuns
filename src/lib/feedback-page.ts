const MAX_PAGE_LENGTH = 200;

// Kept free of Zod so the browser bundle can use it. Run codes are private, so they never leave
// the page or reach the database.
export function toFeedbackPage(pathname: string): string {
  return pathname
    .replace(/[?#][\s\S]*$/, "")
    .replace(/\/runs\/+[^/]+/gi, "/runs/:code")
    .slice(0, MAX_PAGE_LENGTH);
}
