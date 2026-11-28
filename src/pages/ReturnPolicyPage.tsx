import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  MessageCircle,
  PackageX,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  buildReturnExchangeWhatsAppUrl,
  validatePakistanMobile,
} from '../lib/whatsapp';
import { formatFileSizeKb, uploadCustomerMediaImage } from '../services/productImageService';
import { returnRequestService } from '../services/supportService';
import type {
  ReturnExchangeIssueCategory,
  ReturnExchangeRequestType,
} from '../types/store';

const ISSUE_CATEGORY_OPTIONS: { value: ReturnExchangeIssueCategory; label: string }[] = [
  { value: 'damaged_defective', label: 'Damaged or Defective Product' },
  { value: 'incorrect_product', label: 'Incorrect Product Received' },
  { value: 'missing_item', label: 'Wrong or Missing Item in Order' },
  { value: 'exchange_variant', label: 'Exchange Request (Shade / Size / Variant)' },
  { value: 'other', label: 'Other Return / Exchange Reason' },
];

export function ReturnPolicyPage() {
  const { settings, products } = useStore();
  const brandName = settings.brandName || 'POONCH COLLECTIONS';

  usePageMeta(
    `Return & Exchange Policy – ${brandName}`,
    `Review ${brandName} return eligibility, exchange guidelines, 24-hour reporting rules, and submit a return or exchange request via WhatsApp.`
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [requestType, setRequestType] = useState<ReturnExchangeRequestType>('exchange');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [productName, setProductName] = useState('');
  const [issueCategory, setIssueCategory] =
    useState<ReturnExchangeIssueCategory>('damaged_defective');
  const [issueDescription, setIssueDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageStats, setImageStats] = useState('');
  const [imageWarning, setImageWarning] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedRef, setSubmittedRef] = useState<{
    referenceId: string;
    whatsappUrl: string | null;
  } | null>(null);

  const quickBlankWhatsappUrl = useMemo(
    () =>
      buildReturnExchangeWhatsAppUrl(settings.whatsappNumber, {
        brandName,
        requestType,
        orderNumber: orderNumber.trim() || undefined,
        customerName: customerName.trim() || undefined,
        productName: productName.trim() || undefined,
        issueDescription: issueDescription.trim() || undefined,
      }),
    [
      settings.whatsappNumber,
      brandName,
      requestType,
      orderNumber,
      customerName,
      productName,
      issueDescription,
    ]
  );

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingImage(true);
    setImageWarning('');
    try {
      const res = await uploadCustomerMediaImage(file, 'returns', orderNumber || productName);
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
        'Cloud photo upload is unavailable right now. Please still submit the form and share your parcel photo directly inside WhatsApp.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const phoneCheck = validatePakistanMobile(customerPhone);
    if (customerName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!phoneCheck.isValid) {
      setFormError(phoneCheck.error);
      return;
    }
    if (orderNumber.trim().length < 2) {
      setFormError('Please enter your Order ID or Order Number.');
      return;
    }
    if (productName.trim().length < 2) {
      setFormError('Please enter the product name.');
      return;
    }
    if (issueDescription.trim().length < 5) {
      setFormError('Please describe the issue (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const { referenceId } = await returnRequestService.submit({
        requestType,
        customerName,
        customerPhone,
        orderNumber,
        productName,
        issueCategory,
        issueDescription,
        imageUrl,
      });

      const waUrl = buildReturnExchangeWhatsAppUrl(settings.whatsappNumber, {
        referenceId,
        requestType,
        orderNumber: orderNumber.trim(),
        customerName: customerName.trim(),
        productName: productName.trim(),
        issueDescription: issueDescription.trim(),
        brandName,
      });

      setSubmittedRef({ referenceId, whatsappUrl: waUrl });
      if (waUrl) {
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to submit your request. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      {/* Header */}
      <div className="bg-[#0E0E0E] text-[#FAF7F2] p-8 sm:p-12 border border-[#262626] mb-10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs tracking-[0.2em] uppercase text-[#C5A059] font-medium mb-2">
              Customer Care &amp; Policy
            </p>
            <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-white">
              Return &amp; Exchange Policy
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#D6D3D1] leading-relaxed">
              Clear, transparent guidelines for Perfumes, Jewellery, and Makeup &amp; Cosmetics orders at {brandName}. Every request is reviewed carefully by our store administration.
            </p>
          </div>
          <div className="shrink-0">
            {quickBlankWhatsappUrl ? (
              <a
                href={quickBlankWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold tracking-wide transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                Request Return / Exchange on WhatsApp
              </a>
            ) : (
              <Link
                to="/contact"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] bg-[#C5A059] text-[#0E0E0E] text-sm font-semibold whitespace-nowrap"
              >
                Contact Support
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Key Highlights Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-12">
        <div className="bg-white border border-[#E6DEC8] p-6">
          <Clock className="w-5 h-5 text-[#A6823D] mb-3" strokeWidth={1.7} />
          <h2 className="font-serif text-xl font-semibold text-[#0E0E0E]">24-Hour Reporting Window</h2>
          <p className="mt-1.5 text-sm text-[#57534E] leading-relaxed">
            Report any damaged, defective, incorrect, or missing item within <strong>24 hours of delivery</strong> with clear parcel and product photos.
          </p>
        </div>
        <div className="bg-white border border-[#E6DEC8] p-6">
          <ShieldCheck className="w-5 h-5 text-[#A6823D] mb-3" strokeWidth={1.7} />
          <h2 className="font-serif text-xl font-semibold text-[#0E0E0E]">Original Unopened Condition</h2>
          <p className="mt-1.5 text-sm text-[#57534E] leading-relaxed">
            Eligible items must be unused, unopened where sealed, with original boxes, tags, and protective packaging intact.
          </p>
        </div>
        <div className="bg-white border border-[#E6DEC8] p-6">
          <CheckCircle2 className="w-5 h-5 text-[#A6823D] mb-3" strokeWidth={1.7} />
          <h2 className="font-serif text-xl font-semibold text-[#0E0E0E]">Admin Review &amp; Approval</h2>
          <p className="mt-1.5 text-sm text-[#57534E] leading-relaxed">
            All exchange and refund requests require formal review and approval by {brandName} administration after verification.
          </p>
        </div>
      </div>

      {/* Detailed Policy Sections + Request Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-[#E6DEC8] p-6 sm:p-7">
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              1. Return Eligibility &amp; Conditions
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#44403C] list-disc pl-5 leading-relaxed">
              <li>
                Items may only be considered for return if they arrive damaged, defective, expired, or different from the item ordered, and are reported within <strong>24 hours of delivery</strong>.
              </li>
              <li>
                Returned products must remain <strong>unused, unworn, and in their original packaging</strong> with all factory seals, boxes, and accessories included.
              </li>
              <li>
                Proof of order (Order ID / WhatsApp confirmation / invoice) and clear photos or unboxing video may be requested by our quality inspection team.
              </li>
              <li>
                All return approvals are subject to store administration inspection; automatic refunds are never issued prior to review.
              </li>
            </ul>
          </section>

          <section className="bg-white border border-[#E6DEC8] p-6 sm:p-7">
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              2. Exchange Eligibility
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#44403C] list-disc pl-5 leading-relaxed">
              <li>
                Unopened and unused Jewellery or sealed items may be requested for exchange within 24 hours of receipt, subject to stock availability and admin approval.
              </li>
              <li>
                For price-difference exchanges, any positive difference is payable prior to dispatch; remaining balances (if approved) are settled per admin confirmation.
              </li>
            </ul>
          </section>

          <section className="bg-white border border-[#E6DEC8] p-6 sm:p-7 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              3. Damaged, Defective, Incorrect, or Missing Items
            </h2>
            <div className="space-y-3 text-sm text-[#44403C] leading-relaxed">
              <div>
                <h3 className="font-semibold text-[#0E0E0E]">Damaged or Defective Products</h3>
                <p className="mt-1">
                  If a perfume bottle leaks, jewellery clasp arrives broken, or cosmetic packaging is physically damaged during transit, message us within 24 hours with photos showing the shipping label and damaged item.
                </p>
              </div>
              <div className="pt-2 border-t border-[#F3EDE2]">
                <h3 className="font-semibold text-[#0E0E0E]">Incorrect Product Received</h3>
                <p className="mt-1">
                  If you received a wrong fragrance, shade, or jewellery piece, keep the seal unopened and contact us immediately so we can arrange verification and replacement.
                </p>
              </div>
              <div className="pt-2 border-t border-[#F3EDE2]">
                <h3 className="font-semibold text-[#0E0E0E]">Wrong Item or Missing Item in an Order</h3>
                <p className="mt-1">
                  If an item is missing from a multi-item parcel, report it within 24 hours alongside photos of the outer parcel packaging and contents received.
                </p>
              </div>
            </div>
          </section>

          <section className="bg-[#FAF7F2] border border-[#E6DEC8] p-6 sm:p-7">
            <div className="flex items-start gap-3">
              <PackageX className="w-5 h-5 text-[#A6823D] shrink-0 mt-1" />
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
                  4. Products That Cannot Be Returned
                </h2>
                <ul className="mt-3 space-y-2 text-sm text-[#44403C] list-disc pl-5 leading-relaxed">
                  <li>
                    <strong>Cosmetics, perfumes, and personal-care products</strong> cannot be accepted for return or exchange once opened, sprayed, swatched, unsealed, or used, for hygiene and safety reasons (except where applicable consumer protection requirements provide otherwise).
                  </li>
                  <li>
                    Items damaged due to customer misuse, improper storage, or missing original packaging/tags.
                  </li>
                  <li>
                    Custom-sourced items ordered via <em>Request Any Product</em> unless received physically damaged or incorrect.
                  </li>
                </ul>
              </div>
            </div>
          </section>

          <section className="bg-white border border-[#E6DEC8] p-6 sm:p-7 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
              5. Return Procedure, Processing Time &amp; Shipping Charges
            </h2>
            <div className="space-y-3 text-sm text-[#44403C] leading-relaxed">
              <div>
                <h3 className="font-semibold text-[#0E0E0E] flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-[#A6823D]" />
                  Return &amp; Exchange Request Procedure
                </h3>
                <p className="mt-1">
                  Submit the request form on this page or tap <strong>Request Return / Exchange on WhatsApp</strong> within 24 hours of delivery with your Order Number, Product Name, and clear issue photos. Wait for admin approval before sending back any parcel.
                </p>
              </div>
              <div className="pt-2 border-t border-[#F3EDE2]">
                <h3 className="font-semibold text-[#0E0E0E] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#A6823D]" />
                  Review &amp; Processing Timeline
                </h3>
                <p className="mt-1">
                  Initial admin review typically takes 1–2 business days after receiving complete details. Approved exchanges or approved refunds (processed after returned parcel inspection) are completed within 3–7 business days depending on courier transit and bank/wallet transfer timelines.
                </p>
              </div>
              <div className="pt-2 border-t border-[#F3EDE2]">
                <h3 className="font-semibold text-[#0E0E0E] flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#A6823D]" />
                  Delivery &amp; Return Shipping Responsibility
                </h3>
                <p className="mt-1">
                  When a verified wrong, missing, or transit-damaged item is approved by administration, {brandName} covers or reimburses return/replacement courier charges. For customer-initiated preference exchanges (where approved), two-way courier charges are borne by the customer.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Interactive Request Form + Direct WhatsApp CTA */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="bg-white border border-[#E6DEC8] p-6 sm:p-7 shadow-sm">
            <p className="text-xs tracking-[0.18em] uppercase text-[#A6823D] font-medium">
              Submit Request
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E] mt-1">
              Request a Return or Exchange
            </h2>
            <p className="mt-1.5 text-xs text-[#57534E] leading-relaxed">
              Log your request with our administration and open WhatsApp with your details pre-filled.
            </p>

            {submittedRef ? (
              <div className="mt-6 space-y-4">
                <div className="bg-emerald-50 border border-emerald-200 p-4 text-emerald-950 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    Request Logged for Admin Review
                  </div>
                  <p className="text-xs">
                    Reference ID: <strong className="font-mono">{submittedRef.referenceId}</strong>
                  </p>
                  <p className="text-xs text-emerald-900 leading-relaxed">
                    Please press <strong>Send</strong> in WhatsApp (or click below) and attach your parcel/item photos so our team can review your request promptly.
                  </p>
                </div>

                {submittedRef.whatsappUrl && (
                  <a
                    href={submittedRef.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold tracking-wide transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Request Return / Exchange on WhatsApp
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSubmittedRef(null);
                    setIssueDescription('');
                    setImageUrl('');
                    setImageStats('');
                  }}
                  className="w-full py-2.5 border border-[#D6CFC2] text-xs font-medium text-[#0E0E0E] hover:border-[#0E0E0E] cursor-pointer"
                >
                  Submit Another Request
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {formError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#0E0E0E] mb-1.5">
                    Request Type *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['exchange', 'return'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setRequestType(type)}
                        className={`py-2.5 text-xs font-semibold border transition-colors cursor-pointer capitalize ${
                          requestType === type
                            ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                            : 'bg-[#FAF7F2] text-[#44403C] border-[#D6CFC2] hover:border-[#0E0E0E]'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Your name"
                      className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">WhatsApp Mobile *</label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="03XXXXXXXXX"
                      className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Order Number / ID *</label>
                    <input
                      type="text"
                      required
                      value={orderNumber}
                      onChange={(e) => setOrderNumber(e.target.value)}
                      placeholder="e.g. PC-2026..."
                      className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Product Name *</label>
                    <input
                      type="text"
                      required
                      list="return-product-suggestions"
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      placeholder="Product name"
                      className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                    />
                    <datalist id="return-product-suggestions">
                      {products.map((p) => (
                        <option key={p.id} value={p.name} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Reason / Issue Type *</label>
                  <select
                    value={issueCategory}
                    onChange={(e) =>
                      setIssueCategory(e.target.value as ReturnExchangeIssueCategory)
                    }
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  >
                    {ISSUE_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Issue Description *</label>
                  <textarea
                    rows={3}
                    required
                    value={issueDescription}
                    onChange={(e) => setIssueDescription(e.target.value)}
                    placeholder="Explain what happened within 24 hours of delivery..."
                    className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    Optional Product / Parcel Photo
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageSelect}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D6CFC2] bg-[#FAF7F2] text-xs font-medium hover:border-[#0E0E0E] cursor-pointer disabled:opacity-50"
                    >
                      {uploadingImage ? (
                        <span>Optimizing Photo...</span>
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

                <div className="bg-[#FAF7F2] border border-[#E6DEC8] p-3 text-[11px] text-[#57534E] flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#A6823D] shrink-0 mt-0.5" />
                  <span>
                    All return and exchange requests are reviewed and must be approved by store administration.
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || uploadingImage}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold tracking-wide transition-colors cursor-pointer disabled:opacity-60"
                >
                  <MessageCircle className="w-4 h-4" />
                  {submitting ? 'Submitting Request...' : 'Request Return / Exchange on WhatsApp'}
                </button>

                {quickBlankWhatsappUrl && (
                  <a
                    href={quickBlankWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-center text-xs text-[#57534E] underline hover:text-[#0E0E0E] pt-1"
                  >
                    Prefer chatting directly first? Open WhatsApp template
                  </a>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
