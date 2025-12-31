import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Download, Loader2 } from "lucide-react";
import { ChunkTable } from "@/components/chunk-table";
import { FilterBar, FilterState } from "@/components/filter-bar";
import { ExportModal } from "@/components/export-modal";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Chunk, Document, TagSuggestion } from "@shared/schema";

export default function Explorer() {
  const { toast } = useToast();
  
  const [filters, setFilters] = useState<FilterState>({
    search: "",
    company: "",
    sector: "",
    theme: "",
    category: "",
    contentType: "",
  });
  
  const [selectedChunks, setSelectedChunks] = useState<string[]>([]);
  const [showExportModal, setShowExportModal] = useState(false);

  const { data: chunks = [], isLoading: chunksLoading } = useQuery<Chunk[]>({
    queryKey: ["/api/chunks"],
  });

  const { data: documents = [] } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
  });

  const { data: tagSuggestions = [] } = useQuery<TagSuggestion[]>({
    queryKey: ["/api/tags/suggestions"],
  });

  const updateChunkMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Chunk> }) => {
      await apiRequest("PATCH", `/api/chunks/${id}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chunks"] });
      toast({ title: "Updated", description: "Chunk tags updated successfully." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update chunk.", variant: "destructive" });
    },
  });

  // Create document lookup
  const documentLookup = documents.reduce((acc, doc) => {
    acc[doc.id] = doc;
    return acc;
  }, {} as Record<string, Document>);

  // Extract suggestions
  const suggestions = {
    companies: Array.from(new Set(tagSuggestions.filter(t => t.type === "company").map(t => t.value))),
    sectors: Array.from(new Set(tagSuggestions.filter(t => t.type === "sector").map(t => t.value))),
    themes: Array.from(new Set(tagSuggestions.filter(t => t.type === "theme").map(t => t.value))),
  };

  // Filter chunks
  const filteredChunks = chunks.filter((chunk) => {
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      if (!chunk.content.toLowerCase().includes(searchLower) &&
          !chunk.company?.toLowerCase().includes(searchLower) &&
          !chunk.sector?.toLowerCase().includes(searchLower) &&
          !chunk.theme?.toLowerCase().includes(searchLower)) {
        return false;
      }
    }
    
    if (filters.company && filters.company !== "all" && chunk.company !== filters.company) return false;
    if (filters.sector && filters.sector !== "all" && chunk.sector !== filters.sector) return false;
    if (filters.theme && filters.theme !== "all" && chunk.theme !== filters.theme) return false;
    if (filters.category && filters.category !== "all" && chunk.category !== filters.category) return false;
    if (filters.contentType && filters.contentType !== "all" && chunk.contentType !== filters.contentType) return false;
    
    return true;
  });

  const handleUpdateChunk = async (id: string, updates: Partial<Chunk>) => {
    await updateChunkMutation.mutateAsync({ id, updates });
  };

  const handleExportChunk = (chunk: Chunk) => {
    setSelectedChunks([chunk.id]);
    setShowExportModal(true);
  };

  const handleBulkExport = () => {
    if (selectedChunks.length === 0) {
      // Export all filtered chunks
      setSelectedChunks(filteredChunks.map(c => c.id));
    }
    setShowExportModal(true);
  };

  const handleExport = async (format: "csv" | "xlsx", selectedColumns: string[]) => {
    const chunkIds = selectedChunks.length > 0 ? selectedChunks : filteredChunks.map(c => c.id);
    
    const response = await fetch(
      `/api/chunks/export?format=${format}&columns=${selectedColumns.join(",")}&ids=${chunkIds.join(",")}`
    );
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `research-data.${format}`;
    a.click();
    window.URL.revokeObjectURL(url);
    
    setSelectedChunks([]);
  };

  const exportChunks = selectedChunks.length > 0
    ? chunks.filter(c => selectedChunks.includes(c.id))
    : filteredChunks;

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Data Explorer</h1>
          <p className="text-muted-foreground">
            Browse, filter, and edit extracted research data
          </p>
        </div>
        <Button
          onClick={handleBulkExport}
          disabled={filteredChunks.length === 0}
          data-testid="button-export-data"
        >
          <Download className="mr-2 h-4 w-4" />
          Export {selectedChunks.length > 0 ? `(${selectedChunks.length})` : "All"}
        </Button>
      </div>

      {/* Filters */}
      <FilterBar
        filters={filters}
        onFiltersChange={setFilters}
        suggestions={suggestions}
      />

      {/* Results count */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Showing {filteredChunks.length} of {chunks.length} chunks
        </span>
        {selectedChunks.length > 0 && (
          <span>{selectedChunks.length} selected</span>
        )}
      </div>

      {/* Data Table */}
      {chunksLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <ChunkTable
          chunks={filteredChunks}
          documents={documentLookup}
          selectedChunks={selectedChunks}
          onSelectionChange={setSelectedChunks}
          onUpdateChunk={handleUpdateChunk}
          onExportChunk={handleExportChunk}
          tagSuggestions={suggestions}
        />
      )}

      {/* Export Modal */}
      <ExportModal
        open={showExportModal}
        onOpenChange={setShowExportModal}
        chunks={exportChunks}
        onExport={handleExport}
      />
    </div>
  );
}
