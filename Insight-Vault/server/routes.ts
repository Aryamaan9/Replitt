import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import path from "path";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import { Parser } from "json2csv";
import * as XLSX from "xlsx";
import { storage } from "./storage";
import { processDocument, cleanupFile } from "./document-processor";
import { generateEmbedding, chatWithContext } from "./openai";
import type { Chunk, Document } from "@shared/schema";

// Configure multer for file uploads
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => {
      const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
      cb(null, uniqueName);
    },
  }),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "image/png",
      "image/jpeg",
      "image/webp",
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported file type"));
    }
  },
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // ============ Stats ============
  app.get("/api/stats", async (req: Request, res: Response) => {
    try {
      const stats = await storage.getStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // ============ Documents ============
  app.get("/api/documents", async (req: Request, res: Response) => {
    try {
      const documents = await storage.getDocuments();
      res.json(documents);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ error: "Failed to fetch documents" });
    }
  });

  app.get("/api/documents/:id", async (req: Request, res: Response) => {
    try {
      const document = await storage.getDocument(req.params.id);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }
      res.json(document);
    } catch (error) {
      console.error("Error fetching document:", error);
      res.status(500).json({ error: "Failed to fetch document" });
    }
  });

  app.post("/api/documents/upload", upload.single("file"), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const file = req.file;

      // Create document record
      const document = await storage.createDocument({
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        status: "processing",
      });

      // Start async processing
      processDocumentAsync(document.id, file.path, file.mimetype);

      res.json({ id: document.id, status: "processing" });
    } catch (error) {
      console.error("Error uploading document:", error);
      res.status(500).json({ error: "Failed to upload document" });
    }
  });

  app.delete("/api/documents/:id", async (req: Request, res: Response) => {
    try {
      const document = await storage.getDocument(req.params.id);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }

      // Delete chunks first
      await storage.deleteChunksByDocument(document.id);

      // Delete file
      const filePath = path.join(uploadDir, document.filename);
      cleanupFile(filePath);

      // Delete document record
      await storage.deleteDocument(document.id);

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting document:", error);
      res.status(500).json({ error: "Failed to delete document" });
    }
  });

  app.get("/api/documents/:id/export", async (req: Request, res: Response) => {
    try {
      const format = (req.query.format as string) || "csv";
      const columns = (req.query.columns as string)?.split(",") || ["content", "company", "sector", "theme", "category"];

      const chunks = await storage.getChunks({ documentId: req.params.id });
      const document = await storage.getDocument(req.params.id);

      const data = chunks.map((chunk) => {
        const row: Record<string, unknown> = {};
        if (columns.includes("content")) row.content = chunk.content;
        if (columns.includes("company")) row.company = chunk.company || "";
        if (columns.includes("sector")) row.sector = chunk.sector || "";
        if (columns.includes("theme")) row.theme = chunk.theme || "";
        if (columns.includes("category")) row.category = chunk.category || "";
        if (columns.includes("source")) row.source = document?.originalName || "";
        if (columns.includes("page")) row.page = chunk.pageNumber || chunk.sheetName || "";
        return row;
      });

      if (format === "xlsx") {
        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Data");
        const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="export.xlsx"`);
        res.send(buffer);
      } else {
        const parser = new Parser({ fields: columns });
        const csv = parser.parse(data);

        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename="export.csv"`);
        res.send(csv);
      }
    } catch (error) {
      console.error("Error exporting document:", error);
      res.status(500).json({ error: "Failed to export document" });
    }
  });

  // ============ Chunks ============
  app.get("/api/chunks", async (req: Request, res: Response) => {
    try {
      const documentId = req.query.documentId as string | undefined;
      const search = req.query.search as string | undefined;

      const chunks = await storage.getChunks({ documentId, search });
      res.json(chunks);
    } catch (error) {
      console.error("Error fetching chunks:", error);
      res.status(500).json({ error: "Failed to fetch chunks" });
    }
  });

  app.patch("/api/chunks/:id", async (req: Request, res: Response) => {
    try {
      const { company, sector, theme, category, isManuallyTagged } = req.body;

      const chunk = await storage.updateChunk(req.params.id, {
        company,
        sector,
        theme,
        category,
        isManuallyTagged,
      });

      if (!chunk) {
        return res.status(404).json({ error: "Chunk not found" });
      }

      // Update tag suggestions
      if (company) await storage.upsertTagSuggestion({ type: "company", value: company });
      if (sector) await storage.upsertTagSuggestion({ type: "sector", value: sector });
      if (theme) await storage.upsertTagSuggestion({ type: "theme", value: theme });

      res.json(chunk);
    } catch (error) {
      console.error("Error updating chunk:", error);
      res.status(500).json({ error: "Failed to update chunk" });
    }
  });

  app.get("/api/chunks/export", async (req: Request, res: Response) => {
    try {
      const format = (req.query.format as string) || "csv";
      const columns = (req.query.columns as string)?.split(",") || ["content", "company", "sector", "theme", "category"];
      const ids = (req.query.ids as string)?.split(",") || [];

      let chunks = await storage.getChunks();
      if (ids.length > 0) {
        chunks = chunks.filter((c) => ids.includes(c.id));
      }

      const documents = await storage.getDocuments();
      const docLookup = documents.reduce((acc, doc) => {
        acc[doc.id] = doc;
        return acc;
      }, {} as Record<string, Document>);

      const data = chunks.map((chunk) => {
        const doc = docLookup[chunk.documentId];
        const row: Record<string, unknown> = {};
        if (columns.includes("content")) row.content = chunk.content;
        if (columns.includes("company")) row.company = chunk.company || "";
        if (columns.includes("sector")) row.sector = chunk.sector || "";
        if (columns.includes("theme")) row.theme = chunk.theme || "";
        if (columns.includes("category")) row.category = chunk.category || "";
        if (columns.includes("source")) row.source = doc?.originalName || "";
        if (columns.includes("page")) row.page = chunk.pageNumber || chunk.sheetName || "";
        return row;
      });

      if (format === "xlsx") {
        const worksheet = XLSX.utils.json_to_sheet(data);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Research Data");
        const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="research-data.xlsx"`);
        res.send(buffer);
      } else {
        const parser = new Parser({ fields: columns });
        const csv = parser.parse(data);

        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename="research-data.csv"`);
        res.send(csv);
      }
    } catch (error) {
      console.error("Error exporting chunks:", error);
      res.status(500).json({ error: "Failed to export chunks" });
    }
  });

  // ============ Tags ============
  app.get("/api/tags/suggestions", async (req: Request, res: Response) => {
    try {
      const suggestions = await storage.getTagSuggestions();
      res.json(suggestions);
    } catch (error) {
      console.error("Error fetching tag suggestions:", error);
      res.status(500).json({ error: "Failed to fetch tag suggestions" });
    }
  });

  // ============ Chat ============
  app.get("/api/chat/messages", async (req: Request, res: Response) => {
    try {
      const messages = await storage.getChatMessages();
      res.json(messages);
    } catch (error) {
      console.error("Error fetching chat messages:", error);
      res.status(500).json({ error: "Failed to fetch chat messages" });
    }
  });

  app.post("/api/chat/send", async (req: Request, res: Response) => {
    try {
      const { content } = req.body;

      if (!content || typeof content !== "string") {
        return res.status(400).json({ error: "Message content is required" });
      }

      // Save user message
      await storage.createChatMessage({
        role: "user",
        content,
      });

      try {
        // Generate embedding for query
        const queryEmbedding = await generateEmbedding(content);

        // Search for relevant chunks using semantic search
        const relevantChunks = await storage.searchChunksByEmbedding(queryEmbedding, 8);

        // Get document names for context
        const documents = await storage.getDocuments();
        const docLookup = documents.reduce((acc, doc) => {
          acc[doc.id] = doc;
          return acc;
        }, {} as Record<string, Document>);

        const contextChunks = relevantChunks.map((chunk) => ({
          id: chunk.id,
          content: chunk.content,
          documentName: docLookup[chunk.documentId]?.originalName || "Unknown",
          pageNumber: chunk.pageNumber || undefined,
          sheetName: chunk.sheetName || undefined,
        }));

        // Generate response with context
        const { response, citationIds } = await chatWithContext(content, contextChunks);

        // Save assistant message
        const assistantMessage = await storage.createChatMessage({
          role: "assistant",
          content: response,
          citations: citationIds,
        });

        res.json(assistantMessage);
      } catch (apiError: any) {
        // Handle OpenAI API errors gracefully
        if (apiError.status === 429) {
          return res.status(429).json({ 
            error: "API quota exceeded. Please check your OpenAI account billing details and plan limits." 
          });
        }
        if (apiError.status === 401) {
          return res.status(401).json({ 
            error: "Invalid OpenAI API key. Please check your configuration." 
          });
        }
        throw apiError;
      }
    } catch (error) {
      console.error("Error in chat:", error);
      res.status(500).json({ error: "Failed to process chat message" });
    }
  });

  app.delete("/api/chat/clear", async (req: Request, res: Response) => {
    try {
      await storage.clearChatMessages();
      res.json({ success: true });
    } catch (error) {
      console.error("Error clearing chat:", error);
      res.status(500).json({ error: "Failed to clear chat" });
    }
  });

  return httpServer;
}

// Async document processing
async function processDocumentAsync(
  documentId: string,
  filePath: string,
  mimeType: string
): Promise<void> {
  try {
    const result = await processDocument(documentId, filePath, mimeType);

    // Save chunks to database
    if (result.chunks.length > 0) {
      await storage.createChunks(result.chunks);
    }

    // Update document status
    await storage.updateDocument(documentId, {
      status: "completed",
      processedAt: new Date(),
      pageCount: result.pageCount,
      sheetCount: result.sheetCount,
    });
  } catch (error) {
    console.error("Document processing failed:", error);
    await storage.updateDocument(documentId, {
      status: "failed",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
