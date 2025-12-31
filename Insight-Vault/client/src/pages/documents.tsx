import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Plus, Trash2, Loader2 } from "lucide-react";
import { DocumentCard } from "@/components/document-card";
import { FilterBar, FilterState } from "@/components/filter-bar";
import { ExportModal } from "@/components/export-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Document, Chunk, TagSuggestion } from "@shared/schema";

export default function Documents() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const [filters, setFilters] = useState<FilterState>({
    search: "",
    company: "",
    sector: "",
    theme: "",
    category: "",
    contentType: "",
  });
  
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [exportDocId, setExportDocId] = useState<string | null>(null);

  const { data: documents, isLoading: docsLoading } = useQuery<Document[]>({
    queryKey: ["/api/documents"],
  });

  const { data: chunks } = useQuery<Chunk[]>({
    queryKey: ["/api/chunks"],
  });

  const { data: tagSuggestions } = useQuery<TagSuggestion[]>({
    queryKey: ["/api/tags/suggestions"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/documents/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/chunks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({ title: "Document deleted", description: "The document and its data have been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete document.", variant: "destructive" });
    },
  });

  // Group chunks by document
  const chunksByDocument = (chunks || []).reduce((acc, chunk) => {
    if (!acc[chunk.documentId]) acc[chunk.documentId] = [];
    acc[chunk.documentId].push(chunk);
    return acc;
  }, {} as Record<string, Chunk[]>);

  // Extract suggestions from tags
  const suggestions = {
    companies: Array.from(new Set((tagSuggestions || []).filter(t => t.type === "company").map(t => t.value))),
    sectors: Array.from(new Set((tagSuggestions || []).filter(t => t.type === "sector").map(t => t.value))),
    themes: Array.from(new Set((tagSuggestions || []).filter(t => t.type === "theme").map(t => t.value))),
  };

  // Filter documents
  const filteredDocuments = (documents || []).filter((doc) => {
    const docChunks = chunksByDocument[doc.id] || [];
    
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      const matchesName = doc.originalName.toLowerCase().includes(searchLower);
      const matchesContent = docChunks.some(c => 
        c.content.toLowerCase().includes(searchLower) ||
        c.company?.toLowerCase().includes(searchLower) ||
        c.sector?.toLowerCase().includes(searchLower)
      );
      if (!matchesName && !matchesContent) return false;
    }
    
    if (filters.company && filters.company !== "all") {
      if (!docChunks.some(c => c.company === filters.company)) return false;
    }
    
    if (filters.sector && filters.sector !== "all") {
      if (!docChunks.some(c => c.sector === filters.sector)) return false;
    }
    
    if (filters.theme && filters.theme !== "all") {
      if (!docChunks.some(c => c.theme === filters.theme)) return false;
    }
    
    if (filters.category && filters.category !== "all") {
      if (!docChunks.some(c => c.category === filters.category)) return false;
    }
    
    return true;
  });

  const handleExport = async (format: "csv" | "xlsx", selectedColumns: string[]) => {
    if (!exportDocId) return;
    
    const response = await fetch(`/api/documents/${exportDocId}/export?format=${format}&columns=${selectedColumns.join(",")}`);
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `export.${format}`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const exportChunks = exportDocId ? (chunksByDocument[exportDocId] || []) : [];

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
          <p className="text-muted-foreground">
            Manage and explore your uploaded research files
          </p>
        </div>
        <Button onClick={() => setLocation("/upload")} data-testid="button-upload-new">
          <Plus className="mr-2 h-4 w-4" />
          Upload New
        </Button>
      </div>

      {/* Filters */}
      <FilterBar
        filters={filters}
        onFiltersChange={setFilters}
        suggestions={suggestions}
      />

      {/* Documents Grid */}
      {docsLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-32 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredDocuments.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredDocuments.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              chunks={chunksByDocument[doc.id] || []}
              onView={() => setLocation(`/documents/${doc.id}`)}
              onEditTags={() => setLocation(`/documents/${doc.id}`)}
              onExport={() => setExportDocId(doc.id)}
              onDelete={() => setDeleteId(doc.id)}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <Trash2 className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="mb-2 text-lg font-medium">No documents found</h3>
            <p className="mb-4 max-w-sm text-sm text-muted-foreground">
              {filters.search || Object.values(filters).some(v => v && v !== "")
                ? "Try adjusting your filters to see more results"
                : "Upload your first document to get started"}
            </p>
            {!filters.search && (
              <Button onClick={() => setLocation("/upload")} data-testid="button-upload-empty">
                Upload Document
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Document</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the document and all its extracted data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteId) {
                  deleteMutation.mutate(deleteId);
                  setDeleteId(null);
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Export Modal */}
      <ExportModal
        open={!!exportDocId}
        onOpenChange={(open) => !open && setExportDocId(null)}
        chunks={exportChunks}
        onExport={handleExport}
      />
    </div>
  );
}
