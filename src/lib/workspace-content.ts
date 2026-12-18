/**
 * Helpers for reading and migrating document content.
 *
 * New documents are stored as BlockNote block arrays. Older documents may still
 * contain Quill Delta JSON, Editor.js JSON, HTML, or plain text, so reading
 * always falls back to a safe conversion.
 */

type AnyBlock = Record<string, any>;

const emptyBlock = () => ({ type: 'paragraph', content: [] as any[] });

const safeJsonParse = (raw: string): any | undefined => {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};

const stripHtml = (value: string) => {
  const withoutTags = value
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '');
  return withoutTags
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
};

const textToBlocks = (text: string): AnyBlock[] => {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks = lines.map((line) => {
    const trimmedEnd = line.replace(/[ \t]+$/g, '');
    if (!trimmedEnd) return emptyBlock();
    return {
      type: 'paragraph',
      content: [{ type: 'text', text: trimmedEnd, styles: {} }],
    };
  });
  return blocks.length ? blocks : [emptyBlock()];
};

const quillInlineStyles = (attrs: Record<string, any> = {}) => {
  const styles: Record<string, boolean> = {};
  if (attrs.bold) styles.bold = true;
  if (attrs.italic) styles.italic = true;
  if (attrs.underline) styles.underline = true;
  if (attrs.strike) styles.strike = true;
  if (attrs.code) styles.code = true;
  return styles;
};

const deltaToBlocks = (ops: any[]): AnyBlock[] => {
  const blocks: AnyBlock[] = [];
  let inline: any[] = [];

  const flush = (attrs: Record<string, any> = {}) => {
    if (!inline.length && !Object.keys(attrs).length) return;

    let type = 'paragraph';
    let props: Record<string, any> | undefined;

    if (attrs.header) {
      type = 'heading';
      const level = Math.min(Math.max(Number(attrs.header) || 1, 1), 3);
      props = { level };
    } else if (attrs.list === 'ordered') {
      type = 'numberedListItem';
    } else if (attrs.list === 'bullet') {
      type = 'bulletListItem';
    } else if (attrs.list === 'checked' || attrs.list === 'unchecked') {
      type = 'checkListItem';
      props = { checked: attrs.list === 'checked' };
    } else if (attrs.blockquote) {
      type = 'quote';
    }

    blocks.push({
      type,
      ...(props ? { props } : {}),
      content: inline,
    });
    inline = [];
  };

  ops.forEach((op) => {
    if (!op || typeof op.insert !== 'string') return;
    const insertText: string = op.insert;
    const attrs = op.attributes || {};
    const styles = quillInlineStyles(attrs);
    const segments: string[] = insertText.split('\n');

    segments.forEach((segment, index) => {
      if (segment) {
        const textNode = { type: 'text', text: segment, styles };
        if (attrs.link) {
          inline.push({
            type: 'link',
            href: String(attrs.link),
            content: [textNode],
          });
        } else {
          inline.push(textNode);
        }
      }
      if (index < segments.length - 1) flush(attrs);
    });
  });

  if (inline.length) flush();

  return blocks.length ? blocks : [emptyBlock()];
};

const editorJsToBlocks = (blocks: any[]): AnyBlock[] => {
  const result: AnyBlock[] = [];
  blocks.forEach((block) => {
    const data = block?.data || {};
    const text =
      typeof data.text === 'string'
        ? data.text
        : typeof data.caption === 'string'
        ? data.caption
        : '';

    if (block?.type === 'header' && text) {
      result.push({
        type: 'heading',
        props: { level: Math.min(Math.max(Number(data.level) || 2, 1), 3) },
        content: [{ type: 'text', text, styles: {} }],
      });
      return;
    }

    if (block?.type === 'list' && Array.isArray(data.items)) {
      const listType =
        data.style === 'ordered' ? 'numberedListItem' : 'bulletListItem';
      data.items.forEach((item: any) => {
        const itemText = typeof item === 'string' ? item : item?.content || '';
        if (itemText) {
          result.push({
            type: listType,
            content: [{ type: 'text', text: String(itemText), styles: {} }],
          });
        }
      });
      return;
    }

    if (text) {
      result.push({
        type:
          block?.type === 'quote'
            ? 'quote'
            : block?.type === 'code'
            ? 'codeBlock'
            : 'paragraph',
        content: [{ type: 'text', text, styles: {} }],
      });
    }
  });
  return result.length ? result : [emptyBlock()];
};

const referenceExternalHref = (props: Record<string, any>) => {
  const url = typeof props.url === 'string' ? props.url.trim() : '';
  if (url) return url;
  const doi =
    typeof props.doi === 'string'
      ? props.doi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
      : '';
  if (doi) return `https://doi.org/${doi}`;
  const workspaceId =
    typeof props.workspaceId === 'string' ? props.workspaceId.trim() : '';
  const referenceId =
    typeof props.referenceId === 'string'
      ? props.referenceId.trim()
      : typeof props.itemId === 'string'
      ? props.itemId.trim()
      : '';
  if (referenceId)
    return `/dashboard/${workspaceId}/references#reference-${referenceId}`;
  if (workspaceId) return `/dashboard/${workspaceId}/references`;
  return '';
};

/**
 * Older notes stored references as a standalone `referenceBlock` block. The
 * editor now represents references as inline mention tokens, so legacy blocks
 * are converted to a paragraph containing a reference token (an inline picker
 * when the block was never filled in).
 */
