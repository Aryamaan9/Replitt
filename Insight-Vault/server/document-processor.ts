import fs from "fs";
import path from "path";
import * as XLSX from "xlsx";
import Tesseract from "tesseract.js";
import { v4 as uuidv4 } from "uuid";

// Dynamic import for pdf-parse (CommonJS module)
const pdfParse = async (buffer: Buffer) => {
  const pdfModule = await import("pdf-parse") as any;
  const pdf = pdfModule.default || pdfModule;
  return pdf(buffer);
};
import { generateEmbedding, autoTagContent, analyzeImage } from "./openai";
import { storage } from "./storage";
import type { InsertChunk } from "@shared/schema";

interface ProcessingResult {
  chunks: InsertChunk[];
  pageCount?: number;
  sheetCount?: number;
}

export async function processDocument(
  documentId: string,
  filePath: string,
  mimeType: string
): Promise<ProcessingResult> {
  try {
    if (mimeType === "application/pdf") {
      return await processPDF(documentId, filePath);
    } else if (
      mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
      mimeType === "application/vnd.ms-excel"
    ) {
      return await processExcel(documentId, filePath);
    } else if (mimeType.startsWith("image/")) {
      return await processImage(documentId, filePath);
    }

    throw new Error(`Unsupported file type: ${mimeType}`);
  } catch (error) {
    console.error("Document processing error:", error);
    throw error;
  }
}

async function processPDF(documentId: string, filePath: string): Promise<ProcessingResult> {
  const dataBuffer = fs.readFileSync(filePath);
  const data = await pdfParse(dataBuffer);

  const chunks: InsertChunk[] = [];
  const pageCount = data.numpages;

  // Split content into chunks by pages or sections
  const pages = data.text.split(/\f/); // Form feed often separates pages

  for (let i = 0; i < pages.length; i++) {
    const pageContent = pages[i].trim();
    if (!pageContent || pageContent.length < 20) continue;

    // Split long pages into smaller chunks
    const textChunks = splitTextIntoChunks(pageContent, 2000);

    for (const text of textChunks) {
      try {
        const [embedding, tags] = await Promise.all([
          generateEmbedding(text),
          autoTagContent(text),
        ]);

        // Track tag suggestions
        if (tags.company) {
          await storage.upsertTagSuggestion({ type: "company", value: tags.company });
        }
        if (tags.sector) {
          await storage.upsertTagSuggestion({ type: "sector", value: tags.sector });
        }
        if (tags.theme) {
          await storage.upsertTagSuggestion({ type: "theme", value: tags.theme });
        }

        chunks.push({
          documentId,
          content: text,
          contentType: "text",
          pageNumber: i + 1,
          company: tags.company,
          sector: tags.sector,
          theme: tags.theme,
          category: tags.category,
          confidence: tags.confidence,
          embedding: embedding,
        });
      } catch (error) {
        console.error("Error processing PDF chunk:", error);
        // Still add the chunk without embedding/tags
        chunks.push({
          documentId,
          content: text,
          contentType: "text",
          pageNumber: i + 1,
        });
      }
    }
  }

  return { chunks, pageCount };
}

async function processExcel(documentId: string, filePath: string): Promise<ProcessingResult> {
  if (!XLSX.readFile || typeof XLSX.readFile !== "function") {
    throw new Error("XLSX library not properly initialized");
  }
  
  const workbook = XLSX.readFile(filePath);
  const chunks: InsertChunk[] = [];
  const sheetCount = workbook.SheetNames.length;

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as unknown[][];

    // Skip empty sheets
    if (!jsonData || jsonData.length === 0) continue;

    // Detect and extract tables from the sheet
    const tables = extractTablesFromSheet(jsonData);

    for (const table of tables) {
      const tableContent = formatTableAsText(table);
      if (!tableContent || tableContent.length < 10) continue;

      try {
        const [embedding, tags] = await Promise.all([
          generateEmbedding(tableContent),
          autoTagContent(tableContent),
        ]);

        // Track tag suggestions
        if (tags.company) {
          await storage.upsertTagSuggestion({ type: "company", value: tags.company });
        }
        if (tags.sector) {
          await storage.upsertTagSuggestion({ type: "sector", value: tags.sector });
        }
        if (tags.theme) {
          await storage.upsertTagSuggestion({ type: "theme", value: tags.theme });
        }

        chunks.push({
          documentId,
          content: tableContent,
          contentType: "table",
          sheetName,
          tableData: table,
          company: tags.company,
          sector: tags.sector,
          theme: tags.theme,
          category: tags.category,
          confidence: tags.confidence,
          embedding: embedding,
        });
      } catch (error) {
        console.error("Error processing Excel table:", error);
        chunks.push({
          documentId,
          content: tableContent,
          contentType: "table",
          sheetName,
          tableData: table,
        });
      }
    }
  }

  return { chunks, sheetCount };
}

