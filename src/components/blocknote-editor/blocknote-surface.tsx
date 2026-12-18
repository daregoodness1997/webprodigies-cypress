'use client';

import React, { useCallback, useEffect, useRef } from 'react';
import { BlockNoteSchema, filterSuggestionItems } from '@blocknote/core';
import { BlockNoteView } from '@blocknote/mantine';
import {
  DefaultReactSuggestionItem,
  SuggestionMenuController,
  getDefaultReactSlashMenuItems,
  useCreateBlockNote,
} from '@blocknote/react';
import '@blocknote/mantine/style.css';
import { useTheme } from 'next-themes';
import { referenceMentionSpec } from './reference-mention';
import { getWorkspaceLinkTargets } from '@/lib/supabase/links';
import { getWorkspaceUploads } from '@/lib/supabase/uploads';

interface BlockNoteSurfaceProps {
  initialContent: any[];
  onChange: (blocks: any[]) => void;
  onReferencesChange?: (blocks: any[]) => void;
  remoteChange?: { blocks: any[]; token: number } | null;
  uploadFile?: (file: File) => Promise<string | Record<string, any>>;
  workspaceId?: string;
}

type MentionItem = {
  itemType: 'folder' | 'file' | 'reference' | 'upload';
  itemId: string;
  title: string;
  icon: string;
  href: string;
  subtitle: string;
  group: string;
  authors?: string;
  year?: string;
  url?: string;
  doi?: string;
};

const editorSchema = BlockNoteSchema.create().extend({
  inlineContentSpecs: {
    referenceMention: referenceMentionSpec,
  },
});

