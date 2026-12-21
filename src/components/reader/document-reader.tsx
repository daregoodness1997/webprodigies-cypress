'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { v4 } from 'uuid';
import {
  ArrowLeft,
  Download,
  File as FileIcon,
  Highlighter,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
  PencilLine,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';

import PdfReader from '@/components/reader/pdf-reader';
import TextReader from '@/components/reader/text-reader';
import { useToast } from '@/components/ui/use-toast';
import {
  ANNOTATION_COLORS,
  AnnotationColor,
  DocumentAnnotation,
  getHighlightColor,
  HIGHLIGHT_COLORS,
  ReaderSelection,
} from '@/lib/annotations';
import {
  createAnnotation,
  deleteAnnotation,
  updateAnnotation,
} from '@/lib/supabase/annotations';
import {
  formatBytes,
  getUploadKind,
  getUploadKindLabel,
} from '@/lib/file-utils';
import { FolderUpload } from '@/lib/supabase/supabase.types';
import { cn } from '@/lib/utils';

interface DocumentReaderProps {
  workspaceId: string;
  folderId: string;
  folderTitle: string;
  upload: FolderUpload;
  initialAnnotations: DocumentAnnotation[];
}

const nowIso = () => new Date().toISOString();

const ColorDots: React.FC<{
  value: AnnotationColor;
  onChange: (color: AnnotationColor) => void;
  size?: 'sm' | 'md';
  disabled?: boolean;
}> = ({ value, onChange, size = 'md', disabled }) => (
  <div className="flex items-center gap-1">
    {ANNOTATION_COLORS.map((color) => {
      const swatch = HIGHLIGHT_COLORS[color];
      const active = value === color;
      return (
        <button
          key={color}
          type="button"
          disabled={disabled}
          title={swatch.label}
          aria-label={`${swatch.label} highlight`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onChange(color)}
          className={cn(
            'rounded-full transition-transform disabled:opacity-50',
            size === 'sm' ? 'h-4 w-4' : 'h-5 w-5',
            active
              ? 'scale-110 ring-2 ring-ink/50 ring-offset-1 ring-offset-surface'
              : 'hover:scale-110 ring-1 ring-black/10'
          )}
          style={{ backgroundColor: swatch.dot }}
        />
      );
    })}
  </div>
);

interface AnnotationCardProps {
  annotation: DocumentAnnotation;
  active: boolean;
  autoEdit: boolean;
  onActivate: () => void;
  onDelete: () => void;
  onSaveBody: (body: string) => void;
  onChangeColor: (color: AnnotationColor) => void;
}

const AnnotationCard: React.FC<AnnotationCardProps> = ({
  annotation,
  active,
  autoEdit,
  onActivate,
  onDelete,
  onSaveBody,
  onChangeColor,
}) => {
  const [draft, setDraft] = useState(annotation.body || '');
  const [editing, setEditing] = useState(autoEdit);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const color = getHighlightColor(annotation.color);

  useEffect(() => {
    setDraft(annotation.body || '');
  }, [annotation.body]);

  useEffect(() => {
    if (!autoEdit) return;
    setEditing(true);
    const timer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [autoEdit]);

  const hasQuote = !!annotation.quote;
  const isNote = annotation.kind === 'note';
  const showEditor = isNote || editing || !!annotation.body;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onActivate}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onActivate();
        }
      }}
      className={cn(
        'group cursor-pointer rounded-xl border bg-surface p-3 text-left transition-colors',
        active
          ? 'border-brand/50 shadow-card'
          : 'border-line/80 hover:border-line hover:bg-ink/[0.015]'
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/10"
            style={{ backgroundColor: color.dot }}
          />
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {isNote ? 'Note' : 'Highlight'}
          </span>
          {typeof annotation.page === 'number' && (
            <span className="rounded-full bg-ink/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
              p. {annotation.page}
            </span>
          )}
        </div>
        <button
          type="button"
          title="Delete"
          aria-label="Delete annotation"
          onClick={(event) => {
            event.stopPropagation();
            onDelete();
          }}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {hasQuote && !isNote && (
        <blockquote
          className="mb-2 border-l-2 py-0.5 pl-2.5 text-[12.5px] leading-relaxed text-ink/85"
          style={{ borderColor: color.dot, backgroundColor: color.fill }}
        >
          <span className="line-clamp-4 break-words">{annotation.quote}</span>
        </blockquote>
      )}

      {showEditor ? (
        <textarea
          ref={textareaRef}
          value={draft}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            if (isNote || draft.trim() || !annotation.body) {
              onSaveBody(draft);
            }
            if (!isNote && !draft.trim()) setEditing(false);
          }}
          placeholder={
            isNote ? 'Write your note…' : 'Add a note about this highlight…'
          }
          rows={isNote ? 3 : 2}
          className="w-full resize-y rounded-lg border border-line/80 bg-surface-muted/60 px-2.5 py-2 text-[12.5px] leading-relaxed text-ink outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-brand/50 focus:bg-surface"
        />
      ) : (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            setEditing(true);
            window.setTimeout(() => textareaRef.current?.focus(), 0);
          }}
          className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground transition-colors hover:text-ink"
        >
          <PencilLine className="h-3 w-3" />
          Add a note
        </button>
      )}

      <div
        className="mt-2 flex items-center justify-between"
        onClick={(event) => event.stopPropagation()}
      >
        <ColorDots
          value={annotation.color}
          onChange={onChangeColor}
          size="sm"
        />
        {hasQuote && isNote && (
          <span className="max-w-[55%] truncate text-[10.5px] italic text-muted-foreground">
            “{annotation.quote}”
          </span>
        )}
      </div>
    </div>
  );
};

