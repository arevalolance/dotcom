"use server";

import { desc, eq, lt } from "drizzle-orm";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { koiDesign, type KoiDesign } from "../koi-design";
import { db } from "./db";
import { guestbookKoi } from "./schema";

const designColumns = {
  id: guestbookKoi.id,
  name: guestbookKoi.name,
  template: guestbookKoi.template,
  marks: guestbookKoi.marks,
};

// Keep the swimming school small enough to render on a phone. Older schools
// are reachable by their last arrival even as other visitors release fish.
export async function listPond(before: number | null) {
  const cursor = z
    .number()
    .int()
    .positive()
    .max(2147483647)
    .nullable()
    .parse(before);
  const schoolSize = 18;
  const rows = await db
    .select({ ...designColumns, arrival: guestbookKoi.arrival })
    .from(guestbookKoi)
    .where(cursor === null ? undefined : lt(guestbookKoi.arrival, cursor))
    .orderBy(desc(guestbookKoi.arrival))
    .limit(schoolSize + 1);
  const school = rows.slice(0, schoolSize);
  return {
    fish: school.map(({ arrival, ...design }) => design),
    next: rows.length > schoolSize ? school[schoolSize - 1].arrival : null,
  };
}

export async function releaseKoi(input: KoiDesign): Promise<KoiDesign> {
  const design = koiDesign.parse(input);
  const [inserted] = await db
    .insert(guestbookKoi)
    .values(design)
    .onConflictDoNothing({ target: guestbookKoi.id })
    .returning(designColumns);
  if (inserted) return inserted;

  // A response can be lost after the insert commits. Only accept an exact retry.
  const [existing] = await db
    .select(designColumns)
    .from(guestbookKoi)
    .where(eq(guestbookKoi.id, design.id));
  if (isDeepStrictEqual(existing, design)) return existing;
  throw new Error("This release ID belongs to a different koi.");
}
