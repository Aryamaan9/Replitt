import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { FileText, Layers, Building2, TrendingUp, Upload, Search, MessageSquare, Download } from "lucide-react";
import { StatsCard } from "@/components/stats-card";
import { DocumentCard } from "@/components/document-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Document, Chunk } from "@shared/schema";

interface DashboardStats {
  totalDocuments: number;
  totalChunks: number;
  uniqueCompanies: number;
  recentActivity: number;
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/stats"],
  });

  const { data: recentDocuments, isLoading: docsLoading } = useQuery<Document[]>({
    queryKey: ["/api/documents", { limit: 6 }],
  });

  const { data: chunks } = useQuery<Chunk[]>({
    queryKey: ["/api/chunks"],
  });

  // Group chunks by document
  const chunksByDocument = (chunks || []).reduce((acc, chunk) => {
    if (!acc[chunk.documentId]) acc[chunk.documentId] = [];
    acc[chunk.documentId].push(chunk);
    return acc;
  }, {} as Record<string, Chunk[]>);

  // Separate documents by status
  const processingDocs = (recentDocuments || []).filter(d => d.status === "processing");
  const completedDocs = (recentDocuments || []).filter(d => d.status === "completed");
  const failedDocs = (recentDocuments || []).filter(d => d.status === "failed");

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Overview of your investment research data
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statsLoading ? (
          <>
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <Skeleton className="h-20 w-full" />
                </CardContent>
              </Card>
            ))}
          </>
        ) : (
          <>
            <StatsCard
              title="Total Documents"
              value={stats?.totalDocuments || 0}
              description="Uploaded research files"
              icon={FileText}
            />
            <StatsCard
              title="Extracted Chunks"
              value={stats?.totalChunks || 0}
              description="Data segments processed"
              icon={Layers}
            />
            <StatsCard
              title="Companies Tracked"
              value={stats?.uniqueCompanies || 0}
              description="Unique companies in data"
              icon={Building2}
            />
            <StatsCard
              title="Recent Activity"
              value={stats?.recentActivity || 0}
              description="Documents this week"
              icon={TrendingUp}
            />
          </>
        )}
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button asChild data-testid="button-quick-upload">
              <Link href="/upload">
                <Upload className="mr-2 h-4 w-4" />
                Upload Documents
              </Link>
            </Button>
            <Button variant="outline" asChild data-testid="button-quick-search">
              <Link href="/explorer">
                <Search className="mr-2 h-4 w-4" />
                Search Data
              </Link>
            </Button>
            <Button variant="outline" asChild data-testid="button-quick-chat">
              <Link href="/chat">
                <MessageSquare className="mr-2 h-4 w-4" />
                Research Chat
              </Link>
            </Button>
            <Button variant="outline" asChild data-testid="button-quick-export">
              <Link href="/explorer">
                <Download className="mr-2 h-4 w-4" />
                Export Data
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Processing Queue */}
      {processingDocs.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Processing Queue</h2>
            <span className="text-sm text-muted-foreground">{processingDocs.length} pending</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {processingDocs.map((doc) => (
              <DocumentCard
                key={doc.id}
                document={doc}
                chunks={chunksByDocument[doc.id] || []}
                onView={() => window.location.href = `/documents/${doc.id}`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Recently Completed */}
      {completedDocs.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Recently Uploaded</h2>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/documents">View all</Link>
            </Button>
          </div>

          {docsLoading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Card key={i}>
                  <CardContent className="p-6">
                    <Skeleton className="h-32 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {completedDocs.slice(0, 6).map((doc) => (
                <DocumentCard
                  key={doc.id}
                  document={doc}
                  chunks={chunksByDocument[doc.id] || []}
                  onView={() => window.location.href = `/documents/${doc.id}`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* No Documents */}
      {!docsLoading && recentDocuments && recentDocuments.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <FileText className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="mb-2 text-lg font-medium">No documents yet</h3>
            <p className="mb-4 max-w-sm text-sm text-muted-foreground">
              Upload your first research document to start extracting and organizing data
            </p>
            <Button asChild data-testid="button-upload-first">
              <Link href="/upload">
                <Upload className="mr-2 h-4 w-4" />
                Upload Document
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
