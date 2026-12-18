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
import {
  File,
  Folder,
  User,
  workspace as WorkspaceRecord,
} from '@/lib/supabase/supabase.types';
import { useAppState } from '@/lib/providers/state-provider';
import {
  answerWorkspaceQuestion,
  buildResearchIndex,
  ResearchSource,
} from '@/lib/workspace-research';
import { countWords, extractTextFromData } from '@/lib/workspace-content';
import { cn } from '@/lib/utils';

interface WorkspaceAssistantProps {
  workspaceId: string;
  workspaceDetails?: WorkspaceRecord;
  folders: Folder[];
  files: File[];
  collaborators: User[];
}

interface AssistantMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  sources?: ResearchSource[];
}

const WorkspaceAssistant: React.FC<WorkspaceAssistantProps> = ({
  workspaceId,
  workspaceDetails,
  folders,
  files,
  collaborators,
}) => {
  const { state } = useAppState();
  const [panelOpen, setPanelOpen] = useState(true);
  const [activityExpanded, setActivityExpanded] = useState(false);
  const [showProgressCard, setShowProgressCard] = useState(true);
  const [promptText, setPromptText] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const nextIdRef = useRef(1);

  const stateWorkspace = state.workspaces.find((w) => w.id === workspaceId);

  const researchWorkspace = useMemo<WorkspaceRecord | undefined>(() => {
    if (!workspaceDetails) return stateWorkspace;
    return {
      ...workspaceDetails,
      title: stateWorkspace?.title || workspaceDetails.title,
      iconId: stateWorkspace?.iconId || workspaceDetails.iconId,
      data: stateWorkspace?.data ?? workspaceDetails.data,
      inTrash: stateWorkspace?.inTrash ?? workspaceDetails.inTrash,
    };
  }, [workspaceDetails, stateWorkspace]);

  const mergedFolders = useMemo(() => {
    const byId = new Map<string, Folder>();
    folders.forEach((folder) => byId.set(folder.id, folder));
    stateWorkspace?.folders.forEach((stateFolder) => {
      const base = byId.get(stateFolder.id);
      byId.set(
        stateFolder.id,
        base
          ? {
              ...base,
              ...stateFolder,
              data: stateFolder.data ?? base.data,
              title: stateFolder.title || base.title,
            }
          : stateFolder
      );
    });
    return Array.from(byId.values());
  }, [folders, stateWorkspace]);

  const mergedFiles = useMemo(() => {
    const byId = new Map<string, File>();
    files.forEach((file) => byId.set(file.id, file));
    stateWorkspace?.folders.forEach((folder) => {
      folder.files?.forEach((stateFile) => {
        const base = byId.get(stateFile.id);
        byId.set(
          stateFile.id,
          base
            ? {
                ...base,
                ...stateFile,
                data: stateFile.data ?? base.data,
                title: stateFile.title || base.title,
                folderId: stateFile.folderId || base.folderId,
              }
            : { ...stateFile, folderId: stateFile.folderId || folder.id }
        );
      });
    });
    return Array.from(byId.values());
  }, [files, stateWorkspace]);

  const index = useMemo(
    () =>
      buildResearchIndex({
        workspaceId,
        workspaceDetails: researchWorkspace,
        folders: mergedFolders,
        files: mergedFiles,
      }),
    [workspaceId, researchWorkspace, mergedFolders, mergedFiles]
  );

  const workspaceTitle = index.workspaceTitle;
  const activeFolders = index.activeFolders;
  const activeFiles = index.activeFiles;
  const filesWithContent = index.filesWithContent;
  const totalWords = index.totalWords;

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
          : 'Open a file to start writing in BlockNote',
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
    return index.activeDocs
      .filter((doc) => doc.type !== 'workspace')
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 4)
      .map((doc) => ({
        id: doc.id,
        title: doc.title,
        icon: doc.icon,
        type: doc.type === 'folder' ? ('Folder' as const) : ('File' as const),
        href: doc.href,
      }));
  }, [index]);

  const nextSteps = useMemo(() => {
    const steps: string[] = [];
    if (!activeFolders.length) {
      steps.push('Create a folder for the next stage of your project.');
    }
    activeFolders
      .filter(
        (folder) => !activeFiles.some((file) => file.folderId === folder.id)
      )
      .slice(0, 2)
      .forEach((folder) => {
        steps.push(`Add a file to “${folder.title}”.`);
      });
    activeFiles
      .filter((file) => countWords(extractTextFromData(file.data)) === 0)
      .slice(0, 2)
      .forEach((file) => {
        steps.push(`Start writing in “${file.title}”.`);
      });
    if (!collaborators.length) {
      steps.push('Share the workspace by adding a collaborator in Settings.');
    }
    const recentWithContent = activeFiles
      .filter((file) => countWords(extractTextFromData(file.data)) > 0)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )[0];
    if (recentWithContent) {
      steps.push(`Continue “${recentWithContent.title}”.`);
    }
    if (!steps.length) {
      steps.push('Review your recent notes and keep capturing updates.');
    }
    return steps.slice(0, 4);
  }, [activeFolders, activeFiles, collaborators]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const nextId = () => {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    return id;
  };

  const sendMessage = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const answer = answerWorkspaceQuestion(trimmed, index, collaborators);
    setMessages((prev) => [
      ...prev,
      { id: nextId(), role: 'user', text: trimmed },
      {
        id: nextId(),
        role: 'assistant',
        text: answer.text,
        sources: answer.sources,
      },
    ]);
    setPromptText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(promptText);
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
          <div className="min-w-0">
            <h2 className="truncate text-[14px] font-semibold text-ink">
              Research assistant
            </h2>
            <p className="truncate text-[11px] text-muted-foreground">
              {workspaceTitle}
            </p>
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setMessages([])}
              title="Clear conversation"
              aria-label="Clear conversation"
              disabled={!messages.length}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-40"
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
                {totalWords.toLocaleString()} words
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
              Workspace overview
            </h3>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              {activeFolders.length || activeFiles.length
                ? `This overview reads the live data in “${workspaceTitle}”: ${activeFolders.length} folder${
                    activeFolders.length === 1 ? '' : 's'
                  }, ${activeFiles.length} file${
                    activeFiles.length === 1 ? '' : 's'
                  }, and ${filesWithContent} file${
                    filesWithContent === 1 ? '' : 's'
                  } with written content (${totalWords.toLocaleString()} words).`
                : `“${workspaceTitle}” has no folders or files yet. Create a folder in the sidebar to begin.`}
            </p>
            {index.keywords.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {index.keywords.map((keyword) => (
                  <span
                    key={keyword}
                    className="rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                  >
                    {keyword}
                  </span>
                ))}
              </div>
            )}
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
                  <div key={item.label} className="flex items-start gap-2.5">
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
                <div key={msg.id}>
                  {msg.role === 'user' ? (
                    <div className="ml-6 rounded-xl bg-ink/[0.05] px-3.5 py-2.5 text-[13px] leading-relaxed text-ink">
                      {msg.text}
                    </div>
                  ) : (
                    <div className="mr-1 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[13px] leading-relaxed text-ink shadow-pill">
                      <p className="whitespace-pre-line">{msg.text}</p>
                      {msg.sources && msg.sources.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {msg.sources.map((source) => (
                            <Link
                              key={`${source.type}-${source.id}`}
                              href={source.href}
                              title={source.snippet || source.title}
                              className="inline-flex max-w-full items-center gap-1 rounded-lg border border-line bg-surface-muted px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-brand/30 hover:bg-brand/5 hover:text-ink"
                            >
                              {source.type === 'folder' ? (
                                <FolderOpen className="h-3 w-3 shrink-0" />
                              ) : (
                                <FileText className="h-3 w-3 shrink-0" />
                              )}
                              <span className="truncate">{source.title}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        <div className="shrink-0 border-t border-line/70 bg-surface p-3.5">
          <div className="space-y-2 rounded-xl border border-line bg-surface p-2.5 transition-all focus-within:border-ink/20 focus-within:shadow-sm">
            <textarea
              ref={textareaRef}
              rows={2}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search notes or ask about this workspace…"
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
                  className="flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                >
                  <Sparkles className="h-3.5 w-3.5 text-muted-foreground/60" />
                  <span>Summarize</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => sendMessage(promptText)}
                disabled={!promptText.trim()}
                title="Search workspace"
                aria-label="Search workspace"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand text-white shadow-pill transition-colors hover:bg-brand-deep disabled:opacity-50"
              >
                <ArrowUp className="h-4 w-4 stroke-[2.2]" />
              </button>
            </div>
          </div>
          <p className="mt-2 px-0.5 text-[10.5px] leading-snug text-muted-foreground/70">
            Searches your live Supabase workspace data and note text. No answer
            is invented.
          </p>
        </div>
      </aside>

      {!panelOpen && (
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          title="Open research assistant"
          aria-label="Open research assistant"
          className="fixed bottom-6 right-6 z-40 hidden h-12 w-12 items-center justify-center rounded-full bg-brand text-white shadow-float transition-all hover:bg-brand-deep lg:flex"
        >
          <Sparkles className="h-5 w-5" />
        </button>
      )}
    </>
  );
};

export default WorkspaceAssistant;
