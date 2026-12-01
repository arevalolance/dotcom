import { z } from "zod";
import { coatGrid, templateNames } from "./koi-coat";

export const guestbookLimits = { creator: 80, message: 500 } as const;

function optionalText(limit: number) {
  return z
    .string()
    .trim()
    .max(limit)
    .nullish()
    .transform((value) => value || null);
}

const cell = z
  .string()
  .regex(/^(0|[1-9]\d{0,2})$/)
  .refine((key) => Number(key) < coatGrid.rows * coatGrid.columns);

export const koiDesign = z
  .object({
    id: z.string().uuid(),
    name: z.string().trim().min(1).max(36),
    creator: optionalText(guestbookLimits.creator),
    message: optionalText(guestbookLimits.message),
    template: z
      .object({
        coatIndex: z.number().int().min(0).lt(templateNames.length),
        patternSeed: z.number().min(0).lt(200),
      })
      .strict(),
    marks: z.record(cell, z.number().int().min(0).max(0xffffff)),
  })
  .strict();

export type KoiDesign = z.infer<typeof koiDesign>;
