'use client';

import React, { useEffect, useState } from 'react';
import { createReactInlineContentSpec } from '@blocknote/react';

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

const ReferencePickerToken: React.FC<{
  workspaceId: string;
  updateInlineContent: UpdateInlineContent;
}> = ({ workspaceId, updateInlineContent }) => {
  const [references, setReferences] = useState<ReferenceItem[] | null>(null);
  const [failed, setFailed] = useState(false);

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

  if (failed) {
    return (
      <span
        className="lumen-reference-mention inline-flex items-center gap-1 rounded-md border border-destructive/30 bg-destructive/5 px-1.5 py-0.5 align-baseline text-[0.92em] font-medium leading-snug text-destructive"
        title="Could not load references"
      >
        ⚠️ Reference unavailable
      </span>
    );
  }

  if (references === null) {
    return (
      <span className="lumen-reference-mention inline-flex items-center gap-1 rounded-md border border-line bg-surface-muted px-1.5 py-0.5 align-baseline text-[0.92em] leading-snug text-muted-foreground">
        📚 Loading…
      </span>
    );
  }

  if (!references.length) {
    return (
      <span className="lumen-reference-mention inline-flex items-center gap-1 rounded-md border border-dashed border-line bg-surface-muted px-1.5 py-0.5 align-baseline text-[0.92em] leading-snug text-muted-foreground">
        📚 No references yet
      </span>
    );
  }

  return (
    <span
      className="lumen-reference-mention inline-flex max-w-[240px] items-center gap-1 rounded-md border border-brand/30 bg-brand-soft px-1.5 py-0.5 align-baseline text-[0.92em] font-medium leading-snug text-brand-deep"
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
        className="max-w-[200px] cursor-pointer appearance-none truncate border-none bg-transparent p-0 text-[0.92em] font-medium leading-snug text-brand-deep outline-none"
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
    render: ({ inlineContent, updateInlineContent }) => {
      const {
        workspaceId,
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

      const byline = [authors, year].filter(Boolean).join(' · ');
      const tooltip = [title, byline, doi || url]
        .filter(Boolean)
        .join(' — ');
      const label = title || (itemType === 'reference' ? 'Reference' : 'Untitled');

      return (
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
          className="lumen-reference-mention inline-flex max-w-[260px] items-center gap-1 rounded-md border border-brand/25 bg-brand-soft px-1.5 py-0.5 align-baseline text-[0.95em] font-medium leading-snug text-brand-deep no-underline transition-colors hover:border-brand/45 hover:bg-brand/10"
        >
          {icon ? (
            <span className="shrink-0 leading-none" aria-hidden="true">
              {icon}
            </span>
          ) : null}
          <span className="truncate">{label}</span>
        </a>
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
