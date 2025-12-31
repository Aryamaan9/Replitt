import OpenAI from "openai";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface TaggingResult {
  company: string | null;
  sector: string | null;
  theme: string | null;
  category: string | null;
  confidence: number;
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text.substring(0, 8000), // Limit input length
  });

  return response.data[0].embedding;
}

export async function autoTagContent(content: string): Promise<TaggingResult> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5",
      messages: [
        {
          role: "system",
          content: `You are an expert investment research analyst. Analyze the following content and extract structured tags. Respond with JSON only.

Categories for content type must be one of: Revenue, Segment, Valuation, Competitors, Risks, Notes, Financial, Market, Strategy, Other

Respond in this exact JSON format:
{
  "company": "Company name if mentioned, or null",
  "sector": "Industry sector (e.g., Technology, Healthcare, Finance, Energy, Consumer, Industrial, etc.) or null",
  "theme": "Investment theme (e.g., Growth, Value, ESG, Dividend, Emerging Markets, etc.) or null",
  "category": "One of the categories listed above",
  "confidence": 0.0 to 1.0 representing your confidence in these classifications
}`,
        },
        {
          role: "user",
          content: content.substring(0, 4000),
        },
      ],
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");

    return {
      company: result.company || null,
      sector: result.sector || null,
      theme: result.theme || null,
      category: result.category || null,
      confidence: Math.max(0, Math.min(1, result.confidence || 0.5)),
    };
  } catch (error) {
    console.error("Auto-tagging error:", error);
    return {
      company: null,
      sector: null,
      theme: null,
      category: "Other",
      confidence: 0,
    };
  }
}

export async function chatWithContext(
  query: string,
  contextChunks: Array<{ id: string; content: string; documentName: string; pageNumber?: number; sheetName?: string }>
): Promise<{ response: string; citationIds: string[] }> {
  const contextText = contextChunks
    .map((chunk, idx) => `[Source ${idx + 1}: ${chunk.documentName}${chunk.pageNumber ? `, page ${chunk.pageNumber}` : ""}${chunk.sheetName ? `, sheet ${chunk.sheetName}` : ""}]\n${chunk.content}`)
    .join("\n\n---\n\n");

  const response = await openai.chat.completions.create({
    model: "gpt-5",
    messages: [
      {
        role: "system",
        content: `You are an expert investment research assistant. Answer questions based on the provided research context. Always cite your sources using [Source X] notation when referencing specific information.

If the context doesn't contain relevant information to answer the question, say so clearly and explain what information would be needed.

Be concise but thorough. Focus on actionable insights for investment analysis.`,
      },
      {
        role: "user",
        content: `Context from research documents:\n\n${contextText}\n\n---\n\nQuestion: ${query}`,
      },
    ],
    max_completion_tokens: 2048,
  });

  const responseText = response.choices[0].message.content || "";

  // Extract which sources were cited
  const citedIndices = new Set<number>();
  const sourceMatches = Array.from(responseText.matchAll(/\[Source (\d+)\]/g));
  for (const match of sourceMatches) {
    const idx = parseInt(match[1]) - 1;
    if (idx >= 0 && idx < contextChunks.length) {
      citedIndices.add(idx);
    }
  }

  const citationIds = Array.from(citedIndices).map((idx) => contextChunks[idx].id);

  return {
    response: responseText,
    citationIds,
  };
}

export async function analyzeImage(base64Image: string): Promise<string> {
  const response = await openai.chat.completions.create({
    model: "gpt-5",
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: "Extract all text, tables, and data from this image. If there are tables, format them clearly. Focus on financial data, company information, and any metrics or statistics.",
          },
          {
            type: "image_url",
            image_url: {
              url: `data:image/jpeg;base64,${base64Image}`,
            },
          },
        ],
      },
    ],
    max_completion_tokens: 4096,
  });

  return response.choices[0].message.content || "";
}