const DocumentReader: React.FC<DocumentReaderProps> = ({
  workspaceId,
  folderId,
  folderTitle,
  upload,
  initialAnnotations,
}) => {
  const supabase = createClientComponentClient();
  const { toast } = useToast();
  const [annotations, setAnnotations] =
    useState<DocumentAnnotation[]>(initialAnnotations);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [autoEditId, setAutoEditId] = useState<string | null>(null);
  const [pendingSelection, setPendingSelection] =
    useState<ReaderSelection | null>(null);
  const [noteSelection, setNoteSelection] = useState<ReaderSelection | null>(
    null
  );
  const [noteDraft, setNoteDraft] = useState('');
  const [noteColor, setNoteColor] = useState<AnnotationColor>('yellow');
  const [savingNote, setSavingNote] = useState(false);
  const [showPanel, setShowPanel] = useState(true);
  const viewerRef = useRef<HTMLDivElement>(null);
  const noteInputRef = useRef<HTMLTextAreaElement>(null);
  const annotationsRef = useRef(annotations);
  annotationsRef.current = annotations;

  const kind = useMemo(
    () => getUploadKind(upload.mimeType, upload.name),
    [upload.mimeType, upload.name]
  );

  const publicUrl = useMemo(
    () =>
      supabase.storage
        .from(upload.bucket || 'file-attachments')
        .getPublicUrl(upload.storagePath).data.publicUrl,
    [supabase, upload.bucket, upload.storagePath]
  );

  const downloadUrl = useMemo(
    () =>
      supabase.storage
        .from(upload.bucket || 'file-attachments')
        .getPublicUrl(upload.storagePath, { download: upload.name }).data
        .publicUrl,
    [supabase, upload.bucket, upload.storagePath, upload.name]
  );

  const backHref = `/dashboard/${workspaceId}/${folderId}`;

  // Hide the floating highlight toolbar whenever the user clears the selection.
  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || !selection.toString().trim()) {
        setPendingSelection(null);
      }
    };
    document.addEventListener('selectionchange', handleSelectionChange);
    return () =>
      document.removeEventListener('selectionchange', handleSelectionChange);
  }, []);

  const focusAnnotation = useCallback((annotation: DocumentAnnotation) => {
    setActiveId(annotation.id);
    window.setTimeout(() => {
      const root = viewerRef.current;
      if (!root) return;
      let target = root.querySelector<HTMLElement>(
        `[data-reader-highlight="${annotation.id}"]`
      );
      if (!target && typeof annotation.page === 'number') {
        target = root.querySelector<HTMLElement>(
          `[data-pdf-page="${annotation.page}"]`
        );
      }
      target?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }, 80);
  }, []);

  const persistNew = useCallback(
    async (
      input: Omit<DocumentAnnotation, 'createdAt' | 'updatedAt'>
    ): Promise<DocumentAnnotation | null> => {
      const timestamp = nowIso();
      const optimistic: DocumentAnnotation = {
        ...input,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      setAnnotations((prev) => [...prev, optimistic]);
      const result = await createAnnotation({
        id: input.id,
        workspaceId: input.workspaceId,
        uploadId: input.uploadId,
        kind: input.kind,
        color: input.color,
        page: input.page,
        quote: input.quote,
        body: input.body,
        anchor: input.anchor,
      });
      if (result.error || !result.data) {
        setAnnotations((prev) =>
          prev.filter((entry) => entry.id !== optimistic.id)
        );
        toast({
          title: 'Could not save',
          description: result.error || 'Please try again.',
          variant: 'destructive',
        });
        return null;
      }
      const saved = result.data;
      setAnnotations((prev) =>
        prev.map((entry) => (entry.id === optimistic.id ? saved : entry))
      );
      return saved;
    },
    [toast]
  );

  const clearBrowserSelection = () => {
    try {
      window.getSelection()?.removeAllRanges();
    } catch {
      // Selection API unavailable.
    }
  };

  const handleSelect = useCallback((selection: ReaderSelection) => {
    setPendingSelection(selection);
  }, []);

  const handleCreateHighlight = useCallback(
    async (color: AnnotationColor) => {
      const selection = pendingSelection;
      if (!selection) return;
      setPendingSelection(null);
      clearBrowserSelection();
      const id = v4();
      await persistNew({
        id,
        workspaceId,
        uploadId: upload.id,
        kind: 'highlight',
        color,
        page: selection.page,
        quote: selection.quote,
        body: null,
        anchor: selection.anchor,
      });
      setActiveId(id);
      setAutoEditId(id);
      setShowPanel(true);
    },
    [pendingSelection, persistNew, workspaceId, upload.id]
  );

  const handleStartSelectionNote = useCallback(() => {
    const selection = pendingSelection;
    if (!selection) return;
    setNoteSelection(selection);
    setPendingSelection(null);
    clearBrowserSelection();
    setShowPanel(true);
    window.setTimeout(() => {
      noteInputRef.current?.focus();
    }, 60);
  }, [pendingSelection]);

  const handleSaveNewNote = useCallback(async () => {
    const body = noteDraft.trim();
    if (!body || savingNote) return;
    setSavingNote(true);
    const selection = noteSelection;
    setNoteDraft('');
    setNoteSelection(null);
    const saved = await persistNew({
      id: v4(),
      workspaceId,
      uploadId: upload.id,
      kind: 'note',
      color: noteColor,
      page: selection?.page ?? null,
      quote: selection?.quote ?? null,
      body,
      anchor: selection?.anchor ?? null,
    });
    setSavingNote(false);
    if (saved) {
      setActiveId(saved.id);
      setAutoEditId(null);
    }
  }, [
    noteDraft,
    noteColor,
    noteSelection,
    savingNote,
    persistNew,
    workspaceId,
    upload.id,
  ]);

  const handleSaveBody = useCallback(
    async (annotationId: string, body: string) => {
      const previous = annotations.find((entry) => entry.id === annotationId);
      if (!previous) return;
      const nextBody = body.trim() ? body.trim() : null;
      if ((previous.body ?? null) === nextBody) return;
      setAnnotations((prev) =>
        prev.map((entry) =>
          entry.id === annotationId ? { ...entry, body: nextBody } : entry
        )
      );
      const result = await updateAnnotation(annotationId, { body: nextBody });
      if (result.error || !result.data) {
        // The annotation may have been deleted while the save was in flight.
        if (!annotationsRef.current.some((entry) => entry.id === annotationId)) {
          return;
        }
        setAnnotations((prev) =>
          prev.map((entry) =>
            entry.id === annotationId ? previous : entry
          )
        );
        toast({
          title: 'Could not save note',
          description: result.error || 'Please try again.',
          variant: 'destructive',
        });
        return;
      }
      const saved = result.data;
      setAnnotations((prev) =>
        prev.map((entry) => (entry.id === annotationId ? saved : entry))
      );
    },
    [annotations, toast]
  );

  const handleChangeColor = useCallback(
    async (annotationId: string, color: AnnotationColor) => {
      const previous = annotations.find((entry) => entry.id === annotationId);
      if (!previous || previous.color === color) return;
      setAnnotations((prev) =>
        prev.map((entry) =>
          entry.id === annotationId ? { ...entry, color } : entry
        )
      );
      const result = await updateAnnotation(annotationId, { color });
      if (result.error || !result.data) {
        if (!annotationsRef.current.some((entry) => entry.id === annotationId)) {
          return;
        }
        setAnnotations((prev) =>
          prev.map((entry) =>
            entry.id === annotationId ? previous : entry
          )
        );
        toast({
          title: 'Could not change colour',
          description: result.error || 'Please try again.',
          variant: 'destructive',
        });
        return;
      }
      const saved = result.data;
      setAnnotations((prev) =>
        prev.map((entry) => (entry.id === annotationId ? saved : entry))
      );
    },
    [annotations, toast]
  );

  const handleDelete = useCallback(
    async (annotationId: string) => {
      const previous = annotations.find((entry) => entry.id === annotationId);
      if (!previous) return;
      setAnnotations((prev) =>
        prev.filter((entry) => entry.id !== annotationId)
      );
      if (activeId === annotationId) setActiveId(null);
      const result = await deleteAnnotation(annotationId);
      if (result.error) {
        if (!annotationsRef.current.some((entry) => entry.id === annotationId)) {
          setAnnotations((prev) =>
            [...prev, previous].sort((a, b) =>
              a.createdAt.localeCompare(b.createdAt)
            )
          );
        }
        toast({
          title: 'Could not delete',
          description: result.error,
          variant: 'destructive',
        });
      }
    },
    [annotations, activeId, toast]
  );

  const orderedAnnotations = useMemo(
    () =>
      [...annotations].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [annotations]
  );

  const toolbarStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (!pendingSelection) return undefined;
    if (typeof window === 'undefined') return undefined;
    const width = 236;
    const rect = pendingSelection.rect;
    if (!rect) {
      return {
        left: Math.max(8, window.innerWidth / 2 - width / 2),
        top: 76,
      };
    }
    const left = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - width - 8)
    );
    const preferredTop = rect.top - 48;
    const top = preferredTop >= 8 ? preferredTop : rect.bottom + 10;
    return { left, top };
  }, [pendingSelection]);

  const renderViewer = () => {
    switch (kind) {
      case 'pdf':
        return (
          <PdfReader
            url={publicUrl}
            annotations={annotations}
            activeAnnotationId={activeId}
            onSelect={handleSelect}
          />
        );
      case 'text':
      case 'document':
        return (
          <TextReader
            upload={upload}
            url={publicUrl}
            annotations={annotations}
            activeAnnotationId={activeId}
            onSelect={handleSelect}
          />
        );
      case 'image':
        return (
          <div className="flex min-h-full items-center justify-center p-4 sm:p-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={publicUrl}
              alt={upload.name}
              className="max-h-full max-w-full rounded-lg object-contain shadow-card"
            />
          </div>
        );
      case 'video':
        return (
          <div className="flex min-h-full items-center justify-center bg-black p-2 sm:p-6">
            <video
              src={publicUrl}
              controls
              className="max-h-[80vh] w-full rounded-lg"
            />
          </div>
        );
      case 'audio':
        return (
          <div className="flex min-h-full items-center justify-center p-6">
            <div className="surface-card w-full max-w-md p-6">
              <p className="mb-3 truncate text-[13px] font-medium text-ink">
                {upload.name}
              </p>
              <audio src={publicUrl} controls className="w-full" />
            </div>
          </div>
        );
      default:
        return (
          <div className="flex min-h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <FileIcon className="h-9 w-9 text-muted-foreground/60" />
            <p className="text-[13px] font-medium text-ink">
              No in-reader preview for this file type
            </p>
            <p className="max-w-[320px] text-xs leading-relaxed text-muted-foreground">
              Download the file to open it in an app on your device. You can
              still keep notes alongside it in the panel.
            </p>
          </div>
        );
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-line/70 px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href={backHref}
            title={`Back to ${folderTitle}`}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ink">
              {upload.name}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {folderTitle} · {getUploadKindLabel(kind, upload.name)} ·{' '}
              {formatBytes(Number(upload.size))}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <a
            href={downloadUrl}
            download={upload.name}
            target="_blank"
            rel="noreferrer"
            title="Download"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink sm:px-2.5"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Download</span>
          </a>
          <button
            type="button"
            onClick={() => setShowPanel((value) => !value)}
            title="Notes & highlights"
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium transition-colors sm:px-3',
              showPanel
                ? 'bg-ink/[0.06] text-ink'
                : 'text-muted-foreground hover:bg-ink/5 hover:text-ink'
            )}
          >
            {showPanel ? (
              <PanelRightClose className="h-3.5 w-3.5" />
            ) : (
              <PanelRightOpen className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Notes</span>
            <span className="rounded-full bg-ink/[0.07] px-1.5 text-[10.5px] font-semibold leading-4 text-muted-foreground">
              {annotations.length}
            </span>
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div
          ref={viewerRef}
          className="relative min-h-0 flex-1 overflow-auto bg-surface-muted"
        >
          {renderViewer()}
        </div>

        {showPanel && (
          <aside className="flex h-[46%] min-h-0 w-full shrink-0 flex-col border-t border-line/70 bg-surface lg:h-auto lg:w-[336px] lg:border-l lg:border-t-0">
            <div className="shrink-0 space-y-2.5 border-b border-line/70 p-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                  Add a note
                </p>
                <ColorDots value={noteColor} onChange={setNoteColor} size="sm" />
              </div>
              {noteSelection && (
                <div className="flex items-start gap-1.5 rounded-lg border border-line/80 bg-surface-muted/70 px-2.5 py-1.5">
                  <Highlighter className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
                  <p className="min-w-0 flex-1 text-[11px] leading-snug text-muted-foreground">
                    <span className="block max-h-[32px] overflow-hidden break-words">
                      “{noteSelection.quote}”
                    </span>
                  </p>
                  <button
                    type="button"
                    aria-label="Remove selection"
                    onClick={() => setNoteSelection(null)}
                    className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-ink/5 hover:text-ink"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
              <textarea
                ref={noteInputRef}
                value={noteDraft}
                onChange={(event) => setNoteDraft(event.target.value)}
                onKeyDown={(event) => {
                  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                    event.preventDefault();
                    void handleSaveNewNote();
                  }
                }}
                placeholder="Write a note about this document…"
                rows={3}
                className="w-full resize-y rounded-xl border border-line/80 bg-surface-muted/60 px-3 py-2.5 text-[12.5px] leading-relaxed text-ink outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-brand/50 focus:bg-surface"
              />
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] text-muted-foreground/80">
                  ⌘/Ctrl + Enter to save
                </span>
                <button
                  type="button"
                  disabled={!noteDraft.trim() || savingNote}
                  onClick={() => void handleSaveNewNote()}
                  className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-ink px-2.5 text-[12px] font-medium text-canvas transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {savingNote ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <StickyNote className="h-3 w-3" />
                  )}
                  Save note
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
              {orderedAnnotations.length === 0 ? (
                <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
                  <Highlighter className="h-6 w-6 text-muted-foreground/40" />
                  <p className="text-[12.5px] font-medium text-ink">
                    No highlights or notes yet
                  </p>
                  <p className="max-w-[220px] text-[11.5px] leading-relaxed text-muted-foreground">
                    Select text in the document to highlight it, or write a
                    note above.
                  </p>
                </div>
              ) : (
                orderedAnnotations.map((annotation) => (
                  <AnnotationCard
                    key={annotation.id}
                    annotation={annotation}
                    active={annotation.id === activeId}
                    autoEdit={annotation.id === autoEditId}
                    onActivate={() => focusAnnotation(annotation)}
                    onDelete={() => void handleDelete(annotation.id)}
                    onSaveBody={(body) =>
                      void handleSaveBody(annotation.id, body)
                    }
                    onChangeColor={(color) =>
                      void handleChangeColor(annotation.id, color)
                    }
                  />
                ))
              )}
            </div>
          </aside>
        )}
      </div>

      {pendingSelection && toolbarStyle && (
        <div
          role="toolbar"
          aria-label="Highlight selection"
          onMouseDown={(event) => event.preventDefault()}
          style={{ position: 'fixed', ...toolbarStyle }}
          className="z-50 flex items-center gap-1.5 rounded-full border border-line bg-surface/95 px-2 py-1.5 shadow-pill backdrop-blur"
        >
          <ColorDots
            value={'yellow'}
            onChange={(color) => void handleCreateHighlight(color)}
          />
          <span className="mx-0.5 h-4 w-px bg-line" />
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleStartSelectionNote}
            className="inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11.5px] font-medium text-ink transition-colors hover:bg-ink/5"
          >
            <StickyNote className="h-3.5 w-3.5" />
            Note
          </button>
        </div>
      )}
    </div>
  );
};

export default DocumentReader;
