export const FOLDER_TYPES = [
  'general',
  'literature',
  'questions',
  'experiments',
  'logs',
  'reports',
  'publications',
  'dissertation',
] as const;

export type FolderType = (typeof FOLDER_TYPES)[number];

type TemplateBlock = {
  type: string;
  props?: Record<string, unknown>;
  content?: any[];
  children?: TemplateBlock[];
};

export interface FolderTypeDefinition {
  value: FolderType;
  label: string;
  description: string;
  icon: string;
  /** What one file inside this folder represents (singular). */
  entryNoun: string;
  entryNounPlural: string;
  newEntryLabel: string;
  untitledLabel: string;
  template: TemplateBlock[] | null;
}

const heading = (text: string, level = 3): TemplateBlock => ({
  type: 'heading',
  props: { level },
  content: [{ type: 'text', text, styles: {} }],
  children: [],
});

const paragraph = (text = ''): TemplateBlock => ({
  type: 'paragraph',
  props: { textAlignment: 'left' },
  content: text ? [{ type: 'text', text, styles: {} }] : [],
  children: [],
});

const lines = (...texts: string[]): TemplateBlock[] =>
  texts.map((text) => paragraph(text));

const definitions: Record<FolderType, FolderTypeDefinition> = {
  general: {
    value: 'general',
    label: 'General',
    description: 'Free-form notes and documents with no template.',
    icon: '📁',
    entryNoun: 'note',
    entryNounPlural: 'notes',
    newEntryLabel: 'New note',
    untitledLabel: 'Untitled',
    template: null,
  },
  literature: {
    value: 'literature',
    label: 'Literature review',
    description:
      'One note per paper: citation details, methodology, findings, limitations and relevance.',
    icon: '📚',
    entryNoun: 'paper',
    entryNounPlural: 'papers',
    newEntryLabel: 'New paper',
    untitledLabel: 'Untitled paper',
    template: [
      heading('Citation details'),
      ...lines('Authors: ', 'Year: ', 'Venue: ', 'DOI / URL: '),
      heading('Research area'),
      paragraph(),
      heading('Methodology'),
      paragraph(),
      heading('Key findings'),
      paragraph(),
      heading('Limitations'),
      paragraph(),
      heading('Relevance to my research'),
      paragraph(),
      heading('Status'),
      paragraph('To read'),
      heading('Notes'),
      paragraph(),
    ],
  },
  questions: {
    value: 'questions',
    label: 'Research questions',
    description:
      'Research questions, hypotheses and the evidence or status behind them.',
    icon: '❓',
    entryNoun: 'question',
    entryNounPlural: 'questions',
    newEntryLabel: 'New question',
    untitledLabel: 'Untitled question',
    template: [
      heading('Research question'),
      paragraph(),
      heading('Hypothesis'),
      paragraph(),
      heading('Status'),
      paragraph('Open'),
      heading('Notes & evidence'),
      paragraph(),
    ],
  },
  experiments: {
    value: 'experiments',
    label: 'Experiment tracker',
    description:
      'Experiment IDs, questions, environments, algorithms, parameters and results.',
    icon: '🧪',
    entryNoun: 'experiment',
    entryNounPlural: 'experiments',
    newEntryLabel: 'New experiment',
    untitledLabel: 'Untitled experiment',
    template: [
      heading('Experiment details'),
      ...lines(
        'Experiment ID: ',
        'Research question: ',
        'Environment: ',
        'Algorithm: '
      ),
      heading('Parameters'),
      paragraph(),
      heading('Results'),
      paragraph(),
      heading('Observation'),
      paragraph(),
      heading('Next action'),
      paragraph(),
    ],
  },
  logs: {
    value: 'logs',
    label: 'Simulation & implementation',
    description:
      'Log of simulations, implementations, what changed and what you observed.',
    icon: '🖥️',
    entryNoun: 'log entry',
    entryNounPlural: 'log entries',
    newEntryLabel: 'New log entry',
    untitledLabel: 'Untitled log entry',
    template: [
      heading('Entry'),
      ...lines('Date: ', 'Goal: '),
      heading('Setup / configuration'),
      paragraph(),
      heading('What I implemented or simulated'),
      paragraph(),
      heading('Results & observations'),
      paragraph(),
      heading('Issues encountered'),
      paragraph(),
      heading('Next steps'),
      paragraph(),
    ],
  },
  reports: {
    value: 'reports',
    label: 'Supervisor reports',
    description:
      'Weekly progress updates, feedback, blockers and plans for the next week.',
    icon: '📨',
    entryNoun: 'report',
    entryNounPlural: 'reports',
    newEntryLabel: 'New report',
    untitledLabel: 'Weekly report',
    template: [
      heading('Week'),
      paragraph('Week of: '),
      heading('Progress summary'),
      paragraph(),
      heading('Supervisor feedback & decisions'),
      paragraph(),
      heading('Blockers'),
      paragraph(),
      heading('Plan for next week'),
      paragraph(),
    ],
  },
  publications: {
    value: 'publications',
    label: 'Publications & conferences',
    description:
      'Paper ideas, drafts, venues, deadlines and submission status.',
    icon: '🏆',
    entryNoun: 'publication',
    entryNounPlural: 'publications',
    newEntryLabel: 'New publication',
    untitledLabel: 'Untitled publication',
    template: [
      heading('Publication'),
      ...lines(
        'Title: ',
        'Authors: ',
        'Venue: ',
        'Type: Journal / Conference / Workshop / Preprint',
        'Status: Idea'
      ),
      heading('Abstract'),
      paragraph(),
      heading('Deadlines & notes'),
      paragraph(),
    ],
  },
  dissertation: {
    value: 'dissertation',
    label: 'Dissertation progress',
    description:
      'Chapters and sections, key arguments, evidence, progress and to-dos.',
    icon: '🎓',
    entryNoun: 'section',
    entryNounPlural: 'sections',
    newEntryLabel: 'New section',
    untitledLabel: 'Untitled section',
    template: [
      heading('Chapter / section'),
      paragraph(),
      heading('Status'),
      paragraph('Progress: '),
      heading('Key arguments'),
      paragraph(),
      heading('Evidence & references'),
      paragraph(),
      heading('To do'),
      paragraph(),
      heading('Notes'),
      paragraph(),
    ],
  },
};

export const FOLDER_TYPE_LIST: FolderTypeDefinition[] = FOLDER_TYPES.map(
  (value) => definitions[value]
);

export const isFolderType = (value: unknown): value is FolderType =>
  typeof value === 'string' &&
  (FOLDER_TYPES as readonly string[]).includes(value);

export const getFolderType = (
  value?: string | null
): FolderTypeDefinition => {
  if (isFolderType(value)) return definitions[value];
  return definitions.general;
};

/** New notes in typed folders start with this BlockNote content. */
export const createNoteTemplateData = (value?: string | null): string | null => {
  const definition = getFolderType(value);
  if (!definition.template || !definition.template.length) return null;
  return JSON.stringify(definition.template);
};

export const getUntitledLabel = (value?: string | null): string =>
  getFolderType(value).untitledLabel;