const BlockNoteSurface: React.FC<BlockNoteSurfaceProps> = ({
  initialContent,
  onChange,
  onReferencesChange,
  remoteChange,
  uploadFile,
  workspaceId,
}) => {
  const { resolvedTheme } = useTheme();
  const applyingRemoteRef = useRef(false);
  const onChangeRef = useRef(onChange);
  const onReferencesChangeRef = useRef(onReferencesChange);
  const mentionItemsRef = useRef<{
    workspaceId: string;
    items: MentionItem[];
  } | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onReferencesChangeRef.current = onReferencesChange;
  }, [onReferencesChange]);

  const editor = useCreateBlockNote({
    schema: editorSchema,
    initialContent:
      initialContent && initialContent.length ? initialContent : undefined,
    animations: false,
    uploadFile: uploadFile ? (file) => uploadFile(file) : undefined,
  });

  useEffect(() => {
    if (!remoteChange || !Array.isArray(remoteChange.blocks)) return;
    applyingRemoteRef.current = true;
    try {
      editor.replaceBlocks(
        editor.document,
        remoteChange.blocks.length
          ? remoteChange.blocks
          : [{ type: 'paragraph', content: [] }]
      );
      onReferencesChangeRef.current?.(editor.document);
    } catch (error) {
      console.error('Could not apply remote changes', error);
    }
    const timer = window.setTimeout(() => {
      applyingRemoteRef.current = false;
    }, 180);
    return () => window.clearTimeout(timer);
  }, [remoteChange, editor]);

  const loadMentionItems = useCallback(async (): Promise<MentionItem[]> => {
    if (!workspaceId) return [];
    if (
      mentionItemsRef.current &&
      mentionItemsRef.current.workspaceId === workspaceId
    ) {
      return mentionItemsRef.current.items;
    }

    const [targetsResult, uploadsResult] = await Promise.all([
      getWorkspaceLinkTargets(workspaceId),
      getWorkspaceUploads(workspaceId),
    ]);

    const targets = targetsResult?.data || {
      folders: [],
      files: [],
      references: [],
    };
    const uploads = uploadsResult?.data || [];

    const items: MentionItem[] = [];

    targets.folders.forEach((folder) => {
      items.push({
        itemType: 'folder',
        itemId: folder.id,
        title: folder.title || 'Untitled folder',
        icon: folder.iconId || '📁',
        href: `/dashboard/${workspaceId}/${folder.id}`,
        subtitle: 'Folder',
        group: 'Folders',
      });
    });

    targets.files.forEach((file) => {
      items.push({
        itemType: 'file',
        itemId: file.id,
        title: file.title || 'Untitled note',
        icon: file.iconId || '📄',
        href: `/dashboard/${workspaceId}/${file.folderId}/${file.id}`,
        subtitle: 'Note',
        group: 'Notes',
      });
    });

    targets.references.forEach((reference) => {
      items.push({
        itemType: 'reference',
        itemId: reference.id,
        title: reference.title || 'Untitled reference',
        icon: '📚',
        href: `/dashboard/${workspaceId}/references#reference-${reference.id}`,
        subtitle: [reference.authors, reference.year]
          .filter(Boolean)
          .join(' · ') || 'Reference',
        group: 'References',
        authors: reference.authors || '',
        year: reference.year || '',
        url: reference.url || '',
        doi: reference.doi || '',
      });
    });

    uploads.forEach((upload) => {
      items.push({
        itemType: 'upload',
        itemId: upload.id,
        title: upload.name || 'Upload',
        icon: '📎',
        href: `/dashboard/${workspaceId}/${upload.folderId}#uploads`,
        subtitle: 'Upload',
        group: 'Uploads',
      });
    });

    mentionItemsRef.current = { workspaceId, items };
    return items;
  }, [workspaceId]);

  const getMentionItems = useCallback(
    async (query: string): Promise<DefaultReactSuggestionItem[]> => {
      if (!workspaceId) return [];
      const items = await loadMentionItems();
      const q = query.trim().toLowerCase();

      return items
        .filter((item) => {
          if (!q) return true;
          return `${item.title} ${item.subtitle} ${item.itemType}`
            .toLowerCase()
            .includes(q);
        })
        .slice(0, 40)
        .map((item) => ({
          title: item.title,
          subtext: item.subtitle,
          group: item.group,
          aliases: [item.itemType],
          icon: (
            <span className="text-[15px] leading-none" aria-hidden="true">
              {item.icon}
            </span>
          ),
          onItemClick: () => {
            const isReference = item.itemType === 'reference';
            editor.insertInlineContent([
              {
                type: 'referenceMention',
                props: {
                  workspaceId: workspaceId || '',
                  itemType: item.itemType,
                  itemId: item.itemId,
                  title: item.title,
                  icon: item.icon,
                  href: item.href,
                  authors: isReference ? item.authors || '' : '',
                  year: isReference ? item.year || '' : '',
                  url: isReference ? item.url || '' : '',
                  doi: isReference ? item.doi || '' : '',
                },
              } as any,
              ' ',
            ]);
            editor.focus();
          },
        }));
    },
    [editor, loadMentionItems, workspaceId]
  );

  const insertReferenceToken = useCallback(
    (props: {
      workspaceId: string;
      itemId?: string;
      title?: string;
      authors?: string;
      year?: string;
      url?: string;
      doi?: string;
      href?: string;
    }) => {
      editor.insertInlineContent([
        {
          type: 'referenceMention',
          props: {
            workspaceId: props.workspaceId,
            itemType: 'reference',
            itemId: props.itemId || '',
            title: props.title || '',
            icon: '📚',
            href: props.href || '',
            authors: props.authors || '',
            year: props.year || '',
            url: props.url || '',
            doi: props.doi || '',
          },
        } as any,
        ' ',
      ]);
    },
    [editor]
  );

  const getSlashMenuItems = useCallback(
    async (query: string): Promise<DefaultReactSuggestionItem[]> => {
      const defaultItems = getDefaultReactSlashMenuItems(editor);

      const referenceItems: DefaultReactSuggestionItem[] = [
        {
          title: 'Reference',
          subtext: 'Insert a reference token from your workspace',
          aliases: ['reference', 'ref', 'citation', 'cite', 'bibliography'],
          group: 'References',
          icon: (
            <span className="text-[15px] leading-none" aria-hidden="true">
              📚
            </span>
          ),
          onItemClick: () => {
            if (!workspaceId) return;
            insertReferenceToken({ workspaceId });
            editor.focus();
          },
        },
      ];

      if (workspaceId) {
        try {
          const mentionItems = await loadMentionItems();
          mentionItems
            .filter((item) => item.itemType === 'reference')
            .forEach((item) => {
              const aliases = [item.title, item.authors, item.year]
                .filter(Boolean)
                .map((value) => String(value).toLowerCase());
              referenceItems.push({
                title: item.title,
                subtext: item.subtitle,
                aliases,
                group: 'References',
                icon: (
                  <span
                    className="text-[15px] leading-none"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                ),
                onItemClick: () => {
                  insertReferenceToken({
                    workspaceId,
                    itemId: item.itemId,
                    title: item.title,
                    authors: item.authors || '',
                    year: item.year || '',
                    url: item.url || '',
                    doi: item.doi || '',
                    href: item.href,
                  });
                  editor.focus();
                },
              });
            });
        } catch (error) {
          console.error('Could not load references for slash menu', error);
        }
      }

      return [
        ...filterSuggestionItems(defaultItems, query),
        ...filterSuggestionItems(referenceItems, query),
      ];
    },
    [editor, insertReferenceToken, loadMentionItems, workspaceId]
  );

  return (
    <BlockNoteView
      editor={editor}
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      className="lumen-blocknote"
      formattingToolbar
      linkToolbar
      slashMenu={false}
      sideMenu
      filePanel
      tableHandles
      emojiPicker
      onChange={() => {
        onReferencesChangeRef.current?.(editor.document);
        if (applyingRemoteRef.current) return;
        onChangeRef.current(editor.document);
      }}
    >
      <SuggestionMenuController
        triggerCharacter="/"
        getItems={getSlashMenuItems}
      />
      {workspaceId ? (
        <SuggestionMenuController
          triggerCharacter="@"
          getItems={getMentionItems}
        />
      ) : null}
    </BlockNoteView>
  );
};

export default BlockNoteSurface;
