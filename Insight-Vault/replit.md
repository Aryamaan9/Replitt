# Investment Research Platform

## Overview

This is a full-stack investment research platform designed for professional teams to upload, process, organize, and query investment documents. The application extracts data from PDFs, Excel files, and images using OCR and AI, then enables semantic search and AI-powered chat interactions with the research content.

Core capabilities include:
- Document upload and processing (PDF, Excel, images)
- AI-powered auto-tagging and content classification
- Semantic search using OpenAI embeddings
- Chat interface for querying research data with citations
- Data export in CSV and Excel formats

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Routing**: Wouter (lightweight client-side routing)
- **State Management**: TanStack React Query for server state
- **UI Components**: shadcn/ui built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming
- **Build Tool**: Vite with React plugin

The frontend follows a page-based structure with reusable components. Pages include Dashboard, Upload, Documents, Chat, and Data Explorer. The design follows Material Design 3 principles adapted for data-intensive SaaS dashboards.

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Runtime**: Node.js with tsx for development
- **API Style**: RESTful JSON endpoints under `/api/`
- **File Uploads**: Multer with disk storage (50MB limit)

The server handles document uploads, processing pipelines, and serves the React frontend in production. Development uses Vite middleware for hot module replacement.

### Database Layer
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema Location**: `shared/schema.ts` (shared between client and server)
- **Migrations**: Drizzle Kit with `db:push` command

Key tables:
- `documents` - Uploaded file metadata and processing status
- `chunks` - Extracted content with embeddings and tags
- `chatMessages` - Conversation history
- `tagSuggestions` - Autocomplete data for tagging

### Document Processing Pipeline
Documents are processed based on type:
- **PDFs**: Text extraction using pdf-parse
- **Excel**: Sheet parsing with xlsx library
- **Images**: OCR using Tesseract.js plus AI image analysis

Each document is split into chunks, which are then:
1. Auto-tagged using GPT for company, sector, theme, and category
2. Embedded using OpenAI text-embedding-3-small model
3. Stored with vector embeddings for semantic search

### AI Integration
- **Provider**: OpenAI (GPT-5 for chat, text-embedding-3-small for vectors)
- **Features**: Content auto-tagging, image analysis, semantic search, chat with citations

## External Dependencies

### AI/ML Services
- **OpenAI API**: Chat completions, embeddings, and image analysis (requires `OPENAI_API_KEY`)

### Database
- **PostgreSQL**: Primary data store (requires `DATABASE_URL`)
- **connect-pg-simple**: Session storage

### Document Processing
- **pdf-parse**: PDF text extraction
- **xlsx**: Excel file parsing
- **tesseract.js**: Browser-based OCR for images

### Export
- **json2csv**: CSV generation
- **xlsx**: Excel export

### Key NPM Packages
- `drizzle-orm` / `drizzle-kit`: Database ORM and migrations
- `@tanstack/react-query`: Server state management
- `wouter`: Client routing
- `multer`: File upload handling
- `zod` / `drizzle-zod`: Schema validation