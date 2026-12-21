'use client';

import React, { useCallback, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { v4 } from 'uuid';
import {
  BookOpen,
  Download,
  File as FileIcon,
  FileArchive,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';

import { FolderUpload } from '@/lib/supabase/supabase.types';
import {
  createFolderUpload,
  deleteFolderUpload,
} from '@/lib/supabase/uploads';
import {
  formatBytes,
  formatUploadDate,
  getUploadKind,
  getUploadKindLabel,
  UploadKind,
} from '@/lib/file-utils';
import { useToast } from '@/components/ui/use-toast';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { cn } from '@/lib/utils';

const MAX_FILE_BYTES = 50 * 1024 * 1024;

interface FolderUploadsProps {
  workspaceId: string;
  folderId: string;
  uploads: FolderUpload[];
  onUploadsChange: React.Dispatch<React.SetStateAction<FolderUpload[]>>;
}

const UploadKindIcon: React.FC<{ kind: UploadKind; className?: string }> = ({
  kind,
  className,
}) => {
  switch (kind) {
    case 'image':
      return <FileImage className={className} />;
    case 'pdf':
    case 'text':
    case 'document':
      return <FileText className={className} />;
    case 'video':
      return <FileVideo className={className} />;
    case 'audio':
      return <FileAudio className={className} />;
    case 'archive':
      return <FileArchive className={className} />;
    default:
      return <FileIcon className={className} />;
  }
};

const getBucketCandidates = () =>
  Array.from(
    new Set(
      [
        process.env.NEXT_PUBLIC_SUPABASE_ATTACHMENTS_BUCKET,
        'file-attachments',
        'file-banners',
      ].filter(Boolean) as string[]
    )
  );

const FolderUploads: React.FC<FolderUploadsProps> = ({
  workspaceId,
  folderId,
  uploads,
  onUploadsChange,
}) => {
  const supabase = createClientComponentClient();
  const router = useRouter();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploadingName, setUploadingName] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FolderUpload | null>(null);

  const getPublicUrl = useCallback(
    (upload: FolderUpload) =>
      supabase.storage
        .from(upload.bucket || 'file-attachments')
        .getPublicUrl(upload.storagePath).data.publicUrl,
    [supabase]
  );

  const getDownloadUrl = useCallback(
    (upload: FolderUpload) =>
      supabase.storage
        .from(upload.bucket || 'file-attachments')
        .getPublicUrl(upload.storagePath, { download: upload.name }).data
        .publicUrl,
    [supabase]
  );

  const openReader = (upload: FolderUpload) => {
    router.push(
      `/dashboard/${workspaceId}/${folderId}/uploads/${upload.id}`
    );
  };

  const handleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (!files.length || uploadingName) return;

      let uploadedCount = 0;

      for (const file of files) {
        if (file.size > MAX_FILE_BYTES) {
          toast({
            title: `Could not upload ${file.name}`,
            description: 'Files must be 50 MB or smaller.',
            variant: 'destructive',
          });
          continue;
        }

        const uploadId = v4();
        const safeName = (file.name || 'file')
          .replace(/[^a-zA-Z0-9._-]/g, '-')
          .slice(-100);
        const storagePath = `${workspaceId}/${folderId}/${uploadId}-${safeName}`;
        let uploadedBucket: string | null = null;
        let uploadError: string | null = null;

        setUploadingName(file.name || 'file');

        try {
          for (const bucket of getBucketCandidates()) {
            const { error } = await supabase.storage
              .from(bucket)
              .upload(storagePath, file, {
                cacheControl: '3600',
                upsert: false,
                contentType: file.type || 'application/octet-stream',
              });

            if (!error) {
              uploadedBucket = bucket;
              break;
            }

            const details = `${(error as any)?.statusCode || ''} ${
              (error as any)?.message || ''
            }`;
            const bucketMissing =
              /bucket not found|no such bucket|\b404\b/i.test(details);
            if (!bucketMissing) {
              uploadError =
                (error as any)?.message || 'Upload failed. Please try again.';
              break;
            }
          }

          if (!uploadedBucket) {
            uploadError =
              uploadError ||
              'Storage is not set up yet. Run the storage migration to create the file-attachments bucket.';
          }

          if (uploadedBucket) {
            const { data: saved, error: saveError } = await createFolderUpload({
              id: uploadId,
              workspaceId,
              folderId,
              name: file.name || safeName,
              storagePath,
              bucket: uploadedBucket,
              mimeType: file.type || 'application/octet-stream',
              size: file.size,
            });

            if (saveError || !saved) {
              await supabase.storage
                .from(uploadedBucket)
                .remove([storagePath]);
              uploadError =
                saveError || 'Could not save the uploaded file record.';
            } else {
              onUploadsChange((previous) => [saved, ...previous]);
              uploadedCount += 1;
            }
          }
        } catch (error: any) {
          uploadError = error?.message || 'Upload failed. Please try again.';
        }

        if (uploadError) {
          toast({
            title: `Could not upload ${file.name}`,
            description: uploadError,
            variant: 'destructive',
          });
        }
      }

      setUploadingName(null);
      if (inputRef.current) inputRef.current.value = '';

      if (uploadedCount > 0) {
        toast({
          title:
            uploadedCount === 1
              ? 'File uploaded'
              : `${uploadedCount} files uploaded`,
          description:
            uploadedCount === 1
              ? 'Your file is ready in this folder.'
              : `Added ${uploadedCount} files to this folder.`,
        });
      }
    },
    [folderId, onUploadsChange, supabase, toast, uploadingName, workspaceId]
  );

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    if (event.dataTransfer.files?.length) {
      void handleFiles(event.dataTransfer.files);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { error } = await deleteFolderUpload(deleteTarget.id);
    if (error) {
      toast({
        title: 'Could not delete file',
        description: error,
        variant: 'destructive',
      });
      throw new Error(error);
    }

    const { error: storageError } = await supabase.storage
      .from(deleteTarget.bucket || 'file-attachments')
      .remove([deleteTarget.storagePath]);
    if (storageError) {
      console.log('Could not remove stored file object', storageError);
    }

    onUploadsChange((previous) =>
      previous.filter((upload) => upload.id !== deleteTarget.id)
    );
    toast({
      title: 'File removed',
      description: `${deleteTarget.name} was deleted from this folder.`,
    });
    setDeleteTarget(null);
  };

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload files to this folder"
        onClick={() => {
          if (!uploadingName) inputRef.current?.click();
        }}
        onKeyDown={(event) => {
          if (
            (event.key === 'Enter' || event.key === ' ') &&
            !uploadingName
          ) {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!uploadingName) setDragActive(true);
        }}
        onDragLeave={(event) => {
          if (event.currentTarget.contains(event.relatedTarget as Node)) return;
          setDragActive(false);
        }}
        onDrop={handleDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-5 py-9 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          dragActive
            ? 'border-brand bg-brand-soft'
            : 'border-line bg-surface-muted/50 hover:border-ink/20 hover:bg-ink/[0.02]',
          uploadingName && 'cursor-wait opacity-80'
        )}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(event) => {
            if (event.target.files?.length) {
              void handleFiles(event.target.files);
            }
          }}
        />
        <span
          className={cn(
            'flex h-11 w-11 items-center justify-center rounded-xl',
            dragActive
              ? 'bg-brand text-white'
              : 'bg-surface text-muted-foreground shadow-pill'
          )}
        >
          {uploadingName ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <UploadCloud className="h-5 w-5" />
          )}
        </span>
        {uploadingName ? (
          <p className="text-[13px] font-medium text-ink">
            Uploading {uploadingName}…
          </p>
        ) : (
          <>
            <p className="text-[13px] font-medium text-ink">
              Drag and drop files here, or{' '}
              <span className="text-brand-deep underline underline-offset-2">
                browse
              </span>
            </p>
            <p className="max-w-[360px] text-xs leading-relaxed text-muted-foreground">
              Images, PDFs, documents, audio and video up to 50 MB each.
            </p>
          </>
        )}
      </div>

      <div className="mt-4">
        {uploads.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-muted/40 px-4 py-10 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/[0.04] text-muted-foreground">
              <FileIcon className="h-5 w-5" />
            </span>
            <p className="text-[13px] font-medium text-ink">
              No uploaded files yet
            </p>
            <p className="max-w-[300px] text-xs leading-relaxed text-muted-foreground">
              Upload images, PDFs, or documents above and they will stay
              attached to this folder.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
            {uploads.map((upload) => {
              const kind = getUploadKind(upload.mimeType, upload.name);
              const url = getPublicUrl(upload);
              const kindLabel = getUploadKindLabel(kind, upload.name);
              return (
                <article
                  key={upload.id}
                  className="group overflow-hidden rounded-2xl border border-line bg-surface shadow-pill transition-shadow hover:shadow-card"
                >
                  <button
                    type="button"
                    onClick={() => openReader(upload)}
                    title={`Open ${upload.name} in reader`}
                    className="relative flex h-32 w-full items-center justify-center overflow-hidden bg-surface-muted text-muted-foreground transition-colors hover:bg-ink/[0.04]"
                  >
                    {kind === 'image' ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={url}
                        alt={upload.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex flex-col items-center gap-1.5">
                        <UploadKindIcon kind={kind} className="h-8 w-8" />
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                          {getUploadKindLabel(kind, upload.name)}
                        </span>
                      </span>
                    )}
                  </button>
                  <div className="space-y-2.5 p-3">
                    <div className="min-w-0">
                      <p
                        className="truncate text-[13px] font-medium text-ink"
                        title={upload.name}
                      >
                        {upload.name}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {kindLabel} · {formatBytes(Number(upload.size))} ·{' '}
                        {formatUploadDate(upload.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openReader(upload)}
                        className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Read
                      </button>
                      <a
                        href={getDownloadUrl(upload)}
                        download={upload.name}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-ink/5 hover:text-ink"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </a>
                      <button
                        type="button"
                        aria-label={`Delete ${upload.name}`}
                        title="Delete file"
                        onClick={() => setDeleteTarget(upload)}
                        className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        destructive
        title={`Delete “${deleteTarget?.name || 'file'}”?`}
        description="This file will be permanently removed from this folder and its storage. This action cannot be undone."
        confirmLabel="Delete file"
        onConfirm={confirmDelete}
      />
    </div>
  );
};

export default FolderUploads;
