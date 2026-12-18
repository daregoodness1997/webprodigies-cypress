'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  FileText,
  FolderOpen,
  ListChecks,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { File, Folder, User } from '@/lib/supabase/supabase.types';
import { useAppState } from '@/lib/providers/state-provider';
import CypressDiamondIcon from '../icons/cypressDiamongIcon';
import { cn } from '@/lib/utils';

interface WorkspaceAssistantProps {
  workspaceId: string;
  folders: Folder[];
  files: File[];
  collaborators: User[];
}

interface AssistantMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
}

const WorkspaceAssistant: React.FC<WorkspaceAssistantProps> = ({
  workspaceId,
  folders,
  files,
  collaborators,
}) => {
  const { state } = useAppState();
  const [panelOpen, setPanelOpen] = useState(true);
  const [viewMode, setViewMode] = useState<'blueprint' | 'empty'>('blueprint');
  const [activityExpanded, setActivityExpanded] = useState(false);
  const [showProgressCard, setShowProgressCard] = useState(true);
  const [promptText, setPromptText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const workspace = state.workspaces.find((w) => w.id === workspaceId);
  const workspaceTitle = workspace?.title || 'Workspace';

  const activeFolders = useMemo(
    () => folders.filter((folder) => !folder.inTrash),
    [folders]
  );
  const activeFiles = useMemo(() => {
    const knownFiles = files.filter((file) => !file.inTrash);
    if (knownFiles.length) return knownFiles;
    return (
      workspace?.folders.flatMap((folder) =>
        folder.files.filter((file) => !file.inTrash)
      ) || []
    );
  }, [files, workspace]);

  const filesWithContent = activeFiles.filter(
    (file) =>
      !!file.data &&
      file.data !== 'null' &&
      file.data !== '{}' &&
      file.data.trim().length > 2
  ).length;

  const checklist = useMemo(
    () => [
      {
        label: 'Create a folder for this workspace',
        detail: activeFolders.length
          ? `${activeFolders.length} folder${activeFolders.length === 1 ? '' : 's'} ready`
          : 'Use the + next to Folders in the sidebar',
        done: activeFolders.length > 0,
      },
      {
        label: 'Add a file inside a folder',
        detail: activeFiles.length
          ? `${activeFiles.length} file${activeFiles.length === 1 ? '' : 's'} in this workspace`
          : 'Hover a folder and press + to add a file',
        done: activeFiles.length > 0,
      },
      {
        label: 'Write content in a file',
        detail: filesWithContent
          ? `${filesWithContent} of ${activeFiles.length} files have content`
          : 'Open a file to start capturing notes',
        done: filesWithContent > 0,
      },
      {
        label: 'Invite a collaborator',
        detail: collaborators.length
          ? `${collaborators.length} collaborator${
              collaborators.length === 1 ? '' : 's'
            } connected`
          : 'Open Settings to switch to a shared workspace',
        done: collaborators.length > 0,
      },
    ],
    [activeFolders, activeFiles, filesWithContent, collaborators]
  );

  const completedCount = checklist.filter((item) => item.done).length;

  const recentItems = useMemo(() => {
    const recentFolders = activeFolders.map((folder) => ({
      id: folder.id,
      title: folder.title,
      icon: folder.iconId || '📁',
      type: 'Folder' as const,
      href: `/dashboard/${workspaceId}/${folder.id}`,
      createdAt: folder.createdAt,
    }));
    const recentFiles = activeFiles.map((file) => ({
      id: file.id,
      title: file.title,
      icon: file.iconId || '📄',
      type: 'File' as const,
      href: `/dashboard/${workspaceId}/${file.folderId}/${file.id}`,
      createdAt: file.createdAt,
    }));
    return [...recentFolders, ...recentFiles]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 4);
  }, [activeFolders, activeFiles, workspaceId]);

  const nextSteps = useMemo(() => {
    const steps: string[] = [];
    if (!activeFolders.length) {
      steps.push('Create a folder for the next stage of your project.');
    }
    if (activeFolders.length && !activeFiles.length) {
      steps.push('Add a file inside one of your folders.');
    }
    if (activeFiles.length && !filesWithContent) {
      steps.push('Open a file and capture the first set of notes.');
    }
    if (!collaborators.length) {
      steps.push('Share the workspace by adding a collaborator in Settings.');
    }
    steps.push('Use Trash to restore anything that was removed by mistake.');
    if (activeFiles.length) {
      steps.push('Return to your most recent file to keep momentum.');
    }
    return steps.slice(0, 4);
  }, [activeFolders, activeFiles, filesWithContent, collaborators]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isThinking]);

  const buildReply = (question: string) => {
    const q = question.toLowerCase();
    if (q.includes('folder')) {
      return activeFolders.length
        ? `You have ${activeFolders.length} folder${
            activeFolders.length === 1 ? '' : 's'
          }: ${activeFolders
            .slice(0, 4)
            .map((folder) => folder.title)
            .join(', ')}${activeFolders.length > 4 ? ', …' : ''}. Open one from the sidebar to start organizing files.`
        : 'There are no folders yet. Hover the Folders heading in the sidebar and press + to create one.';
    }
    if (q.includes('file')) {
      return activeFiles.length
        ? `This workspace has ${activeFiles.length} file${
            activeFiles.length === 1 ? '' : 's'
          }, and ${filesWithContent} already contain content. Open the Files view or a folder in the sidebar to jump back in.`
        : 'No files are in this workspace yet. Hover a folder in the sidebar and press + to add your first file.';
    }
    if (q.includes('collaborator') || q.includes('share') || q.includes('invite')) {
      return collaborators.length
        ? `${collaborators.length} collaborator${
            collaborators.length === 1 ? ' is' : 's are'
          } connected to this workspace. You can manage them from Settings.`
        : 'This workspace is currently private. Open Settings and switch its permission to Shared to invite collaborators.';
    }
    if (q.includes('trash')) {
      const trashCount =
        folders.filter((folder) => folder.inTrash).length +
        files.filter((file) => file.inTrash).length;
      return trashCount
        ? `${trashCount} item${trashCount === 1 ? ' is' : 's are'} in Trash. Open Trash from the sidebar to review or restore items.`
        : 'Trash is empty. Deleted folders and files will appear there so you can restore them.';
    }
    if (q.includes('next') || q.includes('work on')) {
      return `Next up: ${nextSteps[0]} ${nextSteps[1] || ''}`.trim();
    }
    return `Here is a quick summary of “${workspaceTitle}”: ${activeFolders.length} folder${
      activeFolders.length === 1 ? '' : 's'
    }, ${activeFiles.length} file${
      activeFiles.length === 1 ? '' : 's'
    }, ${filesWithContent} with content, and ${collaborators.length} collaborator${
      collaborators.length === 1 ? '' : 's'
    }. ${
      activeFolders.length
        ? 'Pick up from a recent item below or ask about files, folders, sharing, or trash.'
        : 'Start by creating a folder in the sidebar.'
    }`;
  };

  const sendMessage = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isThinking) return;
    setViewMode('blueprint');
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), role: 'user', text: trimmed },
    ]);
    setPromptText('');
    setIsThinking(true);
    const reply = buildReply(trimmed);
    window.setTimeout(() => {
      setIsThinking(false);
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, role: 'assistant', text: reply },
      ]);
    }, 900);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(promptText);
    }
  };

  const handleReset = () => {
    setViewMode((mode) => (mode === 'blueprint' ? 'empty' : 'blueprint'));
    if (viewMode === 'blueprint') {
      setMessages([]);
      setIsThinking(false);
    }
  };

  return (
    <>
      <aside
        className={cn(
          'hidden w-[370px] max-w-[370px] shrink-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card lg:flex',
          !panelOpen && 'lg:hidden'
        )}
      >
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line/70 px-5">
          <h2 className="truncate text-[14px] font-semibold text-ink">
            {workspaceTitle} assistant
          </h2>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={handleReset}
              title={
                viewMode === 'blueprint'
                  ? 'Show empty state'
                  : 'Show workspace overview'
              }
              aria-label={
                viewMode === 'blueprint'
                  ? 'Show empty state'
                  : 'Show workspace overview'
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              title="Close assistant"
              aria-label="Close assistant"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {viewMode === 'empty' ? (
            <div className="flex h-full flex-col items-center justify-center px-4 py-12 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-ink/[0.05] text-muted-foreground">
                <CypressDiamondIcon className="h-5 w-5 [&_path]:fill-current" />
              </div>
              <h3 className="mb-1.5 text-[16px] font-semibold text-ink">
                Ready to work on this workspace?
              </h3>
              <p className="mb-5 max-w-[240px] text-[13px] leading-relaxed text-muted-foreground">
                Ask a question about your files, folders, sharing, or what to do
                next. The assistant uses the live workspace data already loaded
                here.
              </p>
              <button
                type="button"
                onClick={() => setViewMode('blueprint')}
                className="rounded-full bg-ink/[0.05] px-3.5 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-ink/[0.08]"
              >
                View workspace overview
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setActivityExpanded((open) => !open)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line/80 bg-ink/[0.025] px-2.5 py-1.5 text-[12px] text-muted-foreground transition-colors hover:bg-ink/5"
                >
                  <Sparkles className="h-3.5 w-3.5 text-muted-foreground/60" />
                  <span>
                    {activeFolders.length} folder
                    {activeFolders.length === 1 ? '' : 's'}, {activeFiles.length}{' '}
                    file{activeFiles.length === 1 ? '' : 's'} ·{' '}
                    {collaborators.length} collaborator
                    {collaborators.length === 1 ? '' : 's'}
                  </span>
                  {activityExpanded ? (
                    <ChevronUp className="ml-0.5 h-3.5 w-3.5 text-muted-foreground/60" />
                  ) : (
                    <ChevronDown className="ml-0.5 h-3.5 w-3.5 text-muted-foreground/60" />
                  )}
                </button>

                {activityExpanded && (
                  <div className="space-y-2 rounded-xl border border-line/70 bg-ink/[0.02] p-3">
                    {recentItems.length ? (
                      recentItems.map((item) => (
                        <Link
                          key={`${item.type}-${item.id}`}
                          href={item.href}
                          className="flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-[12px] text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="shrink-0">{item.icon}</span>
                            <span className="truncate">{item.title}</span>
                          </span>
                          <span className="shrink-0 text-[11px] text-muted-foreground/60">
                            {item.type}
                          </span>
                        </Link>
                      ))
                    ) : (
                      <p className="px-1 text-[12px] text-muted-foreground">
                        Nothing here yet. Create a folder to get started.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-[16px] font-semibold text-ink">
                  Mapping the workspace blueprint
                </h3>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  This overview stays in sync with the folders, files, and people
                  in “{workspaceTitle}”. Use it to see what exists, spot gaps,
                  and jump back into the work.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-[13px] font-semibold text-ink">
                  Suggested next steps
                </h4>
                <ul className="list-disc space-y-1.5 pl-4 text-[12.5px] leading-relaxed text-muted-foreground marker:text-muted-foreground/30">
                  {nextSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>

              {showProgressCard && (
                <div className="space-y-3 rounded-xl border border-line bg-surface p-4 shadow-pill">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                      <ListChecks className="h-4 w-4 text-muted-foreground" />
                      <span>
                        {completedCount}/{checklist.length} steps complete
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowProgressCard(false)}
                      title="Dismiss card"
                      aria-label="Dismiss progress card"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/60 transition-colors hover:bg-ink/5 hover:text-ink"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    {checklist.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-start gap-2.5"
                      >
                        {item.done ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                        ) : (
                          <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/40" />
                        )}
                        <div className="min-w-0">
                          <p
                            className={cn(
                              'text-[12.5px] font-medium leading-tight',
                              item.done ? 'text-ink' : 'text-muted-foreground'
                            )}
                          >
                            {item.label}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground/70">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {recentItems.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-[13px] font-semibold text-ink">
                    Recent items
                  </h4>
                  <div className="space-y-1">
                    {recentItems.map((item) => (
                      <Link
                        key={`recent-${item.type}-${item.id}`}
                        href={item.href}
                        className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-[12.5px] text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                      >
                        {item.type === 'Folder' ? (
                          <FolderOpen className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
                        ) : (
                          <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
                        )}
                        <span className="truncate">{item.title}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {messages.length > 0 && (
                <div className="space-y-3 border-t border-line/70 pt-4">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={cn(
                        'rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed',
                        msg.role === 'user'
                          ? 'ml-6 bg-ink/[0.05] text-ink'
                          : 'mr-2 border border-brand/15 bg-brand/[0.05] text-muted-foreground'
                      )}
                    >
                      {msg.text}
                    </div>
                  ))}
                </div>
              )}

              {isThinking && (
                <div className="flex items-center gap-2 py-1 text-[12.5px] text-muted-foreground">
                  <Sparkles className="h-4 w-4 animate-pulse text-brand" />
                  <span>Checking the workspace…</span>
                </div>
              )}

              <div ref={chatEndRef} />
            </>
          )}
        </div>

        <div className="shrink-0 border-t border-line/70 bg-surface p-3.5">
          <div className="space-y-2 rounded-xl border border-line bg-surface p-2.5 transition-all focus-within:border-ink/20 focus-within:shadow-sm">
            <textarea
              ref={textareaRef}
              rows={2}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about this workspace…"
              className="w-full resize-none bg-transparent text-[13px] leading-relaxed text-ink placeholder:text-muted-foreground/60 focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setPromptText('What should I work on next?');
                    textareaRef.current?.focus();
                  }}
                  title="Insert suggested prompt"
                  aria-label="Insert suggested prompt"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground/60 transition-colors hover:bg-ink/5 hover:text-ink"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => sendMessage('Summarize this workspace')}
                  disabled={isThinking}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5 text-muted-foreground/60" />
                  <span>Summarize</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => sendMessage(promptText)}
                disabled={isThinking || !promptText.trim()}
                title="Send prompt"
                aria-label="Send prompt"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand text-white shadow-pill transition-colors hover:bg-brand-deep disabled:opacity-50"
              >
                <ArrowUp className="h-4 w-4 stroke-[2.2]" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {!panelOpen && (
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          title="Open workspace assistant"
          aria-label="Open workspace assistant"
          className="fixed bottom-6 right-6 z-40 hidden h-12 w-12 items-center justify-center rounded-full bg-brand text-white shadow-float transition-all hover:bg-brand-deep lg:flex"
        >
          <Sparkles className="h-5 w-5" />
        </button>
      )}
    </>
  );
};

export default WorkspaceAssistant;
