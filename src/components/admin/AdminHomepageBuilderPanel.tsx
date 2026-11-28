import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FolderOpen,
  GripVertical,
  History,
  Image as ImageIcon,
  Layout,
  Monitor,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_HOMEPAGE_DESIGN,
  DEFAULT_HOMEPAGE_SECTIONS,
} from '../../data/seedCatalog';
import {
  bannerService,
  homepageBuilderService,
  mediaLibraryService,
} from '../../services/cmsService';
import type {
  Category,
  HomepageBanner,
  HomepageConfigDocument,
  HomepageDesignConfig,
  HomepageProductMode,
  HomepageSectionBlock,
  HomepageSectionType,
  HomepageVersionSnapshot,
  MediaLibraryItem,
  Product,
  PublicSettings,
} from '../../types/store';
import { HomepageRenderer } from '../HomepageRenderer';
import { SafeImage } from '../SafeImage';
import { MediaPickerModal } from './AdminMediaLibraryPanel';

export type BuilderSubTab = 'sections' | 'banners' | 'design' | 'preview' | 'history';

const SECTION_TEMPLATES: {
  type: HomepageSectionType;
  label: string;
  defaultTitle: string;
  defaultSubtitle: string;
  defaultBody: string;
  defaultCtaText: string;
  defaultCtaLink: string;
}[] = [
  {
    type: 'product_showcase',
    label: 'Featured / Curated Product Grid',
    defaultTitle: 'Curated Creations',
    defaultSubtitle: 'Featured Selection',
    defaultBody: 'Handpicked bestsellers and limited editions.',
    defaultCtaText: 'View All Products',
    defaultCtaLink: '/products',
  },
  {
    type: 'featured_categories',
    label: 'Featured Categories Showcase',
    defaultTitle: 'Shop by Category',
    defaultSubtitle: 'The Houses',
    defaultBody: 'Explore Perfumes, Jewellery, Makeup & Cosmetics and new arrivals.',
    defaultCtaText: 'Browse All',
    defaultCtaLink: '/products',
  },
  {
    type: 'image_text',
    label: 'Image + Text Feature Block',
    defaultTitle: 'Crafted With Intention',
    defaultSubtitle: 'Atelier Story',
    defaultBody:
      'Share an editorial highlight with photography, concise storytelling, and a call-to-action link.',
    defaultCtaText: 'Explore Edit',
    defaultCtaLink: '/products',
  },
  {
    type: 'promo_announcement',
    label: 'Promotional Announcement Bar',
    defaultTitle: 'Festive Season Offers Now Live',
    defaultSubtitle: 'Limited Time',
    defaultBody: 'Save on curated gift sets and bridal edits across Pakistan.',
    defaultCtaText: 'Shop Offers',
    defaultCtaLink: '/products',
  },
  {
    type: 'special_offer',
    label: 'Special Offer / Flash Deal',
    defaultTitle: 'Exclusive Seasonal Savings',
    defaultSubtitle: 'Special Offer',
    defaultBody: 'Order directly on WhatsApp with transparent PKR pricing.',
    defaultCtaText: 'Shop Special Offers',
    defaultCtaLink: '/products',
  },
  {
    type: 'brand_intro',
    label: 'Brand Introduction Block',
    defaultTitle: 'Welcome to Poonch Collections',
    defaultSubtitle: 'Beauty · Style · Fragrance',
    defaultBody:
      'Refined cosmetics, handcrafted Pakistani & contemporary jewellery, and long-wear oriental fragrances delivered nationwide.',
    defaultCtaText: 'Read Our Story',
    defaultCtaLink: '/about',
  },
  {
    type: 'testimonials',
    label: 'Testimonials / Customer Reviews',
    defaultTitle: 'Loved Across Pakistan',
    defaultSubtitle: 'Verified Customer Feedback',
    defaultBody: 'Authentic ratings from customers who ordered via WhatsApp.',
    defaultCtaText: 'Read All Reviews',
    defaultCtaLink: '/reviews',
  },
  {
    type: 'social_showcase',
    label: 'Instagram & Social Showcase',
    defaultTitle: 'Follow Our Atelier',
    defaultSubtitle: 'Instagram · Facebook · TikTok',
    defaultBody: 'Discover daily fragrance pairings, shade swatches, and bridal styling.',
    defaultCtaText: 'Connect With Us',
    defaultCtaLink: '/contact',
  },
  {
    type: 'custom_content',
    label: 'Custom Content Section',
    defaultTitle: 'Custom Highlight',
    defaultSubtitle: 'Store Announcement',
    defaultBody: 'Write any custom store message, collection spotlight, or ordering guide.',
    defaultCtaText: 'Browse Catalog',
    defaultCtaLink: '/products',
  },
  {
    type: 'banner_slider',
    label: 'Hero Banner Slider',
    defaultTitle: 'Hero Slider',
    defaultSubtitle: 'POONCH COLLECTIONS · Pakistan',
    defaultBody: '',
    defaultCtaText: 'Explore Collection',
    defaultCtaLink: '/products',
  },
  {
    type: 'brand_promises',
    label: '3-Column Value Promises',
    defaultTitle: 'Atelier Promises',
    defaultSubtitle: '',
    defaultBody: '',
    defaultCtaText: '',
    defaultCtaLink: '',
  },
  {
    type: 'custom_request',
    label: 'Custom Product Request Banner',
    defaultTitle: 'REQUEST ANY PRODUCT',
    defaultSubtitle: 'Bespoke Sourcing Service',
    defaultBody: "Can't find your desired product? Send us a picture and our team will find it.",
    defaultCtaText: 'Send Picture & Request',
    defaultCtaLink: '/request-product',
  },
  {
    type: 'whatsapp_support',
    label: 'Track Order & WhatsApp Concierge',
    defaultTitle: 'Personal Shopping Assistance on WhatsApp',
    defaultSubtitle: 'WhatsApp Order Support',
    defaultBody:
      'Need shade matching, bridal jewellery pairing advice, or fragrance recommendations? Speak directly with our team.',
    defaultCtaText: 'Chat on WhatsApp',
    defaultCtaLink: '/contact',
  },
];

