import { guestbookLimits, type KoiDesign } from "../koi-design"
import { pgTable, uuid, serial, integer, text, varchar, jsonb, timestamp } from 'drizzle-orm/pg-core'

export const guestbookEntries = pgTable('guestbook_entries', {
  id: uuid('id').defaultRandom().primaryKey(),
  gridIndex: integer('grid_index').notNull().unique(),
  message: text('message').notNull(),
  color: varchar('color', { length: 7 }).notNull(),
  name: varchar('name', { length: 100 }).notNull().default('Anonymous'),
  location: varchar('location', { length: 150 }),
  drawingUrl: text('drawing_url'),
  drawingCommands: jsonb('drawing_commands'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export type GuestbookEntry = typeof guestbookEntries.$inferSelect
export type NewGuestbookEntry = typeof guestbookEntries.$inferInsert

export const guestbookKoi = pgTable('guestbook_koi', {
  arrival: serial('arrival').primaryKey(),
  id: uuid('id').notNull().unique(),
  name: varchar('name', { length: 36 }).notNull(),
  creator: varchar('creator', { length: guestbookLimits.creator }),
  message: varchar('message', { length: guestbookLimits.message }),
  template: jsonb('template').$type<KoiDesign['template']>().notNull(),
  marks: jsonb('marks').$type<KoiDesign['marks']>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})