const convertLegacyBlock = (block: AnyBlock): AnyBlock => {
  if (block.type === 'referenceBlock') {
    const props = (block.props || {}) as Record<string, any>;
    const href =
      typeof props.href === 'string' && props.href.trim()
        ? props.href.trim()
        : referenceExternalHref(props);
    return {
      type: 'paragraph',
      props: { textAlignment: 'left' },
      content: [
        {
          type: 'referenceMention',
          props: {
            workspaceId:
              typeof props.workspaceId === 'string' ? props.workspaceId : '',
            itemType: 'reference',
            itemId:
              typeof props.referenceId === 'string'
                ? props.referenceId
                : typeof props.itemId === 'string'
                ? props.itemId
                : '',
            title: typeof props.title === 'string' ? props.title : '',
            icon: '📚',
            href,
            authors: typeof props.authors === 'string' ? props.authors : '',
            year: typeof props.year === 'string' ? props.year : '',
            url: typeof props.url === 'string' ? props.url : '',
            doi: typeof props.doi === 'string' ? props.doi : '',
          },
        },
      ],
      children: [],
    };
  }

  if (Array.isArray(block.children) && block.children.length) {
    return {
      ...block,
      children: block.children.map(convertLegacyBlock),
    };
  }
  return block;
};

const normalizeBlockArray = (value: any[]): AnyBlock[] => {
  const filtered = value
    .filter(
      (block) =>
        block && typeof block === 'object' && typeof block.type === 'string'
    )
    .map(convertLegacyBlock);
  return filtered.length ? filtered : [emptyBlock()];
};

/** Convert stored document data into BlockNote-compatible initial blocks. */
export const parseDocumentToBlocks = (raw?: string | null): AnyBlock[] => {
  if (!raw) return [emptyBlock()];
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed === 'null' ||
    trimmed === 'undefined' ||
    trimmed === '{}'
  ) {
    return [emptyBlock()];
  }

  const parsed = safeJsonParse(trimmed);
  if (parsed !== undefined) {
    if (Array.isArray(parsed)) return normalizeBlockArray(parsed);
    if (typeof parsed === 'string') {
      return textToBlocks(parsed.includes('<') ? stripHtml(parsed) : parsed);
    }
    if (parsed && Array.isArray(parsed.ops)) {
      return normalizeBlockArray(deltaToBlocks(parsed.ops));
    }
    if (parsed && Array.isArray(parsed.blocks)) {
      return normalizeBlockArray(editorJsToBlocks(parsed.blocks));
    }
    if (parsed && Array.isArray(parsed.content)) {
      return normalizeBlockArray(parsed.content);
    }
    const extracted = extractTextFromValue(parsed);
    if (extracted.trim()) return textToBlocks(extracted);
    return [emptyBlock()];
  }

  if (/<[a-z][\s\S]*>/i.test(trimmed)) {
    return textToBlocks(stripHtml(trimmed));
  }
  return textToBlocks(trimmed);
};

const extractTextFromValue = (value: any): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return '';
  if (Array.isArray(value)) {
    return value.map((item) => extractTextFromValue(item)).join(' ');
  }
  if (typeof value !== 'object') return '';

  const parts: string[] = [];
  if (typeof value.text === 'string') parts.push(value.text);
  if (typeof value.caption === 'string') parts.push(value.caption);
  if (typeof value.title === 'string') parts.push(value.title);
  if (typeof value.insert === 'string') parts.push(value.insert);
  else if (value.insert && typeof value.insert === 'object') {
    parts.push(extractTextFromValue(value.insert));
  }
  if (value.content !== undefined) {
    parts.push(extractTextFromValue(value.content));
  }
  if (value.children !== undefined) {
    parts.push(extractTextFromValue(value.children));
  }
  if (value.blocks !== undefined) {
    parts.push(extractTextFromValue(value.blocks));
  }
  if (value.ops !== undefined) {
    parts.push(extractTextFromValue(value.ops));
  }
  if (value.rows !== undefined) {
    parts.push(extractTextFromValue(value.rows));
  }
  if (value.cells !== undefined) {
    parts.push(extractTextFromValue(value.cells));
  }
  if (value.items !== undefined) {
    parts.push(extractTextFromValue(value.items));
  }
  if (value.data !== undefined) {
    parts.push(extractTextFromValue(value.data));
  }
  if (value.props?.caption && typeof value.props.caption === 'string') {
    parts.push(value.props.caption);
  }
  if (value.props?.title && typeof value.props.title === 'string') {
    parts.push(value.props.title);
  }
  if (value.props?.authors && typeof value.props.authors === 'string') {
    parts.push(value.props.authors);
  }
  if (value.props?.year && typeof value.props.year === 'string') {
    parts.push(value.props.year);
  }
  return parts.join('\n');
};

/** Extract readable plain text from any supported stored document format. */
export const extractTextFromData = (raw?: string | null): string => {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed === 'null' ||
    trimmed === 'undefined' ||
    trimmed === '{}'
  ) {
    return '';
  }

  const parsed = safeJsonParse(trimmed);
  if (parsed !== undefined) {
    const text = extractTextFromValue(parsed);
    return text.replace(/\s+/g, ' ').trim();
  }

  const plain = /<[a-z][\s\S]*>/i.test(trimmed)
    ? stripHtml(trimmed)
    : trimmed;
  return plain.replace(/\s+/g, ' ').trim();
};

export const countWords = (text: string): number => {
  const matches = text.trim().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return matches ? matches.length : 0;
};

export const normalizeSearchText = (text: string): string =>
  text.toLowerCase().replace(/\s+/g, ' ').trim();