async function processImage(documentId: string, filePath: string): Promise<ProcessingResult> {
  const chunks: InsertChunk[] = [];

  try {
    // First try OCR for text extraction
    const ocrResult = await Tesseract.recognize(filePath, "eng", {
      logger: () => {}, // Suppress logging
    });

    const ocrText = ocrResult.data.text.trim();

    // Also use AI vision for better table/data extraction
    const imageBuffer = fs.readFileSync(filePath);
    const base64Image = imageBuffer.toString("base64");

    let visionText = "";
    try {
      visionText = await analyzeImage(base64Image);
    } catch (e) {
      console.error("Vision analysis failed:", e);
    }

    // Use the better result or combine them
    const content = visionText.length > ocrText.length ? visionText : ocrText;

    if (content && content.length > 20) {
      try {
        const [embedding, tags] = await Promise.all([
          generateEmbedding(content),
          autoTagContent(content),
        ]);

        // Track tag suggestions
        if (tags.company) {
          await storage.upsertTagSuggestion({ type: "company", value: tags.company });
        }
        if (tags.sector) {
          await storage.upsertTagSuggestion({ type: "sector", value: tags.sector });
        }
        if (tags.theme) {
          await storage.upsertTagSuggestion({ type: "theme", value: tags.theme });
        }

        chunks.push({
          documentId,
          content,
          contentType: "image_text",
          company: tags.company,
          sector: tags.sector,
          theme: tags.theme,
          category: tags.category,
          confidence: tags.confidence,
          embedding: embedding,
        });
      } catch (error) {
        console.error("Error processing image:", error);
        chunks.push({
          documentId,
          content,
          contentType: "image_text",
        });
      }
    }
  } catch (error) {
    console.error("Image processing error:", error);
  }

  return { chunks };
}

function splitTextIntoChunks(text: string, maxLength: number): string[] {
  const chunks: string[] = [];
  const sentences = text.split(/(?<=[.!?])\s+/);
  let currentChunk = "";

  for (const sentence of sentences) {
    if (currentChunk.length + sentence.length > maxLength && currentChunk) {
      chunks.push(currentChunk.trim());
      currentChunk = sentence;
    } else {
      currentChunk += (currentChunk ? " " : "") + sentence;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}

function extractTablesFromSheet(data: unknown[][]): unknown[][][] {
  const tables: unknown[][][] = [];
  let currentTable: unknown[][] = [];
  let emptyRowCount = 0;

  for (const row of data) {
    const nonEmptyCells = row.filter((cell) => cell !== null && cell !== undefined && cell !== "");

    if (nonEmptyCells.length === 0) {
      emptyRowCount++;
      if (emptyRowCount >= 2 && currentTable.length > 0) {
        // Two or more empty rows - end of table
        tables.push(currentTable);
        currentTable = [];
      }
    } else {
      emptyRowCount = 0;
      currentTable.push(row);
    }
  }

  // Don't forget the last table
  if (currentTable.length > 0) {
    tables.push(currentTable);
  }

  return tables;
}

function formatTableAsText(table: unknown[][]): string {
  if (!table || table.length === 0) return "";

  const lines: string[] = [];

  for (const row of table) {
    const cells = row.map((cell) => {
      if (cell === null || cell === undefined) return "";
      return String(cell).trim();
    });
    const nonEmpty = cells.filter((c) => c !== "");
    if (nonEmpty.length > 0) {
      lines.push(cells.join(" | "));
    }
  }

  return lines.join("\n");
}

export function cleanupFile(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    console.error("Error cleaning up file:", error);
  }
}