export function AdminHomepageBuilderPanel({
  draftConfig,
  publishedConfig,
  history,
  banners,
  categories,
  products,
  settings,
  mediaItems,
  initialSubTab = 'sections',
}: {
  draftConfig: HomepageConfigDocument | null;
  publishedConfig: HomepageConfigDocument | null;
  history: HomepageVersionSnapshot[];
  banners: HomepageBanner[];
  categories: Category[];
  products: Product[];
  settings: PublicSettings;
  mediaItems: MediaLibraryItem[];
  initialSubTab?: BuilderSubTab;
}) {
  const [subTab, setSubTab] = useState<BuilderSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const initialSource = draftConfig || publishedConfig;

  const [sections, setSections] = useState<HomepageSectionBlock[]>(
    () => initialSource?.sections || DEFAULT_HOMEPAGE_SECTIONS
  );
  const [design, setDesign] = useState<HomepageDesignConfig>(
    () => initialSource?.design || DEFAULT_HOMEPAGE_DESIGN
  );
  const [versionNote, setVersionNote] = useState('Homepage Layout Update');
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    () => (initialSource?.sections?.[0]?.id || DEFAULT_HOMEPAGE_SECTIONS[0].id)
  );
  const [hasUnsavedLocalChanges, setHasUnsavedLocalChanges] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [newSectionType, setNewSectionType] = useState<HomepageSectionType>('image_text');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [sectionPickerOpen, setSectionPickerOpen] = useState(false);
  const [uploadingSectionImg, setUploadingSectionImg] = useState(false);

  // Sync initial Firestore draft/published load only before owner starts local edits
  useEffect(() => {
    if (hasUnsavedLocalChanges || !initialSource) return;
    setSections(initialSource.sections);
    setDesign(initialSource.design);
    if (initialSource.sections.length > 0) {
      setSelectedSectionId((prev) =>
        initialSource.sections.some((s) => s.id === prev)
          ? prev
          : initialSource.sections[0].id
      );
    }
  }, [draftConfig?.updatedAt, publishedConfig?.updatedAt]);

  // --- Banner Builder State ---
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bannerForm, setBannerForm] = useState({
    heading: '',
    description: '',
    buttonText: 'Explore Collection',
    buttonDestination: '/products',
    desktopImageUrl: '',
    mobileImageUrl: '',
    backgroundColor: '#0E0E0E',
    isActive: true,
    sortOrder: 1,
    startDate: '',
    endDate: '',
  });
  const [savingBanner, setSavingBanner] = useState(false);
  const [bannerUploading, setBannerUploading] = useState<'desktop' | 'mobile' | null>(null);
  const [bannerPickerTarget, setBannerPickerTarget] = useState<'desktop' | 'mobile' | null>(null);

  const selectedSection = sections.find((s) => s.id === selectedSectionId) || sections[0] || null;

  const updateSections = (next: HomepageSectionBlock[]) => {
    setSections(next.map((s, idx) => ({ ...s, order: idx + 1 })));
    setHasUnsavedLocalChanges(true);
  };

  const updateSelectedSection = (patch: Partial<HomepageSectionBlock>) => {
    if (!selectedSection) return;
    updateSections(
      sections.map((s) => (s.id === selectedSection.id ? { ...s, ...patch } : s))
    );
  };

  const handleAddSection = () => {
    const tpl =
      SECTION_TEMPLATES.find((t) => t.type === newSectionType) || SECTION_TEMPLATES[0];
    const id = `sec-${tpl.type}-${Date.now().toString(36)}`;
    const nextSec: HomepageSectionBlock = {
      id,
      type: tpl.type,
      title: tpl.defaultTitle,
      subtitle: tpl.defaultSubtitle,
      body: tpl.defaultBody,
      imageUrl: '',
      ctaText: tpl.defaultCtaText,
      ctaLink: tpl.defaultCtaLink,
      badgeText: '',
      visible: true,
      order: sections.length + 1,
      layout: tpl.type === 'image_text' ? 'split' : 'grid',
      productMode: 'featured',
      selectedProductIds: [],
      selectedCategoryIds: [],
      maxItems: 6,
      showAddToCart: true,
    };
    updateSections([...sections, nextSec]);
    setSelectedSectionId(id);
    setStatusMsg({ type: 'ok', text: `Added "${tpl.label}" to draft layout.` });
  };

  const handleDuplicateSection = (sec: HomepageSectionBlock) => {
    const id = `sec-${sec.type}-${Date.now().toString(36)}`;
    const copy: HomepageSectionBlock = {
      ...sec,
      id,
      title: `${sec.title} (Copy)`,
    };
    const idx = sections.findIndex((s) => s.id === sec.id);
    const next = [...sections];
    next.splice(idx + 1, 0, copy);
    updateSections(next);
    setSelectedSectionId(id);
  };

  const handleRemoveSection = (id: string) => {
    if (sections.length <= 1) {
      setStatusMsg({ type: 'err', text: 'At least one section must remain on the homepage.' });
      return;
    }
    const next = sections.filter((s) => s.id !== id);
    updateSections(next);
    if (selectedSectionId === id && next[0]) {
      setSelectedSectionId(next[0].id);
    }
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    updateSections(next);
  };

  const handleDropOnSection = (dropIdx: number) => {
    if (dragIndex === null || dragIndex === dropIdx) {
      setDragIndex(null);
      return;
    }
    const next = [...sections];
    const [dragged] = next.splice(dragIndex, 1);
    next.splice(dropIdx, 0, dragged);
    updateSections(next);
    setDragIndex(null);
  };

  const handleSectionImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedSection) return;
    setUploadingSectionImg(true);
    setStatusMsg(null);
    try {
      const res = await mediaLibraryService.uploadAndRecord(
        file,
        'sections',
        selectedSection.title || selectedSection.type,
        'homepageSection',
        selectedSection.id
      );
      updateSelectedSection({ imageUrl: res.imageUrl });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Section image upload failed.',
      });
    } finally {
      setUploadingSectionImg(false);
    }
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    setStatusMsg(null);
    try {
      await homepageBuilderService.saveDraft(sections, design, versionNote);
      setHasUnsavedLocalChanges(false);
      setStatusMsg({
        type: 'ok',
        text: 'Saved to Draft! Live customers will NOT see draft changes until you click Publish Changes.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save draft.',
      });
    } finally {
      setSavingDraft(false);
    }
  };

  const handleConfirmPublish = async () => {
    setPublishing(true);
    setStatusMsg(null);
    try {
      await homepageBuilderService.publish(sections, design, versionNote);
      setHasUnsavedLocalChanges(false);
      setConfirmPublishOpen(false);
      setStatusMsg({
        type: 'ok',
        text: 'Published live to customers and archived a snapshot in Version History.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to publish homepage.',
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleRestoreVersion = async (snap: HomepageVersionSnapshot) => {
    setSections(snap.sections);
    setDesign(snap.design);
    setVersionNote(`Restored: ${snap.versionNote}`);
    setHasUnsavedLocalChanges(true);
    setSubTab('preview');
    setStatusMsg({
      type: 'ok',
      text: `Loaded "${snap.versionNote}" into Preview/Draft. Review and click Publish Changes when ready.`,
    });
  };

  // --- Banner Builder Handlers ---
  const resetBannerForm = () => {
    setEditingBannerId(null);
    setBannerForm({
      heading: '',
      description: '',
      buttonText: 'Explore Collection',
      buttonDestination: '/products',
      desktopImageUrl: '',
      mobileImageUrl: '',
      backgroundColor: '#0E0E0E',
      isActive: true,
      sortOrder: banners.length + 1,
      startDate: '',
      endDate: '',
    });
  };

  const handleEditBanner = (b: HomepageBanner) => {
    setEditingBannerId(b.id);
    setBannerForm({
      heading: b.heading,
      description: b.description,
      buttonText: b.buttonText,
      buttonDestination: b.buttonDestination,
      desktopImageUrl: b.desktopImageUrl,
      mobileImageUrl: b.mobileImageUrl,
      backgroundColor: b.backgroundColor || '#0E0E0E',
      isActive: b.isActive,
      sortOrder: b.sortOrder,
      startDate: b.startDate || '',
      endDate: b.endDate || '',
    });
  };

  const handleBannerImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'desktop' | 'mobile'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBannerUploading(target);
    setStatusMsg(null);
    try {
      const res = await mediaLibraryService.uploadAndRecord(
        file,
        'banners',
        `${target}-${bannerForm.heading || 'banner'}`,
        'banner',
        editingBannerId || 'new'
      );
      setBannerForm((f) => ({
        ...f,
        desktopImageUrl: target === 'desktop' ? res.imageUrl : f.desktopImageUrl || res.imageUrl,
        mobileImageUrl: target === 'mobile' ? res.imageUrl : f.mobileImageUrl || res.imageUrl,
      }));
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Banner upload failed.',
      });
    } finally {
      setBannerUploading(null);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!bannerForm.heading.trim() || !bannerForm.desktopImageUrl.trim()) {
      setStatusMsg({
        type: 'err',
        text: 'Banner heading and desktop image are required.',
      });
      return;
    }
    setSavingBanner(true);
    try {
      if (editingBannerId) {
        await bannerService.update(editingBannerId, bannerForm);
        setStatusMsg({ type: 'ok', text: `Updated banner "${bannerForm.heading}".` });
      } else {
        await bannerService.create(bannerForm);
        setStatusMsg({ type: 'ok', text: `Created banner "${bannerForm.heading}".` });
      }
      resetBannerForm();
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not save banner.',
      });
    } finally {
      setSavingBanner(false);
    }
  };

  const previewConfigDocument: HomepageConfigDocument = {
    id: 'draft',
    sections,
    design,
    versionNote,
    updatedByEmail: '',
  };

  return (
    <div className="space-y-6">
      {/* Builder Top Command Bar */}
      <div className="bg-white border border-[#E6DEC8] p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              Visual Homepage Builder
            </h2>
            {hasUnsavedLocalChanges && (
              <span className="px-2.5 py-0.5 bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-semibold">
                Unsaved Draft Changes
              </span>
            )}
          </div>
          <p className="text-xs text-[#57534E] mt-1">
            Reorder sections with drag-and-drop, manage promotional banners, customize colors &amp; typography, preview across devices, and publish safely.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={versionNote}
            onChange={(e) => setVersionNote(e.target.value)}
            placeholder="Release note (e.g. Eid Campaign)"
            aria-label="Homepage version note"
            className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs w-48 focus:outline-none focus:border-[#0E0E0E]"
          />
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={savingDraft}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#0E0E0E] bg-white text-[#0E0E0E] text-xs font-semibold hover:bg-[#FAF7F2] cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {savingDraft ? 'Saving Draft...' : 'Save Draft'}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('preview')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#D6CFC2] bg-[#FAF7F2] text-[#0E0E0E] text-xs font-semibold hover:border-[#0E0E0E] cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview
          </button>
          <button
            type="button"
            onClick={() => setConfirmPublishOpen(true)}
            disabled={publishing}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            Publish Changes
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white border border-[#E6DEC8] p-1.5">
        {(
          [
            { id: 'sections', label: 'Sections Manager', icon: Layout },
            { id: 'banners', label: `Banners (${banners.length})`, icon: ImageIcon },
            { id: 'design', label: 'Design & Appearance', icon: Palette },
            { id: 'preview', label: 'Live Device Preview', icon: Eye },
            { id: 'history', label: `Version History (${history.length})`, icon: History },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                subTab === tab.id
                  ? 'bg-[#0E0E0E] text-white'
                  : 'text-[#57534E] hover:text-[#0E0E0E] hover:bg-[#FAF7F2]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div
          className={`p-3.5 border text-xs flex items-center gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* SUB-TAB 1: SECTIONS MANAGER (DRAG & DROP) */}
      {subTab === 'sections' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Drag-and-Drop Stack */}
          <div className="lg:col-span-5 bg-white border border-[#E6DEC8] p-5 space-y-4">
            <div className="space-y-2 pb-4 border-b border-[#F3EDE2]">
              <label className="block text-xs font-semibold text-[#0E0E0E]">
                Add New Homepage Section
              </label>
              <div className="flex gap-2">
                <select
                  value={newSectionType}
                  onChange={(e) => setNewSectionType(e.target.value as HomepageSectionType)}
                  className="flex-1 px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
                >
                  {SECTION_TEMPLATES.map((t) => (
                    <option key={t.type} value={t.type}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddSection}
                  className="inline-flex items-center gap-1 px-3.5 py-2 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] text-[#78716C]">
                Drag cards to reorder sections or use the arrow buttons.
              </p>
              {sections.map((sec, idx) => {
                const isSelected = selectedSection?.id === sec.id;
                const tpl = SECTION_TEMPLATES.find((t) => t.type === sec.type);
                return (
                  <div
                    key={sec.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropOnSection(idx)}
                    onClick={() => setSelectedSectionId(sec.id)}
                    className={`p-3 border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                        : 'bg-[#FAF7F2] text-[#0E0E0E] border-[#E6DEC8] hover:border-[#0E0E0E]'
                    } ${!sec.visible ? 'opacity-65' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GripVertical
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-[#C5A059]' : 'text-[#78716C]'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">
                          {idx + 1}. {sec.title || tpl?.label || sec.type}
                        </p>
                        <p
                          className={`text-[10px] truncate ${
                            isSelected ? 'text-[#D6D3D1]' : 'text-[#78716C]'
                          }`}
                        >
                          {tpl?.label || sec.type} {sec.visible ? '· Visible' : '· Hidden'}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move section up"
                        className="p-1 hover:text-[#C5A059] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === sections.length - 1}
                        aria-label="Move section down"
                        className="p-1 hover:text-[#C5A059] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSections(
                            sections.map((item) =>
                              item.id === sec.id ? { ...item, visible: !item.visible } : item
                            )
                          )
                        }
                        aria-label="Toggle section visibility"
                        className="p-1 hover:text-[#C5A059] cursor-pointer"
                      >
                        {sec.visible ? (
                          <Eye className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateSection(sec)}
                        aria-label="Duplicate section"
                        className="p-1 hover:text-[#C5A059] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveSection(sec.id)}
                        aria-label="Remove section"
                        className="p-1 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Section Inspector */}
          <div className="lg:col-span-7 bg-white border border-[#E6DEC8] p-6 space-y-5">
            {selectedSection ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#F3EDE2]">
                  <div>
                    <h3 className="font-serif text-xl font-semibold text-[#0E0E0E]">
                      Section Settings:{' '}
                      {SECTION_TEMPLATES.find((t) => t.type === selectedSection.type)?.label ||
                        selectedSection.type}
                    </h3>
                    <p className="text-xs text-[#78716C]">ID: {selectedSection.id}</p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedSection.visible}
                      onChange={(e) =>
                        updateSelectedSection({ visible: e.target.checked })
                      }
                    />
                    Visible on Homepage
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                      Heading / Title
                    </label>
                    <input
                      type="text"
                      value={selectedSection.title}
                      onChange={(e) => updateSelectedSection({ title: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                      Eyebrow / Subtitle
                    </label>
                    <input
                      type="text"
                      value={selectedSection.subtitle}
                      onChange={(e) => updateSelectedSection({ subtitle: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                    Description / Body Text
                  </label>
                  <textarea
                    rows={3}
                    value={selectedSection.body}
                    onChange={(e) => updateSelectedSection({ body: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                      Badge Label (Optional)
                    </label>
                    <input
                      type="text"
                      value={selectedSection.badgeText}
                      onChange={(e) => updateSelectedSection({ badgeText: e.target.value })}
                      placeholder="e.g. Limited Edit"
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                      Button CTA Text
                    </label>
                    <input
                      type="text"
                      value={selectedSection.ctaText}
                      onChange={(e) => updateSelectedSection({ ctaText: e.target.value })}
                      placeholder="Explore Collection"
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                      Button Link / Route
                    </label>
                    <input
                      type="text"
                      value={selectedSection.ctaLink}
                      onChange={(e) => updateSelectedSection({ ctaLink: e.target.value })}
                      placeholder="/products or https://..."
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
                    />
                  </div>
                </div>

                {/* Section Layout + Image */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#F3EDE2]">
                  <div>
                    <label className="block text-xs font-medium text-[#0E0E0E] mb-1">
                      Layout Style
                    </label>
                    <select
                      value={selectedSection.layout}
                      onChange={(e) =>
                        updateSelectedSection({
                          layout: e.target.value as HomepageSectionBlock['layout'],
                        })
                      }
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
                    >
                      <option value="grid">Grid</option>
                      <option value="carousel">Horizontal Carousel</option>
                      <option value="split">Split Image + Text</option>
                      <option value="centered">Centered Editorial</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-medium text-[#0E0E0E]">
                        Section Image (Optional)
                      </label>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A6823D] hover:underline cursor-pointer">
                          <Upload className="w-3 h-3" />
                          {uploadingSectionImg ? 'Uploading...' : 'Upload'}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleSectionImageUpload}
                            disabled={uploadingSectionImg}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setSectionPickerOpen(true)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0E0E0E] hover:underline cursor-pointer"
                        >
                          <FolderOpen className="w-3 h-3" />
                          Library
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={selectedSection.imageUrl}
                      onChange={(e) => updateSelectedSection({ imageUrl: e.target.value })}
                      placeholder="https://..."
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
                    />
                  </div>
                </div>

                {/* Product Showcase Controls */}
                {selectedSection.type === 'product_showcase' && (
                  <div className="p-4 bg-[#FAF7F2] border border-[#E6DEC8] space-y-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0E0E0E]">
                      Product Display Source &amp; Controls
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium mb-1">Source Mode</label>
                        <select
                          value={selectedSection.productMode}
                          onChange={(e) =>
                            updateSelectedSection({
                              productMode: e.target.value as HomepageProductMode,
                            })
                          }
                          className="w-full px-2.5 py-2 bg-white border border-[#D6CFC2] text-xs"
                        >
                          <option value="featured">Interactive Tabs + Featured</option>
                          <option value="arrivals">New Arrivals Only</option>
                          <option value="bestsellers">Best Sellers Only</option>
                          <option value="offers">Special Offers / Sale Only</option>
                          <option value="category">Specific Categories</option>
                          <option value="manual">Hand-Picked Products</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium mb-1">Max Products</label>
                        <input
                          type="number"
                          min={1}
                          max={24}
                          value={selectedSection.maxItems}
                          onChange={(e) =>
                            updateSelectedSection({
                              maxItems: Math.max(1, Math.min(24, Number(e.target.value) || 6)),
                            })
                          }
                          className="w-full px-2.5 py-2 bg-white border border-[#D6CFC2] text-xs tabular-nums"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs font-medium pt-5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedSection.showAddToCart}
                          onChange={(e) =>
                            updateSelectedSection({ showAddToCart: e.target.checked })
                          }
                        />
                        Show Add to Cart Button
                      </label>
                    </div>

                    {selectedSection.productMode === 'manual' && (
                      <div>
                        <p className="text-[11px] font-medium text-[#57534E] mb-2">
                          Select Products to Highlight ({selectedSection.selectedProductIds.length} chosen):
                        </p>
                        <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-white p-2.5 border border-[#E6DEC8]">
                          {products.map((p) => {
                            const checked = selectedSection.selectedProductIds.includes(p.id);
                            return (
                              <label
                                key={p.id}
                                className="flex items-center gap-2 text-xs cursor-pointer py-1 px-1.5 hover:bg-[#FAF7F2]"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    const nextIds = checked
                                      ? selectedSection.selectedProductIds.filter((id) => id !== p.id)
                                      : [...selectedSection.selectedProductIds, p.id];
                                    updateSelectedSection({ selectedProductIds: nextIds });
                                  }}
                                />
                                <span className="truncate">{p.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {selectedSection.productMode === 'category' && (
                      <div>
                        <p className="text-[11px] font-medium text-[#57534E] mb-2">
                          Choose Categories for This Section:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {categories.map((cat) => {
                            const checked = selectedSection.selectedCategoryIds.includes(cat.id);
                            return (
                              <label
                                key={cat.id}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs cursor-pointer ${
                                  checked
                                    ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                                    : 'bg-white text-[#0E0E0E] border-[#D6CFC2]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    const nextIds = checked
                                      ? selectedSection.selectedCategoryIds.filter(
                                          (id) => id !== cat.id
                                        )
                                      : [...selectedSection.selectedCategoryIds, cat.id];
                                    updateSelectedSection({ selectedCategoryIds: nextIds });
                                  }}
                                  className="hidden"
                                />
                                {cat.name}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {selectedSection.type === 'featured_categories' && (
                  <div className="p-4 bg-[#FAF7F2] border border-[#E6DEC8] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#0E0E0E]">
                        Featured Categories Selection (leave empty to show all featured categories)
                      </p>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={selectedSection.maxItems}
                        onChange={(e) =>
                          updateSelectedSection({
                            maxItems: Math.max(1, Math.min(24, Number(e.target.value) || 6)),
                          })
                        }
                        aria-label="Maximum categories to show"
                        className="w-20 px-2.5 py-1.5 bg-white border border-[#D6CFC2] text-xs tabular-nums"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((cat) => {
                        const checked = selectedSection.selectedCategoryIds.includes(cat.id);
                        return (
                          <label
                            key={cat.id}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-xs cursor-pointer ${
                              checked
                                ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                                : 'bg-white text-[#0E0E0E] border-[#D6CFC2]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const nextIds = checked
                                  ? selectedSection.selectedCategoryIds.filter((id) => id !== cat.id)
                                  : [...selectedSection.selectedCategoryIds, cat.id];
                                updateSelectedSection({ selectedCategoryIds: nextIds });
                              }}
                              className="hidden"
                            />
                            {cat.name}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-[#57534E]">Select a section on the left to edit it.</p>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PROMOTIONAL BANNER BUILDER */}
      {subTab === 'banners' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="bg-white border border-[#E6DEC8] p-4 flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-[#0E0E0E]">
                Configured Banners ({banners.length})
              </h3>
              <button
                type="button"
                onClick={resetBannerForm}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0E0E0E] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New Banner
              </button>
            </div>

            {banners.length === 0 ? (
              <div className="bg-white border border-[#E6DEC8] p-8 text-center text-xs text-[#57534E]">
                No custom banners saved yet — add your first hero or seasonal promotional banner on the right.
              </div>
            ) : (
              banners.map((b) => (
                <div
                  key={b.id}
                  className="bg-white border border-[#E6DEC8] p-4 space-y-3"
                >
                  <div className="flex gap-3">
                    <div className="w-24 h-16 bg-[#F3EDE2] shrink-0 overflow-hidden">
                      <SafeImage
                        src={b.desktopImageUrl}
                        alt={b.heading}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold ${
                            b.isActive
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-stone-200 text-stone-700'
                          }`}
                        >
                          {b.isActive ? 'Active' : 'Inactive'}
                        </span>
                        <span className="text-[10px] text-[#78716C] tabular-nums">
                          Order #{b.sortOrder}
                        </span>
                      </div>
                      <h4 className="font-serif text-base font-semibold text-[#0E0E0E] truncate mt-1">
                        {b.heading}
                      </h4>
                      <p className="text-xs text-[#57534E] truncate">{b.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F3EDE2]">
                    <button
                      type="button"
                      onClick={() => handleEditBanner(b)}
                      className="px-3 py-1.5 border border-[#D6CFC2] text-xs font-semibold hover:border-[#0E0E0E] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => bannerService.remove(b.id, b.heading)}
                      className="px-3 py-1.5 border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSaveBanner}
            className="lg:col-span-7 bg-white border border-[#E6DEC8] p-6 space-y-4"
          >
            <h3 className="font-serif text-xl font-semibold text-[#0E0E0E] pb-3 border-b border-[#F3EDE2]">
              {editingBannerId ? 'Edit Promotional Banner' : 'Create New Promotional Banner'}
            </h3>

            <div>
              <label className="block text-xs font-medium mb-1">Heading Text *</label>
              <input
                type="text"
                required
                value={bannerForm.heading}
                onChange={(e) => setBannerForm((f) => ({ ...f, heading: e.target.value }))}
                placeholder="e.g. Eid Signature Fragrances & Bridal Jewels"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Description</label>
              <textarea
                rows={2}
                value={bannerForm.description}
                onChange={(e) => setBannerForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Button Text</label>
                <input
                  type="text"
                  value={bannerForm.buttonText}
                  onChange={(e) => setBannerForm((f) => ({ ...f, buttonText: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Button Destination</label>
                <input
                  type="text"
                  value={bannerForm.buttonDestination}
                  onChange={(e) =>
                    setBannerForm((f) => ({ ...f, buttonDestination: e.target.value }))
                  }
                  placeholder="/products or /perfumes"
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                />
              </div>
            </div>

            {/* Desktop + Mobile Images */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#F3EDE2]">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium">Desktop Image *</label>
                  <div className="flex gap-2">
                    <label className="text-[11px] font-semibold text-[#A6823D] cursor-pointer hover:underline">
                      {bannerUploading === 'desktop' ? 'Uploading...' : 'Upload'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleBannerImageUpload(e, 'desktop')}
                        disabled={bannerUploading !== null}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setBannerPickerTarget('desktop')}
                      className="text-[11px] font-semibold hover:underline cursor-pointer"
                    >
                      Library
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  required
                  value={bannerForm.desktopImageUrl}
                  onChange={(e) =>
                    setBannerForm((f) => ({ ...f, desktopImageUrl: e.target.value }))
                  }
                  placeholder="https://..."
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium">Mobile Image (Optional)</label>
                  <div className="flex gap-2">
                    <label className="text-[11px] font-semibold text-[#A6823D] cursor-pointer hover:underline">
                      {bannerUploading === 'mobile' ? 'Uploading...' : 'Upload'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleBannerImageUpload(e, 'mobile')}
                        disabled={bannerUploading !== null}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setBannerPickerTarget('mobile')}
                      className="text-[11px] font-semibold hover:underline cursor-pointer"
                    >
                      Library
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={bannerForm.mobileImageUrl}
                  onChange={(e) =>
                    setBannerForm((f) => ({ ...f, mobileImageUrl: e.target.value }))
                  }
                  placeholder="Defaults to desktop image"
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-medium mb-1">Background Color</label>
                <input
                  type="color"
                  value={bannerForm.backgroundColor}
                  onChange={(e) =>
                    setBannerForm((f) => ({ ...f, backgroundColor: e.target.value }))
                  }
                  className="w-full h-9 border border-[#D6CFC2] cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Display Order</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={bannerForm.sortOrder}
                  onChange={(e) =>
                    setBannerForm((f) => ({ ...f, sortOrder: Number(e.target.value) || 1 }))
                  }
                  className="w-full px-2.5 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Start Date</label>
                <input
                  type="date"
                  value={bannerForm.startDate}
                  onChange={(e) => setBannerForm((f) => ({ ...f, startDate: e.target.value }))}
                  className="w-full px-2 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">End Date</label>
                <input
                  type="date"
                  value={bannerForm.endDate}
                  onChange={(e) => setBannerForm((f) => ({ ...f, endDate: e.target.value }))}
                  className="w-full px-2 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#F3EDE2]">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={bannerForm.isActive}
                  onChange={(e) => setBannerForm((f) => ({ ...f, isActive: e.target.checked }))}
                />
                Banner Active
              </label>

              <div className="flex gap-2">
                {editingBannerId && (
                  <button
                    type="button"
                    onClick={resetBannerForm}
                    className="px-4 py-2 border border-[#D6CFC2] text-xs font-medium cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingBanner}
                  className="px-5 py-2.5 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingBanner ? 'Saving...' : editingBannerId ? 'Update Banner' : 'Add Banner'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* SUB-TAB 3: DESIGN & APPEARANCE */}
      {subTab === 'design' && (
        <div className="bg-white border border-[#E6DEC8] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#F3EDE2]">
            <div>
              <h3 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
                Storefront Design &amp; Theme Customizer
              </h3>
              <p className="text-xs text-[#57534E]">
                Customize colors, headings, buttons, spacing, card styles, header &amp; footer appearance.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDesign(DEFAULT_HOMEPAGE_DESIGN);
                setHasUnsavedLocalChanges(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D6CFC2] text-xs font-medium hover:border-[#0E0E0E] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default Palette
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {(
              [
                { key: 'primaryColor', label: 'Primary Accent' },
                { key: 'secondaryColor', label: 'Secondary / Dark' },
                { key: 'backgroundColor', label: 'Page Background' },
                { key: 'surfaceColor', label: 'Card Surface' },
                { key: 'textColor', label: 'Main Text' },
              ] as const
            ).map((c) => (
              <div key={c.key} className="p-3 bg-[#FAF7F2] border border-[#E6DEC8]">
                <label className="block text-xs font-medium text-[#0E0E0E] mb-2">
                  {c.label}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={design[c.key]}
                    onChange={(e) => {
                      setDesign((d) => ({ ...d, [c.key]: e.target.value }));
                      setHasUnsavedLocalChanges(true);
                    }}
                    className="w-10 h-9 border border-[#D6CFC2] cursor-pointer"
                  />
                  <span className="text-xs font-mono text-[#57534E]">{design[c.key]}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Heading Font Style</label>
              <select
                value={design.headingStyle}
                onChange={(e) => {
                  setDesign((d) => ({
                    ...d,
                    headingStyle: e.target.value as HomepageDesignConfig['headingStyle'],
                  }));
                  setHasUnsavedLocalChanges(true);
                }}
                className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
              >
                <option value="serif">Luxury Editorial Serif</option>
                <option value="sans">Modern Minimal Sans</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Button Style</label>
              <select
                value={design.buttonStyle}
                onChange={(e) => {
                  setDesign((d) => ({
                    ...d,
                    buttonStyle: e.target.value as HomepageDesignConfig['buttonStyle'],
                  }));
                  setHasUnsavedLocalChanges(true);
                }}
                className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
              >
                <option value="sharp">Sharp Atelier Corners</option>
                <option value="rounded">Soft Rounded Corners</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Section Spacing</label>
              <select
                value={design.sectionSpacing}
                onChange={(e) => {
                  setDesign((d) => ({
                    ...d,
                    sectionSpacing: e.target.value as HomepageDesignConfig['sectionSpacing'],
                  }));
                  setHasUnsavedLocalChanges(true);
                }}
                className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
              >
                <option value="compact">Compact</option>
                <option value="comfortable">Comfortable (Default)</option>
                <option value="spacious">Spacious</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Product Card Style</label>
              <select
                value={design.cardLayout}
                onChange={(e) => {
                  setDesign((d) => ({
                    ...d,
                    cardLayout: e.target.value as HomepageDesignConfig['cardLayout'],
                  }));
                  setHasUnsavedLocalChanges(true);
                }}
                className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
              >
                <option value="editorial">Editorial Border</option>
                <option value="minimal">Minimal Seamless</option>
                <option value="bordered">Bold Framed</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Product Image Aspect Ratio</label>
              <select
                value={design.imageAspectRatio}
                onChange={(e) => {
                  setDesign((d) => ({
                    ...d,
                    imageAspectRatio: e.target.value as HomepageDesignConfig['imageAspectRatio'],
                  }));
                  setHasUnsavedLocalChanges(true);
                }}
                className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
              >
                <option value="4/3">4:3 Landscape (Default)</option>
                <option value="1/1">1:1 Square</option>
                <option value="3/4">3:4 Portrait</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Header Appearance</label>
              <select
                value={design.headerStyle}
                onChange={(e) => {
                  setDesign((d) => ({
                    ...d,
                    headerStyle: e.target.value as HomepageDesignConfig['headerStyle'],
                  }));
                  setHasUnsavedLocalChanges(true);
                }}
                className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
              >
                <option value="light">Warm Ivory (Light)</option>
                <option value="dark">Obsidian Atelier (Dark)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Footer Appearance</label>
              <select
                value={design.footerStyle}
                onChange={(e) => {
                  setDesign((d) => ({
                    ...d,
                    footerStyle: e.target.value as HomepageDesignConfig['footerStyle'],
                  }));
                  setHasUnsavedLocalChanges(true);
                }}
                className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
              >
                <option value="dark">Obsidian Dark (Default)</option>
                <option value="cream">Champagne Cream</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: LIVE DEVICE PREVIEW */}
      {subTab === 'preview' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E6DEC8] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#57534E]">
              Previewing your current Draft configuration across screen sizes before publishing live.
            </div>
            <div className="inline-flex border border-[#D6CFC2] bg-[#FAF7F2] p-1 gap-1">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  previewDevice === 'desktop' ? 'bg-[#0E0E0E] text-white' : 'text-[#57534E]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('tablet')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  previewDevice === 'tablet' ? 'bg-[#0E0E0E] text-white' : 'text-[#57534E]'
                }`}
              >
                <Tablet className="w-3.5 h-3.5" />
                Tablet
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  previewDevice === 'mobile' ? 'bg-[#0E0E0E] text-white' : 'text-[#57534E]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Mobile
              </button>
            </div>
          </div>

          <div className="bg-[#E6DEC8]/40 border border-[#E6DEC8] p-4 overflow-x-auto flex justify-center">
            <div
              className={`border-2 border-[#0E0E0E] bg-white shadow-2xl overflow-hidden transition-all ${
                previewDevice === 'mobile'
                  ? 'w-[390px]'
                  : previewDevice === 'tablet'
                    ? 'w-[768px]'
                    : 'w-full'
              }`}
            >
              <HomepageRenderer
                config={previewConfigDocument}
                banners={banners}
                categories={categories}
                products={products}
                settings={settings}
                isPreview
                previewDevice={previewDevice}
              />
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 5: VERSION HISTORY */}
      {subTab === 'history' && (
        <div className="bg-white border border-[#E6DEC8] p-6 space-y-4">
          <h3 className="font-serif text-xl font-semibold text-[#0E0E0E]">
            Published Homepage Version History
          </h3>
          {history.length === 0 ? (
            <p className="text-sm text-[#57534E] py-6">
              No published snapshots recorded yet. Every time you click &ldquo;Publish Changes&rdquo;, a restore point is saved here automatically.
            </p>
          ) : (
            <div className="divide-y divide-[#F3EDE2] border border-[#E6DEC8]">
              {history.map((snap) => (
                <div
                  key={snap.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0E0E0E]">{snap.versionNote}</p>
                    <p className="text-xs text-[#78716C] mt-0.5">
                      Published by {snap.updatedByEmail} · {snap.sections.length} sections
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRestoreVersion(snap)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#0E0E0E] text-xs font-semibold hover:bg-[#0E0E0E] hover:text-white transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Load Into Draft
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Publish Confirmation Modal */}
      {confirmPublishOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setConfirmPublishOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md bg-white border border-[#E6DEC8] p-6 shadow-2xl space-y-4">
            <h3 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              Publish Homepage Changes Live?
            </h3>
            <p className="text-sm text-[#57534E] leading-relaxed">
              This will immediately update the live storefront homepage for all customers across desktop and mobile, and save a backup snapshot in Version History.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmPublishOpen(false)}
                className="px-4 py-2 border border-[#D6CFC2] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPublish}
                disabled={publishing}
                className="px-5 py-2 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {publishing ? 'Publishing...' : 'Confirm & Publish Live'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Media Pickers */}
      <MediaPickerModal
        open={sectionPickerOpen}
        items={mediaItems}
        defaultFolder="sections"
        onClose={() => setSectionPickerOpen(false)}
        onSelect={(url) => updateSelectedSection({ imageUrl: url })}
      />

      <MediaPickerModal
        open={bannerPickerTarget !== null}
        items={mediaItems}
        defaultFolder="banners"
        onClose={() => setBannerPickerTarget(null)}
        onSelect={(url) => {
          if (bannerPickerTarget === 'desktop') {
            setBannerForm((f) => ({
              ...f,
              desktopImageUrl: url,
              mobileImageUrl: f.mobileImageUrl || url,
            }));
          } else if (bannerPickerTarget === 'mobile') {
            setBannerForm((f) => ({ ...f, mobileImageUrl: url }));
          }
        }}
      />
    </div>
  );
}
