// Maps to 400 in handleApiError.
export class InvalidJsonError extends Error {
  constructor() {
    super("Invalid JSON body");
    this.name = "InvalidJsonError";
  }
}

export async function readJson(
  req: Request,
  { allowEmpty = false }: { allowEmpty?: boolean } = {},
): Promise<unknown> {
  const text = await req.text();
  if (allowEmpty && text.trim() === "") return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new InvalidJsonError();
  }
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Postgres raises on a malformed uuid, so a mistyped id in a URL would be a 500 instead of a 404.
export function isUuid(value: string): boolean {
  return UUID.test(value);
}
