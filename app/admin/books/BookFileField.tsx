'use client';

import Image from 'next/image';
import { CheckCircleIcon, DocumentIcon, PhotoIcon } from '@heroicons/react/24/outline';
import { ChangeEvent, useEffect, useId, useState } from 'react';

interface BookFileFieldProps {
  accept: string;
  currentFileName?: string | null;
  currentPreviewUrl?: string | null;
  helpText: string;
  inputId: string;
  kind: 'cover' | 'ebook';
  label: string;
  name: string;
}

export default function BookFileField({
  accept,
  currentFileName,
  currentPreviewUrl,
  helpText,
  inputId,
  kind,
  label,
  name,
}: BookFileFieldProps) {
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [selectedPreviewUrl, setSelectedPreviewUrl] = useState<string | null>(null);
  const helpId = useId();
  const isCover = kind === 'cover';
  const displayFileName = selectedFileName ?? currentFileName;
  const displayPreviewUrl = selectedPreviewUrl ?? currentPreviewUrl;
  const hasCurrentFile = Boolean(currentFileName);
  const hasFile = Boolean(displayFileName);

  useEffect(() => {
    return () => {
      if (selectedPreviewUrl) URL.revokeObjectURL(selectedPreviewUrl);
    };
  }, [selectedPreviewUrl]);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      setSelectedFileName(null);
      setSelectedPreviewUrl(null);
      return;
    }

    setSelectedFileName(file.name);
    setSelectedPreviewUrl(isCover ? URL.createObjectURL(file) : null);
  }

  const FileIcon = isCover ? PhotoIcon : DocumentIcon;
  const actionLabel = hasFile
    ? isCover
      ? 'Change cover'
      : 'Change eBook file'
    : isCover
      ? 'Upload cover'
      : 'Upload eBook file';

  return (
    <div>
      <p className="mb-2 text-sm font-bold text-gray-900">{label}</p>
      <div className="flex flex-col gap-4 rounded-2xl border border-stone-300 bg-stone-50 p-4 sm:flex-row sm:items-center">
        <div className="relative flex h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-white">
          {isCover && displayPreviewUrl ? (
            <Image
              src={displayPreviewUrl}
              alt="Book cover preview"
              fill
              unoptimized={Boolean(selectedPreviewUrl)}
              className="object-contain p-1"
              sizes="96px"
            />
          ) : (
            <FileIcon aria-hidden="true" className="h-10 w-10 text-stone-400" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-bold text-gray-950">
              {selectedFileName
                ? `New ${isCover ? 'cover' : 'eBook'} selected`
                : hasCurrentFile
                  ? `Current ${isCover ? 'cover' : 'eBook file'}`
                  : `No ${isCover ? 'cover' : 'eBook file'} uploaded`}
            </p>
            {hasFile && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                <CheckCircleIcon aria-hidden="true" className="h-4 w-4" />
                {selectedFileName ? 'Ready to save' : 'Uploaded'}
              </span>
            )}
          </div>
          {displayFileName && (
            <p className="mt-1 truncate text-sm text-gray-600" title={displayFileName}>
              {displayFileName}
            </p>
          )}
          <p id={helpId} className="mt-2 text-sm leading-6 text-gray-500">{helpText}</p>

          <input
            id={inputId}
            name={name}
            type="file"
            accept={accept}
            aria-describedby={helpId}
            onChange={handleChange}
            className="peer sr-only"
          />
          <label
            htmlFor={inputId}
            className="mt-3 inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full border-2 border-purple-700 bg-white px-4 py-2 text-sm font-bold text-purple-700 transition-colors hover:bg-purple-50 peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-purple-300 peer-focus-visible:ring-offset-2"
          >
            {actionLabel}
          </label>
        </div>
      </div>
    </div>
  );
}
