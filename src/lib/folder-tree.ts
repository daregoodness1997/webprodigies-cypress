export type FolderTreeRecord = {
  id: string;
  parentFolderId?: string | null;
  createdAt?: string | Date | null;
  title?: string | null;
  inTrash?: string | null;
};

export interface FolderTreeNode<T extends FolderTreeRecord> {
  folder: T;
  depth: number;
  children: FolderTreeNode<T>[];
  descendantCount: number;
}

export interface FlatFolderNode<T extends FolderTreeRecord> {
  folder: T;
  depth: number;
  descendantCount: number;
}

const timeOf = (folder: FolderTreeRecord): number => {
  if (!folder.createdAt) return 0;
  const time =
    folder.createdAt instanceof Date
      ? folder.createdAt.getTime()
      : new Date(folder.createdAt).getTime();
  return Number.isNaN(time) ? 0 : time;
};

const compareFolders = (a: FolderTreeRecord, b: FolderTreeRecord) =>
  timeOf(a) - timeOf(b) ||
  (a.title || '').localeCompare(b.title || '', undefined, {
    sensitivity: 'base',
  });

/**
 * Active folders whose full ancestor chain is also active. A subfolder whose
 * parent (or grandparent) is in Trash is hidden with its parent instead of
 * floating up to the workspace root.
 */
export const getVisibleFolders = <T extends FolderTreeRecord>(
  folders: T[]
): T[] => {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));

  const isVisible = (folder: T): boolean => {
    if (folder.inTrash) return false;
    const seen = new Set<string>([folder.id]);
    let parentId = folder.parentFolderId || null;
    while (parentId) {
      if (seen.has(parentId)) return false;
      seen.add(parentId);
      const parent = byId.get(parentId);
      if (!parent || parent.inTrash) return false;
      parentId = parent.parentFolderId || null;
    }
    return true;
  };

  return folders.filter(isVisible);
};

/**
 * Builds a sorted forest from a flat folder list. Missing parents, self
 * references and cycles fall back to the root so no folder disappears.
 */
export const buildFolderTree = <T extends FolderTreeRecord>(
  folders: T[]
): FolderTreeNode<T>[] => {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const parentById = new Map<string, string | null>();

  folders.forEach((folder) => {
    const candidate =
      folder.parentFolderId && folder.parentFolderId !== folder.id
        ? folder.parentFolderId
        : null;
    if (!candidate || !byId.has(candidate)) {
      parentById.set(folder.id, null);
      return;
    }

    // Walk upwards to make sure attaching to this parent cannot form a loop.
    const seen = new Set<string>([folder.id]);
    let current: string | null = candidate;
    let createsCycle = false;
    while (current) {
      if (seen.has(current)) {
        createsCycle = true;
        break;
      }
      seen.add(current);
      current = parentById.get(current) ?? byId.get(current)?.parentFolderId ?? null;
    }
    parentById.set(folder.id, createsCycle ? null : candidate);
  });

  const nodes = new Map<string, FolderTreeNode<T>>();
  folders.forEach((folder) => {
    nodes.set(folder.id, {
      folder,
      depth: 0,
      children: [],
      descendantCount: 0,
    });
  });

  const roots: FolderTreeNode<T>[] = [];
  folders.forEach((folder) => {
    const node = nodes.get(folder.id)!;
    const parentId = parentById.get(folder.id) || null;
    const parentNode = parentId ? nodes.get(parentId) : undefined;
    if (parentNode) {
      parentNode.children.push(node);
    } else {
      roots.push(node);
    }
  });

  const finalize = (node: FolderTreeNode<T>, depth: number): number => {
    node.depth = depth;
    node.children.sort((a, b) => compareFolders(a.folder, b.folder));
    let total = 0;
    node.children.forEach((child) => {
      total += 1 + finalize(child, depth + 1);
    });
    node.descendantCount = total;
    return total;
  };

  roots.sort((a, b) => compareFolders(a.folder, b.folder));
  roots.forEach((root) => finalize(root, 0));
  return roots;
};

export const flattenFolderTree = <T extends FolderTreeRecord>(
  nodes: FolderTreeNode<T>[]
): FlatFolderNode<T>[] => {
  const flat: FlatFolderNode<T>[] = [];
  const visit = (node: FolderTreeNode<T>) => {
    flat.push({
      folder: node.folder,
      depth: node.depth,
      descendantCount: node.descendantCount,
    });
    node.children.forEach(visit);
  };
  nodes.forEach(visit);
  return flat;
};

/** Ancestors of a folder ordered from the workspace root down to its parent. */
export const getFolderAncestors = <T extends FolderTreeRecord>(
  folderId: string,
  folders: T[]
): T[] => {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const ancestors: T[] = [];
  const seen = new Set<string>([folderId]);
  let current = byId.get(folderId)?.parentFolderId || null;

  while (current && !seen.has(current)) {
    seen.add(current);
    const parent = byId.get(current);
    if (!parent) break;
    ancestors.unshift(parent);
    current = parent.parentFolderId || null;
  }
  return ancestors;
};

/** All descendant folder IDs (excluding the folder itself), cycle-safe. */
export const getFolderDescendantIds = (
  folderId: string,
  folders: Pick<FolderTreeRecord, 'id' | 'parentFolderId'>[]
): string[] => {
  const childrenByParent = new Map<string, string[]>();
  folders.forEach((folder) => {
    if (!folder.parentFolderId || folder.parentFolderId === folder.id) return;
    const list = childrenByParent.get(folder.parentFolderId) || [];
    list.push(folder.id);
    childrenByParent.set(folder.parentFolderId, list);
  });

  const descendants: string[] = [];
  const visited = new Set<string>([folderId]);
  const queue = [...(childrenByParent.get(folderId) || [])];
  while (queue.length) {
    const next = queue.shift()!;
    if (visited.has(next)) continue;
    visited.add(next);
    descendants.push(next);
    (childrenByParent.get(next) || []).forEach((child) => queue.push(child));
  }
  return descendants;
};

/** Direct children of a folder from a flat list. */
export const getFolderChildren = <T extends FolderTreeRecord>(
  folderId: string,
  folders: T[]
): T[] =>
  folders
    .filter((folder) => folder.parentFolderId === folderId)
    .sort(compareFolders);
