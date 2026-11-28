import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FolderOpen,
  ImagePlus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { mediaLibraryService } from '../../services/cmsService';
import { formatFileSizeKb } from '../../services/productImageService';
import type { MediaFolder, MediaLibraryItem } from '../../types/store';
import { SafeImage } from '../SafeImage';

const FOLDERS: { id: MediaFolder | 'all'; label: string }[] = [
  { id: 'all', label: 'All Media' },
  { id: 'products', label: 'Products' },
  { id: 'categories', label: 'Categories' },
  { id: 'banners', label: 'Banners' },
  { id: 'sections', label: 'Homepage Sections' },
  { id: 'pages', label: 'Website Pages' },
  { id: 'general', label: 'General' },
];

export function MediaPickerModal({
  open,
  items,
  defaultFolder = 'general',
  onClose,
  onSelect,
}: {
  open: boolean;
  items: MediaLibraryItem[];
  defaultFolder?: MediaFolder;
  onClose: () => void;
  onSelect: (url: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [folder, setFolder] = useState<MediaFolder | 'all'>('all');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  if (!open) return null;

  const filtered = items.filter((item) => {
    if (folder !== 'all' && item.folder !== folder) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return item.name.toLowerCase().includes(q) || item.folder.toLowerCase().includes(q);
    }
    return true;
  });

  const handleQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const res = await mediaLibraryService.uploadAndRecord(file, defaultFolder, file.name);
      onSelect(res.imageUrl);
      onClose();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-4xl max-h-[88vh] bg-white border border-[#E6DEC8] flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E6DEC8] flex items-center justify-between gap-4">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#0E0E0E]">
              Media Library Picker
            </h3>
            <p className="text-xs text-[#57534E]">
              Choose an existing image or upload a new optimized asset.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Uploading...' : 'Upload New'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                onChange={handleQuickUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close media picker"
              className="p-2 text-[#78716C] hover:text-[#0E0E0E] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-6 py-3 bg-[#FAF7F2] border-b border-[#E6DEC8] flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search uploaded images..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FOLDERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFolder(f.id)}
                className={`px-2.5 py-1 text-[11px] font-medium border cursor-pointer ${
                  folder === f.id
                    ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                    : 'bg-white text-[#57534E] border-[#D6CFC2]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {uploadError && (
          <p className="mx-6 mt-3 p-2.5 bg-red-50 border border-red-200 text-xs text-red-800">
            {uploadError}
          </p>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#57534E]">
              No matching images in the Media Library yet. Use &ldquo;Upload New&rdquo; above to add one.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item.url);
                    onClose();
                  }}
                  className="group text-left bg-[#FAF7F2] border border-[#E6DEC8] hover:border-[#0E0E0E] overflow-hidden transition-colors cursor-pointer"
                >
                  <div className="aspect-square bg-[#F3EDE2] overflow-hidden">
                    <SafeImage
                      src={item.url}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <div className="p-2.5">
                    <p className="text-xs font-medium text-[#0E0E0E] truncate">{item.name}</p>
                    <p className="text-[10px] text-[#78716C] capitalize mt-0.5">
                      {item.folder} · {formatFileSizeKb(item.sizeBytes)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminMediaLibraryPanel({
  items,
}: {
  items: MediaLibraryItem[];
}) {
  const [selectedFolder, setSelectedFolder] = useState<MediaFolder | 'all'>('all');
  const [uploadFolder, setUploadFolder] = useState<MediaFolder>('general');
  const [search, setSearch] = useState('');
  const [uploadingCount, setUploadingCount] = useState(0);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedFolder !== 'all' && item.folder !== selectedFolder) return false;
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.folder.toLowerCase().includes(q) ||
          item.linkedEntityType.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, selectedFolder, search]);

  const handleMultiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setStatusMsg(null);
    setUploadingCount(files.length);
    let success = 0;
    let lastErr = '';

    for (const file of files) {
      try {
        await mediaLibraryService.uploadAndRecord(file, uploadFolder, file.name);
        success += 1;
      } catch (err) {
        lastErr = err instanceof Error ? err.message : 'Upload failed.';
      }
    }

    setUploadingCount(0);
    if (success > 0 && !lastErr) {
      setStatusMsg({
        type: 'ok',
        text: `Uploaded ${success} ${success === 1 ? 'image' : 'images'} to "${uploadFolder}" successfully.`,
      });
    } else if (success > 0) {
      setStatusMsg({
        type: 'err',
        text: `Uploaded ${success}/${files.length} images. Some failed: ${lastErr}`,
      });
    } else {
      setStatusMsg({ type: 'err', text: lastErr || 'Could not upload files.' });
    }
  };

  const handleCopyUrl = (item: MediaLibraryItem) => {
    void navigator.clipboard?.writeText(item.url);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDelete = async (item: MediaLibraryItem) => {
    setDeletingId(item.id);
    setStatusMsg(null);
    try {
      await mediaLibraryService.remove(item);
      setStatusMsg({ type: 'ok', text: `Deleted "${item.name}" from Media Library.` });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete image.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E6DEC8] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              Central Media Library
            </h2>
            <p className="text-xs text-[#57534E] mt-1">
              Upload, organize, preview, copy links, and reuse images across Products, Categories, Banners, Homepage Sections, and Website Pages.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={uploadFolder}
              onChange={(e) => setUploadFolder(e.target.value as MediaFolder)}
              aria-label="Target folder for new uploads"
              className="px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs font-medium focus:outline-none focus:border-[#0E0E0E]"
            >
              {FOLDERS.filter((f) => f.id !== 'all').map((f) => (
                <option key={f.id} value={f.id}>
                  Folder: {f.label}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              {uploadingCount > 0
                ? `Uploading ${uploadingCount} file(s)...`
                : 'Upload Images (Single / Multiple)'}
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/*"
                onChange={handleMultiUpload}
                disabled={uploadingCount > 0}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`p-3 border text-xs ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between pt-2 border-t border-[#F3EDE2]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by filename or folder..."
              className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FOLDERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedFolder(f.id)}
                className={`px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                  selectedFolder === f.id
                    ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                    : 'bg-[#FAF7F2] text-[#57534E] border-[#D6CFC2] hover:border-[#0E0E0E]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E6DEC8] p-12 text-center">
          <FolderOpen className="w-9 h-9 text-[#C5A059] mx-auto mb-3" strokeWidth={1.4} />
          <p className="font-serif text-xl font-semibold text-[#0E0E0E]">
            No Images Found in Library
          </p>
          <p className="text-xs text-[#57534E] mt-1 max-w-md mx-auto">
            Upload JPG, PNG, or WebP photos above or upload directly inside Product, Category, Banner, and Page editors — every uploaded asset appears here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#E6DEC8] flex flex-col overflow-hidden"
            >
              <div className="aspect-square bg-[#F3EDE2] overflow-hidden">
                <SafeImage
                  src={item.url}
                  alt={item.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
                <div>
                  <p className="text-xs font-semibold text-[#0E0E0E] truncate" title={item.name}>
                    {item.name}
                  </p>
                  <p className="text-[11px] text-[#78716C] capitalize mt-0.5 tabular-nums">
                    {item.folder} · {item.width}×{item.height} · {formatFileSizeKb(item.sizeBytes)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 pt-2 border-t border-[#F3EDE2]">
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(item)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 bg-[#FAF7F2] border border-[#D6CFC2] text-[11px] font-medium text-[#0E0E0E] hover:border-[#0E0E0E] cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-700" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy URL
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    disabled={deletingId === item.id}
                    aria-label={`Delete ${item.name}`}
                    className="p-1.5 border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
