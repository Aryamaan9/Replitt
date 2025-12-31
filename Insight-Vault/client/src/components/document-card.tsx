import { FileText, FileSpreadsheet, Image, MoreVertical, Trash2, Download, Eye, Tag, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDistanceToNow } from "date-fns";
import type { Document, Chunk } from "@shared/schema";

interface DocumentCardProps {
  document: Document;
  chunks?: Chunk[];
  onView?: () => void;
  onEditTags?: () => void;
  onExport?: () => void;
  onDelete?: () => void;
}

export function DocumentCard({
  document,
  chunks = [],
  onView,
  onEditTags,
  onExport,
  onDelete,
}: DocumentCardProps) {
  const getFileIcon = () => {
    if (document.mimeType.includes("pdf")) {
      return <FileText className="h-5 w-5 text-red-500" />;
    }
    if (document.mimeType.includes("spreadsheet") || document.mimeType.includes("excel")) {
      return <FileSpreadsheet className="h-5 w-5 text-green-500" />;
    }
    if (document.mimeType.includes("image")) {
      return <Image className="h-5 w-5 text-blue-500" />;
    }
    return <FileText className="h-5 w-5 text-muted-foreground" />;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Extract unique tags from chunks
  const companies = Array.from(new Set(chunks.map((c) => c.company).filter(Boolean))) as string[];
  const sectors = Array.from(new Set(chunks.map((c) => c.sector).filter(Boolean))) as string[];
  const themes = Array.from(new Set(chunks.map((c) => c.theme).filter(Boolean))) as string[];
  const categories = Array.from(new Set(chunks.map((c) => c.category).filter(Boolean))) as string[];

  const statusColor = {
    processing: "bg-amber-500",
    completed: "bg-green-500",
    failed: "bg-red-500",
  }[document.status] || "bg-gray-500";

  return (
    <Card className="hover-elevate group" data-testid={`card-document-${document.id}`}>
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-muted">
            {getFileIcon()}
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold" title={document.originalName}>
              {document.originalName}
            </h3>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{formatFileSize(document.size)}</span>
              <span>•</span>
              <span>{formatDistanceToNow(new Date(document.uploadedAt), { addSuffix: true })}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {document.status === "processing" ? (
            <Loader2 className="h-4 w-4 animate-spin text-amber-500" title="Processing" data-testid={`loader-${document.id}`} />
          ) : (
            <div className={`h-2 w-2 rounded-full ${statusColor}`} title={document.status} />
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" data-testid={`button-document-menu-${document.id}`}>
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onView} data-testid={`button-view-${document.id}`}>
                <Eye className="mr-2 h-4 w-4" />
                View Details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onEditTags} data-testid={`button-edit-tags-${document.id}`}>
                <Tag className="mr-2 h-4 w-4" />
                Edit Tags
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onExport} data-testid={`button-export-${document.id}`}>
                <Download className="mr-2 h-4 w-4" />
                Export Data
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={onDelete}
                className="text-destructive focus:text-destructive"
                data-testid={`button-delete-${document.id}`}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {document.status === "processing" ? (
          <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>Extracting data...</span>
          </div>
        ) : document.status === "failed" ? (
          <div className="text-xs text-destructive">Processing failed</div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{chunks.length} chunks extracted</span>
            {document.pageCount && <span>• {document.pageCount} pages</span>}
            {document.sheetCount && <span>• {document.sheetCount} sheets</span>}
          </div>
        )}

        {(companies.length > 0 || sectors.length > 0 || themes.length > 0 || categories.length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {companies.slice(0, 2).map((company) => (
              <Badge key={company} variant="secondary" className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                {company}
              </Badge>
            ))}
            {sectors.slice(0, 2).map((sector) => (
              <Badge key={sector} variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                {sector}
              </Badge>
            ))}
            {themes.slice(0, 2).map((theme) => (
              <Badge key={theme} variant="secondary" className="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
                {theme}
              </Badge>
            ))}
            {categories.slice(0, 2).map((category) => (
              <Badge key={category} variant="secondary" className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                {category}
              </Badge>
            ))}
            {(companies.length + sectors.length + themes.length + categories.length > 8) && (
              <Badge variant="outline">
                +{companies.length + sectors.length + themes.length + categories.length - 8} more
              </Badge>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
