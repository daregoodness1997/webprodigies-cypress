'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createReactBlockSpec } from '@blocknote/react';
import { getWorkspaceReferences } from '@/lib/supabase/references';
import type { ReferenceItem } from '@/lib/supabase/supabase.types';

const getReferenceHref = (url?: string, doi?: string) => {
  const trimmedUrl = (url || '').trim();
  if (trimmedUrl) return trimmedUrl;
  const cleanedDoi = (doi || '')
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
  return cleanedDoi ? `https://doi.org/${cleanedDoi}` : '';
};

const ReferenceBlockView: React.FC<{ block: any; editor: any }> = ({
  block,
  editor,
}) => {
  const { workspaceId, title, authors, year, url, doi } = block.props || {};
  const [pickerOpen, setPickerOpen] = useState(!title);
  const [references, setReferences] = useState<ReferenceItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!pickerOpen || references !== null || !workspaceId) return;
    let active = true;
    setLoading(true);
    setFailed(false);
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
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pickerOpen, references, workspaceId]);

  const handleSelect = (referenceId: string) => {
    const chosen = references?.find((item) => item.id === referenceId);
    if (!chosen) return;
    editor.updateBlock(block, {
      props: {
        referenceId: chosen.id,
        title: chosen.title || '',
        authors: chosen.authors || '',
        year: chosen.year || '',
        url: chosen.url || '',
        doi: chosen.doi || '',
      },
    });
    setPickerOpen(false);
  };

  const href = getReferenceHref(url, doi);
  const byline = [authors, year].filter(Boolean).join(' · ');

  return (
    <div
      className="lumen-reference-block my-1.5 w-full"
      data-reference-id={block.props?.referenceId || undefined}
    >
      {title ? (
        <div className="flex items-start gap-3 rounded-xl border border-line bg-surface-muted/60 px-3.5 py-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-[15px]">
            <span aria-hidden="true">📚</span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Reference
            </p>
            <p className="mt-0.5 break-words text-[13.5px] font-semibold leading-snug text-ink">
              {title}
            </p>
            {byline ? (
              <p className="mt-0.5 break-words text-[12px] text-muted-foreground">
                {byline}
              </p>
            ) : null}
            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                onMouseDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
                className="mt-1 inline-block max-w-full truncate align-bottom text-[12px] font-medium text-brand-deep underline decoration-brand/30 underline-offset-2 hover:decoration-brand"
              >
                {doi || url}
              </a>
            ) : null}
          </div>
          <button
            type="button"
            onMouseDown={(event) => event.stopPropagation()}
            onClick={() => setPickerOpen((open) => !open)}
            className="shrink-0 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
          >
            {pickerOpen ? 'Close' : 'Change'}
          </button>
        </div>
      ) : null}

      {pickerOpen ? (
        <div
          className={
            title
              ? 'mt-2 rounded-xl border border-dashed border-line bg-surface px-3.5 py-3'
              : 'rounded-xl border border-dashed border-line bg-surface-muted/40 px-3.5 py-3'
          }
        >
          {!title ? (
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Reference
            </p>
          ) : null}
          {!workspaceId ? (
            <p className="text-[12px] text-muted-foreground">
              Open a workspace note to insert a reference.
            </p>
          ) : loading ? (
            <p className="text-[12px] text-muted-foreground">
              Loading references…
            </p>
          ) : failed ? (
            <p className="text-[12px] text-destructive">
              Could not load references. Please try again.
            </p>
          ) : references && references.length ? (
            <select
              value=""
              onChange={(event) => handleSelect(event.target.value)}
              onMouseDown={(event) => event.stopPropagation()}
              aria-label="Choose a reference"
              className="h-8 w-full max-w-[420px] rounded-lg border border-line bg-surface px-2 text-[12.5px] text-ink outline-none focus:border-brand/50"
            >
              <option value="" disabled>
                Choose a reference…
              </option>
              {references.map((reference) => (
                <option key={reference.id} value={reference.id}>
                  {reference.title}
                  {reference.year ? ` (${reference.year})` : ''}
                </option>
              ))}
            </select>
          ) : (
            <p className="text-[12px] text-muted-foreground">
              No references yet.{' '}
              <Link
                href={`/dashboard/${workspaceId}/references`}
                onMouseDown={(event) => event.stopPropagation()}
                className="font-medium text-brand-deep underline decoration-brand/30 underline-offset-2 hover:decoration-brand"
              >
                Add one in the reference manager
              </Link>
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
};

export const createReferenceBlockSpec = createReactBlockSpec(
  {
    type: 'referenceBlock',
    content: 'none',
    propSchema: {
      workspaceId: { default: '' },
      referenceId: { default: '' },
      title: { default: '' },
      authors: { default: '' },
      year: { default: '' },
      url: { default: '' },
      doi: { default: '' },
    },
  },
  {
    render: ({ block, editor }) => (
      <ReferenceBlockView block={block} editor={editor} />
    ),
    toExternalHTML: ({ block }) => {
      const { title, authors, year, url, doi } = block.props || {};
      const href = getReferenceHref(url, doi);
      const byline = [authors, year].filter(Boolean).join(', ');
      return (
        <blockquote>
          {title || 'Untitled reference'}
          {byline ? ` — ${byline}` : ''}
          {href ? (
            <>
              {' '}
              <a href={href}>{href}</a>
            </>
          ) : null}
        </blockquote>
      );
    },
  }
);
