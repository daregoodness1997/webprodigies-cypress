import { File, Folder, User, workspace } from './supabase/supabase.types';
import { countWords, extractTextFromData, normalizeSearchText } from './workspace-content';

export type ResearchDocumentType = 'workspace' | 'folder' | 'file';

export interface ResearchDocument {
  id: string;
  type: ResearchDocumentType;
  title: string;
  icon: string;
  folderId?: string;
  folderTitle?: string;
  href: string;
  text: string;
  wordCount: number;
  createdAt: string;
  inTrash: string | null;
}

export interface ResearchSource {
  id: string;
  title: string;
  type: ResearchDocumentType;
  href: string;
  snippet?: string;
}

export interface ResearchAnswer {
  text: string;
  sources: ResearchSource[];
}

export interface ResearchIndex {
  workspaceId: string;
  workspaceTitle: string;
  activeDocs: ResearchDocument[];
  trashedDocs: ResearchDocument[];
  activeFolders: Folder[];
  activeFiles: File[];
  trashedFolders: Folder[];
  trashedFiles: File[];
  totalWords: number;
  filesWithContent: number;
  emptyFiles: number;
  keywords: string[];
}

export interface ResearchIndexInput {
  workspaceId: string;
  workspaceDetails?: workspace;
  folders: Folder[];
  files: File[];
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'what', 'which',
  'who', 'whom', 'whose', 'when', 'where', 'why', 'how', 'is', 'are', 'was',
  'were', 'be', 'been', 'being', 'am', 'do', 'does', 'did', 'have', 'has',
  'had', 'can', 'could', 'should', 'would', 'will', 'shall', 'may', 'might',
  'must', 'this', 'that', 'these', 'those', 'it', 'its', 'in', 'on', 'at',
  'to', 'for', 'of', 'with', 'from', 'by', 'about', 'as', 'into', 'over',
  'under', 'after', 'before', 'between', 'out', 'up', 'down', 'off', 'again',
  'further', 'once', 'here', 'there', 'all', 'any', 'both', 'each', 'few',
  'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own',
  'same', 'so', 'than', 'too', 'very', 'just', 'don', 'now', 'i', 'me', 'my',
  'we', 'our', 'you', 'your', 'he', 'she', 'they', 'them', 'his', 'her',
  'their', 'please', 'tell', 'show', 'find', 'search', 'look', 'looking',
  'get', 'give', 'list', 'open', 'summarize', 'summary', 'overview', 'status',
  'recap', 'stats', 'statistics', 'count', 'many', 'much', 'words', 'word',
  'characters', 'character', 'information', 'info', 'details', 'detail',
  'current', 'currently', 'latest', 'recent', 'contains', 'contain',
  'containing', 'related', 'regarding', 'inside', 'within', 'workspace',
  'workspaces', 'folder', 'folders', 'file', 'files', 'note', 'notes',
  'document', 'documents', 'page', 'pages', 'item', 'items', 'content',
  'contents', 'everything', 'anything', 'something', 'need', 'next', 'work',
  'size', 'number', "what's", 'whats', "who's", 'whose',
]);

const tokenize = (value: string): string[] =>
  normalizeSearchText(value).match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || [];

const queryTerms = (query: string): string[] =>
  Array.from(
    new Set(
      tokenize(query).filter(
        (term) => term.length > 1 && !STOP_WORDS.has(term)
      )
    )
  );

const countOccurrences = (haystack: string, needle: string): number => {
  if (!haystack || !needle) return 0;
  let count = 0;
  let position = haystack.indexOf(needle);
  while (position !== -1) {
    count += 1;
    position = haystack.indexOf(needle, position + needle.length);
  }
  return count;
};

const buildSnippet = (text: string, terms: string[], radius = 70): string => {
  if (!text) return '';
  const lowered = text.toLowerCase();
  let firstIndex = -1;
  terms.forEach((term) => {
    const index = lowered.indexOf(term);
    if (index !== -1 && (firstIndex === -1 || index < firstIndex)) {
      firstIndex = index;
    }
  });
  if (firstIndex === -1) {
    const cut = text.slice(0, radius * 2);
    return `${cut}${text.length > cut.length ? '…' : ''}`;
  }
  const start = Math.max(0, firstIndex - radius);
  const end = Math.min(text.length, firstIndex + radius + 40);
  return `${start > 0 ? '…' : ''}${text
    .slice(start, end)
    .replace(/\s+/g, ' ')
    .trim()}${end < text.length ? '…' : ''}`;
};

