'use client';

import React, { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { v4 } from 'uuid';
import {
  ArrowUpRight,
  BookMarked,
  ExternalLink,
  Library,
  Loader2,
  Network,
  Pencil,
  Plus,
  Quote,
  Search,
  Trash2,
  X,
} from 'lucide-react';

import ConfirmDialog from '@/components/ui/confirm-dialog';
import ItemConnections from '@/components/links/item-connections';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
  createReference,
  deleteReference,
  updateReference,
} from '@/lib/supabase/references';
import {
  File as WorkspaceFile,
  Folder,
  ItemLink,
  LiteratureStatus,
  ReferenceItem,
} from '@/lib/supabase/supabase.types';
import { cn } from '@/lib/utils';

interface ReferenceManagerProps {
  workspaceId: string;
  initialReferences: ReferenceItem[];
  folders: Folder[];
  files: WorkspaceFile[];
  initialLinks: ItemLink[];
  setupError?: string | null;
  embedded?: boolean;
  onReferencesChange?: (next: ReferenceItem[]) => void;
}

interface ReferenceFormState {
  title: string;
  authors: string;
  year: string;
  url: string;
  doi: string;
  notes: string;
  researchArea: string;
  methodology: string;
  keyFindings: string;
  limitations: string;
  relevance: string;
  status: LiteratureStatus;
}

const emptyForm: ReferenceFormState = {
  title: '',
  authors: '',
  year: '',
  url: '',
  doi: '',
  notes: '',
  researchArea: '',
  methodology: '',
  keyFindings: '',
  limitations: '',
  relevance: '',
  status: 'to_read',
};

const literatureStatuses: LiteratureStatus[] = [
  'to_read',
  'reading',
  'reviewed',
];

const statusMeta: Record<
  LiteratureStatus,
  { label: string; badgeClass: string }
