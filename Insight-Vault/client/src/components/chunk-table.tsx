import { useState } from "react";
import { FileText, Edit2, Check, X, Download, ChevronDown, ChevronUp } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import type { Chunk, Document } from "@shared/schema";
import { CONTENT_CATEGORIES } from "@shared/schema";

interface ChunkTableProps {
  chunks: Chunk[];
  documents: Record<string, Document>;
  selectedChunks?: string[];
  onSelectionChange?: (ids: string[]) => void;
  onUpdateChunk?: (id: string, updates: Partial<Chunk>) => Promise<void>;
  onExportChunk?: (chunk: Chunk) => void;
  tagSuggestions?: {
    companies: string[];
    sectors: string[];
    themes: string[];
  };
}

export function ChunkTable({
  chunks,
  documents,
  selectedChunks = [],
  onSelectionChange,
  onUpdateChunk,
  onExportChunk,
  tagSuggestions = { companies: [], sectors: [], themes: [] },
}: ChunkTableProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Partial<Chunk>>({});
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const handleSelectAll = () => {
    if (selectedChunks.length === chunks.length) {
      onSelectionChange?.([]);
    } else {
      onSelectionChange?.(chunks.map((c) => c.id));
    }
  };

  const handleSelectOne = (id: string) => {
    if (selectedChunks.includes(id)) {
      onSelectionChange?.(selectedChunks.filter((cid) => cid !== id));
    } else {
      onSelectionChange?.([...selectedChunks, id]);
    }
  };

  const handleStartEdit = (chunk: Chunk) => {
    setEditingId(chunk.id);
    setEditValues({
      company: chunk.company || "",
      sector: chunk.sector || "",
      theme: chunk.theme || "",
      category: chunk.category || "",
    });
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    await onUpdateChunk?.(editingId, { ...editValues, isManuallyTagged: true });
    setEditingId(null);
    setEditValues({});
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditValues({});
  };

  const toggleExpand = (id: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRows(newExpanded);
  };

  const getConfidenceColor = (confidence: number | null) => {
    if (!confidence) return "text-muted-foreground";
    if (confidence >= 0.8) return "text-green-600 dark:text-green-400";
    if (confidence >= 0.5) return "text-amber-600 dark:text-amber-400";
    return "text-red-600 dark:text-red-400";
  };

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead className="w-10">
              <Checkbox
                checked={chunks.length > 0 && selectedChunks.length === chunks.length}
                onCheckedChange={handleSelectAll}
                data-testid="checkbox-select-all"
              />
            </TableHead>
            <TableHead className="w-10"></TableHead>
            <TableHead className="min-w-[200px]">Content</TableHead>
            <TableHead className="w-[120px]">Company</TableHead>
            <TableHead className="w-[120px]">Sector</TableHead>
            <TableHead className="w-[120px]">Theme</TableHead>
            <TableHead className="w-[120px]">Category</TableHead>
            <TableHead className="w-[140px]">Source</TableHead>
            <TableHead className="w-[80px]">Confidence</TableHead>
            <TableHead className="w-[100px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {chunks.length === 0 ? (
            <TableRow>
              <TableCell colSpan={10} className="h-24 text-center text-muted-foreground">
                No chunks to display. Upload documents to see extracted content.
              </TableCell>
            </TableRow>
          ) : (
            chunks.map((chunk) => {
              const doc = documents[chunk.documentId];
              const isEditing = editingId === chunk.id;
              const isExpanded = expandedRows.has(chunk.id);

              return (
                <Collapsible key={chunk.id} asChild open={isExpanded}>
                  <>
                    <TableRow
                      className={cn(
                        "group",
                        selectedChunks.includes(chunk.id) && "bg-muted/50"
                      )}
                      data-testid={`row-chunk-${chunk.id}`}
                    >
                      <TableCell>
                        <Checkbox
                          checked={selectedChunks.includes(chunk.id)}
                          onCheckedChange={() => handleSelectOne(chunk.id)}
                          data-testid={`checkbox-chunk-${chunk.id}`}
                        />
                      </TableCell>
                      <TableCell>
                        <CollapsibleTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => toggleExpand(chunk.id)}
                            data-testid={`button-expand-${chunk.id}`}
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </Button>
                        </CollapsibleTrigger>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className={cn(
                              chunk.contentType === "table" && "border-green-500 text-green-600",
                              chunk.contentType === "text" && "border-blue-500 text-blue-600",
                              chunk.contentType === "image_text" && "border-purple-500 text-purple-600"
                            )}
                          >
                            {chunk.contentType}
                          </Badge>
                          <span className="truncate text-sm max-w-[200px]">
                            {chunk.content.substring(0, 80)}...
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {isEditing ? (
                          <Input
                            value={editValues.company || ""}
                            onChange={(e) =>
                              setEditValues({ ...editValues, company: e.target.value })
                            }
                            list="companies"
                            className="h-8"
                            data-testid={`input-company-${chunk.id}`}
                          />
                        ) : chunk.company ? (
                          <Badge variant="secondary" className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                            {chunk.company}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {isEditing ? (
                          <Input
                            value={editValues.sector || ""}
                            onChange={(e) =>
                              setEditValues({ ...editValues, sector: e.target.value })
                            }
                            list="sectors"
                            className="h-8"
                            data-testid={`input-sector-${chunk.id}`}
                          />
                        ) : chunk.sector ? (
                          <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                            {chunk.sector}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {isEditing ? (
                          <Input
                            value={editValues.theme || ""}
                            onChange={(e) =>
                              setEditValues({ ...editValues, theme: e.target.value })
                            }
                            list="themes"
                            className="h-8"
                            data-testid={`input-theme-${chunk.id}`}
                          />
                        ) : chunk.theme ? (
                          <Badge variant="secondary" className="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
                            {chunk.theme}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {isEditing ? (
                          <Select
                            value={editValues.category || ""}
                            onValueChange={(value) =>
                              setEditValues({ ...editValues, category: value })
                            }
                          >
                            <SelectTrigger className="h-8" data-testid={`select-category-${chunk.id}`}>
                              <SelectValue placeholder="Select..." />
                            </SelectTrigger>
                            <SelectContent>
                              {CONTENT_CATEGORIES.map((cat) => (
                                <SelectItem key={cat} value={cat}>
                                  {cat}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : chunk.category ? (
                          <Badge variant="secondary" className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                            {chunk.category}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                          <div className="text-xs">
                            <div className="truncate max-w-[100px]" title={doc?.originalName}>
                              {doc?.originalName || "Unknown"}
                            </div>
                            <div className="text-muted-foreground">
                              {chunk.pageNumber && `p.${chunk.pageNumber}`}
                              {chunk.sheetName && chunk.sheetName}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {chunk.confidence !== null ? (
                          <div className="flex items-center gap-1">
                            <span className={cn("text-xs font-medium", getConfidenceColor(chunk.confidence))}>
                              {Math.round((chunk.confidence || 0) * 100)}%
                            </span>
                            {chunk.isManuallyTagged && (
                              <Badge variant="outline" className="text-[10px]">
                                Manual
                              </Badge>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {isEditing ? (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={handleSaveEdit}
                                data-testid={`button-save-${chunk.id}`}
                              >
                                <Check className="h-4 w-4 text-green-600" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={handleCancelEdit}
                                data-testid={`button-cancel-${chunk.id}`}
                              >
                                <X className="h-4 w-4 text-destructive" />
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleStartEdit(chunk)}
                                data-testid={`button-edit-${chunk.id}`}
                              >
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              {chunk.tableData && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => onExportChunk?.(chunk)}
                                  data-testid={`button-export-chunk-${chunk.id}`}
                                >
                                  <Download className="h-4 w-4" />
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                    <CollapsibleContent asChild>
                      <TableRow className="bg-muted/30">
                        <TableCell colSpan={10} className="p-4">
                          <div className="space-y-2">
                            <div className="text-sm font-medium">Full Content:</div>
                            <div className="whitespace-pre-wrap text-sm text-muted-foreground bg-background rounded-md p-3 max-h-48 overflow-auto">
                              {chunk.content}
                            </div>
                            {chunk.tableData && (
                              <div className="mt-4">
                                <div className="text-sm font-medium mb-2">Table Preview:</div>
                                <div className="overflow-auto bg-background rounded-md p-3 max-h-64">
                                  <pre className="text-xs font-mono">
                                    {JSON.stringify(chunk.tableData, null, 2)}
                                  </pre>
                                </div>
                              </div>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    </CollapsibleContent>
                  </>
                </Collapsible>
              );
            })
          )}
        </TableBody>
      </Table>

      {/* Datalists for autocomplete */}
      <datalist id="companies">
        {tagSuggestions.companies.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <datalist id="sectors">
        {tagSuggestions.sectors.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <datalist id="themes">
        {tagSuggestions.themes.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
    </div>
  );
}