const extractKeywords = (files: File[]): string[] => {
  const counts = new Map<string, number>();
  files.forEach((file) => {
    tokenize(file.title).forEach((token) => {
      if (token.length >= 3 && !STOP_WORDS.has(token) && !/^\d+$/.test(token)) {
        counts.set(token, (counts.get(token) || 0) + 2);
      }
    });
    const text = extractTextFromData(file.data);
    tokenize(text).forEach((token) => {
      if (token.length >= 3 && !STOP_WORDS.has(token) && !/^\d+$/.test(token)) {
        counts.set(token, (counts.get(token) || 0) + 1);
      }
    });
  });
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const repeated = sorted.filter(([, count]) => count >= 2);
  return (repeated.length >= 3 ? repeated : sorted)
    .slice(0, 7)
    .map(([word]) => word);
};

const makeDocument = (
  workspaceId: string,
  item: {
    id: string;
    title: string;
    iconId: string;
    data: string | null;
    createdAt: string;
    inTrash: string | null;
  },
  type: ResearchDocumentType,
  folder?: { id: string; title: string }
): ResearchDocument => {
  const text = extractTextFromData(item.data);
  let href = `/dashboard/${workspaceId}`;
  if (type === 'folder') href = `/dashboard/${workspaceId}/${item.id}`;
  if (type === 'file') {
    href = `/dashboard/${workspaceId}/${folder?.id || 'unknown'}/${item.id}`;
  }
  return {
    id: item.id,
    type,
    title: item.title,
    icon: item.iconId || (type === 'folder' ? '📁' : type === 'file' ? '📄' : '✦'),
    folderId: folder?.id,
    folderTitle: folder?.title,
    href,
    text,
    wordCount: countWords(text),
    createdAt: item.createdAt,
    inTrash: item.inTrash,
  };
};

export const buildResearchIndex = ({
  workspaceId,
  workspaceDetails,
  folders,
  files,
}: ResearchIndexInput): ResearchIndex => {
  const activeFolders = folders.filter((folder) => !folder.inTrash);
  const trashedFolders = folders.filter((folder) => !!folder.inTrash);
  const activeFiles = files.filter((file) => !file.inTrash);
  const trashedFiles = files.filter((file) => !!file.inTrash);
  const folderById = new Map(folders.map((folder) => [folder.id, folder]));

  const activeDocs: ResearchDocument[] = [];
  const trashedDocs: ResearchDocument[] = [];

  if (workspaceDetails) {
    activeDocs.push(
      makeDocument(workspaceId, workspaceDetails, 'workspace')
    );
  }

  activeFolders.forEach((folder) => {
    activeDocs.push(makeDocument(workspaceId, folder, 'folder'));
  });
  activeFiles.forEach((file) => {
    const folder = folderById.get(file.folderId);
    activeDocs.push(
      makeDocument(
        workspaceId,
        file,
        'file',
        folder ? { id: folder.id, title: folder.title } : undefined
      )
    );
  });
  trashedFolders.forEach((folder) => {
    trashedDocs.push(makeDocument(workspaceId, folder, 'folder'));
  });
  trashedFiles.forEach((file) => {
    const folder = folderById.get(file.folderId);
    trashedDocs.push(
      makeDocument(
        workspaceId,
        file,
        'file',
        folder ? { id: folder.id, title: folder.title } : undefined
      )
    );
  });

  const totalWords = activeDocs.reduce(
    (sum, doc) => sum + doc.wordCount,
    0
  );
  const filesWithContent = activeFiles.filter(
    (file) => countWords(extractTextFromData(file.data)) > 0
  ).length;

  return {
    workspaceId,
    workspaceTitle: workspaceDetails?.title || 'Workspace',
    activeDocs,
    trashedDocs,
    activeFolders,
    activeFiles,
    trashedFolders,
    trashedFiles,
    totalWords,
    filesWithContent,
    emptyFiles: activeFiles.length - filesWithContent,
    keywords: extractKeywords(activeFiles),
  };
};

