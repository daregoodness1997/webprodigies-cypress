'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  BookMarked,
  FolderTree,
  Link2,
  Network,
} from 'lucide-react';

import {
  File as WorkspaceFile,
  Folder,
  ItemLink,
  ReferenceItem,
} from '@/lib/supabase/supabase.types';
import { cn } from '@/lib/utils';

interface MindMapProps {
  workspaceId: string;
  workspaceTitle: string;
  folders: Folder[];
  files: WorkspaceFile[];
  references: ReferenceItem[];
  links: ItemLink[];
}

interface GraphNode {
  key: string;
  type: 'folder' | 'file' | 'reference';
  id: string;
  title: string;
  href: string;
  x: number;
  y: number;
}

const NODE_W = 176;
const COL_W = 236;
const FILE_GAP = 72;
const REF_COL_W = 220;
const REF_GAP = 78;
const PAD_X = 56;
const FOLDER_Y = 58;
const FILES_START_Y = 188;

const typeLabel: Record<GraphNode['type'], string> = {
  folder: 'Folder',
  file: 'Note',
  reference: 'Reference',
};

const MindMap: React.FC<MindMapProps> = ({
  workspaceId,
  workspaceTitle,
  folders,
  files,
  references,
  links,
}) => {
  const activeFolders = useMemo(
    () => folders.filter((folder) => !folder.inTrash),
    [folders]
  );
  const visibleFiles = useMemo(() => {
    const folderIds = new Set(activeFolders.map((folder) => folder.id));
    return files.filter(
      (file) => !file.inTrash && folderIds.has(file.folderId)
    );
  }, [files, activeFolders]);

  const graph = useMemo(() => {
    const folderColumns = activeFolders.length;
    const width = Math.max(880, PAD_X * 2 + Math.max(folderColumns, 1) * COL_W);
    const nodes: GraphNode[] = [];
    const nodeByKey = new Map<string, GraphNode>();

    const addNode = (node: GraphNode) => {
      nodes.push(node);
      nodeByKey.set(node.key, node);
    };

    const folderStartX =
      folderColumns > 0
        ? (width - folderColumns * COL_W) / 2 + COL_W / 2
        : 0;

    const filesByFolder = new Map<string, WorkspaceFile[]>();
    visibleFiles.forEach((file) => {
      const list = filesByFolder.get(file.folderId) || [];
      list.push(file);
      filesByFolder.set(file.folderId, list);
    });

    let maxFiles = 0;
    activeFolders.forEach((folder, index) => {
      const folderFiles = filesByFolder.get(folder.id) || [];
      maxFiles = Math.max(maxFiles, folderFiles.length);
      const x = folderStartX + index * COL_W;
      addNode({
        key: `folder:${folder.id}`,
        type: 'folder',
        id: folder.id,
        title: folder.title || 'Untitled folder',
        href: `/dashboard/${workspaceId}/${folder.id}`,
        x,
        y: FOLDER_Y,
      });
      folderFiles.forEach((file, row) => {
        addNode({
          key: `file:${file.id}`,
          type: 'file',
          id: file.id,
          title: file.title || 'Untitled note',
          href: `/dashboard/${workspaceId}/${file.folderId}/${file.id}`,
          x,
          y: FILES_START_Y + row * FILE_GAP,
        });
      });
    });

    const notesBottom =
      maxFiles > 0
        ? FILES_START_Y + (maxFiles - 1) * FILE_GAP + 42
        : activeFolders.length > 0
          ? FOLDER_Y + 46
          : 16;

    let height = notesBottom + 40;
    if (references.length > 0) {
      const availableCols = Math.max(
        1,
        Math.floor((width - PAD_X * 2) / REF_COL_W)
      );
      const refCols = Math.max(
        1,
        Math.min(3, references.length, availableCols)
      );
      const refStartY = notesBottom + (activeFolders.length > 0 ? 90 : 22);
      const refStartX =
        (width - refCols * REF_COL_W) / 2 + REF_COL_W / 2;

      references.forEach((reference, index) => {
        addNode({
          key: `reference:${reference.id}`,
          type: 'reference',
          id: reference.id,
          title: reference.title || 'Untitled reference',
          href: `/dashboard/${workspaceId}/references#reference-${reference.id}`,
          x: refStartX + (index % refCols) * REF_COL_W,
          y: refStartY + Math.floor(index / refCols) * REF_GAP,
        });
      });

      const refRows = Math.ceil(references.length / refCols);
      height = refStartY + (refRows - 1) * REF_GAP + 64;
    }

    height = Math.max(height, 220);

    const containmentEdges: string[] = [];
    activeFolders.forEach((folder) => {
      const folderNode = nodeByKey.get(`folder:${folder.id}`);
      const folderFiles = filesByFolder.get(folder.id) || [];
      if (!folderNode) return;
      folderFiles.forEach((file) => {
        const fileNode = nodeByKey.get(`file:${file.id}`);
        if (!fileNode) return;
        const railX = folderNode.x - NODE_W / 2 - 14;
        const startX = folderNode.x;
        const startY = folderNode.y + 30;
        const endX = fileNode.x - NODE_W / 2;
        const endY = fileNode.y;
        containmentEdges.push(
          `M ${startX} ${startY} C ${startX} ${startY + 34}, ${railX} ${
            startY + 10
          }, ${railX} ${startY + 52} L ${railX} ${endY - 18} C ${railX} ${
            endY - 4
          }, ${railX + 8} ${endY}, ${endX} ${endY}`
        );
      });
    });

    const seenPairs = new Set<string>();
    const linkPaths: { key: string; d: string }[] = [];
    links.forEach((link) => {
      const aKey = `${link.sourceType}:${link.sourceId}`;
      const bKey = `${link.targetType}:${link.targetId}`;
      const pairKey = [aKey, bKey].sort().join('|');
      if (seenPairs.has(pairKey)) return;
      const from = nodeByKey.get(aKey);
      const to = nodeByKey.get(bKey);
      if (!from || !to) return;
      seenPairs.add(pairKey);

      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dist = Math.hypot(dx, dy) || 1;
      const mx = (from.x + to.x) / 2;
      const my = (from.y + to.y) / 2;
      const curvature = Math.min(64, Math.max(26, dist * 0.14));
      const nx = -dy / dist;
      const ny = dx / dist;
      const cx = mx + nx * curvature;
      const cy = my + ny * curvature;
      linkPaths.push({
        key: link.id,
        d: `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`,
      });
    });

    return { width, height, nodes, containmentEdges, linkPaths };
  }, [activeFolders, visibleFiles, references, links, workspaceId]);

  const isEmpty =
    activeFolders.length === 0 &&
    visibleFiles.length === 0 &&
    references.length === 0;

  const nodeCounts = `${activeFolders.length} folder${
    activeFolders.length === 1 ? '' : 's'
  } · ${visibleFiles.length} note${visibleFiles.length === 1 ? '' : 's'} · ${
    references.length
  } reference${references.length === 1 ? '' : 's'}`;

  return (
    <div className="mx-auto w-full max-w-[1080px] px-5 py-7 sm:px-8 sm:py-9">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-brand-soft text-brand-deep shadow-pill">
            <Network className="h-5 w-5" />
          </span>
          <div className="min-w-0 space-y-1">
            <span className="section-label px-0">Connections</span>
            <h1 className="break-words text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
              Mind map
            </h1>
            <p className="max-w-[520px] text-[13px] leading-relaxed text-muted-foreground">
              A map of {workspaceTitle || 'this workspace'}: folders contain
              notes, and links you add between notes, folders and references
              appear as solid curves.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            href={`/dashboard/${workspaceId}/references`}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5"
          >
            <BookMarked className="h-4 w-4 text-muted-foreground/70" />
            References
          </Link>
          <Link
            href={`/dashboard/${workspaceId}`}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-brand px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-brand-deep"
          >
            <FolderTree className="h-4 w-4" />
            Workspace
          </Link>
        </div>
      </header>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-full border border-line bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
          {nodeCounts}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
          <Link2 className="h-3 w-3" />
          {links.length} link{links.length === 1 ? '' : 's'}
        </span>
      </div>

      {isEmpty ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-muted/50 px-4 py-14 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
            <Network className="h-5 w-5" />
          </span>
          <p className="text-[13px] font-medium text-ink">
            Nothing to map yet
          </p>
          <p className="max-w-[340px] text-xs leading-relaxed text-muted-foreground">
            Create a folder and a note, or add a reference, then they will show
            up here.
          </p>
          <Link
            href={`/dashboard/${workspaceId}`}
            className="mt-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-brand px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-brand-deep"
          >
            Go to workspace
          </Link>
        </div>
      ) : (
        <>
          <div className="surface-card mt-5 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-5 rounded-full border-t border-dashed border-muted-foreground/50" />
                  Folder contains note
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-5 rounded-full bg-brand" />
                  Linked items
                </span>
              </div>
              <span className="text-[11px] text-muted-foreground sm:hidden">
                Scroll sideways to explore
              </span>
            </div>

            <div className="overflow-x-auto">
              <div
                className="relative"
                style={{ width: graph.width, height: graph.height }}
              >
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  width={graph.width}
                  height={graph.height}
                  viewBox={`0 0 ${graph.width} ${graph.height}`}
                >
                  {graph.containmentEdges.map((d, index) => (
                    <path
                      key={`contain-${index}`}
                      d={d}
                      fill="none"
                      stroke="hsl(var(--muted-foreground))"
                      strokeOpacity={0.35}
                      strokeWidth={1.4}
                      strokeDasharray="4 5"
                      strokeLinecap="round"
                    />
                  ))}
                  {graph.linkPaths.map((path) => (
                    <path
                      key={path.key}
                      d={path.d}
                      fill="none"
                      stroke="hsl(var(--brand))"
                      strokeOpacity={0.75}
                      strokeWidth={1.8}
                      strokeLinecap="round"
                    />
                  ))}
                </svg>

                {graph.nodes.map((node) => (
                  <Link
                    key={node.key}
                    href={node.href}
                    title={`${node.title} — ${typeLabel[node.type]}`}
                    style={{ left: node.x, top: node.y, width: NODE_W }}
                    className={cn(
                      'absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-xl border px-2.5 py-2 text-left shadow-pill transition-shadow hover:shadow-float',
                      node.type === 'folder' &&
                        'border-ink/15 bg-ink/[0.05] hover:border-ink/25',
                      node.type === 'file' &&
                        'border-line bg-surface hover:border-ink/20',
                      node.type === 'reference' &&
                        'border-brand/25 bg-brand-soft hover:border-brand/45'
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[15px]',
                        node.type === 'reference'
                          ? 'bg-surface text-brand-deep'
                          : 'bg-surface/80'
                      )}
                    >
                      {node.type === 'reference' ? (
                        <BookMarked className="h-3.5 w-3.5" />
                      ) : node.type === 'folder' ? (
                        folders.find((folder) => folder.id === node.id)
                          ?.iconId || '📁'
                      ) : (
                        files.find((file) => file.id === node.id)?.iconId ||
                        '📄'
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-medium leading-tight text-ink">
                        {node.title}
                      </span>
                      <span className="mt-0.5 block text-[10px] leading-none text-muted-foreground">
                        {typeLabel[node.type]}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {links.length === 0 && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-dashed border-line bg-surface-muted/50 px-3.5 py-3 text-[12.5px] text-muted-foreground">
              <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/70" />
              <p className="leading-relaxed">
                No links yet. Open a note or folder and use the{' '}
                <span className="font-medium text-ink">Linked items</span>{' '}
                section at the bottom to connect it to another note, folder or
                reference.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default MindMap;
