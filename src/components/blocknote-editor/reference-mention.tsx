'use client';

import React from 'react';
import { createReactInlineContentSpec } from '@blocknote/react';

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

export const referenceMentionSpec = createReactInlineContentSpec(
  {
    type: 'referenceMention',
    content: 'none',
    propSchema: {
      itemType: { default: 'file' },
      itemId: { default: '' },
      title: { default: '' },
      icon: { default: '' },
      href: { default: '' },
    },
  },
  {
    render: ({ inlineContent }) => {
      const { title, icon, href, itemType } = inlineContent.props;
      return (
        <a
          href={href || '#'}
          title={`Open ${title}`}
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
          <span className="truncate">{title}</span>
        </a>
      );
    },
  }
);