const searchDocuments = (
  index: ResearchIndex,
  terms: string[],
  allowedTypes?: ResearchDocumentType[]
) => {
  const candidates = index.activeDocs.filter(
    (doc) => !allowedTypes || allowedTypes.includes(doc.type)
  );
  return candidates
    .map((doc) => {
      const title = normalizeSearchText(doc.title);
      const folder = normalizeSearchText(doc.folderTitle || '');
      const content = normalizeSearchText(doc.text);
      let score = 0;
      let matchedTerms = 0;
      terms.forEach((term) => {
        let termMatched = false;
        if (title.includes(term)) {
          score += 8;
          termMatched = true;
        }
        if (folder.includes(term)) {
          score += 2;
          termMatched = true;
        }
        const occurrences = countOccurrences(content, term);
        if (occurrences > 0) {
          score += 2 + Math.min(occurrences, 5);
          termMatched = true;
        }
        if (termMatched) matchedTerms += 1;
      });
      return { doc, score, matchedTerms };
    })
    .filter((match) => match.score > 0)
    .sort(
      (a, b) =>
        b.matchedTerms - a.matchedTerms ||
        b.score - a.score ||
        new Date(b.doc.createdAt).getTime() - new Date(a.doc.createdAt).getTime()
    );
};

const toSources = (
  docs: ResearchDocument[],
  terms: string[],
  limit = 5
): ResearchSource[] =>
  docs.slice(0, limit).map((doc) => ({
    id: doc.id,
    title: doc.title,
    type: doc.type,
    href: doc.href,
    snippet: doc.text ? buildSnippet(doc.text, terms, 50) : undefined,
  }));

const plural = (count: number, singular: string, pluralForm?: string) =>
  `${count} ${count === 1 ? singular : pluralForm || `${singular}s`}`;

