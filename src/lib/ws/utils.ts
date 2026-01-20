import { WSEvent } from "./types";

export function safeParseWSEvent(data: string): WSEvent | null {
  try {
    const parsed = JSON.parse(data);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof parsed.type === "string" &&
      "data" in parsed
    ) {
      return parsed as WSEvent;
    }
    return null;
  } catch {
    return null;
  }
}
