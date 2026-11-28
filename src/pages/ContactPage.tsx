import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { isSafeExternalUrl } from '../data/seedCatalog';
import {
  buildComplaintSupportWhatsAppUrl,
  buildWhatsAppUrl,
  validatePakistanMobile,
} from '../lib/whatsapp';
import { formatFileSizeKb, uploadCustomerMediaImage } from '../services/productImageService';
import { complaintService } from '../services/supportService';
import type { ComplaintCategory } from '../types/store';

const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  'Order inquiry',
  'Product info',
  'Delivery complaint',
  'Damaged product',
  'Wrong product',
  'Return & exchange',
  'General feedback',
];

export function ContactPage() {
  const { settings, products } = useStore();
  const brandName = settings.brandName || 'POONCH COLLECTIONS';

  usePageMeta(
    `Contact Us & Customer Support – ${brandName}`,
    `Reach ${brandName} via WhatsApp Customer Support, submit a complaint or inquiry with reference tracking, or browse contact channels.`
  );

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    settings.welcomeMessage || `Assalam-o-Alaikum! I would like to connect with ${brandName}.`
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('Order inquiry');
  const [productName, setProductName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageStats, setImageStats] = useState('');
  const [imageWarning, setImageWarning] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmation, setConfirmation] = useState<{
    referenceId: string;
    category: ComplaintCategory;
    whatsappUrl: string | null;
  } | null>(null);

  const quickTopicWhatsappUrl = useMemo(
    () =>
      buildComplaintSupportWhatsAppUrl(settings.whatsappNumber, {
        category,
        brandName,
      }),
    [settings.whatsappNumber, category, brandName]
  );

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingImage(true);
    setImageWarning('');
    try {
      const res = await uploadCustomerMediaImage(
        file,
        'complaints',
        orderNumber || customerName
      );
      setImageUrl(res.imageUrl);
      setImageStats(
        `Photo attached (${formatFileSizeKb(res.originalBytes)} -> ${formatFileSizeKb(
          res.compressedBytes
        )})`
      );
    } catch {
      setImageUrl('');
      setImageStats('');
      setImageWarning(
        'Cloud photo upload is unavailable right now. You can submit your complaint without it and attach photos directly in WhatsApp.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (customerName.trim().length < 2) {
      setFormError('Please enter your full name (at least 2 characters).');
      return;
    }
    const phoneCheck = validatePakistanMobile(customerPhone);
    if (!phoneCheck.isValid) {
      setFormError(phoneCheck.error);
      return;
    }
    if (description.trim().length < 5) {
      setFormError('Please enter a detailed description (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const { referenceId } = await complaintService.submit({
        customerName,
        customerPhone,
        orderNumber,
        category,
        productName,
        description,
        imageUrl,
        honeypot,
      });

      const supportWaUrl = buildComplaintSupportWhatsAppUrl(settings.whatsappNumber, {
        referenceId,
        category,
        customerName: customerName.trim(),
        customerPhone: phoneCheck.normalized,
        orderNumber: orderNumber.trim() || undefined,
        productName: productName.trim() || undefined,
        description: description.trim(),
        brandName,
      });

      setConfirmation({
        referenceId,
        category,
        whatsappUrl: supportWaUrl,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to submit your request. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 min-h-[70vh]">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <p className="text-xs tracking-[0.2em] uppercase text-[#A6823D] font-medium mb-2">
          Concierge &amp; Customer Support
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#0E0E0E]">
          Contact Us
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#57534E]">
          Need assistance with an order, delivery update, product details, or a complaint? Reach us directly on WhatsApp or log a formal support ticket below.
        </p>
      </div>

      {/* Contact Channels */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#E6DEC8] p-7 flex flex-col justify-between">
          <div>
            <MessageCircle className="w-6 h-6 text-[#16A34A] mb-4" strokeWidth={1.7} />
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              WhatsApp Customer Support
            </h2>
            <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
              Fastest response for orders, product photos, complaints, and return inquiries.
            </p>
          </div>
          <div className="mt-6">
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 w-full py-3 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Chat with Customer Support
              </a>
            ) : (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-3">
                WhatsApp Business number not yet configured in Admin Settings.
              </p>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E6DEC8] p-7 flex flex-col justify-between">
          <div>
            <Phone className="w-6 h-6 text-[#A6823D] mb-4" strokeWidth={1.6} />
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">Phone &amp; Location</h2>
            <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
              Speak with our customer care desk during store hours across Pakistan.
            </p>
          </div>
          <div className="mt-6 space-y-2">
            <p className="text-sm font-semibold text-[#0E0E0E] tabular-nums">
              {settings.contactNumber || 'Not configured yet'}
            </p>
            {settings.businessAddress && (
              <p className="text-xs text-[#57534E] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#A6823D] shrink-0" />
                <span>{settings.businessAddress}</span>
              </p>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E6DEC8] p-7 flex flex-col justify-between">
          <div>
            <Mail className="w-6 h-6 text-[#A6823D] mb-4" strokeWidth={1.6} />
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">Email &amp; Socials</h2>
            <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
              For bridal bulk orders, collaborations, or formal escalations.
            </p>
          </div>
          <div className="mt-6 space-y-3">
            <a
              href={`mailto:${settings.businessEmail}`}
              className="text-sm font-semibold text-[#0E0E0E] hover:text-[#A6823D] break-all"
            >
              {settings.businessEmail}
            </a>
            <div className="flex flex-wrap gap-3 text-xs text-[#57534E] pt-2 border-t border-[#F3EDE2]">
              {isSafeExternalUrl(settings.socialLinks?.instagram) && (
                <a
                  href={settings.socialLinks.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[#0E0E0E]"
                >
                  Instagram
                </a>
              )}
              {isSafeExternalUrl(settings.socialLinks?.facebook) && (
                <a
                  href={settings.socialLinks.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[#0E0E0E]"
                >
                  Facebook
                </a>
              )}
              {isSafeExternalUrl(settings.socialLinks?.tiktok) && (
                <a
                  href={settings.socialLinks.tiktok}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[#0E0E0E]"
                >
                  TikTok
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Complaint & Customer Support Form */}
      <section className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-[#E6DEC8] p-6 sm:p-7 space-y-4">
            <p className="text-xs tracking-[0.18em] uppercase text-[#A6823D] font-medium">
              Support Topics
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              Select an Inquiry or Complaint Category
            </h2>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Pick a topic below to pre-select it in our complaint form or open WhatsApp support directly.
            </p>
            <div className="flex flex-wrap gap-2">
              {COMPLAINT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                    category === cat
                      ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                      : 'bg-[#FAF7F2] text-[#44403C] border-[#E6DEC8] hover:border-[#0E0E0E]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {quickTopicWhatsappUrl && (
              <div className="pt-3 border-t border-[#F3EDE2]">
                <a
                  href={quickTopicWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Support: {category}
                </a>
              </div>
            )}
          </div>

          <div className="bg-[#FAF7F2] border border-[#E6DEC8] p-6 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0E0E0E]">
              <ShieldCheck className="w-4 h-4 text-[#A6823D]" />
              Need a Return or Exchange?
            </div>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Please review our 24-hour reporting window and packaging conditions before dispatching any parcel back.
            </p>
            <Link
              to="/return-policy"
              className="inline-block text-xs font-semibold text-[#0E0E0E] underline hover:text-[#A6823D] pt-1"
            >
              Read Return &amp; Exchange Policy
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E6DEC8] p-6 sm:p-8 shadow-sm">
          <p className="text-xs tracking-[0.18em] uppercase text-[#A6823D] font-medium">
            Formal Support Ticket
          </p>
          <h2 className="font-serif text-3xl font-semibold text-[#0E0E0E] mt-1">
            Submit a Complaint or Support Request
          </h2>
          <p className="mt-1.5 text-sm text-[#57534E]">
            Every ticket receives a unique Complaint Reference ID for immediate WhatsApp follow-up and admin tracking.
          </p>

          {confirmation ? (
            <div className="mt-6 space-y-5">
              <div className="bg-emerald-50 border border-emerald-200 p-6 space-y-3 text-emerald-950">
                <div className="flex items-center gap-2 font-semibold text-base">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  Support Ticket Submitted Successfully
                </div>
                <div className="bg-white border border-emerald-200 p-4 space-y-1 text-xs">
                  <p className="text-[#57534E]">Complaint Reference ID</p>
                  <p className="font-mono text-lg font-bold text-[#0E0E0E]">
                    {confirmation.referenceId}
                  </p>
                  <p className="text-[#57534E] pt-1">
                    Category: <strong className="text-[#0E0E0E]">{confirmation.category}</strong> ·
                    Status: <strong className="text-[#0E0E0E]">New</strong>
                  </p>
                </div>
                <p className="text-xs leading-relaxed">
                  For fastest resolution, tap below to send your Reference ID directly to our WhatsApp Customer Support desk (you just need to press Send).
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                {confirmation.whatsappUrl && (
                  <a
                    href={confirmation.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-[220px] inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Contact Customer Support on WhatsApp
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setConfirmation(null);
                    setDescription('');
                    setImageUrl('');
                    setImageStats('');
                    setImageWarning('');
                  }}
                  className="px-5 py-3.5 border border-[#D6CFC2] text-xs font-medium text-[#0E0E0E] hover:border-[#0E0E0E] cursor-pointer"
                >
                  Submit Another Ticket
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Anti-spam honeypot */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="complaint-website-field">Website</label>
                <input
                  id="complaint-website-field"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Customer Full Name *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Ayesha Malik"
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    WhatsApp / Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="03XXXXXXXXX or +923XXXXXXXXX"
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Complaint Category *</label>
                  <select
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  >
                    {COMPLAINT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Order Number (Optional)</label>
                  <input
                    type="text"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="e.g. PC-2026..."
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Product Name (Optional)</label>
                <input
                  type="text"
                  list="contact-product-suggestions"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Enter or choose product name"
                  className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                />
                <datalist id="contact-product-suggestions">
                  {products.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Detailed Description *</label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your inquiry, complaint, or issue in detail..."
                  className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Optional Image Attachment
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageSelect}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D6CFC2] bg-[#FAF7F2] text-xs font-medium hover:border-[#0E0E0E] cursor-pointer disabled:opacity-50"
                  >
                    {uploadingImage ? (
                      <span>Uploading Attachment...</span>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <Camera className="w-3.5 h-3.5" />
                        <span>Attach Photo</span>
                      </>
                    )}
                  </button>
                  {imageStats && (
                    <span className="text-[11px] text-emerald-800">{imageStats}</span>
                  )}
                </div>
                {imageWarning && (
                  <p className="text-[11px] text-amber-800 mt-1">{imageWarning}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || uploadingImage}
                className="w-full py-3.5 bg-[#0E0E0E] text-white text-xs font-semibold tracking-wide hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Submitting Ticket...' : 'Submit Support Request'}
              </button>
            </form>
          )}
        </div>
      </section>

      <div className="mt-10 bg-[#F3EDE2] border border-[#E6DEC8] p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
            Looking for a specific item not in our catalog?
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            Upload or capture a photo and send a custom sourcing request.
          </p>
        </div>
        <Link
          to="/request-product"
          className="px-6 py-3 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors whitespace-nowrap"
        >
          Request Any Product
        </Link>
      </div>
    </main>
  );
}
