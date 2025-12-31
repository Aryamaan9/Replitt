import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ChatInterface } from "@/components/chat-interface";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { ChatMessage, Chunk, Document } from "@shared/schema";

export default function Chat() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: messages = [] } = useQuery<ChatMessage[]>({
    queryKey: ["/api/chat/messages"],
  });

  const { data: chunks = [] } = useQuery<Chunk[]>({
    queryKey: ["/api/chunks"],
  });

  const { data: documents = [] } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
  });

  // Create document lookup
  const documentLookup = documents.reduce((acc, doc) => {
    acc[doc.id] = { originalName: doc.originalName };
    return acc;
  }, {} as Record<string, { originalName: string }>);

  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      try {
        setError(null);
        setIsLoading(true);
        const response = await apiRequest("POST", "/api/chat/send", { content });
        return response.json();
      } catch (err: any) {
        const errorMsg = err?.message || "Failed to send message";
        setError(errorMsg);
        throw err;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chat/messages"] });
    },
    onSettled: () => {
      setIsLoading(false);
    },
  });

  const handleSendMessage = async (content: string) => {
    try {
      await sendMessageMutation.mutateAsync(content);
    } catch {
      // Error is already handled in mutationFn
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-6 py-4">
        <h1 className="text-xl font-semibold">Research Assistant</h1>
        <p className="text-sm text-muted-foreground">
          Ask questions about your uploaded research documents
        </p>
        {error && (
          <div className="mt-3 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}
      </div>
      <div className="flex-1 overflow-hidden">
        <ChatInterface
          messages={messages}
          onSendMessage={handleSendMessage}
          isLoading={isLoading}
          chunks={chunks}
          documents={documentLookup}
        />
      </div>
    </div>
  );
}
