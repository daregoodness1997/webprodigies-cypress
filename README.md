# LumenOne

LumenOne is a shared workspace for notes, files, and collaboration. It keeps existing
workspaces, folders, files, authentication, settings, trash, real-time collaboration,
and Supabase data intact.

![LumenOne](./public/lumenone-logo.svg)

## Features

- ✍️ BlockNote block-based document editor with inline title editing
- ☁️ Supabase-backed document saving and Supabase Storage file uploads
- 📤 Upload images, PDFs, documents, audio and video straight into any folder with drag-and-drop, in-app previews, downloads, and delete
- 🎯 Goals & daily checklist page with daily, weekly, and monthly goals plus per-day checklists
- 🔎 Workspace-only Research Assistant that searches your real notes and files
- 📁 Folders and files that auto-open when newly created
- 🟢 Real-time collaboration, live block sync, and presence avatars
- 🗑️ Move to trash and restore
- 🌙 Light and dark themes (light by default)
- 😜 Custom emoji picker and workspace/file banners
- 🔐 Supabase authentication and row-level security
- 📱 Responsive design with sidebar, top bar, and contextual assistant panel

## Environment variables

Copy `.env.example` to `.env.local` and fill in your Supabase and database values.
`NEXT_PUBLIC_SUPABASE_ATTACHMENTS_BUCKET` is optional and defaults to the
`file-attachments` bucket (with a fallback to the existing `file-banners` bucket).
When no storage bucket exists yet, attachments up to 2MB are embedded in the
Supabase document payload so uploads still persist.

## Supabase migrations and storage

Supabase CLI migrations live in `supabase/migrations/`. They are the source of truth
for hosted Supabase changes and include the LumenOne baseline schema plus the four
storage buckets used by the app:

- `file-attachments` — BlockNote document uploads and attachments
- `file-banners` — workspace, folder, and file banners
- `avatars` — user profile pictures
- `workspace-logos` — workspace logos

Link the project once, then apply pending migrations:

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push --remote
```

`supabase/migrations/20261218120000_folder_uploads_goals_checklists.sql` adds the
tables used by folder uploads, goals, and daily checklists. The app also creates
these tables on first use when they are missing, so the features work right away;
applying the migration keeps hosted Supabase deployments fully in sync.

The older Drizzle-generated SQL in `migrations/` remains for local Drizzle tooling.
`migrations/storage_file_attachments.sql` is kept as a convenience copy of the
storage migration for environments that apply SQL manually.

## Development

```bash
npm install
npm run dev
```