> = {
  to_read: {
    label: 'To read',
    badgeClass: 'border-line bg-surface-muted text-muted-foreground',
  },
  reading: {
    label: 'Reading',
    badgeClass:
      'border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-200',
  },
  reviewed: {
    label: 'Reviewed',
    badgeClass:
      'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
};

const getLiteratureStatus = (value?: string | null): LiteratureStatus =>
  value === 'reading' || value === 'reviewed' ? value : 'to_read';

const inputClass =
  'h-9 w-full rounded-xl border border-line bg-surface px-3 text-[13px] text-ink shadow-none outline-none transition-colors placeholder:text-muted-foreground/70 hover:border-ink/20 focus:border-ink/30 focus:ring-2 focus:ring-ring/25';
const textareaClass =
  'min-h-[68px] w-full resize-y rounded-xl border border-line bg-surface px-3 py-2 text-[13px] leading-relaxed text-ink shadow-none outline-none transition-colors placeholder:text-muted-foreground/70 hover:border-ink/20 focus:border-ink/30 focus:ring-2 focus:ring-ring/25';

const doiHref = (doi?: string | null) => {
  if (!doi) return null;
  const cleaned = doi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
  return cleaned ? `https://doi.org/${cleaned}` : null;
};

const urlHref = (url?: string | null) => {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

const ReferenceManager: React.FC<ReferenceManagerProps> = ({
  workspaceId,
  initialReferences,
  folders,
  files,
  initialLinks,
  setupError,
  embedded = false,
  onReferencesChange,
}) => {
  const { toast } = useToast();
  const [references, setReferences] =
    useState<ReferenceItem[]>(initialReferences);
  const [links, setLinks] = useState<ItemLink[]>(initialLinks);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LiteratureStatus>(
    'all'
  );
  const [showForm, setShowForm] = useState(initialReferences.length === 0);
  const [form, setForm] = useState<ReferenceFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<ReferenceFormState>(emptyForm);
  const [savingEdit, setSavingEdit] = useState(false);
  const [expandedLinksId, setExpandedLinksId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReferenceItem | null>(null);

  const folderMap = useMemo(
    () => new Map(folders.map((folder) => [folder.id, folder])),
    [folders]
  );
  const fileMap = useMemo(
    () => new Map(files.map((file) => [file.id, file])),
    [files]
  );
  const referenceMap = useMemo(
    () => new Map(references.map((reference) => [reference.id, reference])),
    [references]
  );

  const handleLinksChange = useCallback(
    (referenceId: string, nextLinks: ItemLink[]) => {
      setLinks((previous) => {
        const remaining = previous.filter(
          (link) =>
            !(
              (link.sourceType === 'reference' &&
                link.sourceId === referenceId) ||
              (link.targetType === 'reference' &&
                link.targetId === referenceId)
            )
        );
        return [...remaining, ...nextLinks];
      });
    },
    []
  );

  const linksForReference = (referenceId: string) =>
    links.filter(
      (link) =>
        (link.sourceType === 'reference' && link.sourceId === referenceId) ||
        (link.targetType === 'reference' && link.targetId === referenceId)
    );

  const describeEndpoint = (type: string, id: string) => {
    if (type === 'folder') {
      const folder = folderMap.get(id);
      return {
        type,
        title: folder ? folder.title || 'Untitled folder' : 'Unavailable folder',
        icon: folder?.iconId || '📁',
        href: folder ? `/dashboard/${workspaceId}/${folder.id}` : null,
      };
    }
    if (type === 'file') {
      const file = fileMap.get(id);
      const folder = file ? folderMap.get(file.folderId) : undefined;
      return {
        type,
        title: file ? file.title || 'Untitled note' : 'Unavailable note',
        icon: file?.iconId || '📄',
        href:
          file && folder
            ? `/dashboard/${workspaceId}/${file.folderId}/${file.id}`
            : null,
      };
    }
    const reference = referenceMap.get(id);
    return {
      type,
      title: reference
        ? reference.title || 'Untitled reference'
        : 'Unavailable reference',
      icon: null,
      href: reference ? `#reference-${reference.id}` : null,
    };
  };

  const statusCounts = useMemo(() => {
    const counts: Record<'all' | LiteratureStatus, number> = {
      all: references.length,
      to_read: 0,
      reading: 0,
      reviewed: 0,
    };
    references.forEach((reference) => {
      counts[getLiteratureStatus(reference.status)] += 1;
    });
    return counts;
  }, [references]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return references.filter((reference) => {
      const status = getLiteratureStatus(reference.status);
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (!term) return true;
      return [
        reference.title,
        reference.authors,
        reference.year,
        reference.url,
        reference.doi,
        reference.notes,
        reference.researchArea,
        reference.methodology,
        reference.keyFindings,
        reference.limitations,
        reference.relevance,
        statusMeta[status].label,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [references, search, statusFilter]);

  const updateForm = (
    setter: React.Dispatch<React.SetStateAction<ReferenceFormState>>,
    patch: Partial<ReferenceFormState>
  ) => setter((previous) => ({ ...previous, ...patch }));

  const renderFields = (
    values: ReferenceFormState,
    setter: React.Dispatch<React.SetStateAction<ReferenceFormState>>,
    idPrefix: string
  ) => (
    <div className="grid gap-3 sm:grid-cols-6">
      <div className="sm:col-span-6">
        <label
          htmlFor={`${idPrefix}-title`}
          className="mb-1 block text-[11.5px] font-medium text-muted-foreground"
        >
          Title <span className="text-destructive">*</span>
        </label>
        <input
          id={`${idPrefix}-title`}
          value={values.title}
          onChange={(event) => updateForm(setter, { title: event.target.value })}
          placeholder="e.g. Designing Data-Intensive Applications"
          maxLength={300}
          className={inputClass}
        />
      </div>
      <div className="sm:col-span-4">
        <label
          htmlFor={`${idPrefix}-authors`}
          className="mb-1 block text-[11.5px] font-medium text-muted-foreground"
        >
          Authors
        </label>
        <input
          id={`${idPrefix}-authors`}
          value={values.authors}
          onChange={(event) =>
            updateForm(setter, { authors: event.target.value })
          }
          placeholder="Kleppmann, Martin"
          maxLength={300}
          className={inputClass}
        />
      </div>
      <div className="sm:col-span-2">
        <label
          htmlFor={`${idPrefix}-year`}
          className="mb-1 block text-[11.5px] font-medium text-muted-foreground"
        >
          Year
        </label>
        <input
          id={`${idPrefix}-year`}
          value={values.year}
          onChange={(event) => updateForm(setter, { year: event.target.value })}
          placeholder="2017"
          maxLength={20}
          className={inputClass}
        />
      </div>
      <div className="sm:col-span-4">
        <label
          htmlFor={`${idPrefix}-research-area`}
          className="mb-1 block text-[11.5px] font-medium text-muted-foreground"
        >
          Research area
        </label>
        <input
          id={`${idPrefix}-research-area`}
          value={values.researchArea}
          onChange={(event) =>
            updateForm(setter, { researchArea: event.target.value })
          }
          placeholder="Control, robotics, dynamics…"
          maxLength={300}
          className={inputClass}
        />
      </div>
      <div className="sm:col-span-2">
        <label
          htmlFor={`${idPrefix}-status`}
          className="mb-1 block text-[11.5px] font-medium text-muted-foreground"
        >
          Status
        </label>
        <select
          id={`${idPrefix}-status`}
          value={values.status}
          onChange={(event) =>
            updateForm(setter, {
              status: event.target.value as LiteratureStatus,
            })
          }
          className={inputClass}
        >
          {literatureStatuses.map((status) => (
            <option key={status} value={status}>
              {statusMeta[status].label}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-3">
        <label
          htmlFor={`${idPrefix}-url`}
          className="mb-1 block text-[11.5px] font-medium text-muted-foreground"
        >
          URL
        </label>
        <input
          id={`${idPrefix}-url`}
          value={values.url}
          onChange={(event) => updateForm(setter, { url: event.target.value })}
          placeholder="https://…"
          maxLength={2000}
          className={inputClass}
        />
      </div>
      <div className="sm:col-span-3">
        <label
          htmlFor={`${idPrefix}-doi`}
          className="mb-1 block text-[11.5px] font-medium text-muted-foreground"
        >
          DOI
        </label>
        <input
          id={`${idPrefix}-doi`}
          value={values.doi}
          onChange={(event) => updateForm(setter, { doi: event.target.value })}
          placeholder="10.1000/xyz123"
          maxLength={255}
          className={inputClass}
        />
      </div>
      <div className="sm:col-span-6">
        <label
          htmlFor={`${idPrefix}-methodology`}
          className="mb-1 block text-[11.5px] font-medium text-muted-foreground"
        >
          Methodology
        </label>
        <textarea
          id={`${idPrefix}-methodology`}
          value={values.methodology}
          onChange={(event) =>
            updateForm(setter, { methodology: event.target.value })
          }
          placeholder="Approach used — e.g. model predictive control, reinforcement learning, hardware experiments…"
          maxLength={8000}
          rows={2}
          className={textareaClass}
        />
      </div>
      <div className="sm:col-span-6">
        <label
          htmlFor={`${idPrefix}-key-findings`}
          className="mb-1 block text-[11.5px] font-medium text-muted-foreground"
        >
          Key findings
        </label>
        <textarea
          id={`${idPrefix}-key-findings`}
          value={values.keyFindings}
          onChange={(event) =>
            updateForm(setter, { keyFindings: event.target.value })
          }
          placeholder="Main contribution of the paper"
          maxLength={8000}
          rows={2}
          className={textareaClass}
        />
      </div>
      <div className="sm:col-span-6">
        <label
          htmlFor={`${idPrefix}-limitations`}
          className="mb-1 block text-[11.5px] font-medium text-muted-foreground"
        >
          Limitations
        </label>
        <textarea
          id={`${idPrefix}-limitations`}
          value={values.limitations}
          onChange={(event) =>
            updateForm(setter, { limitations: event.target.value })
          }
          placeholder="What remains unresolved or untested"
          maxLength={8000}
          rows={2}
          className={textareaClass}
        />
      </div>
      <div className="sm:col-span-6">
        <label
          htmlFor={`${idPrefix}-relevance`}
          className="mb-1 block text-[11.5px] font-medium text-muted-foreground"
        >
          Research relevance
        </label>
        <textarea
          id={`${idPrefix}-relevance`}
          value={values.relevance}
          onChange={(event) =>
            updateForm(setter, { relevance: event.target.value })
          }
          placeholder="How it relates to your work and which question or experiment it informs"
          maxLength={8000}
          rows={2}
          className={textareaClass}
        />
      </div>
      <div className="sm:col-span-6">
        <label
          htmlFor={`${idPrefix}-notes`}
          className="mb-1 block text-[11.5px] font-medium text-muted-foreground"
        >
          Notes
        </label>
        <textarea
          id={`${idPrefix}-notes`}
          value={values.notes}
          onChange={(event) =>
            updateForm(setter, { notes: event.target.value })
          }
          placeholder="Why this source matters, key takeaways, quotes…"
          maxLength={4000}
          rows={3}
          className={textareaClass}
        />
      </div>
    </div>
  );

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const title = form.title.trim();
    if (!title) {
      toast({
        title: 'A title is required',
        description: 'Add a title so you can find this reference later.',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);
    const { data, error } = await createReference({
      id: v4(),
      workspaceId,
      title,
      authors: form.authors,
      year: form.year,
      url: form.url,
      doi: form.doi,
      notes: form.notes,
      researchArea: form.researchArea,
      methodology: form.methodology,
      keyFindings: form.keyFindings,
      limitations: form.limitations,
      relevance: form.relevance,
      status: form.status,
    });
    setSaving(false);

    if (error || !data) {
      toast({
        title: 'Could not save reference',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    const nextReferences = [...references, data];
    setReferences(nextReferences);
    onReferencesChange?.(nextReferences);
    setForm(emptyForm);
    setShowForm(false);
    toast({ title: 'Paper added' });
  };

  const startEdit = (reference: ReferenceItem) => {
    setExpandedLinksId(null);
    setEditingId(reference.id);
    setEditForm({
      title: reference.title || '',
      authors: reference.authors || '',
      year: reference.year || '',
      url: reference.url || '',
      doi: reference.doi || '',
      notes: reference.notes || '',
      researchArea: reference.researchArea || '',
      methodology: reference.methodology || '',
      keyFindings: reference.keyFindings || '',
      limitations: reference.limitations || '',
      relevance: reference.relevance || '',
      status: getLiteratureStatus(reference.status),
    });
  };

  const handleSaveEdit = async (referenceId: string) => {
    if (savingEdit) return;
    const title = editForm.title.trim();
    if (!title) {
      toast({
        title: 'A title is required',
        variant: 'destructive',
      });
      return;
    }

    setSavingEdit(true);
    const { data, error } = await updateReference(referenceId, {
      title,
      authors: editForm.authors,
      year: editForm.year,
      url: editForm.url,
      doi: editForm.doi,
      notes: editForm.notes,
      researchArea: editForm.researchArea,
      methodology: editForm.methodology,
      keyFindings: editForm.keyFindings,
      limitations: editForm.limitations,
      relevance: editForm.relevance,
      status: editForm.status,
    });
    setSavingEdit(false);

    if (error || !data) {
      toast({
        title: 'Could not update reference',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    const nextReferences = references.map((reference) =>
      reference.id === referenceId ? data : reference
    );
    setReferences(nextReferences);
    onReferencesChange?.(nextReferences);
    setEditingId(null);
    toast({ title: 'Paper updated' });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const { error } = await deleteReference(deleteTarget.id);
    if (error) {
      toast({
        title: 'Could not delete reference',
        description: error,
        variant: 'destructive',
      });
      throw new Error('Could not delete reference');
    }
    const nextReferences = references.filter(
      (reference) => reference.id !== deleteTarget.id
    );
    setReferences(nextReferences);
    onReferencesChange?.(nextReferences);
    setLinks((previous) =>
      previous.filter(
        (link) =>
          !(
            (link.sourceType === 'reference' &&
              link.sourceId === deleteTarget.id) ||
            (link.targetType === 'reference' &&
              link.targetId === deleteTarget.id)
          )
      )
    );
    if (expandedLinksId === deleteTarget.id) setExpandedLinksId(null);
    setDeleteTarget(null);
    toast({ title: 'Paper deleted' });
  };

  const copyCitation = async (reference: ReferenceItem) => {
    const parts = [
      reference.authors ? `${reference.authors}.` : '',
      reference.year ? `(${reference.year}).` : '',
      `${reference.title}.`,
      reference.doi
        ? doiHref(reference.doi)
        : urlHref(reference.url) || '',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(parts.join(' '));
      toast({
        title: 'Citation copied',
        description: 'Pasted-ready citation copied to your clipboard.',
      });
    } catch {
      toast({
        title: 'Could not copy citation',
        variant: 'destructive',
      });
    }
  };

  return (
    <div
      className={
        embedded
          ? 'w-full'
          : 'mx-auto w-full max-w-[900px] px-5 py-7 sm:px-8 sm:py-9'
      }
    >
      {embedded ? (
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
              <BookMarked className="h-4 w-4" />
            </span>
            <div className="min-w-0 space-y-1">
              <h2 className="text-[15px] font-semibold text-ink">
                Literature review database
              </h2>
              <p className="max-w-[600px] text-[12px] leading-relaxed text-muted-foreground">
                Record every paper you read with its methodology, key findings,
                limitations and relevance to your work. Keep Zotero as your
                citation manager and use this space for research notes and
                synthesis.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => setShowForm((open) => !open)}
              className="h-9 rounded-xl bg-brand px-3.5 text-white hover:bg-brand-deep"
            >
              {showForm ? (
                <X className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {showForm ? 'Close' : 'Add paper'}
            </Button>
          </div>
        </header>
      ) : (
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-brand-soft text-brand-deep shadow-pill">
              <BookMarked className="h-5 w-5" />
            </span>
            <div className="min-w-0 space-y-1">
              <span className="section-label px-0">Knowledge</span>
              <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
                Reference manager
              </h1>
              <p className="max-w-[460px] text-[13px] leading-relaxed text-muted-foreground">
                Keep sources, links and notes together. Link a reference to any
                note or folder to see how everything connects.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Link
              href={`/dashboard/${workspaceId}/mind-map`}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5"
            >
              <Network className="h-4 w-4 text-muted-foreground/70" />
              Mind map
            </Link>
            <Button
              type="button"
              size="sm"
              onClick={() => setShowForm((open) => !open)}
              className="h-9 rounded-xl bg-brand px-3.5 text-white hover:bg-brand-deep"
            >
              {showForm ? (
                <X className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {showForm ? 'Close' : 'Add reference'}
            </Button>
          </div>
        </header>
      )}

      {setupError && (
        <div className="mt-5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-[12.5px] text-amber-800 dark:text-amber-200">
          The references table could not be reached ({setupError}). Changes may
          not save until the database migration has run.
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="surface-card mt-6 space-y-4 p-4 sm:p-5"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
              <Plus className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[13.5px] font-semibold text-ink">
                New literature entry
              </h2>
              <p className="text-[11.5px] text-muted-foreground">
                Add a paper you are reading or reviewing, with notes for your
                synthesis.
              </p>
            </div>
          </div>
          {renderFields(form, setForm, 'new-reference')}
          <div className="flex items-center justify-end gap-2">
            {references.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setForm(emptyForm);
                  setShowForm(false);
                }}
                disabled={saving}
                className="h-9 rounded-xl px-3.5 text-[13px]"
              >
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              size="sm"
              disabled={saving}
              className="h-9 rounded-xl bg-brand px-3.5 text-white hover:bg-brand-deep"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Save reference
            </Button>
          </div>
        </form>
      )}

      {references.length > 0 && (
        <div className="mt-6 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-[340px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/70" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search title, author, area, findings…"
                aria-label="Search references"
                className={`${inputClass} pl-8 pr-8`}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-ink/5 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <span className="inline-flex w-fit items-center rounded-full border border-line bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              {filtered.length} of {references.length} paper
              {references.length === 1 ? '' : 's'}
            </span>
          </div>
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter by reading status"
          >
            {(['all', ...literatureStatuses] as const).map((status) => {
              const active = statusFilter === status;
              const label =
                status === 'all' ? 'All papers' : statusMeta[status].label;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11.5px] font-medium transition-colors',
                    active
                      ? 'border-ink/20 bg-ink text-canvas'
                      : 'border-line bg-surface text-muted-foreground hover:bg-ink/5 hover:text-ink'
                  )}
                >
                  {label}
                  <span
                    className={cn(
                      'rounded-full px-1.5 text-[10px] font-semibold',
                      active
                        ? 'bg-canvas/20 text-canvas'
                        : 'bg-ink/[0.05] text-muted-foreground'
                    )}
                  >
                    {statusCounts[status]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {references.length === 0 ? (
        !showForm && (
          <div className="mt-7 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-muted/50 px-4 py-14 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
              <Library className="h-5 w-5" />
            </span>
            <p className="text-[13px] font-medium text-ink">
              No papers yet
            </p>
            <p className="max-w-[360px] text-xs leading-relaxed text-muted-foreground">
              Add your first paper with the {embedded ? 'Add paper' : 'Add reference'} button, record its methodology, findings and limitations, then link it to notes and folders.
            </p>
          </div>
        )
      ) : filtered.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-line bg-surface-muted/50 px-4 py-10 text-center text-[12.5px] text-muted-foreground">
          {search.trim()
            ? `No papers match “${search}”.`
            : 'No papers with this reading status yet.'}
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {filtered.map((reference) => {
            const linked = linksForReference(reference.id);
            const isEditing = editingId === reference.id;
            const isLinksOpen = expandedLinksId === reference.id;
            const doiLink = doiHref(reference.doi);
            const webLink = urlHref(reference.url);
            const referenceStatus = getLiteratureStatus(reference.status);
            const literatureDetails = [
              { label: 'Methodology', value: reference.methodology },
              { label: 'Key findings', value: reference.keyFindings },
              { label: 'Limitations', value: reference.limitations },
              { label: 'Research relevance', value: reference.relevance },
            ];
            const hasLiteratureDetails = literatureDetails.some(
              (item) => item.value
            );
            return (
              <li
                key={reference.id}
                id={`reference-${reference.id}`}
                className="surface-card scroll-mt-5 overflow-hidden"
              >
                {isEditing ? (
                  <div className="space-y-4 p-4 sm:p-5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
                        <Pencil className="h-4 w-4" />
                      </span>
                      <h2 className="text-[13.5px] font-semibold text-ink">
                        Edit reference
                      </h2>
                    </div>
                    {renderFields(
                      editForm,
                      setEditForm,
                      `edit-reference-${reference.id}`
                    )}
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingId(null)}
                        disabled={savingEdit}
                        className="h-9 rounded-xl px-3.5 text-[13px]"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleSaveEdit(reference.id)}
                        disabled={savingEdit}
                        className="h-9 rounded-xl bg-brand px-3.5 text-white hover:bg-brand-deep"
                      >
                        {savingEdit && (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                        Save changes
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="p-4 sm:p-5">
                      <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-deep">
                          <BookMarked className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start gap-2">
                            <h2 className="min-w-0 flex-1 break-words text-[14px] font-semibold leading-snug text-ink">
                              {reference.title}
                            </h2>
                            <span
                              className={cn(
                                'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold',
                                statusMeta[referenceStatus].badgeClass
                              )}
                            >
                              {statusMeta[referenceStatus].label}
                            </span>
                          </div>
                          <p className="mt-1 text-[12px] text-muted-foreground">
                            {[reference.authors, reference.year]
                              .filter(Boolean)
                              .join(' · ') || 'No author or year'}
                          </p>
                          {reference.researchArea && (
                            <span className="mt-1.5 inline-flex items-center rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                              {reference.researchArea}
                            </span>
                          )}
                          {(doiLink || webLink) && (
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                              {doiLink && (
                                <a
                                  href={doiLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-brand-deep hover:underline"
                                >
                                  DOI: {reference.doi}
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                              {webLink &&
                                webLink !== doiLink &&
                                (() => {
                                  let host = webLink;
                                  try {
                                    host = new URL(webLink).hostname;
                                  } catch {
                                    // Keep the raw value if it is not a valid URL.
                                  }
                                  return (
                                    <a
                                      href={webLink}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-ink hover:underline"
                                    >
                                      <ArrowUpRight className="h-3 w-3" />
                                      {host}
                                    </a>
                                  );
                                })()}
                            </div>
                          )}
                          {hasLiteratureDetails && (
                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                              {literatureDetails.map((detail) =>
                                detail.value ? (
                                  <div
                                    key={detail.label}
                                    className="min-w-0 rounded-xl bg-surface-muted/60 px-3 py-2"
                                  >
                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                      {detail.label}
                                    </p>
                                    <p className="mt-0.5 whitespace-pre-line break-words text-[12.5px] leading-relaxed text-ink/80">
                                      {detail.value}
                                    </p>
                                  </div>
                                ) : null
                              )}
                            </div>
                          )}
                          {reference.notes && (
                            <div className="mt-2 rounded-xl bg-surface-muted/70 px-3 py-2">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Notes
                              </p>
                              <p className="mt-0.5 whitespace-pre-line break-words text-[12.5px] leading-relaxed text-muted-foreground">
                                {reference.notes}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-3.5 flex flex-wrap items-center gap-1.5 pl-[52px]">
                        <button
                          type="button"
                          onClick={() => void copyCitation(reference)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                          title="Copy citation"
                        >
                          <Quote className="h-3.5 w-3.5" />
                          Copy citation
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedLinksId(isLinksOpen ? null : reference.id)
                          }
                          aria-expanded={isLinksOpen}
                          className={cn(
                            'inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium transition-colors',
                            isLinksOpen
                              ? 'bg-ink/[0.06] text-ink'
                              : 'text-muted-foreground hover:bg-ink/5 hover:text-ink'
                          )}
                        >
                          <Network className="h-3.5 w-3.5" />
                          Links ({linked.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(reference)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(reference)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>

                      {linked.length > 0 && !isLinksOpen && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 pl-[52px]">
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Linked to
                          </span>
                          {linked.map((link) => {
                            const isReferenceSource =
                              link.sourceType === 'reference' &&
                              link.sourceId === reference.id;
                            const other = describeEndpoint(
                              isReferenceSource
                                ? link.targetType
                                : link.sourceType,
                              isReferenceSource
                                ? link.targetId
                                : link.sourceId
                            );
                            const chipContent = (
                              <>
                                {other.icon && (
                                  <span className="text-[12px] leading-none">
                                    {other.icon}
                                  </span>
                                )}
                                <span className="max-w-[160px] truncate">
                                  {other.title}
                                </span>
                              </>
                            );
                            return other.href ? (
                              <Link
                                key={link.id}
                                href={other.href}
                                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-0.5 text-[11.5px] font-medium text-muted-foreground transition-colors hover:border-ink/20 hover:text-ink"
                              >
                                {chipContent}
                              </Link>
                            ) : (
                              <span
                                key={link.id}
                                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-0.5 text-[11.5px] font-medium text-muted-foreground"
                              >
                                {chipContent}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {isLinksOpen && (
                      <div className="border-t border-line/70 bg-surface-muted/40 px-4 py-4 sm:px-5">
                        <ItemConnections
                          workspaceId={workspaceId}
                          itemType="reference"
                          itemId={reference.id}
                          onLinksChange={(next) =>
                            handleLinksChange(reference.id, next)
                          }
                        />
                      </div>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        destructive
        title="Delete this reference?"
        description={
          deleteTarget
            ? `“${deleteTarget.title}” will be permanently removed along with its links. Notes and folders that reference it will stay.`
            : ''
        }
        confirmLabel="Delete reference"
        onConfirm={handleDelete}
      />
    </div>
  );
};

export default ReferenceManager;
