'use client';

import React, { useEffect, useRef } from 'react';
import { BlockNoteView } from '@blocknote/mantine';
import { useCreateBlockNote } from '@blocknote/react';
import '@blocknote/mantine/style.css';
import { useTheme } from 'next-themes';

interface BlockNoteSurfaceProps {
  initialContent: any[];
  onChange: (blocks: any[]) => void;
  remoteChange?: { blocks: any[]; token: number } | null;
  uploadFile?: (file: File) => Promise<string | Record<string, any>>;
}

const BlockNoteSurface: React.FC<BlockNoteSurfaceProps> = ({
  initialContent,
  onChange,
  remoteChange,
  uploadFile,
}) => {
  const { resolvedTheme } = useTheme();
  const applyingRemoteRef = useRef(false);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const editor = useCreateBlockNote({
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
    } catch (error) {
      console.error('Could not apply remote changes', error);
    }
    const timer = window.setTimeout(() => {
      applyingRemoteRef.current = false;
    }, 180);
    return () => window.clearTimeout(timer);
  }, [remoteChange, editor]);

  return (
    <BlockNoteView
      editor={editor}
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      className="lumen-blocknote"
      formattingToolbar
      linkToolbar
      slashMenu
      sideMenu
      filePanel
      tableHandles
      emojiPicker
      onChange={() => {
        if (applyingRemoteRef.current) return;
        onChangeRef.current(editor.document);
      }}
    />
  );
};

export default BlockNoteSurface;
