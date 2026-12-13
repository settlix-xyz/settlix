import "server-only";
import { getBoard, type Board } from "@/lib/server/board";

/** The board, or null when neither chain could be read (pages render their "could not be read" state instead of failing). */
export async function boardOrNull(): Promise<Board | null> {
  try {
    return await getBoard();
  } catch {
    return null;
  }
}
