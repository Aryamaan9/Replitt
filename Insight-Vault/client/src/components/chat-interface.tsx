import { useState, useRef, useEffect } from "react";
import { Send, Loader2, FileText, ExternalLink, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ChatMessage, Chunk } from "@shared/schema";

interface Citation {
  chunkId: string;
  documentName: string;
  pageNumber?: number;
  sheetName?: string;
  preview: string;
}

interface ChatInterfaceProps {
  messages: ChatMessage[];
  onSendMessage: (message: string) => Promise<void>;
  isLoading?: boolean;
  chunks?: Chunk[];
  documents?: Record<string, { originalName: string }>;
}

const SUGGESTED_PROMPTS = [
  "What are the key revenue trends across all companies?",
  "Summarize the competitive landscape from my research",
  "What are the main risk factors mentioned in the documents?",
  "Compare valuations across different sectors",
  "What market opportunities are highlighted?",
];

export function ChatInterface({
  messages,
  onSendMessage,
  isLoading = false,
  chunks = [],
  documents = {},
}: ChatInterfaceProps) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const message = input.trim();
    setInput("");
    await onSendMessage(message);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const getCitations = (citationIds: string[] | null): Citation[] => {
    if (!citationIds) return [];
    return citationIds
      .map((id) => {
        const chunk = chunks.find((c) => c.id === id);
        if (!chunk) return null;
        const doc = documents[chunk.documentId];
        return {
          chunkId: chunk.id,
          documentName: doc?.originalName || "Unknown Document",
          pageNumber: chunk.pageNumber || undefined,
          sheetName: chunk.sheetName || undefined,
          preview: chunk.content.substring(0, 100) + (chunk.content.length > 100 ? "..." : ""),
        };
      })
      .filter((c): c is Citation => c !== null);
  };

  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        <div className="mx-auto max-w-3xl space-y-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                <Sparkles className="h-8 w-8 text-primary" />
              </div>
              <h2 className="mb-2 text-xl font-semibold">Research Assistant</h2>
              <p className="mb-8 max-w-md text-muted-foreground">
                Ask questions about your uploaded research documents. I'll search through your data and provide answers with source citations.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTED_PROMPTS.map((prompt, index) => (
                  <Button
                    key={index}
                    variant="outline"
                    size="sm"
                    onClick={() => setInput(prompt)}
                    className="text-sm"
                    data-testid={`button-suggested-prompt-${index}`}
                  >
                    {prompt}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex",
                  message.role === "user" ? "justify-end" : "justify-start"
                )}
                data-testid={`chat-message-${message.id}`}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-lg px-4 py-3",
                    message.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted"
                  )}
                >
                  <div className="whitespace-pre-wrap text-sm">{message.content}</div>
                  
                  {message.role === "assistant" && message.citations && (
                    <div className="mt-3 space-y-2">
                      <div className="text-xs font-medium text-muted-foreground">Sources:</div>
                      {getCitations(message.citations as string[]).map((citation, idx) => (
                        <Card key={idx} className="p-2">
                          <div className="flex items-start gap-2">
                            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-xs font-medium">
                                  {citation.documentName}
                                </span>
                                {citation.pageNumber && (
                                  <Badge variant="secondary">
                                    Page {citation.pageNumber}
                                  </Badge>
                                )}
                                {citation.sheetName && (
                                  <Badge variant="secondary">
                                    {citation.sheetName}
                                  </Badge>
                                )}
                              </div>
                              <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                                {citation.preview}
                              </p>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="shrink-0"
                              data-testid={`button-view-source-${citation.chunkId}`}
                            >
                              <ExternalLink className="h-3 w-3" />
                            </Button>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          
          {isLoading && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 rounded-lg bg-muted px-4 py-3">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm text-muted-foreground">Searching research data...</span>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      <div className="border-t bg-background p-4">
        <form onSubmit={handleSubmit} className="mx-auto max-w-3xl">
          <div className="relative">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your research..."
              className="min-h-[52px] resize-none pr-14"
              rows={1}
              disabled={isLoading}
              data-testid="input-chat-message"
            />
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim() || isLoading}
              className="absolute bottom-2 right-2"
              data-testid="button-send-message"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
