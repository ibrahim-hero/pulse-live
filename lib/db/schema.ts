import {
  bigserial,
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'

export const monitors = pgTable('monitors', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  url: text('url').notNull(),
  method: text('method').notNull().default('GET'),
  intervalSeconds: integer('interval_seconds').notNull().default(60),
  expectedStatus: integer('expected_status').notNull().default(200),
  slug: text('slug').notNull().unique(),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const checks = pgTable('checks', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  monitorId: integer('monitor_id').notNull(),
  statusCode: integer('status_code'),
  responseTimeMs: integer('response_time_ms'),
  ok: boolean('ok').notNull(),
  error: text('error'),
  checkedAt: timestamp('checked_at', { withTimezone: true }).notNull().defaultNow(),
})

export const incidents = pgTable('incidents', {
  id: serial('id').primaryKey(),
  monitorId: integer('monitor_id').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  cause: text('cause'),
})

export type Monitor = typeof monitors.$inferSelect
export type Check = typeof checks.$inferSelect
export type Incident = typeof incidents.$inferSelect
