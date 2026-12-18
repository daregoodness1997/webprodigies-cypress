'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createReactInlineContentSpec } from '@blocknote/react';
import { X } from 'lucide-react';

import { getWorkspaceReferences } from '@/lib/supabase/references';
import type { ReferenceItem } from '@/lib/supabase/supabase.types';

export type InlineMentionItem = {
  itemType: 'folder' | 'file' | 'reference' | 'upload';
  itemId: string;
  title: string;
  icon: string;
  href: string;
  subtitle: string;
  group: string;
  searchText: string;
};

type UpdateInlineContent = (update: {
  type: 'referenceMention';
  props: Record<string, string>;
}) => void;

type AnyEditor = {
  _tiptapEditor?: {
    view?: {
      state: {
        doc: any;
        tr: any;
      };
      dispatch: (tr: any) => void;
      posAtDOM?: (node: Node, offset?: number) => number;
      focus?: () => void;
    };
  };
};

/**
 * Remove the reference token that owns `root` from the editor document. We
 * first locate it from the clicked DOM node (so duplicates remove the clicked
 * one); if the DOM lookup is unavailable we fall back to matching attributes.
 */
const removeInlineReference = (
  editor: AnyEditor | undefined,
  root: HTMLElement | null,
  match: (attrs: Record<string, any>) => boolean
) => {
  const view = editor?._tiptapEditor?.view;
  if (!view) return;
  const { state } = view;

  const getMatch = (pos: number) => {
    if (pos < 0 || pos >= state.doc.content.size) return null;
    const node = state.doc.nodeAt(pos);
    if (!node || node.type?.name !== 'referenceMention') return null;
    if (!match(node.attrs || {})) return null;
    return { pos, size: node.nodeSize };
  };

  if (root) {
    try {
      const domPos = view.posAtDOM?.(root, 0);
      if (typeof domPos === 'number') {
        const hit = getMatch(domPos) || getMatch(domPos - 1);
        if (hit) {
          view.dispatch(state.tr.delete(hit.pos, hit.pos + hit.size));
          view.focus?.();
          return;
        }
      }
    } catch {
      // Fall through to the document search below.
    }
  }

  let target: { pos: number; size: number } | null = null;
  state.doc.descendants((node: any, pos: number) => {
    if (target) return false;
    if (node.type?.name !== 'referenceMention') return true;
    if (!match(node.attrs || {})) return true;
    target = { pos, size: node.nodeSize };
    return false;
  });

  if (target) {
    const hit = target as { pos: number; size: number };
    view.dispatch(state.tr.delete(hit.pos, hit.pos + hit.size));
    view.focus?.();
  }
};

const RemoveButton: React.FC<{
  label: string;
  onRemove: (event: React.MouseEvent) => void;
}> = ({ label, onRemove }) => (
  <button
    type="button"
    aria-label={label}
    title="Remove reference"
    contentEditable={false}
    suppressContentEditableWarning
    onMouseDown={(event) => {
      event.preventDefault();
      event.stopPropagation();
    }}
    onClick={(event) => {
      event.preventDefault();
      event.stopPropagation();
      onRemove(event);
    }}
    className="ml-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-brand-deep/50 opacity-0 transition-all hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-80"
  >
    <X className="h-2.5 w-2.5" strokeWidth={2.5} />
  </button>
);

