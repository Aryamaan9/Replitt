# Investment Research Platform Design Guidelines

## Design Approach

**Selected Approach:** Design System - Material Design 3 (with SaaS dashboard adaptations)

**Rationale:** This is a data-intensive, utility-focused productivity application for professional investment research teams. Material Design 3 provides excellent patterns for information density, table displays, and form interactions while maintaining the clean, minimalist aesthetic requested.

**Key Design Principles:**
- Information clarity over decoration
- Efficient workflows and scanability
- Professional, trust-building aesthetics
- Data density without clutter

---

## Core Design Elements

### A. Typography

**Font Family:** Inter (Google Fonts) - optimized for data displays and UI

**Type Scale:**
- Display/Hero: 2.5rem (40px), font-weight 600
- H1/Page Titles: 1.75rem (28px), font-weight 600
- H2/Section Headers: 1.25rem (20px), font-weight 600
- H3/Card Titles: 1rem (16px), font-weight 600
- Body: 0.875rem (14px), font-weight 400
- Small/Meta: 0.75rem (12px), font-weight 400
- Code/Data: 0.8125rem (13px), font-family 'JetBrains Mono'

### B. Layout System

**Spacing Primitives:** Tailwind units of 2, 3, 4, 6, 8, 12, 16, 20 for consistent rhythm

**Grid Structure:**
- Main container: max-w-screen-2xl with px-6
- Dashboard layout: Sidebar (16rem fixed) + Main content (flex-1)
- Card grids: gap-4 or gap-6 between elements
- Form spacing: space-y-4 for vertical stacks

---

## Component Library

### Navigation & Layout

**Top Navigation Bar:**
- Height: h-16, fixed positioning
- Logo left, global search center, user menu + notifications right
- Divider border-b

**Sidebar Navigation:**
- Width: w-64, sticky positioning
- Primary nav items with icons (left) + labels
- Active state indicator (left border accent)
- Collapsible sections for "Organize by Company/Sector/Theme"

### Core UI Components

**File Upload Zone:**
- Large dashed border drag-and-drop area (min-h-64)
- Center-aligned icon + "Drag files or click to browse" text
- Supported formats badge below
- Upload progress bars with filename, size, percentage
- Multi-file list view with individual cancel buttons

**Document Cards (Library View):**
- Bordered cards with subtle shadow on hover
- Card header: File icon + filename + date
- Middle section: Auto-generated tags as pills (company, sector, theme, content type)
- Footer: Action buttons (View, Edit Tags, Export, Delete)
- Grid layout: grid-cols-1 md:grid-cols-2 xl:grid-cols-3

**Tag System:**
- Pill-shaped badges with rounded-full
- Color-coded categories: Company (blue), Sector (green), Theme (purple), Content Type (amber)
- "+" button to add/override tags
- Autocomplete dropdown appears below input

**Data Tables (Extracted Chunks View):**
- Sticky header row with sortable columns
- Columns: Thumbnail/Preview | Chunk Text (truncated) | Company | Sector | Theme | Content Type | Source (file + page) | Actions
- Row height: h-16 with vertical center alignment
- Alternating row shading for readability
- Inline edit mode for tag columns (click to activate)

**AI Chat Interface:**
- Full-height layout: Messages area (flex-1 overflow-y-auto) + Input area (sticky bottom)
- Message bubbles: User messages (right-aligned, primary background), AI responses (left-aligned, neutral background)
- Source citations: Compact card below each AI response showing file icon, filename, page/sheet, clickable "View source" link
- Input: Textarea with "Ask about your research..." placeholder, send button, attachment icon
- Suggested prompts as chips when chat is empty

**Filters & Search:**
- Top toolbar with search input (w-full md:w-96), filter dropdowns (Company, Sector, Theme, Content Type)
- Selected filters displayed as dismissible pills below toolbar
- "Clear all" button when filters active

**Export Modal:**
- Centered overlay with table preview (first 5 rows)
- Format selector: CSV or Excel (radio buttons)
- Column selection checkboxes
- "Download" primary button

### Forms & Inputs

**Input Fields:**
- Outlined style with label above
- Focus: border accent color, no shadow
- Height: h-10 for standard inputs
- Helper text below in small gray text

**Buttons:**
- Primary: Solid fill, medium weight text, h-10 px-6
- Secondary: Outlined with border
- Icon-only: Square h-10 w-10 with centered icon
- Disabled: Reduced opacity

**Multi-select Tags:**
- Combobox pattern with input + dropdown
- Selected tags as pills inside input field
- Dropdown shows available + suggested options

---

## Dashboard-Specific Patterns

**Dashboard Home:**
- Stats cards row at top (grid-cols-4): Total Documents, Chunks Extracted, Companies Tracked, Recent Activity
- Section: "Recently Uploaded" (card grid, max 6 items)
- Section: "Quick Actions" (Upload, Search, Chat, Export)

**Document Detail Page:**
- Breadcrumb navigation at top
- Left panel (w-2/3): Document preview or extracted chunks list
- Right panel (w-1/3): Metadata card (filename, date, size, format) + Tags card (editable) + Export button

**Chat Page:**
- Split view optional: Document library panel (collapsible, w-80) + Chat interface (flex-1)
- Toggle to show/hide document context

---

## Quality Standards

- All interactive elements have clear hover and focus states
- Loading states for async operations (file processing, AI responses)
- Empty states with helpful CTAs ("No documents yet. Upload your first file")
- Confirmation modals for destructive actions (delete)
- Toast notifications for success/error feedback
- Responsive breakpoints: Mobile (stacked layouts), Tablet (2-col grids), Desktop (full layouts)