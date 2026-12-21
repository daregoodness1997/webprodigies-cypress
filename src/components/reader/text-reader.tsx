'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';

import {
  DocumentAnnotation,
  getHighlightColor,
  isTextHighlight,
  ReaderSelection,
} from '@/lib/annotations';
import { getFileExtension } from '@/lib/file-utils';
import { FolderUpload } from '@/lib/supabase/supabase.types';
import { cn } from '@/lib/utils';

const MAX_TEXT_CHARS = 1_500_000;

interface TextReaderProps {
  upload: FolderUpload;
  url: string;
  annotations: DocumentAnnotation[];
  activeAnnotationId: string | null;
  onSelect: (selection: ReaderSelection) => void;
  onNoteClick: (annotation: DocumentAnnotation) => void;
  onReady?: () => void;
}

const sanitizeHtml = (html: string): string => {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  parsed
    .querySelectorAll('script, style, iframe, object, embed, link, meta, form, input, button')
    .forEach((node) => node.remove());
  parsed.body.querySelectorAll('*').forEach((element) => {
    Array.from(element.attributes).forEach((attribute) => {
      const name = attribute.name.toLowerCase();
      const value = attribute.value;
      if (name.startsWith('on')) {
        element.removeAttribute(attribute.name);
        return;
      }
      if (name === 'src' && !/^(https?:|data:image\/)/i.test(value)) {
        element.removeAttribute(attribute.name);
      }
      if (
        name === 'href' &&
        !/^(https?:|mailto:|#|data:)/i.test(value.trim())
      ) {
        element.removeAttribute(attribute.name);
      }
      if (/^\s*javascript:/i.test(value)) {
        element.removeAttribute(attribute.name);
      }
    });
  });
  return parsed.body.innerHTML;
};

const TextReader: React.FC<TextReaderProps> = ({
  upload,
  url,
  annotations,
  activeAnnotationId,
  onSelect,
  onNoteClick,
  onReady,
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const extension = getFileExtension(upload.name);
  const isDocx =
    extension === 'docx' ||
    (upload.mimeType || '').includes('wordprocessingml.document');
  const isSupported = isDocx || extension !== 'doc' && extension !== 'rtf' && extension !== 'odt';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'text' | 'html'>('text');
  const [content, setContent] = useState('');
  const [truncated, setTruncated] = useState(false);

  useEffect(() => {
    if (!isSupported) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setContent('');
    setTruncated(false);

    (async () => {
      try {
        if (isDocx) {
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok) throw new Error('Could not load file');
          const arrayBuffer = await response.arrayBuffer();
          const mammothModule: any = await import('mammoth');
          const mammoth = mammothModule.default || mammothModule;
          const result = await mammoth.convertToHtml({ arrayBuffer });
          if (cancelled) return;
          setMode('html');
          setContent(sanitizeHtml(result?.value || ''));
        } else {
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok) throw new Error('Could not load file');
          const text = await response.text();
          if (cancelled) return;
          setMode('text');
          setTruncated(text.length > MAX_TEXT_CHARS);
          setContent(text.slice(0, MAX_TEXT_CHARS));
        }
      } catch (loadError: any) {
        if (loadError?.name === 'AbortError' || cancelled) return;
        console.log('Could not load document', loadError);
        setError(
          'This file could not be opened in the reader. You can still download it and take notes alongside.'
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [url, isDocx, isSupported]);

  const textHighlights = useMemo(
    () =>
      annotations
        .filter(isTextHighlight)
        .sort((a, b) => a.anchor.text.start - b.anchor.text.start),
    [annotations]
  );

  const highlightKey = useMemo(
    () =>
      textHighlights
        .map(
          (annotation) =>
            `${annotation.id}:${annotation.color}:${annotation.anchor.text.start}-${annotation.anchor.text.end}:${
              annotation.id === activeAnnotationId ? '1' : '0'
            }`
        )
        .join('|'),
    [textHighlights, activeAnnotationId]
  );

  const textNotes = useMemo(
    () =>
      annotations
        .filter(
          (annotation) =>
            annotation.kind === 'note' &&
            !!annotation.anchor?.text &&
            typeof annotation.anchor.text.start === 'number'
        )
        .sort(
          (a, b) =>
            (a.anchor?.text?.start ?? 0) - (b.anchor?.text?.start ?? 0)
        ),
    [annotations]
  );

  const markerKey = useMemo(
    () =>
      textNotes
        .map(
          (annotation) =>
            `${annotation.id}:${annotation.color}:${annotation.anchor?.text?.start}:${
              annotation.id === activeAnnotationId ? '1' : '0'
            }`
        )
        .join('|'),
    [textNotes, activeAnnotationId]
  );

  useEffect(() => {
    const container = contentRef.current;
    if (!container || loading || error) return;

    if (mode === 'text') {
      container.textContent = content;
    } else {
      container.innerHTML = content;
      container.querySelectorAll('a').forEach((anchor) => {
        anchor.setAttribute('target', '_blank');
        anchor.setAttribute('rel', 'noreferrer');
      });
    }

    textHighlights.forEach((annotation) => {
      const start = annotation.anchor.text.start;
      const end = annotation.anchor.text.end;
      const color = getHighlightColor(annotation.color);
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      let cursor = 0;
      let node = walker.nextNode() as Text | null;
      while (node) {
        const textNode = node;
        const nextNode = walker.nextNode() as Text | null;
        const length = textNode.data.length;
        const nodeStart = cursor;
        const nodeEnd = cursor + length;
        cursor = nodeEnd;
        const sliceStart = Math.max(nodeStart, start);
        const sliceEnd = Math.min(nodeEnd, end);
        if (sliceEnd > sliceStart) {
          const range = document.createRange();
          range.setStart(textNode, sliceStart - nodeStart);
          range.setEnd(textNode, sliceEnd - nodeStart);
          const mark = document.createElement('mark');
          mark.dataset.readerHighlight = annotation.id;
          mark.className = cn(
            'reader-highlight',
            annotation.id === activeAnnotationId &&
              'reader-highlight-active'
          );
          mark.style.backgroundColor = color.fill;
          try {
            range.surroundContents(mark);
          } catch {
            try {
              const fragment = range.extractContents();
              mark.appendChild(fragment);
              range.insertNode(mark);
            } catch {
              // Skip a highlight that cannot be applied to this node.
            }
          }
        }
        node = nextNode;
      }
    });
    textNotes.forEach((annotation) => {
      const anchor = annotation.anchor?.text;
      if (!anchor) return;
      const offset = Math.max(0, anchor.start);
      const color = getHighlightColor(annotation.color);
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      let cursor = 0;
      let targetNode: Text | null = null;
      let targetOffset = 0;
      let node = walker.nextNode() as Text | null;
      while (node) {
        const length = node.data.length;
        if (offset <= cursor + length) {
          targetNode = node;
          targetOffset = offset - cursor;
          break;
        }
        cursor += length;
        node = walker.nextNode() as Text | null;
      }

      const marker = document.createElement('button');
      marker.type = 'button';
      marker.dataset.readerMarker = annotation.id;
      marker.className = cn(
        'reader-note-marker',
        annotation.id === activeAnnotationId && 'reader-note-marker-active'
      );
      marker.style.backgroundColor = color.dot;
      marker.setAttribute(
        'aria-label',
        annotation.body ? `Note: ${annotation.body}` : 'Pinned note'
      );
      marker.title = annotation.body || 'Pinned note';
      marker.innerHTML =
        '<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z"/><path d="M15 3v6h6"/></svg>';
      marker.addEventListener('mousedown', (event) => event.stopPropagation());
      marker.addEventListener('click', (event) => {
        event.stopPropagation();
        onNoteClick(annotation);
      });

      if (targetNode) {
        const range = document.createRange();
        range.setStart(targetNode, targetOffset);
        range.collapse(true);
        try {
          range.insertNode(marker);
        } catch {
          // Skip a pin that cannot be placed in this node.
        }
      } else {
        container.appendChild(marker);
      }
    });

    onReady?.();

    // Only re-render the DOM when content or highlight anchors/colours change;
    // note bodies update without touching the document DOM.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    content,
    mode,
    loading,
    error,
    highlightKey,
    markerKey,
  ]);

  const handleSelection = () => {
    window.setTimeout(() => {
      const container = contentRef.current;
      const selection = window.getSelection();
      if (!container || !selection || selection.isCollapsed || selection.rangeCount === 0) {
        return;
      }
      const range = selection.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) return;

      const selected = range.toString();
      if (!selected.trim()) return;
      const leading = selected.length - selected.trimStart().length;
      const trailing = selected.length - selected.trimEnd().length;

      const prefixRange = document.createRange();
      prefixRange.selectNodeContents(container);
      prefixRange.setEnd(range.startContainer, range.startOffset);
      const rawStart = prefixRange.toString().length;
      const start = rawStart + leading;
      const end = rawStart + selected.length - trailing;
      if (end <= start) return;

      const quote = selected.replace(/\s+/g, ' ').trim();
      const bounds = range.getBoundingClientRect();
      onSelect({
        page: null,
        quote: quote.slice(0, 4000),
        anchor: { text: { start, end } },
        rect: {
          left: bounds.left,
          top: bounds.top,
          right: bounds.right,
          bottom: bounds.bottom,
        },
      });
    }, 0);
  };

  if (!isSupported) {
    return (
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-1.5 px-6 text-center">
        <p className="text-[13px] font-medium text-ink">
          This document type can&apos;t be displayed in the reader yet
        </p>
        <p className="max-w-[340px] text-xs leading-relaxed text-muted-foreground">
          Legacy Word, RTF and OpenDocument files can be downloaded and opened
          externally, while your highlights and notes stay with this file.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-full min-h-[320px] items-center justify-center gap-2 text-[13px] text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading document…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-1.5 px-6 text-center">
        <p className="text-[13px] font-medium text-ink">
          Could not open this document
        </p>
        <p className="max-w-[320px] text-xs leading-relaxed text-muted-foreground">
          {error}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-full px-3 py-4 sm:px-8 sm:py-7">
      <div className="surface-card mx-auto max-w-[820px] px-5 py-6 sm:px-9 sm:py-8">
        {truncated ? (
          <p className="mb-4 rounded-lg bg-ink/[0.04] px-3 py-2 text-[11.5px] text-muted-foreground">
            This file is very large, so only the first part is shown in the
            reader.
          </p>
        ) : null}
        <div
          ref={contentRef}
          data-reader-text-root
          onMouseUp={handleSelection}
          onKeyUp={handleSelection}
          onTouchEnd={handleSelection}
          className={cn(
            'min-h-[240px] select-text text-ink',
            mode === 'text'
              ? 'whitespace-pre-wrap break-words text-[13.5px] leading-[1.8]'
              : 'reader-doc-html'
          )}
        />
      </div>
    </div>
  );
};

export default TextReader;
