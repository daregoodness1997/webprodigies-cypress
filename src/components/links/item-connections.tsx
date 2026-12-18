'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BookMarked,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  Unlink,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
  createItemLink,
  deleteItemLink,
  getItemLinks,
  getWorkspaceLinkTargets,
} from '@/lib/supabase/links';
import {
  File as WorkspaceFile,
  Folder,
  ItemLink,
  LinkItemType,
  ReferenceItem,
} from '@/lib/supabase/supabase.types';
import { cn } from '@/lib/utils';

interface ItemConnectionsProps {
  workspaceId: string;
  itemType: LinkItemType;
  itemId: string;
  className?: string;
  onLinksChange?: (links: ItemLink[]) => void;
}

interface TargetEntry {
  type: LinkItemType;
  id: string;
  title: string;
  iconId?: string | null;
  folderId?: string;
}

const typeLabels: Record<LinkItemType, string> = {
  file: 'Note',
  folder: 'Folder',
  reference: 'Reference',
};

const keyFor = (type: LinkItemType, id: string) => `${type}:${id}`;

const ItemConnections: React.FC<ItemConnectionsProps> = ({
  workspaceId,
  itemType,
  itemId,
  className,
  onLinksChange,
}) => {
  const { toast } = useToast();
  const [links, setLinks] = useState<ItemLink[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [references, setReferences] = useState<ReferenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState('');
  const [removingId, setRemovingId] = useState<string | null>(null);
  const onLinksChangeRef = useRef(onLinksChange);

  useEffect(() => {
    onLinksChangeRef.current = onLinksChange;
  }, [onLinksChange]);

  const load = useCallback(async () => {
    setLoading(true);
    const [linksResult, targetsResult] = await Promise.all([
      getItemLinks(workspaceId),
      getWorkspaceLinkTargets(workspaceId),
    ]);

    const allLinks = linksResult.data || [];
    const relevant = allLinks.filter(
      (link) =>
        (link.sourceType === itemType && link.sourceId === itemId) ||
        (link.targetType === itemType && link.targetId === itemId)
    );
    setLinks(relevant);
    onLinksChangeRef.current?.(relevant);

    setFolders(targetsResult.data?.folders || []);
    setFiles(targetsResult.data?.files || []);
    setReferences(targetsResult.data?.references || []);
    setLoading(false);
  }, [workspaceId, itemType, itemId]);

  useEffect(() => {
    void load();
  }, [load]);

  const targetMap = useMemo(() => {
    const map = new Map<string, TargetEntry>();
    folders.forEach((folder) => {
      map.set(keyFor('folder', folder.id), {
        type: 'folder',
        id: folder.id,
        title: folder.title || 'Untitled folder',
        iconId: folder.iconId,
      });
    });
    files.forEach((file) => {
      map.set(keyFor('file', file.id), {
        type: 'file',
        id: file.id,
        title: file.title || 'Untitled note',
        iconId: file.iconId,
        folderId: file.folderId,
      });
    });
    references.forEach((reference) => {
      map.set(keyFor('reference', reference.id), {
        type: 'reference',
        id: reference.id,
        title: reference.title || 'Untitled reference',
      });
    });
    return map;
  }, [folders, files, references]);

  const hrefFor = (entry: TargetEntry) => {
    if (entry.type === 'folder') {
      return `/dashboard/${workspaceId}/${entry.id}`;
    }
    if (entry.type === 'file' && entry.folderId) {
      return `/dashboard/${workspaceId}/${entry.folderId}/${entry.id}`;
    }
    if (entry.type === 'reference') {
      return `/dashboard/${workspaceId}/references#reference-${entry.id}`;
    }
    return null;
  };

  const resolveOther = (link: ItemLink): TargetEntry => {
    const isSource =
      link.sourceType === itemType && link.sourceId === itemId;
    const otherType = (isSource ? link.targetType : link.sourceType) as LinkItemType;
    const otherId = isSource ? link.targetId : link.sourceId;
    const found = targetMap.get(keyFor(otherType, otherId));
    if (found) return found;
    return {
      type: otherType,
      id: otherId,
      title:
        otherType === 'reference'
          ? 'Unavailable reference'
          : otherType === 'folder'
            ? 'Unavailable folder'
            : 'Unavailable note',
    };
  };

  const otherFolders = folders.filter(
    (folder) => !(itemType === 'folder' && folder.id === itemId)
  );
  const otherFiles = files.filter(
    (file) => !(itemType === 'file' && file.id === itemId)
  );
  const otherReferences = references.filter(
    (reference) => !(itemType === 'reference' && reference.id === itemId)
  );
  const hasTargets =
    otherFolders.length > 0 ||
    otherFiles.length > 0 ||
    otherReferences.length > 0;

  const handleAdd = async () => {
    if (!selected || adding) return;
    const separator = selected.indexOf(':');
    const targetType = selected.slice(0, separator) as LinkItemType;
    const targetId = selected.slice(separator + 1);
    if (!targetType || !targetId) return;

    setAdding(true);
    const { data, error } = await createItemLink({
      workspaceId,
      sourceType: itemType,
      sourceId: itemId,
      targetType,
      targetId,
    });
    setAdding(false);

    if (error || !data) {
      toast({
        title: 'Could not link items',
        description: error || 'Please try again.',
        variant: 'destructive',
      });
      return;
    }

    setLinks((previous) => {
      if (previous.some((link) => link.id === data.id)) return previous;
      const next = [...previous, data];
      onLinksChangeRef.current?.(next);
      return next;
    });
    setSelected('');
    toast({ title: 'Items linked' });
  };

  const handleRemove = async (link: ItemLink) => {
    if (removingId) return;
    setRemovingId(link.id);
    const { error } = await deleteItemLink(link.id);
    setRemovingId(null);
    if (error) {
      toast({
        title: 'Could not remove link',
        description: error,
        variant: 'destructive',
      });
      return;
    }
    setLinks((previous) => {
      const next = previous.filter((item) => item.id !== link.id);
      onLinksChangeRef.current?.(next);
      return next;
    });
  };

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={`link-target-${itemType}-${itemId}`}>
          Link to another item
        </label>
        <select
          id={`link-target-${itemType}-${itemId}`}
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
          disabled={loading || adding || !hasTargets}
          className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-[13px] text-ink outline-none transition-colors hover:border-ink/20 focus:border-ink/30 focus:ring-2 focus:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="">
            {loading
              ? 'Loading items…'
              : hasTargets
                ? 'Choose a note, folder or reference…'
                : 'Nothing else to link yet'}
          </option>
          {otherFolders.length > 0 && (
            <optgroup label="Folders">
              {otherFolders.map((folder) => (
                <option key={folder.id} value={keyFor('folder', folder.id)}>
                  {folder.iconId || '📁'} {folder.title || 'Untitled folder'}
                </option>
              ))}
            </optgroup>
          )}
          {otherFiles.length > 0 && (
            <optgroup label="Notes">
              {otherFiles.map((file) => (
                <option key={file.id} value={keyFor('file', file.id)}>
                  {file.iconId || '📄'} {file.title || 'Untitled note'}
                </option>
              ))}
            </optgroup>
          )}
          {otherReferences.length > 0 && (
            <optgroup label="References">
              {otherReferences.map((reference) => (
                <option
                  key={reference.id}
                  value={keyFor('reference', reference.id)}
                >
                  {reference.title || 'Untitled reference'}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <Button
          type="button"
          size="sm"
          onClick={() => void handleAdd()}
          disabled={!selected || adding || loading}
          className="h-9 shrink-0 rounded-xl bg-brand px-3.5 text-white hover:bg-brand-deep"
        >
          {adding ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          Link
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-3 text-[12.5px] text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading links…
        </div>
      ) : links.length === 0 ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-line bg-surface-muted/50 px-3.5 py-3 text-[12.5px] text-muted-foreground">
          <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/70" />
          <p className="leading-relaxed">
            No linked items yet. Connect this {typeLabels[itemType].toLowerCase()}{' '}
            to other notes, folders or references — links show up in the mind
            map.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line/60 overflow-hidden rounded-xl border border-line bg-surface">
          {links.map((link) => {
            const other = resolveOther(link);
            const href = hrefFor(other);
            const icon =
              other.type === 'reference' ? (
                <BookMarked className="h-4 w-4 text-brand-deep" />
              ) : (
                <span className="text-[15px] leading-none">
                  {other.iconId || (other.type === 'folder' ? '📁' : '📄')}
                </span>
              );
            return (
              <li
                key={link.id}
                className="flex items-center gap-3 px-3 py-2.5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink/[0.04]">
                  {icon}
                </span>
                <span className="min-w-0 flex-1">
                  {href ? (
                    <Link
                      href={href}
                      className="block truncate text-[13px] font-medium text-ink transition-colors hover:text-brand-deep"
                    >
                      {other.title}
                    </Link>
                  ) : (
                    <span className="block truncate text-[13px] font-medium text-muted-foreground">
                      {other.title}
                    </span>
                  )}
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {typeLabels[other.type]}
                  </span>
                </span>
                {href && (
                  <Link
                    href={href}
                    aria-label={`Open ${other.title}`}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void handleRemove(link)}
                  disabled={removingId === link.id}
                  aria-label={`Unlink ${other.title}`}
                  title="Unlink"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                >
                  {removingId === link.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Unlink className="h-3.5 w-3.5" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default ItemConnections;
