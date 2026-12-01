"use server";

import { desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "./db";
import { guestbookEntries } from "./schema";

const strokes = z.array(
  z.object({
    type: z.enum(["move", "line", "stroke-start", "stroke-end"]),
    x: z.number(),
    y: z.number(),
    timestamp: z.number(),
    size: z.number(),
    color: z.string(),
  }),
);

export async function getGuestbookEntries() {
  const rows = await db
    .select({
      id: guestbookEntries.id,
      name: guestbookEntries.name,
      message: guestbookEntries.message,
      color: guestbookEntries.color,
      createdAt: guestbookEntries.createdAt,
      drawingUrl: guestbookEntries.drawingUrl,
      drawingCommands: guestbookEntries.drawingCommands,
    })
    .from(guestbookEntries)
    .orderBy(desc(guestbookEntries.createdAt));
  return rows.map((row) => {
    const drawing = strokes.safeParse(row.drawingCommands);
    return { ...row, drawingCommands: drawing.success ? drawing.data : [] };
  });
}
