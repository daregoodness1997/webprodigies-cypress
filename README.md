# LumenOne

LumenOne is a shared workspace for notes, files, and collaboration. It keeps existing
workspaces, folders, files, authentication, settings, trash, real-time collaboration,
and Supabase data intact.

![LumenOne](./public/lumenone-logo.svg)

## Features

- ✍️ BlockNote block-based document editor with inline title editing
- ☁️ Supabase-backed document saving and Supabase Storage file uploads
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

Apply `migrations/storage_file_attachments.sql` in the Supabase SQL editor to create
the app's storage buckets and policies (attachments, banners, avatars, workspace
logos) for full Supabase Storage hosting.

## Development

```bash
npm install
npm run dev
```
