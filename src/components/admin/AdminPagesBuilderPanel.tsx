import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEFAULT_WEBSITE_PAGES } from '../../data/seedCatalog';
import { mediaLibraryService, websitePageService } from '../../services/cmsService';
import type { MediaLibraryItem, WebsiteFaqItem, WebsitePage } from '../../types/store';
import { MediaPickerModal } from './AdminMediaLibraryPanel';
import { SafeImage } from '../SafeImage';

export function AdminPagesBuilderPanel({
  pages,
  mediaItems,
}: {
  pages: WebsitePage[];
  mediaItems: MediaLibraryItem[];
}) {
  const mergedPages = useMemo(() => {
    const byId = new Map<string, WebsitePage>();
    for (const def of DEFAULT_WEBSITE_PAGES) {
      byId.set(def.id, def);
    }
    for (const live of pages) {
      byId.set(live.id, live);
    }
    return Array.from(byId.values()).sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
  }, [pages]);

  const [selectedPageId, setSelectedPageId] = useState<string>('about');
  const activePage = mergedPages.find((p) => p.id === selectedPageId) || mergedPages[0];

  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [form, setForm] = useState<Omit<WebsitePage, 'id' | 'createdAt' | 'updatedAt'>>({
    slug: activePage.slug,
    title: activePage.title,
    subtitle: activePage.subtitle,
    heroHeading: activePage.heroHeading,
    heroDescription: activePage.heroDescription,
    heroImageUrl: activePage.heroImageUrl,
    bodyContent: activePage.bodyContent,
    faqItems: activePage.faqItems || [],
    isVisible: activePage.isVisible,
    showInNav: activePage.showInNav,
    showInFooter: activePage.showInFooter,
    sortOrder: activePage.sortOrder,
    isSystemPage: activePage.isSystemPage,
  });

  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadIntoForm = (page: WebsitePage) => {
    setIsCreatingNew(false);
    setSelectedPageId(page.id);
    setFeedback(null);
    setForm({
      slug: page.slug,
      title: page.title,
      subtitle: page.subtitle,
      heroHeading: page.heroHeading,
      heroDescription: page.heroDescription,
      heroImageUrl: page.heroImageUrl,
      bodyContent: page.bodyContent,
      faqItems: Array.isArray(page.faqItems) ? page.faqItems : [],
      isVisible: page.isVisible,
      showInNav: page.showInNav,
      showInFooter: page.showInFooter,
      sortOrder: page.sortOrder,
      isSystemPage: page.isSystemPage,
    });
  };

  const startNewCustomPage = () => {
    setIsCreatingNew(true);
    setFeedback(null);
    setForm({
      slug: '',
      title: '',
      subtitle: 'Poonch Collections Guide',
      heroHeading: '',
      heroDescription: '',
      heroImageUrl: '',
      bodyContent: '',
      faqItems: [],
      isVisible: true,
      showInNav: true,
      showInFooter: true,
      sortOrder: mergedPages.length + 1,
      isSystemPage: false,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!form.title.trim()) {
      setFeedback({ type: 'err', text: 'Page title is required.' });
      return;
    }

    const cleanSlug = (form.slug || form.title)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!cleanSlug) {
      setFeedback({ type: 'err', text: 'Enter a valid URL slug (letters and numbers).' });
      return;
    }

    setSaving(true);
    try {
      const existsInFirestore = pages.some((p) => p.id === cleanSlug);
      const savedId = await websitePageService.save(
        cleanSlug,
        { ...form, slug: cleanSlug },
        isCreatingNew || !existsInFirestore
      );
      setIsCreatingNew(false);
      if (savedId) setSelectedPageId(savedId);
      setFeedback({ type: 'ok', text: `Saved page "${form.title}" cleanly.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save page.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (page: WebsitePage) => {
    setFeedback(null);
    try {
      await websitePageService.remove(page);
      setFeedback({ type: 'ok', text: `Deleted custom page "${page.title}".` });
      loadIntoForm(DEFAULT_WEBSITE_PAGES[1]);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not delete page.',
      });
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImg(true);
    setFeedback(null);
    try {
      const res = await mediaLibraryService.uploadAndRecord(
        file,
        'pages',
        form.title || form.slug || 'page',
        'websitePage',
        form.slug || 'page'
      );
      setForm((f) => ({ ...f, heroImageUrl: res.imageUrl }));
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Image upload failed.',
      });
    } finally {
      setUploadingImg(false);
    }
  };

  const addFaqItem = () => {
    setForm((f) => ({
      ...f,
      faqItems: [...f.faqItems, { question: '', answer: '' }],
    }));
  };

  const updateFaqItem = (idx: number, key: keyof WebsiteFaqItem, val: string) => {
    setForm((f) => ({
      ...f,
      faqItems: f.faqItems.map((item, i) => (i === idx ? { ...item, [key]: val } : item)),
    }));
  };

  const removeFaqItem = (idx: number) => {
    setForm((f) => ({
      ...f,
      faqItems: f.faqItems.filter((_, i) => i !== idx),
    }));
  };

  const previewHref = ['home', 'about', 'contact', 'return-policy', 'reviews', 'faq'].includes(
    form.slug
  )
    ? form.slug === 'home'
      ? '/'
      : `/${form.slug}`
    : `/page/${form.slug}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 bg-white border border-[#E6DEC8] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#0E0E0E]">
              Website Pages
            </h2>
            <p className="text-xs text-[#57534E]">
              Edit system pages or create custom pages.
            </p>
          </div>
          <button
            type="button"
            onClick={startNewCustomPage}
            className="inline-flex items-center gap-1 px-3 py-2 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Page
          </button>
        </div>

        <div className="space-y-1.5">
          {mergedPages.map((p) => {
            const isSelected = !isCreatingNew && p.id === activePage.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => loadIntoForm(p)}
                className={`w-full text-left p-3 border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                  isSelected
                    ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                    : 'bg-[#FAF7F2] text-[#0E0E0E] border-[#E6DEC8] hover:border-[#0E0E0E]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#C5A059] shrink-0" />
                    <span className="text-xs font-semibold truncate">{p.title}</span>
                  </div>
                  <p
                    className={`text-[11px] truncate mt-0.5 ${
                      isSelected ? 'text-[#D6D3D1]' : 'text-[#78716C]'
                    }`}
                  >
                    /{p.isSystemPage ? (p.slug === 'home' ? '' : p.slug) : `page/${p.slug}`}
                  </p>
                </div>
                <span className="shrink-0">
                  {p.isVisible ? (
                    <Eye className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-[#78716C]" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="lg:col-span-8 bg-white border border-[#E6DEC8] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F3EDE2]">
          <div>
            <h3 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              {isCreatingNew ? 'Create New Website Page' : `Edit Page: ${form.title}`}
            </h3>
            <p className="text-xs text-[#57534E]">
              {form.isSystemPage
                ? 'Core Storefront Page · Updates reflect immediately on live navigation and page headers.'
                : 'Custom Content Page · Published directly to /page/' + (form.slug || 'slug')}
            </p>
          </div>
          {!isCreatingNew && form.slug && (
            <div className="flex items-center gap-2">
              <a
                href={previewHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D6CFC2] text-xs font-medium text-[#0E0E0E] hover:border-[#0E0E0E]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                View Live
              </a>
              {!form.isSystemPage && (
                <button
                  type="button"
                  onClick={() => activePage && handleDelete(activePage)}
                  className="inline-flex items-center gap-1 px-3 py-2 border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>
          )}
        </div>

        {feedback && (
          <div
            className={`p-3 border text-xs ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
              Page Title *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Bridal Jewellery Guide"
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
              URL Slug {form.isSystemPage ? '(Locked for system page)' : '*'}
            </label>
            <input
              type="text"
              disabled={form.isSystemPage}
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              placeholder="e.g. bridal-guide"
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm disabled:opacity-60 focus:outline-none focus:border-[#0E0E0E]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
              Subtitle / Eyebrow Label
            </label>
            <input
              type="text"
              value={form.subtitle}
              onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
              Main Hero Heading
            </label>
            <input
              type="text"
              value={form.heroHeading}
              onChange={(e) => setForm((f) => ({ ...f, heroHeading: e.target.value }))}
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
            Short Description / Hero Summary
          </label>
          <textarea
            rows={2}
            value={form.heroDescription}
            onChange={(e) => setForm((f) => ({ ...f, heroDescription: e.target.value }))}
            className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
          />
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="block text-xs font-medium text-[#0E0E0E]">
              Page Featured Image URL
            </label>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FAF7F2] border border-[#D6CFC2] text-[11px] font-semibold cursor-pointer hover:border-[#0E0E0E]">
                <Upload className="w-3 h-3" />
                {uploadingImg ? 'Uploading...' : 'Upload Image'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={uploadingImg}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FAF7F2] border border-[#D6CFC2] text-[11px] font-semibold cursor-pointer hover:border-[#0E0E0E]"
              >
                <FolderOpen className="w-3 h-3" />
                Choose from Library
              </button>
            </div>
          </div>
          <div className="flex gap-3 items-center">
            <input
              type="text"
              value={form.heroImageUrl}
              onChange={(e) => setForm((f) => ({ ...f, heroImageUrl: e.target.value }))}
              placeholder="https://... or select from Media Library"
              className="flex-1 px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
            />
            {form.heroImageUrl && (
              <div className="w-16 h-12 border border-[#E6DEC8] bg-[#F3EDE2] shrink-0 overflow-hidden">
                <SafeImage
                  src={form.heroImageUrl}
                  alt={form.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
            Body Content (separate paragraphs with a blank line)
          </label>
          <textarea
            rows={5}
            value={form.bodyContent}
            onChange={(e) => setForm((f) => ({ ...f, bodyContent: e.target.value }))}
            placeholder="Write detailed store information, product guides, shipping instructions, or policies..."
            className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
          />
        </div>

        {/* FAQ Items Builder */}
        <div className="p-4 bg-[#FAF7F2] border border-[#E6DEC8] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#0E0E0E]">
                FAQ Accordion Items ({form.faqItems.length})
              </p>
              <p className="text-[11px] text-[#78716C]">
                Add Q&amp;A rows rendered cleanly on the FAQ page or any custom page.
              </p>
            </div>
            <button
              type="button"
              onClick={addFaqItem}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-[#D6CFC2] text-xs font-semibold hover:border-[#0E0E0E] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Question
            </button>
          </div>

          {form.faqItems.map((item, idx) => (
            <div key={idx} className="p-3 bg-white border border-[#E6DEC8] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#A6823D]">
                  Question #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeFaqItem(idx)}
                  className="text-xs text-red-700 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
              <input
                type="text"
                value={item.question}
                onChange={(e) => updateFaqItem(idx, 'question', e.target.value)}
                placeholder="Question..."
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
              />
              <textarea
                rows={2}
                value={item.answer}
                onChange={(e) => updateFaqItem(idx, 'answer', e.target.value)}
                placeholder="Answer..."
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-[#F3EDE2] text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isVisible}
              onChange={(e) => setForm((f) => ({ ...f, isVisible: e.target.checked }))}
            />
            Visible Publicly
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.showInNav}
              onChange={(e) => setForm((f) => ({ ...f, showInNav: e.target.checked }))}
            />
            Show in Header Nav
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.showInFooter}
              onChange={(e) => setForm((f) => ({ ...f, showInFooter: e.target.checked }))}
            />
            Show in Footer
          </label>
          <div className="flex items-center gap-2">
            <span>Order:</span>
            <input
              type="number"
              min={0}
              max={1000}
              value={form.sortOrder}
              onChange={(e) =>
                setForm((f) => ({ ...f, sortOrder: Number(e.target.value) || 0 }))
              }
              className="w-16 px-2 py-1 bg-[#FAF7F2] border border-[#D6CFC2] tabular-nums"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving Page...' : 'Save Page'}
          </button>
        </div>
      </form>

      <MediaPickerModal
        open={pickerOpen}
        items={mediaItems}
        defaultFolder="pages"
        onClose={() => setPickerOpen(false)}
        onSelect={(url) => setForm((f) => ({ ...f, heroImageUrl: url }))}
      />
    </div>
  );
}
