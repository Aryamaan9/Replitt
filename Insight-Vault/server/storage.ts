import {
  documents,
  chunks,
  chatMessages,
  tagSuggestions,
  type Document,
  type InsertDocument,
  type Chunk,
  type InsertChunk,
  type ChatMessage,
  type InsertChatMessage,
  type TagSuggestion,
  type InsertTagSuggestion,
} from "@shared/schema";
import { db } from "./db";
import { eq, like, or, sql, desc, and } from "drizzle-orm";

export interface IStorage {
  // Documents
  getDocuments(): Promise<Document[]>;
  getDocument(id: string): Promise<Document | undefined>;
  createDocument(doc: InsertDocument): Promise<Document>;
  updateDocument(id: string, updates: Partial<Document>): Promise<Document | undefined>;
  deleteDocument(id: string): Promise<void>;

  // Chunks
  getChunks(filters?: { documentId?: string; search?: string }): Promise<Chunk[]>;
  getChunk(id: string): Promise<Chunk | undefined>;
  createChunk(chunk: InsertChunk): Promise<Chunk>;
  createChunks(chunks: InsertChunk[]): Promise<Chunk[]>;
  updateChunk(id: string, updates: Partial<Chunk>): Promise<Chunk | undefined>;
  deleteChunksByDocument(documentId: string): Promise<void>;

  // Chat Messages
  getChatMessages(): Promise<ChatMessage[]>;
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  clearChatMessages(): Promise<void>;

  // Tag Suggestions
  getTagSuggestions(): Promise<TagSuggestion[]>;
  getTagSuggestionsByType(type: string): Promise<TagSuggestion[]>;
  upsertTagSuggestion(suggestion: InsertTagSuggestion): Promise<TagSuggestion>;

  // Stats
  getStats(): Promise<{
    totalDocuments: number;
    totalChunks: number;
    uniqueCompanies: number;
    recentActivity: number;
  }>;

  // Semantic Search
  searchChunksByEmbedding(embedding: number[], limit?: number): Promise<Chunk[]>;
}

export class DatabaseStorage implements IStorage {
  // Documents
  async getDocuments(): Promise<Document[]> {
    return db.select().from(documents).orderBy(desc(documents.uploadedAt));
  }

  async getDocument(id: string): Promise<Document | undefined> {
    const [doc] = await db.select().from(documents).where(eq(documents.id, id));
    return doc || undefined;
  }

  async createDocument(doc: InsertDocument): Promise<Document> {
    const [created] = await db.insert(documents).values(doc).returning();
    return created;
  }

  async updateDocument(id: string, updates: Partial<Document>): Promise<Document | undefined> {
    const [updated] = await db
      .update(documents)
      .set(updates)
      .where(eq(documents.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteDocument(id: string): Promise<void> {
    await db.delete(documents).where(eq(documents.id, id));
  }

  // Chunks
  async getChunks(filters?: { documentId?: string; search?: string }): Promise<Chunk[]> {
    let query = db.select().from(chunks);

    if (filters?.documentId) {
      query = query.where(eq(chunks.documentId, filters.documentId)) as typeof query;
    }

    if (filters?.search) {
      const searchTerm = `%${filters.search}%`;
      query = query.where(
        or(
          like(chunks.content, searchTerm),
          like(chunks.company || "", searchTerm),
          like(chunks.sector || "", searchTerm),
          like(chunks.theme || "", searchTerm)
        )
      ) as typeof query;
    }

    return query.orderBy(desc(chunks.createdAt));
  }

  async getChunk(id: string): Promise<Chunk | undefined> {
    const [chunk] = await db.select().from(chunks).where(eq(chunks.id, id));
    return chunk || undefined;
  }

  async createChunk(chunk: InsertChunk): Promise<Chunk> {
    const [created] = await db.insert(chunks).values(chunk).returning();
    return created;
  }

  async createChunks(chunkList: InsertChunk[]): Promise<Chunk[]> {
    if (chunkList.length === 0) return [];
    return db.insert(chunks).values(chunkList).returning();
  }

  async updateChunk(id: string, updates: Partial<Chunk>): Promise<Chunk | undefined> {
    const [updated] = await db
      .update(chunks)
      .set(updates)
      .where(eq(chunks.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteChunksByDocument(documentId: string): Promise<void> {
    await db.delete(chunks).where(eq(chunks.documentId, documentId));
  }

  // Chat Messages
  async getChatMessages(): Promise<ChatMessage[]> {
    return db.select().from(chatMessages).orderBy(chatMessages.createdAt);
  }

  async createChatMessage(message: InsertChatMessage): Promise<ChatMessage> {
    const [created] = await db.insert(chatMessages).values(message).returning();
    return created;
  }

  async clearChatMessages(): Promise<void> {
    await db.delete(chatMessages);
  }

  // Tag Suggestions
  async getTagSuggestions(): Promise<TagSuggestion[]> {
    return db.select().from(tagSuggestions).orderBy(desc(tagSuggestions.usageCount));
  }

  async getTagSuggestionsByType(type: string): Promise<TagSuggestion[]> {
    return db
      .select()
      .from(tagSuggestions)
      .where(eq(tagSuggestions.type, type))
      .orderBy(desc(tagSuggestions.usageCount));
  }

  async upsertTagSuggestion(suggestion: InsertTagSuggestion): Promise<TagSuggestion> {
    // Check if exists
    const [existing] = await db
      .select()
      .from(tagSuggestions)
      .where(
        and(
          eq(tagSuggestions.type, suggestion.type),
          eq(tagSuggestions.value, suggestion.value)
        )
      );

    if (existing) {
      const [updated] = await db
        .update(tagSuggestions)
        .set({ usageCount: (existing.usageCount || 0) + 1 })
        .where(eq(tagSuggestions.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await db.insert(tagSuggestions).values(suggestion).returning();
    return created;
  }

  // Stats
  async getStats(): Promise<{
    totalDocuments: number;
    totalChunks: number;
    uniqueCompanies: number;
    recentActivity: number;
  }> {
    const [docCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(documents);

    const [chunkCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(chunks);

    const [companyCount] = await db
      .select({ count: sql<number>`count(distinct ${chunks.company})::int` })
      .from(chunks)
      .where(sql`${chunks.company} is not null and ${chunks.company} != ''`);

    // Documents from last 7 days
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const [recentCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(documents)
      .where(sql`${documents.uploadedAt} >= ${oneWeekAgo.toISOString()}`);

    return {
      totalDocuments: docCount?.count || 0,
      totalChunks: chunkCount?.count || 0,
      uniqueCompanies: companyCount?.count || 0,
      recentActivity: recentCount?.count || 0,
    };
  }

  // Semantic Search - uses cosine similarity on stored embeddings
  async searchChunksByEmbedding(embedding: number[], limit: number = 10): Promise<Chunk[]> {
    // For semantic search, we compute similarity in JS since we don't have pgvector
    // This is a simplified approach - for production, use pgvector extension
    const allChunks = await db.select().from(chunks);

    const chunksWithScores = allChunks
      .filter((chunk) => chunk.embedding && Array.isArray(chunk.embedding))
      .map((chunk) => {
        const chunkEmbedding = chunk.embedding as number[];
        const similarity = this.cosineSimilarity(embedding, chunkEmbedding);
        return { chunk, similarity };
      })
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit);

    return chunksWithScores.map((item) => item.chunk);
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    return denominator === 0 ? 0 : dotProduct / denominator;
  }
}

export const storage = new DatabaseStorage();
