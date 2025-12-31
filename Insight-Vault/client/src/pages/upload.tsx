import { useLocation } from "wouter";
import { FileUploadZone } from "@/components/file-upload-zone";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { FileText, Table2, Image, Sparkles, Info } from "lucide-react";
import { queryClient } from "@/lib/queryClient";

export default function Upload() {
  const [, setLocation] = useLocation();

  const handleUploadComplete = () => {
    // Invalidate queries to refresh data
    queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
    queryClient.invalidateQueries({ queryKey: ["/api/chunks"] });
    queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Upload Documents</h1>
        <p className="text-muted-foreground">
          Upload research files to extract and organize investment data
        </p>
      </div>

      {/* Upload Zone */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">File Upload</CardTitle>
          <CardDescription>
            Drag and drop files or click to browse. We support Excel, PDF, and image files.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FileUploadZone onUploadComplete={handleUploadComplete} />
        </CardContent>
      </Card>

      {/* Features Info */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="flex gap-4 p-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900/30">
              <Table2 className="h-5 w-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h3 className="font-medium">Excel Processing</h3>
              <p className="text-sm text-muted-foreground">
                Extracts multiple tables per sheet, handles merged cells, and processes embedded images
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex gap-4 p-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-100 dark:bg-red-900/30">
              <FileText className="h-5 w-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <h3 className="font-medium">PDF Extraction</h3>
              <p className="text-sm text-muted-foreground">
                Parses text content, tables, and uses OCR for scanned pages and embedded images
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex gap-4 p-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30">
              <Image className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h3 className="font-medium">Image Analysis</h3>
              <p className="text-sm text-muted-foreground">
                OCR technology extracts text and tables from screenshots and images
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex gap-4 p-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-purple-100 dark:bg-purple-900/30">
              <Sparkles className="h-5 w-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <h3 className="font-medium">AI Auto-Tagging</h3>
              <p className="text-sm text-muted-foreground">
                Automatically classifies content by company, sector, theme, and content type
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tips */}
      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Tips for best results</AlertTitle>
        <AlertDescription>
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm">
            <li>Use clear, high-resolution images for best OCR accuracy</li>
            <li>Excel files with structured tables work best for data extraction</li>
            <li>PDF files with selectable text are processed faster than scanned documents</li>
            <li>You can upload multiple files at once - they'll be processed in parallel</li>
          </ul>
        </AlertDescription>
      </Alert>
    </div>
  );
}