const ReferencePickerToken: React.FC<{
  workspaceId: string;
  editor?: AnyEditor;
  updateInlineContent: UpdateInlineContent;
}> = ({ workspaceId, editor, updateInlineContent }) => {
  const [references, setReferences] = useState<ReferenceItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let active = true;
    getWorkspaceReferences(workspaceId)
      .then((result) => {
        if (!active) return;
        if (result?.error) {
          setFailed(true);
          return;
        }
        setReferences((result?.data as ReferenceItem[]) || []);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  const handleSelect = (referenceId: string) => {
    const chosen = references?.find((item) => item.id === referenceId);
    if (!chosen) return;
    updateInlineContent({
      type: 'referenceMention',
      props: {
        workspaceId,
        itemType: 'reference',
        itemId: chosen.id,
        title: chosen.title || 'Untitled reference',
        icon: '📚',
        href: `/dashboard/${workspaceId}/references#reference-${chosen.id}`,
        authors: chosen.authors || '',
        year: chosen.year || '',
        url: chosen.url || '',
        doi: chosen.doi || '',
      },
    });
  };

  const handleRemove = () => {
    removeInlineReference(
      editor,
      rootRef.current,
      (attrs) =>
        attrs.itemType === 'reference' &&
        !(attrs.title || '').trim() &&
        attrs.workspaceId === workspaceId
    );
  };

  if (failed) {
    return (
      <span
        ref={rootRef}
        className="lumen-reference-mention group inline-flex items-center gap-1 rounded-md border border-destructive/30 bg-destructive/5 px-1.5 py-0.5 align-baseline text-[0.92em] font-medium leading-snug text-destructive"
        title="Could not load references"
      >
        ⚠️ Reference unavailable
        <RemoveButton
          label="Remove reference token"
          onRemove={handleRemove}
        />
      </span>
    );
  }

  if (references === null) {
    return (
      <span
        ref={rootRef}
        className="lumen-reference-mention group inline-flex items-center gap-1 rounded-md border border-line bg-surface-muted px-1.5 py-0.5 align-baseline text-[0.92em] leading-snug text-muted-foreground"
      >
        📚 Loading…
      </span>
    );
  }

  if (!references.length) {
    return (
      <span
        ref={rootRef}
        className="lumen-reference-mention group inline-flex items-center gap-1 rounded-md border border-dashed border-line bg-surface-muted px-1.5 py-0.5 align-baseline text-[0.92em] leading-snug text-muted-foreground"
      >
        📚 No references yet
        <RemoveButton label="Remove reference token" onRemove={handleRemove} />
      </span>
    );
  }

  return (
    <span
      ref={rootRef}
      className="lumen-reference-mention group inline-flex max-w-[260px] items-center gap-1 rounded-md border border-brand/30 bg-brand-soft py-0.5 pl-1.5 pr-1 align-baseline text-[0.92em] font-medium leading-snug text-brand-deep"
      onMouseDown={(event) => event.stopPropagation()}
    >
      <span className="shrink-0 leading-none" aria-hidden="true">
        📚
      </span>
      <select
        value=""
        aria-label="Choose a reference"
        onChange={(event) => handleSelect(event.target.value)}
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
        className="max-w-[190px] cursor-pointer appearance-none truncate border-none bg-transparent p-0 text-[0.92em] font-medium leading-snug text-brand-deep outline-none"
      >
        <option value="" disabled>
          Pick reference…
        </option>
        {references.map((reference) => (
          <option key={reference.id} value={reference.id}>
            {reference.title}
            {reference.year ? ` (${reference.year})` : ''}
          </option>
        ))}
      </select>
      <RemoveButton label="Remove reference token" onRemove={handleRemove} />
    </span>
  );
};

const ReferenceToken: React.FC<{
  editor?: AnyEditor;
  workspaceId: string;
  itemId: string;
  itemType: string;
  title: string;
  icon: string;
  href: string;
  authors: string;
  year: string;
  doi: string;
  url: string;
}> = ({
  editor,
  workspaceId,
  itemId,
  itemType,
  title,
  icon,
  href,
  authors,
  year,
  doi,
  url,
}) => {
  const rootRef = useRef<HTMLSpanElement>(null);
  const byline = [authors, year].filter(Boolean).join(' · ');
  const tooltip = [title, byline, doi || url].filter(Boolean).join(' — ');
  const label = title || (itemType === 'reference' ? 'Reference' : 'Untitled');

  const handleRemove = () => {
    removeInlineReference(
      editor,
      rootRef.current,
      (attrs) =>
        attrs.itemType === itemType &&
        attrs.itemId === itemId &&
        attrs.title === title &&
        attrs.workspaceId === workspaceId
    );
  };

  return (
    <span
      ref={rootRef}
      className="lumen-reference-mention group inline-flex max-w-[280px] items-center rounded-md border border-brand/25 bg-brand-soft py-0.5 pl-1 pr-1 align-baseline text-[0.95em] font-medium leading-snug text-brand-deep no-underline transition-colors hover:border-brand/45 hover:bg-brand/10"
      onMouseDown={(event) => event.stopPropagation()}
    >
      <a
        href={href || '#'}
        title={tooltip || `Open ${title}`}
        aria-label={
          itemType === 'reference' && byline
            ? `Reference: ${title} (${byline})`
            : undefined
        }
        data-mention-type={itemType}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!href) return;
          if (event.metaKey || event.ctrlKey) {
            window.open(href, '_blank', 'noopener,noreferrer');
          } else {
            window.location.assign(href);
          }
        }}
        onClickCapture={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
        className="inline-flex min-w-0 items-center gap-1 no-underline"
      >
        {icon ? (
          <span className="shrink-0 leading-none" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <span className="truncate">{label}</span>
      </a>
      <RemoveButton
        label={`Remove ${label} from text`}
        onRemove={handleRemove}
      />
    </span>
  );
};

export const referenceMentionSpec = createReactInlineContentSpec(
  {
    type: 'referenceMention',
    content: 'none',
    propSchema: {
      workspaceId: { default: '' },
      itemType: { default: 'file' },
      itemId: { default: '' },
      title: { default: '' },
      icon: { default: '' },
      href: { default: '' },
      authors: { default: '' },
      year: { default: '' },
      url: { default: '' },
      doi: { default: '' },
    },
  },
  {
    render: ({ inlineContent, updateInlineContent, editor }) => {
      const {
        workspaceId,
        itemId,
        title,
        icon,
        href,
        itemType,
        authors,
        year,
        doi,
        url,
      } = inlineContent.props;

      if (itemType === 'reference' && !title) {
        if (workspaceId) {
          return (
            <ReferencePickerToken
              workspaceId={workspaceId}
              editor={editor as unknown as AnyEditor}
              updateInlineContent={updateInlineContent as UpdateInlineContent}
            />
          );
        }
        return (
          <span className="lumen-reference-mention inline-flex items-center gap-1 rounded-md border border-dashed border-line bg-surface-muted px-1.5 py-0.5 align-baseline text-[0.92em] leading-snug text-muted-foreground">
            📚 Reference
          </span>
        );
      }

      return (
        <ReferenceToken
          editor={editor as unknown as AnyEditor}
          workspaceId={workspaceId}
          itemId={itemId}
          itemType={itemType}
          title={title}
          icon={icon}
          href={href}
          authors={authors}
          year={year}
          doi={doi}
          url={url}
        />
      );
    },
    toExternalHTML: ({ inlineContent }) => {
      const { title, href, itemType } = inlineContent.props;
      return (
        <a href={href || '#'} data-mention-type={itemType}>
          {itemType === 'reference' ? '📚 ' : ''}
          {title || 'Reference'}
        </a>
      );
    },
  }
);
