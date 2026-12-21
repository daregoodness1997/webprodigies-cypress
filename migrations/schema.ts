import {
  pgTable,
  pgEnum,
  uuid,
  timestamp,
  text,
  foreignKey,
  jsonb,
  boolean,
  bigint,
  integer,
  date,
  primaryKey,
} from 'drizzle-orm/pg-core';

import { relations, sql } from 'drizzle-orm';
export const keyStatus = pgEnum('key_status', [
  'expired',
  'invalid',
  'valid',
  'default',
]);
export const keyType = pgEnum('key_type', [
  'stream_xchacha20',
  'secretstream',
  'secretbox',
  'kdf',
  'generichash',
  'shorthash',
  'auth',
  'hmacsha256',
  'hmacsha512',
  'aead-det',
  'aead-ietf',
]);
export const factorStatus = pgEnum('factor_status', ['verified', 'unverified']);
export const factorType = pgEnum('factor_type', ['webauthn', 'totp']);
export const aalLevel = pgEnum('aal_level', ['aal3', 'aal2', 'aal1']);
export const codeChallengeMethod = pgEnum('code_challenge_method', [
  'plain',
  's256',
]);
export const pricingType = pgEnum('pricing_type', ['recurring', 'one_time']);
export const pricingPlanInterval = pgEnum('pricing_plan_interval', [
  'year',
  'month',
  'week',
  'day',
]);
export const subscriptionStatus = pgEnum('subscription_status', [
  'unpaid',
  'past_due',
  'incomplete_expired',
  'incomplete',
  'canceled',
  'active',
  'trialing',
]);
export const equalityOp = pgEnum('equality_op', [
  'in',
  'gte',
  'gt',
  'lte',
  'lt',
  'neq',
  'eq',
]);
export const action = pgEnum('action', [
  'ERROR',
  'TRUNCATE',
  'DELETE',
  'UPDATE',
  'INSERT',
]);

export const workspaces = pgTable('workspaces', {
  id: uuid('id').defaultRandom().primaryKey().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
    .defaultNow()
    .notNull(),
  workspaceOwner: uuid('workspace_owner').notNull(),
  title: text('title').notNull(),
  iconId: text('icon_id').notNull(),
  data: text('data'),
  inTrash: text('in_trash'),
  logo: text('logo'),
  bannerUrl: text('banner_url'),
});

export const folders = pgTable('folders', {
  id: uuid('id').defaultRandom().primaryKey().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
    .defaultNow()
    .notNull(),
  title: text('title').notNull(),
  iconId: text('icon_id').notNull(),
  data: text('data'),
  inTrash: text('in_trash'),
  bannerUrl: text('banner_url'),
  folderType: text('folder_type').notNull().default('general'),
  parentFolderId: uuid('parent_folder_id'),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
});

export const files = pgTable('files', {
  id: uuid('id').defaultRandom().primaryKey().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
    .defaultNow()
    .notNull(),
  title: text('title').notNull(),
  iconId: text('icon_id').notNull(),
  data: text('data'),
  inTrash: text('in_trash'),
  bannerUrl: text('banner_url'),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  folderId: uuid('folder_id')
    .notNull()
    .references(() => folders.id, { onDelete: 'cascade' }),
});

export const users = pgTable('users', {
  id: uuid('id').primaryKey().notNull(),
  fullName: text('full_name'),
  avatarUrl: text('avatar_url'),
  billingAddress: jsonb('billing_address'),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }),
  paymentMethod: jsonb('payment_method'),
  email: text('email'),
});

export const customers = pgTable('customers', {
  id: uuid('id').primaryKey().notNull(),
  stripeCustomerId: text('stripe_customer_id'),
});

export const prices = pgTable('prices', {
  id: text('id').primaryKey().notNull(),
  productId: text('product_id').references(() => products.id),
  active: boolean('active'),
  description: text('description'),
  // You can use { mode: "bigint" } if numbers are exceeding js number limitations
  unitAmount: bigint('unit_amount', { mode: 'number' }),
  currency: text('currency'),
  type: pricingType('type'),
  interval: pricingPlanInterval('interval'),
  intervalCount: integer('interval_count'),
  trialPeriodDays: integer('trial_period_days'),
  metadata: jsonb('metadata'),
});

export const products = pgTable('products', {
  id: text('id').primaryKey().notNull(),
  active: boolean('active'),
  name: text('name'),
  description: text('description'),
  image: text('image'),
  metadata: jsonb('metadata'),
});

