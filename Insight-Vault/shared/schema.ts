import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, jsonb, real, boolean } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Documents table - stores uploaded files
export const documents = pgTable("documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  filename: text("filename").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  status: text("status").notNull().default("processing"), // processing, completed, failed
  uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
  processedAt: timestamp("processed_at"),
  pageCount: integer("page_count"),
  sheetCount: integer("sheet_count"),
  error: text("error"),
});

// Document chunks - extracted content from documents
export const chunks = pgTable("chunks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  documentId: varchar("document_id").notNull().references(() => documents.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  contentType: text("content_type").notNull(), // table, text, image_text
  pageNumber: integer("page_number"),
  sheetName: text("sheet_name"),
  tableData: jsonb("table_data"), // For table chunks, stores structured table data
  company: text("company"),
  sector: text("sector"),
  theme: text("theme"),
  category: text("category"), // Revenue, Segment, Valuation, Competitors, Risks, Notes
  confidence: real("confidence"), // AI confidence score 0-1
  isManuallyTagged: boolean("is_manually_tagged").default(false),
  embedding: jsonb("embedding"), // Vector embedding for semantic search (stored as array)
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Chat messages
export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  role: text("role").notNull(), // user, assistant
  content: text("content").notNull(),
  citations: jsonb("citations"), // Array of chunk IDs used as sources
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Tag suggestions - for autocomplete
export const tagSuggestions = pgTable("tag_suggestions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: text("type").notNull(), // company, sector, theme, category
  value: text("value").notNull(),
  usageCount: integer("usage_count").default(1),
});

// Relations
export const documentsRelations = relations(documents, ({ many }) => ({
  chunks: many(chunks),
}));

export const chunksRelations = relations(chunks, ({ one }) => ({
  document: one(documents, {
    fields: [chunks.documentId],
    references: [documents.id],
  }),
}));

// Insert schemas
export const insertDocumentSchema = createInsertSchema(documents).omit({
  id: true,
  uploadedAt: true,
  processedAt: true,
});

export const insertChunkSchema = createInsertSchema(chunks).omit({
  id: true,
  createdAt: true,
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  createdAt: true,
});

export const insertTagSuggestionSchema = createInsertSchema(tagSuggestions).omit({
  id: true,
});

// Types
export type Document = typeof documents.$inferSelect;
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Chunk = typeof chunks.$inferSelect;
export type InsertChunk = z.infer<typeof insertChunkSchema>;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type TagSuggestion = typeof tagSuggestions.$inferSelect;
export type InsertTagSuggestion = z.infer<typeof insertTagSuggestionSchema>;

// Content type categories
export const CONTENT_CATEGORIES = [
  "Revenue",
  "Segment",
  "Valuation",
  "Competitors",
  "Risks",
  "Notes",
  "Financial",
  "Market",
  "Strategy",
  "Other"
] as const;

export type ContentCategory = typeof CONTENT_CATEGORIES[number];

// Keep users table for potential future auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
