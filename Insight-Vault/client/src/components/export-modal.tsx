import { useState } from "react";
import { Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Chunk } from "@shared/schema";

interface ExportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chunks: Chunk[];
  onExport: (format: "csv" | "xlsx", selectedColumns: string[]) => Promise<void>;
}

const EXPORT_COLUMNS = [
  { id: "content", label: "Content" },
  { id: "company", label: "Company" },
  { id: "sector", label: "Sector" },
  { id: "theme", label: "Theme" },
  { id: "category", label: "Category" },
  { id: "source", label: "Source Document" },
  { id: "page", label: "Page/Sheet" },
];

export function ExportModal({ open, onOpenChange, chunks, onExport }: ExportModalProps) {
  const [format, setFormat] = useState<"csv" | "xlsx">("csv");
  const [selectedColumns, setSelectedColumns] = useState<string[]>(
    EXPORT_COLUMNS.map((c) => c.id)
  );
  const [isExporting, setIsExporting] = useState(false);

  const toggleColumn = (columnId: string) => {
    if (selectedColumns.includes(columnId)) {
      setSelectedColumns(selectedColumns.filter((c) => c !== columnId));
    } else {
      setSelectedColumns([...selectedColumns, columnId]);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await onExport(format, selectedColumns);
      onOpenChange(false);
    } finally {
      setIsExporting(false);
    }
  };

  // Preview data (first 5 rows)
  const previewData = chunks.slice(0, 5);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            Export Data
          </DialogTitle>
          <DialogDescription>
            Export {chunks.length} extracted chunk{chunks.length !== 1 ? "s" : ""} to a spreadsheet file
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Format Selection */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Export Format</Label>
            <RadioGroup
              value={format}
              onValueChange={(v) => setFormat(v as "csv" | "xlsx")}
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="csv" id="csv" data-testid="radio-csv" />
                <Label htmlFor="csv" className="flex items-center gap-2 cursor-pointer">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  CSV (.csv)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="xlsx" id="xlsx" data-testid="radio-xlsx" />
                <Label htmlFor="xlsx" className="flex items-center gap-2 cursor-pointer">
                  <FileSpreadsheet className="h-4 w-4 text-green-600" />
                  Excel (.xlsx)
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Column Selection */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Include Columns</Label>
            <div className="flex flex-wrap gap-4">
              {EXPORT_COLUMNS.map((column) => (
                <div key={column.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={column.id}
                    checked={selectedColumns.includes(column.id)}
                    onCheckedChange={() => toggleColumn(column.id)}
                    data-testid={`checkbox-column-${column.id}`}
                  />
                  <Label htmlFor={column.id} className="cursor-pointer text-sm">
                    {column.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          {/* Preview */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Preview (first 5 rows)</Label>
            <div className="rounded-md border overflow-auto max-h-48">
              <Table>
                <TableHeader>
                  <TableRow>
                    {selectedColumns.includes("content") && <TableHead>Content</TableHead>}
                    {selectedColumns.includes("company") && <TableHead>Company</TableHead>}
                    {selectedColumns.includes("sector") && <TableHead>Sector</TableHead>}
                    {selectedColumns.includes("theme") && <TableHead>Theme</TableHead>}
                    {selectedColumns.includes("category") && <TableHead>Category</TableHead>}
                    {selectedColumns.includes("source") && <TableHead>Source</TableHead>}
                    {selectedColumns.includes("page") && <TableHead>Page</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewData.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={selectedColumns.length}
                        className="text-center text-muted-foreground"
                      >
                        No data to preview
                      </TableCell>
                    </TableRow>
                  ) : (
                    previewData.map((chunk) => (
                      <TableRow key={chunk.id}>
                        {selectedColumns.includes("content") && (
                          <TableCell className="max-w-[200px] truncate">
                            {chunk.content.substring(0, 50)}...
                          </TableCell>
                        )}
                        {selectedColumns.includes("company") && (
                          <TableCell>{chunk.company || "-"}</TableCell>
                        )}
                        {selectedColumns.includes("sector") && (
                          <TableCell>{chunk.sector || "-"}</TableCell>
                        )}
                        {selectedColumns.includes("theme") && (
                          <TableCell>{chunk.theme || "-"}</TableCell>
                        )}
                        {selectedColumns.includes("category") && (
                          <TableCell>{chunk.category || "-"}</TableCell>
                        )}
                        {selectedColumns.includes("source") && (
                          <TableCell>{chunk.documentId}</TableCell>
                        )}
                        {selectedColumns.includes("page") && (
                          <TableCell>
                            {chunk.pageNumber || chunk.sheetName || "-"}
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-export">
            Cancel
          </Button>
          <Button
            onClick={handleExport}
            disabled={selectedColumns.length === 0 || isExporting}
            data-testid="button-confirm-export"
          >
            {isExporting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Exporting...
              </>
            ) : (
              <>
                <Download className="mr-2 h-4 w-4" />
                Download {format.toUpperCase()}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