const overviewAnswer = (
  index: ResearchIndex,
  collaborators: User[]
): ResearchAnswer => {
  const { activeFolders, activeFiles, totalWords, filesWithContent, keywords } =
    index;
  const lines: string[] = [];
  if (!activeFolders.length && !activeFiles.length) {
    lines.push(
      `${index.workspaceTitle} is empty right now. Create a folder in the sidebar, add a file, and start writing in BlockNote.`
    );
  } else {
    lines.push(
      `${index.workspaceTitle}: ${plural(activeFolders.length, 'folder')}, ${plural(
        activeFiles.length,
        'file'
      )}, ${totalWords.toLocaleString()} words of note content, and ${plural(
        collaborators.length,
        'collaborator'
      )}.`
    );
    if (keywords.length) {
      lines.push(`Recurring topics found in your notes: ${keywords.join(', ')}.`);
    } else if (activeFiles.length) {
      lines.push('None of the files have written content yet.');
    }
    if (filesWithContent > 0) {
      const topFiles = index.activeFiles
        .map((file) => ({
          file,
          words: countWords(extractTextFromData(file.data)),
        }))
        .filter((entry) => entry.words > 0)
        .sort((a, b) => b.words - a.words)
        .slice(0, 3);
      lines.push('Files with the most content:');
      topFiles.forEach(({ file, words }) => {
        lines.push(`• ${file.title} — ${words.toLocaleString()} words`);
      });
    }
  }

  const sources = toSources(
    activeFiles
      .filter((file) => countWords(extractTextFromData(file.data)) > 0)
      .map((file) => {
        const folder = index.activeFolders.find((f) => f.id === file.folderId);
        return makeDocument(
          index.workspaceId,
          file,
          'file',
          folder ? { id: folder.id, title: folder.title } : undefined
        );
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [],
    4
  );

  return { text: lines.join('\n'), sources };
};

const nextStepsAnswer = (
  index: ResearchIndex,
  collaborators: User[]
): ResearchAnswer => {
  const steps: string[] = [];
  const referenced: ResearchDocument[] = [];
  const { activeFolders, activeFiles, folderPath } = {
    ...index,
    folderPath: (file: File) =>
      index.activeFolders.find((folder) => folder.id === file.folderId),
  };

  if (!activeFolders.length) {
    steps.push('Create a folder in the sidebar to organize the workspace.');
  }

  activeFolders
    .filter(
      (folder) => !activeFiles.some((file) => file.folderId === folder.id)
    )
    .slice(0, 3)
    .forEach((folder) => {
      steps.push(`Add a file to the empty folder “${folder.title}”.`);
      referenced.push(
        makeDocument(index.workspaceId, folder, 'folder')
      );
    });

  const emptyFiles = activeFiles.filter(
    (file) => countWords(extractTextFromData(file.data)) === 0
  );
  emptyFiles.slice(0, 3).forEach((file) => {
    const folder = folderPath(file);
    steps.push(
      `Start writing in “${file.title}”${folder ? ` (${folder.title})` : ''}.`
    );
    referenced.push(
      makeDocument(
        index.workspaceId,
        file,
        'file',
        folder ? { id: folder.id, title: folder.title } : undefined
      )
    );
  });

  if (!collaborators.length) {
    steps.push(
      'Invite collaborators from Settings if this workspace should be shared.'
    );
  }

  const recentWithContent = activeFiles
    .filter((file) => countWords(extractTextFromData(file.data)) > 0)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )[0];
  if (recentWithContent) {
    const folder = folderPath(recentWithContent);
    steps.push(
      `Continue “${recentWithContent.title}” — your most recent note with content.`
    );
    referenced.push(
      makeDocument(
        index.workspaceId,
        recentWithContent,
        'file',
        folder ? { id: folder.id, title: folder.title } : undefined
      )
    );
  }

  if (!steps.length) {
    steps.push(
      'Everything is in place. Review your recent notes and keep capturing updates.'
    );
  }

  const uniqueReferenced = referenced.filter(
    (doc, idx, arr) => arr.findIndex((d) => d.id === doc.id) === idx
  );

  return {
    text: [
      `Next steps for ${index.workspaceTitle}, based on the live workspace:`,
      ...steps.slice(0, 5).map((step) => `• ${step}`),
    ].join('\n'),
    sources: toSources(uniqueReferenced, [], 4),
  };
};

const statsAnswer = (
  index: ResearchIndex,
  terms: string[]
): ResearchAnswer => {
  const lines = [
    `${index.workspaceTitle} currently holds ${plural(
      index.activeFolders.length,
      'folder'
    )}, ${plural(index.activeFiles.length, 'file')} (${plural(
      index.filesWithContent,
      'file'
    )} with content, ${plural(index.emptyFiles, 'empty file')}), and ${index.totalWords.toLocaleString()} total words.`,
    `Trash contains ${plural(index.trashedFolders.length, 'folder')} and ${plural(
      index.trashedFiles.length,
      'file'
    )}.`,
  ];

  if (terms.length) {
    const matches = searchDocuments(index, terms);
    if (!matches.length) {
      return {
        text: `I couldn't find “${terms.join(' ')}” in ${index.workspaceTitle}, so there are no matching word-count results.`,
        sources: [],
      };
    }
    lines.push(`Matches for “${terms.join(' ')}”:`);
    matches.slice(0, 6).forEach(({ doc }) => {
      lines.push(`• ${doc.icon} ${doc.title} — ${doc.wordCount.toLocaleString()} words`);
    });
    if (matches.length > 6) {
      lines.push(`…and ${matches.length - 6} more.`);
    }
    return {
      text: lines.join('\n'),
      sources: toSources(
        matches.map((match) => match.doc),
        terms
      ),
    };
  }

  return { text: lines.join('\n'), sources: [] };
};

const listFoldersAnswer = (index: ResearchIndex): ResearchAnswer => {
  if (!index.activeFolders.length) {
    return {
      text: `${index.workspaceTitle} has no folders yet. Hover Folders in the sidebar and press + to create one.`,
      sources: [],
    };
  }
  const lines = [`Folders in ${index.workspaceTitle}:`];
  index.activeFolders.forEach((folder) => {
    const files = index.activeFiles.filter((file) => file.folderId === folder.id);
    lines.push(
      `• ${folder.iconId || '📁'} ${folder.title} — ${plural(
        files.length,
        'file'
      )}`
    );
  });
  return {
    text: lines.join('\n'),
    sources: toSources(
      index.activeDocs.filter((doc) => doc.type === 'folder'),
      [],
      5
    ),
  };
};

const listFilesAnswer = (index: ResearchIndex): ResearchAnswer => {
  if (!index.activeFiles.length) {
    return {
      text: `${index.workspaceTitle} has no files yet. Hover a folder in the sidebar and press + to create one.`,
      sources: [],
    };
  }
  const lines = [`Files in ${index.workspaceTitle}:`];
  index.activeFiles.slice(0, 20).forEach((file) => {
    const folder = index.activeFolders.find((f) => f.id === file.folderId);
    const words = countWords(extractTextFromData(file.data));
    lines.push(
      `• ${file.iconId || '📄'} ${file.title}${folder ? ` — ${folder.title}` : ''} · ${
        words ? `${words.toLocaleString()} words` : 'empty'
      }`
    );
  });
  if (index.activeFiles.length > 20) {
    lines.push(`…and ${index.activeFiles.length - 20} more files.`);
  }
  return {
    text: lines.join('\n'),
    sources: toSources(
      index.activeFiles.map((file) => {
        const folder = index.activeFolders.find((f) => f.id === file.folderId);
        return makeDocument(
          index.workspaceId,
          file,
          'file',
          folder ? { id: folder.id, title: folder.title } : undefined
        );
      }),
      [],
      5
    ),
  };
};

const collaboratorsAnswer = (
  index: ResearchIndex,
  collaborators: User[]
): ResearchAnswer => {
  if (!collaborators.length) {
    return {
      text: `${index.workspaceTitle} has no collaborators attached yet. Open Settings from the sidebar to switch the workspace to Shared and invite people.`,
      sources: [],
    };
  }
  const lines = [
    `${plural(collaborators.length, 'collaborator')} on ${index.workspaceTitle}:`,
  ];
  const seen = new Set<string>();
  collaborators.forEach((collaborator) => {
    if (seen.has(collaborator.id)) return;
    seen.add(collaborator.id);
    const label = collaborator.fullName
      ? `${collaborator.fullName}${collaborator.email ? ` — ${collaborator.email}` : ''}`
      : collaborator.email || 'Collaborator';
    lines.push(`• ${label}`);
  });
  return { text: lines.join('\n'), sources: [] };
};

const trashAnswer = (index: ResearchIndex): ResearchAnswer => {
  if (!index.trashedDocs.length) {
    return {
      text: `Trash is empty for ${index.workspaceTitle}.`,
      sources: [],
    };
  }
  const lines = [`${plural(index.trashedDocs.length, 'item')} in Trash:`];
  index.trashedDocs.slice(0, 15).forEach((doc) => {
    let detail = '';
    if (doc.inTrash) {
      const parsed = new Date(doc.inTrash);
      detail =
        !Number.isNaN(parsed.getTime())
          ? ` · deleted ${parsed.toLocaleDateString()}`
          : ` · ${doc.inTrash}`;
    }
    lines.push(`• ${doc.icon} ${doc.title} (${doc.type})${detail}`);
  });
  if (index.trashedDocs.length > 15) {
    lines.push(`…and ${index.trashedDocs.length - 15} more items.`);
  }
  return {
    text: lines.join('\n'),
    sources: toSources(index.trashedDocs, [], 5),
  };
};

const summaryOfMatches = (
  index: ResearchIndex,
  terms: string[]
): ResearchAnswer => {
  const matches = searchDocuments(index, terms);
  if (!matches.length) {
    return {
      text: `I couldn't find anything matching “${terms.join(' ')}” in ${index.workspaceTitle}, so there is nothing to summarize for that query.`,
      sources: [],
    };
  }
  const docs = matches.map((match) => match.doc);
  const totalWords = docs.reduce((sum, doc) => sum + doc.wordCount, 0);
  const lines = [
    `Summary of the ${plural(docs.length, 'item')} matching “${terms.join(' ')}” (${totalWords.toLocaleString()} words):`,
  ];
  docs.slice(0, 4).forEach((doc) => {
    const snippet = buildSnippet(doc.text, terms, 90);
    lines.push(
      `• ${doc.title}${doc.folderTitle ? ` (${doc.folderTitle})` : ''} — ${
        snippet || 'No written content in this item.'
      }`
    );
  });
  if (docs.length > 4) lines.push(`…and ${docs.length - 4} more matches.`);
  return { text: lines.join('\n'), sources: toSources(docs, terms) };
};

export const answerWorkspaceQuestion = (
  question: string,
  index: ResearchIndex,
  collaborators: User[]
): ResearchAnswer => {
  const query = normalizeSearchText(question);
  const terms = queryTerms(question);

  if (!query) {
    return overviewAnswer(index, collaborators);
  }

  const mentions = (pattern: RegExp) => pattern.test(query);
  const isHelp = mentions(
    /^(help|what can you do|how do you work|what do you search|what can i ask)\b/
  );
  if (isHelp) {
    return {
      text: `I work only with your live LumenOne workspace data: folder and file names plus the written content inside your BlockNote documents. I can search notes by keyword, summarize what is stored, report word counts, list folders and files, check collaborators, and show Trash items. I don't send anything to an external AI service.`,
      sources: [],
    };
  }

  const without = (intentTerms: string[]) =>
    terms.filter((term) => !intentTerms.includes(term));
  const isCollab = mentions(
    /\b(collaborator|collaborators|share|shared|sharing|invite|invited|team|member|members|access)\b/
  );
  const isTrash = mentions(/\b(trash|trashed|deleted|delete|bin|restore)\b/);
  const isNext = mentions(
    /\b(next|work on|todo|to-do|priorit\w*|suggest\w*|focus|stuck)\b/
  );
  const isSummary = mentions(
    /\b(summarize|summary|overview|status|recap|topics?|themes?|keywords?)\b|what'?s in this workspace|what is in this workspace/
  );
  const isStats = mentions(
    /\b(count|how many|number of|stats|statistics|word count|words|characters|size)\b/
  );

  if (isCollab) {
    const remaining = without([
      'collaborator', 'collaborators', 'share', 'shared', 'sharing',
      'invite', 'invited', 'team', 'member', 'members', 'access',
    ]);
    if (!remaining.length) {
      return collaboratorsAnswer(index, collaborators);
    }
  }

  if (isTrash) {
    const remaining = without([
      'trash', 'trashed', 'deleted', 'delete', 'bin', 'restore',
    ]);
    if (!remaining.length) {
      return trashAnswer(index);
    }
    const matches = index.trashedDocs.filter((doc) => {
      const haystack = normalizeSearchText(
        `${doc.title} ${doc.folderTitle || ''} ${doc.text}`
      );
      return remaining.some((term) => haystack.includes(term));
    });
    if (matches.length) {
      return {
        text: [
          `Found ${plural(matches.length, 'Trash item')} matching “${remaining.join(' ')}”:`,
          ...matches.slice(0, 10).map((doc) => `• ${doc.title} (${doc.type})`),
        ].join('\n'),
        sources: toSources(matches, remaining),
      };
    }
    return {
      text: `No Trash items match “${remaining.join(' ')}” in ${index.workspaceTitle}.`,
      sources: [],
    };
  }

  if (isNext) {
    const remaining = without([
      'next', 'todo', 'to-do', 'prioritize', 'suggest', 'suggested',
      'focus', 'stuck', 'steps', 'step',
    ]);
    if (!remaining.length) {
      return nextStepsAnswer(index, collaborators);
    }
  }

  if (isStats) {
    return statsAnswer(index, terms);
  }
  if (isSummary) {
    const remaining = without([
      'topic', 'topics', 'theme', 'themes', 'keyword', 'keywords',
    ]);
    if (remaining.length) return summaryOfMatches(index, remaining);
    return overviewAnswer(index, collaborators);
  }
  if (!terms.length) {
    if (mentions(/\bfolders?\b/)) return listFoldersAnswer(index);
    if (mentions(/\b(files?|notes?|documents?|pages?)\b/)) {
      return listFilesAnswer(index);
    }
    return overviewAnswer(index, collaborators);
  }

  const matches = searchDocuments(index, terms);
  if (!matches.length) {
    return {
      text: `I couldn't find “${terms.join(' ')}” in the titles or written content of ${index.workspaceTitle}.${
        index.activeFiles.length
          ? ' Try a different keyword, or check whether the item is in Trash.'
          : ' This workspace has no files yet.'
      }`,
      sources: [],
    };
  }

  const topMatches = matches.slice(0, 5);
  const lines = [
    `Found ${plural(matches.length, 'match', 'matches')} for “${terms.join(' ')}” in ${index.workspaceTitle}:`,
  ];
  topMatches.forEach(({ doc }) => {
    const location =
      doc.type === 'file' && doc.folderTitle ? ` · ${doc.folderTitle}` : '';
    const snippet = buildSnippet(doc.text, terms);
    lines.push(
      `• ${doc.icon} ${doc.title}${location}${snippet ? ` — “${snippet}”` : ''}`
    );
  });
  if (matches.length > topMatches.length) {
    lines.push(`…and ${matches.length - topMatches.length} more matches.`);
  }

  return {
    text: lines.join('\n'),
    sources: toSources(
      matches.map((match) => match.doc),
      terms
    ),
  };
};
