'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Minus, Plus, RotateCcw, StickyNote } from 'lucide-react';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';

import {
  DocumentAnnotation,
  getHighlightColor,
  isPdfHighlight,
  PdfHighlightRect,
  ReaderSelection,
} from '@/lib/annotations';
import { cn } from '@/lib/utils';

type RenderTextLayer = (params: {
  textContentSource: unknown;
  container: HTMLElement;
  viewport: unknown;
  textDivs?: HTMLElement[];
}) => { promise: Promise<unknown>; cancel?: () => void };

interface PdfPageProps {
  doc: PDFDocumentProxy;
  pageNumber: number;
  fitWidth: number;
  zoom: number;
  annotations: DocumentAnnotation[];
  activeAnnotationId: string | null;
  renderTextLayer?: RenderTextLayer;
  onSelect: (selection: ReaderSelection) => void;
  onNoteClick: (annotation: DocumentAnnotation) => void;
}

const PdfPage: React.FC<PdfPageProps> = ({
  doc,
  pageNumber,
  fitWidth,
  zoom,
  annotations,
  activeAnnotationId,
  renderTextLayer,
  onSelect,
  onNoteClick,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<PDFPageProxy | null>(null);
  const [baseSize, setBaseSize] = useState<{ width: number; height: number } | null>(
    null
  );
  const [near, setNear] = useState(false);

  useEffect(() => {
    const node = wrapperRef.current;
    if (!node || near) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: '900px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near || page) return;
    let cancelled = false;
    doc
      .getPage(pageNumber)
      .then((loadedPage) => {
        if (cancelled) return;
        const base = loadedPage.getViewport({ scale: 1 });
        setBaseSize({ width: base.width, height: base.height });
        setPage(loadedPage);
      })
      .catch((error) => {
        console.log('Could not load PDF page', pageNumber, error);
      });
    return () => {
      cancelled = true;
    };
  }, [doc, near, page, pageNumber]);

  const displayWidth = fitWidth * zoom;
  const displayHeight = baseSize
    ? baseSize.height * (displayWidth / baseSize.width)
    : displayWidth * 1.414;
  const scale = baseSize ? displayWidth / baseSize.width : 1;

  useEffect(() => {
    if (!page || !near || !canvasRef.current || !textLayerRef.current) return;
    let cancelled = false;
    const canvas = canvasRef.current;
    const textLayer = textLayerRef.current;
    const context = canvas.getContext('2d');
    if (!context) return;

    const viewport = page.getViewport({ scale });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
    canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;

    const renderViewport = page.getViewport({ scale: scale * dpr });
    const renderTask = page.render({
      canvasContext: context as any,
      viewport: renderViewport as any,
    });
    renderTask.promise.catch((error: any) => {
      if (error?.name !== 'RenderingCancelledException') {
        console.log('Could not render PDF page', pageNumber, error);
      }
    });

    textLayer.innerHTML = '';
    textLayer.style.setProperty('--scale-factor', String(scale));
    textLayer.style.width = `${viewport.width}px`;
    textLayer.style.height = `${viewport.height}px`;

    let textTask:
      | { promise: Promise<unknown>; cancel?: () => void }
      | undefined;
    page
      .getTextContent()
      .then((textContent) => {
        if (cancelled || !renderTextLayer) return;
        textTask = renderTextLayer({
          textContentSource: textContent,
          container: textLayer,
          viewport,
          textDivs: [],
        });
        textTask.promise.catch(() => undefined);
      })
      .catch((error) => {
        console.log('Could not render PDF text layer', pageNumber, error);
      });

    return () => {
      cancelled = true;
      try {
        renderTask.cancel();
      } catch {
        // Render already completed.
      }
      try {
        textTask?.cancel?.();
      } catch {
        // Text layer already finished.
      }
    };
  }, [page, near, scale, renderTextLayer, pageNumber]);

  const handleSelection = () => {
    window.setTimeout(() => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
        return;
      }
      const range = selection.getRangeAt(0);
      const textLayer = textLayerRef.current;
      const wrapper = wrapperRef.current;
      if (!textLayer || !wrapper) return;
      if (!textLayer.contains(range.commonAncestorContainer)) return;

      const quote = selection.toString().replace(/\s+/g, ' ').trim();
      if (quote.length < 2) return;

      const pageRect = wrapper.getBoundingClientRect();
      if (!pageRect.width || !pageRect.height) return;
      const rects: PdfHighlightRect[] = [];
      Array.from(range.getClientRects()).forEach((rect) => {
        if (rect.width < 1 || rect.height < 1) return;
        const x = (rect.left - pageRect.left) / pageRect.width;
        const y = (rect.top - pageRect.top) / pageRect.height;
        const w = rect.width / pageRect.width;
        const h = rect.height / pageRect.height;
        if (w <= 0 || h <= 0) return;
        rects.push({
          x: Math.min(1, Math.max(0, x)),
          y: Math.min(1, Math.max(0, y)),
          w: Math.min(1, Math.max(0, w)),
          h: Math.min(1, Math.max(0, h)),
        });
      });
      if (!rects.length) return;

      const bounds = range.getBoundingClientRect();
      onSelect({
        page: pageNumber,
        quote: quote.slice(0, 4000),
        anchor: { rects: rects.slice(0, 200) },
        rect: {
          left: bounds.left,
          top: bounds.top,
          right: bounds.right,
          bottom: bounds.bottom,
        },
      });
    }, 0);
  };

  const pageHighlights = annotations.filter(
    (annotation) =>
      isPdfHighlight(annotation) && annotation.page === pageNumber
  );
  const pageNotePins = annotations.filter(
    (annotation) =>
      annotation.kind === 'note' &&
      annotation.page === pageNumber &&
      !!annotation.anchor?.point
  );

  return (
    <div
      ref={wrapperRef}
      data-pdf-page={pageNumber}
      onMouseUp={handleSelection}
      onKeyUp={handleSelection}
      onTouchEnd={handleSelection}
      className="relative mx-auto overflow-hidden rounded-lg bg-white shadow-card ring-1 ring-black/5"
      style={{ width: displayWidth, height: displayHeight }}
    >
      {near && page ? (
        <>
          <canvas ref={canvasRef} className="block" aria-hidden="true" />
          {pageHighlights.map((annotation) => {
            const color = getHighlightColor(annotation.color);
            const active = annotation.id === activeAnnotationId;
            return (annotation.anchor?.rects || []).map((rect, index) => (
              <span
                key={`${annotation.id}-${index}`}
                data-reader-highlight={annotation.id}
                className={cn(
                  'pointer-events-none absolute z-[1] rounded-[2px]',
                  active && 'ring-2 ring-brand-deep/70'
                )}
                style={{
                  left: `${rect.x * 100}%`,
                  top: `${rect.y * 100}%`,
                  width: `${rect.w * 100}%`,
                  height: `${rect.h * 100}%`,
                  backgroundColor: color.pdfFill,
                  mixBlendMode: 'multiply',
                }}
              />
            ));
          })}
          <div
            ref={textLayerRef}
            className="pdf-reader-text-layer"
            aria-label={`Text of page ${pageNumber}`}
          />
          {pageNotePins.map((annotation) => {
            const point = annotation.anchor?.point;
            if (!point) return null;
            const color = getHighlightColor(annotation.color);
            const active = annotation.id === activeAnnotationId;
            return (
              <button
                key={annotation.id}
                type="button"
                data-reader-marker={annotation.id}
                title={annotation.body || 'Pinned note'}
                aria-label={annotation.body || 'Pinned note'}
                onMouseDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  onNoteClick(annotation);
                }}
                className={cn(
                  'absolute z-[3] flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full shadow-card ring-2 ring-white transition-transform hover:scale-110',
                  active && 'scale-110 ring-4 ring-brand/40'
                )}
                style={{
                  left: `${point.x * 100}%`,
                  top: `${point.y * 100}%`,
                  backgroundColor: color.dot,
                }}
              >
                <StickyNote className="h-3 w-3 text-white" />
              </button>
            );
          })}
        </>
      ) : (
        <div className="flex h-full w-full items-center justify-center text-[11px] text-slate-400">
          Page {pageNumber}
        </div>
      )}
    </div>
  );
};

