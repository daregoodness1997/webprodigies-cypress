/**
 * Collects the references cited inline in a BlockNote document.
 *
 * Reference tokens are inline content items of type `referenceMention` with
 * `itemType: 'reference'`. The citation list is derived from the document so it
 * stays in sync as tokens are inserted or removed, without storing a duplicate
 * copy of the list in the document itself.
 */

export interface DocumentReference {
  /** Stable key used for de-duplication and React keys. */
  key: string;
  itemId: string;
  title: string;
  authors: string;
  year: string;
  href: string;
  url: string;
  doi: string;
}

const clean = (value: unknown) =>
  typeof value === 'string' ? value.trim() : '';

const isReferenceToken = (value: any): value is { props: Record<string, any> } =>
  Boolean(
    value &&
      typeof value === 'object' &&
      value.type === 'referenceMention' &&
      value.props &&
      typeof value.props === 'object' &&
      value.props.itemType === 'reference'
  );

const toDocumentReference = (
  props: Record<string, any>
): DocumentReference | null => {
  const title = clean(props.title);
  // Empty picker tokens (inserted before choosing a reference) are not
  // citations, so they are ignored until the user selects a reference.
  if (!title) return null;

  const workspaceId = clean(props.workspaceId);
  const itemId = clean(props.itemId) || clean(props.referenceId);
  const authors = clean(props.authors);
  const year = clean(props.year);
  const url = clean(props.url);
  const doi = clean(props.doi);
  const href =
    clean(props.href) ||
    (itemId && workspaceId
      ? `/dashboard/${workspaceId}/references#reference-${itemId}`
      : workspaceId
      ? `/dashboard/${workspaceId}/references`
      : '');

  const key = itemId
    ? `${workspaceId}:${itemId}`
    : `${workspaceId}:${title}|${authors}|${year}|${doi}|${url}`;

  return { key, itemId, title, authors, year, href, url, doi };
};

const collectReferences = (
  value: unknown,
  found: DocumentReference[],
  seen: Set<string>
) => {
  if (!value || typeof value !== 'object') return;

  if (Array.isArray(value)) {
    value.forEach((entry) => collectReferences(entry, found, seen));
    return;
  }

  const node = value as Record<string, any>;

  if (isReferenceToken(node)) {
    const reference = toDocumentReference(node.props);
    if (reference && !seen.has(reference.key)) {
      seen.add(reference.key);
      found.push(reference);
    }
    return;
  }

  Object.keys(node).forEach((key) => {
    if (key === 'props') return;
    collectReferences(node[key], found, seen);
  });
};

/** Unique references cited in the document, in order of first appearance. */
export const extractReferencesFromBlocks = (
  blocks: unknown
): DocumentReference[] => {
  const found: DocumentReference[] = [];
  collectReferences(blocks, found, new Set<string>());
  return found;
};

export const getReferencesSignature = (references: DocumentReference[]) =>
  references.map((reference) => reference.key).join('|');