export const subscriptions = pgTable('subscriptions', {
  id: text('id').primaryKey().notNull(),
  userId: uuid('user_id').notNull(),
  status: subscriptionStatus('status'),
  metadata: jsonb('metadata'),
  priceId: text('price_id').references(() => prices.id),
  quantity: integer('quantity'),
  cancelAtPeriodEnd: boolean('cancel_at_period_end'),
  created: timestamp('created', { withTimezone: true, mode: 'string' })
    .default(sql`now()`)
    .notNull(),
  currentPeriodStart: timestamp('current_period_start', {
    withTimezone: true,
    mode: 'string',
  })
    .default(sql`now()`)
    .notNull(),
  currentPeriodEnd: timestamp('current_period_end', {
    withTimezone: true,
    mode: 'string',
  })
    .default(sql`now()`)
    .notNull(),
  endedAt: timestamp('ended_at', {
    withTimezone: true,
    mode: 'string',
  }).default(sql`now()`),
  cancelAt: timestamp('cancel_at', {
    withTimezone: true,
    mode: 'string',
  }).default(sql`now()`),
  canceledAt: timestamp('canceled_at', {
    withTimezone: true,
    mode: 'string',
  }).default(sql`now()`),
  trialStart: timestamp('trial_start', {
    withTimezone: true,
    mode: 'string',
  }).default(sql`now()`),
  trialEnd: timestamp('trial_end', {
    withTimezone: true,
    mode: 'string',
  }).default(sql`now()`),
});

export const collaborators = pgTable('collaborators', {
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
    .defaultNow()
    .notNull(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  id: uuid('id').defaultRandom().primaryKey().notNull(),
});

export const folderUploads = pgTable('folder_uploads', {
  id: uuid('id').defaultRandom().primaryKey().notNull(),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'string',
  })
    .defaultNow()
    .notNull(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  folderId: uuid('folder_id')
    .notNull()
    .references(() => folders.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  storagePath: text('storage_path').notNull(),
  bucket: text('bucket').notNull().default('file-attachments'),
  mimeType: text('mime_type').notNull().default('application/octet-stream'),
  size: bigint('size', { mode: 'number' }).notNull().default(0),
});

export const documentAnnotations = pgTable('document_annotations', {
  id: uuid('id').defaultRandom().primaryKey().notNull(),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'string',
  })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', {
    withTimezone: true,
    mode: 'string',
  })
    .defaultNow()
    .notNull(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  uploadId: uuid('upload_id')
    .notNull()
    .references(() => folderUploads.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull().default('highlight'),
  color: text('color').notNull().default('yellow'),
  page: integer('page'),
  quote: text('quote'),
  body: text('body'),
  anchor: jsonb('anchor'),
});

export const readingProgress = pgTable(
  'reading_progress',
  {
    uploadId: uuid('upload_id')
      .notNull()
      .references(() => folderUploads.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull(),
    position: jsonb('position').notNull(),
    updatedAt: timestamp('updated_at', {
      withTimezone: true,
      mode: 'string',
    })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    pk: primaryKey(table.uploadId, table.userId),
  })
);

export const goals = pgTable('goals', {
  id: uuid('id').defaultRandom().primaryKey().notNull(),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'string',
  })
    .defaultNow()
    .notNull(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  period: text('period').notNull().default('daily'),
  dueDate: date('due_date', { mode: 'string' }),
  completed: boolean('completed').notNull().default(false),
  completedAt: timestamp('completed_at', {
    withTimezone: true,
    mode: 'string',
  }),
});

export const checklistItems = pgTable('checklist_items', {
  id: uuid('id').defaultRandom().primaryKey().notNull(),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'string',
  })
    .defaultNow()
    .notNull(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  checklistDate: date('checklist_date', { mode: 'string' }).notNull(),
  completed: boolean('completed').notNull().default(false),
  completedAt: timestamp('completed_at', {
    withTimezone: true,
    mode: 'string',
  }),
});

export const dayThemes = pgTable('day_themes', {
  id: uuid('id').defaultRandom().primaryKey().notNull(),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'string',
  })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', {
    withTimezone: true,
    mode: 'string',
  })
    .defaultNow()
    .notNull(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  // 0 = Sunday … 6 = Saturday (matches JavaScript Date.getDay()).
  weekday: integer('weekday').notNull(),
  theme: text('theme').notNull().default(''),
  focus: text('focus'),
});

export const referenceItems = pgTable('reference_items', {
  id: uuid('id').defaultRandom().primaryKey().notNull(),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'string',
  })
    .defaultNow()
    .notNull(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  authors: text('authors'),
  year: text('year'),
  url: text('url'),
  doi: text('doi'),
  notes: text('notes'),
  researchArea: text('research_area'),
  methodology: text('methodology'),
  keyFindings: text('key_findings'),
  limitations: text('limitations'),
  relevance: text('relevance'),
  status: text('status').notNull().default('to_read'),
});

export const itemLinks = pgTable('item_links', {
  id: uuid('id').defaultRandom().primaryKey().notNull(),
  createdAt: timestamp('created_at', {
    withTimezone: true,
    mode: 'string',
  })
    .defaultNow()
    .notNull(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  sourceType: text('source_type').notNull(),
  sourceId: uuid('source_id').notNull(),
  targetType: text('target_type').notNull(),
  targetId: uuid('target_id').notNull(),
  label: text('label'),
});

export const productsRelations = relations(products, ({ many }) => ({
  prices: many(prices),
}));

export const pricesRelations = relations(prices, ({ one }) => ({
  product: one(products, {
    fields: [prices.productId],
    references: [products.id],
  }),
}));