interface PdfReaderProps {
  url: string;
  annotations: DocumentAnnotation[];
  activeAnnotationId: string | null;
  onSelect: (selection: ReaderSelection) => void;
  onNoteClick: (annotation: DocumentAnnotation) => void;
  onReady?: () => void;
}

const PdfReader: React.FC<PdfReaderProps> = ({
  url,
  annotations,
  activeAnnotationId,
  onSelect,
  onNoteClick,
  onReady,
}) => {
  const measureRef = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [renderTextLayer, setRenderTextLayer] = useState<
    RenderTextLayer | undefined
  >(undefined);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [fitWidth, setFitWidth] = useState(720);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: {
      promise: Promise<PDFDocumentProxy>;
      destroy?: () => Promise<void>;
    } | null = null;
    setLoading(true);
    setError(null);
    setPdf(null);
    setNumPages(0);

    (async () => {
      try {
        const pdfjs: any = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
        if (cancelled) return;
        const task = pdfjs.getDocument({ url, withCredentials: false }) as {
          promise: Promise<PDFDocumentProxy>;
          destroy?: () => Promise<void>;
        };
        loadingTask = task;
        const loadedPdf = await task.promise;
        if (cancelled) {
          void task.destroy?.().catch(() => undefined);
          return;
        }
        setRenderTextLayer(() => pdfjs.renderTextLayer as RenderTextLayer);
        setPdf(loadedPdf);
        setNumPages(loadedPdf.numPages);
      } catch (loadError) {
        console.log('Could not load PDF', loadError);
        if (!cancelled) {
          setError(
            'This PDF could not be opened in the reader. You can still download it and add notes alongside.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (loadingTask?.destroy) {
        void loadingTask.destroy().catch(() => undefined);
      }
    };
  }, [url]);

  useEffect(() => {
    const node = measureRef.current;
    if (!node) return;
    const update = () => {
      const width = node.getBoundingClientRect().width;
      if (!width) return;
      setFitWidth(Math.max(260, Math.min(width, 960)));
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (pdf && numPages > 0) onReady?.();
  }, [pdf, numPages, onReady]);

  if (loading) {
    return (
      <div className="flex h-full min-h-[320px] items-center justify-center gap-2 text-[13px] text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading PDF…
      </div>
    );
  }

  if (error || !pdf) {
    return (
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-1.5 px-6 text-center">
        <p className="text-[13px] font-medium text-ink">
          Could not open this PDF
        </p>
        <p className="max-w-[320px] text-xs leading-relaxed text-muted-foreground">
          {error || 'Try downloading the file instead.'}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-full" data-pdf-scroll>
      <div
        ref={measureRef}
        className="w-full px-3 py-4 sm:px-6 sm:py-6"
      >
        <div className="sticky top-0 z-20 mb-3 flex justify-center">
          <div className="flex items-center gap-0.5 rounded-full border border-line bg-surface/95 px-1.5 py-1 shadow-pill backdrop-blur">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() =>
                setZoom((value) => Math.max(0.6, Math.round((value - 0.15) * 100) / 100))
              }
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Reset zoom"
              onClick={() => setZoom(1)}
              className="inline-flex h-7 min-w-[48px] items-center justify-center gap-1 rounded-full px-1.5 text-[11.5px] font-semibold text-ink transition-colors hover:bg-ink/5"
            >
              {Math.round(zoom * 100)}%
              <RotateCcw className="h-3 w-3 text-muted-foreground/60" />
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() =>
                setZoom((value) => Math.min(2.4, Math.round((value + 0.15) * 100) / 100))
              }
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <span className="mx-1 h-4 w-px bg-line" />
            <span className="px-1.5 text-[11.5px] font-medium text-muted-foreground">
              {numPages} page{numPages === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {Array.from({ length: numPages }, (_, index) => (
            <PdfPage
              key={index + 1}
              doc={pdf}
              pageNumber={index + 1}
              fitWidth={fitWidth}
              zoom={zoom}
              annotations={annotations}
              activeAnnotationId={activeAnnotationId}
              renderTextLayer={renderTextLayer}
              onSelect={onSelect}
              onNoteClick={onNoteClick}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default PdfReader;
