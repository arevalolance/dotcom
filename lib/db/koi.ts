"use server";

import { desc, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { isDeepStrictEqual } from "node:util";
import type { z } from "zod";
import { koiDesign, type KoiDesign } from "../koi-design";
import { quietKoiPerSchool } from "../koi-school";
import { db } from "./db";
import { guestbookKoi } from "./schema";

const designColumns = {
  id: guestbookKoi.id,
  name: guestbookKoi.name,
  template: guestbookKoi.template,
  marks: guestbookKoi.marks,
  creator: guestbookKoi.creator,
  message: guestbookKoi.message,
};

export async function listPond() {
  const recentQuietKoi = db
    .select({ arrival: guestbookKoi.arrival })
    .from(guestbookKoi)
    .where(isNull(guestbookKoi.message))
    .orderBy(desc(guestbookKoi.arrival))
    .limit(quietKoiPerSchool);

  return db
    .select(designColumns)
    .from(guestbookKoi)
    .where(
      or(
        isNotNull(guestbookKoi.message),
        inArray(guestbookKoi.arrival, recentQuietKoi),
      ),
    )
    .orderBy(desc(guestbookKoi.arrival))
    .limit(18);
}

export async function releaseKoi(
  input: z.input<typeof koiDesign>,
): Promise<KoiDesign> {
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
