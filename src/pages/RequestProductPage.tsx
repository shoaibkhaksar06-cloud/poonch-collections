import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Download,
  ImagePlus,
  MessageCircle,
  RefreshCw,
  Share2,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { buildWhatsAppUrl, formatCustomRequestMessage } from '../lib/whatsapp';

const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export function RequestProductPage() {
  const { settings } = useStore();

  usePageMeta(
    `Request Any Product – ${settings.brandName}`,
    "Can't find your desired product? Send us a picture and our team will help you find it."
  );

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [productName, setProductName] = useState('');
  const [productDescription, setProductDescription] = useState('');
  const [expectedBudget, setExpectedBudget] = useState('');
  const [notes, setNotes] = useState('');

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string>('');
  const [imageError, setImageError] = useState('');
  const [formError, setFormError] = useState('');

  const [preparedMessage, setPreparedMessage] = useState('');
  const [preparedWhatsappUrl, setPreparedWhatsappUrl] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  const handleFileSelected = (file: File | undefined) => {
    setImageError('');
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
      setImageError('Please select a valid image file (JPEG, PNG, WEBP, or HEIC).');
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setImageError('Image exceeds the 10 MB size limit. Please choose a smaller image.');
      return;
    }

    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }

    const url = URL.createObjectURL(file);
    setImageFile(file);
    setImagePreviewUrl(url);
  };

  const clearImage = () => {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
    setImageFile(null);
    setImagePreviewUrl('');
    setImageError('');
    if (galleryInputRef.current) galleryInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const canNativeShareFiles = Boolean(
    imageFile &&
      typeof navigator !== 'undefined' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [imageFile] })
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setShareStatus('');

    if (
      !customerName.trim() ||
      !customerWhatsapp.trim() ||
      !productName.trim() ||
      !productDescription.trim()
    ) {
      setFormError(
        'Please complete your name, WhatsApp number, product name, and product description.'
      );
      return;
    }

    const message = formatCustomRequestMessage({
      customerName,
      customerWhatsapp,
      productName,
      productDescription,
      expectedBudget,
      notes,
      hasImageSelected: Boolean(imageFile),
      templateHeader: settings.customRequestTemplate,
    });

    const url = buildWhatsAppUrl(settings.whatsappNumber, message);
    setPreparedMessage(message);
    setPreparedWhatsappUrl(url);
    setSubmitted(true);

    if (!url) {
      setFormError(
        'WhatsApp Business number is not yet configured by the store owner. You can still download your image and copy your request details below.'
      );
    }
  };

  const handleNativeShare = async () => {
    if (!imageFile || !preparedMessage) return;
    setShareStatus('');
    try {
      await navigator.share({
        title: `Product Request: ${productName}`,
        text: preparedMessage,
        files: [imageFile],
      });
      setShareStatus('Shared successfully via your device share sheet.');
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setShareStatus(
          'Direct file sharing was unavailable on this browser. Please save the image and attach it in WhatsApp.'
        );
      }
    }
  };

  const handleDownloadImage = () => {
    if (!imagePreviewUrl || !imageFile) return;
    const link = document.createElement('a');
    link.href = imagePreviewUrl;
    link.download = imageFile.name || 'poonch-product-request.jpg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-[75vh]">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <p className="text-xs tracking-[0.2em] uppercase text-[#A6823D] font-medium mb-2">
          Personal Concierge Sourcing
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#0E0E0E]">
          {settings.homepageSections.customRequestTitle || 'REQUEST ANY PRODUCT'}
        </h1>
        <p className="mt-3 text-base text-[#57534E] leading-relaxed">
          {settings.homepageSections.customRequestDescription ||
            "Can't find your desired product? Send us a picture and our team will help you find it."}
        </p>
      </div>

      <div className="bg-white border border-[#E6DEC8] p-6 sm:p-10">
        <form onSubmit={handleSubmit} className="space-y-6">
          {formError && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-medium text-[#0E0E0E] mb-1.5">
                Customer Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0E0E0E] mb-1.5">
                Customer WhatsApp Number *
              </label>
              <input
                type="tel"
                required
                value={customerWhatsapp}
                onChange={(e) => setCustomerWhatsapp(e.target.value)}
                placeholder="03XX XXXXXXX"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-medium text-[#0E0E0E] mb-1.5">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g. Kundan Bridal Set, Oud Perfume, Lip Tint..."
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0E0E0E] mb-1.5">
                Expected Budget (PKR)
              </label>
              <input
                type="number"
                min="0"
                step="50"
                value={expectedBudget}
                onChange={(e) => setExpectedBudget(e.target.value)}
                placeholder="e.g. 5000"
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm tabular-nums focus:outline-none focus:border-[#0E0E0E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0E0E0E] mb-1.5">
              Product Description *
            </label>
            <textarea
              required
              rows={3}
              value={productDescription}
              onChange={(e) => setProductDescription(e.target.value)}
              placeholder="Mention shade, fragrance notes, metal finish, size, or brand preference..."
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0E0E0E] mb-2">
              Product Reference Image (Optional, Max 10 MB)
            </label>

            <input
              ref={galleryInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
              className="hidden"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
              className="hidden"
            />

            {imageError && (
              <p className="mb-3 text-xs text-red-700 bg-red-50 border border-red-200 p-2.5">
                {imageError}
              </p>
            )}

            {!imagePreviewUrl ? (
              <div className="border border-dashed border-[#C5A059] bg-[#FAF7F2] p-6 text-center space-y-4">
                <p className="text-sm text-[#57534E]">
                  Select a photo from your gallery or take a picture directly with your phone camera.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0E0E0E] text-white text-xs font-medium hover:bg-[#292524] cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" />
                    Choose from Gallery
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#0E0E0E] text-[#0E0E0E] text-xs font-medium hover:bg-[#F3EDE2] cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    Take Photo
                  </button>
                </div>
              </div>
            ) : (
              <div className="border border-[#E6DEC8] bg-[#FAF7F2] p-4 flex flex-col sm:flex-row gap-4 items-center">
                <div className="w-full sm:w-44 aspect-[4/3] bg-white border border-[#E6DEC8] overflow-hidden shrink-0">
                  <img
                    src={imagePreviewUrl}
                    alt="Selected product reference preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 space-y-3 text-center sm:text-left">
                  <div>
                    <p className="text-sm font-medium text-[#0E0E0E] truncate max-w-xs">
                      {imageFile?.name}
                    </p>
                    <p className="text-xs text-[#78716C] tabular-nums">
                      {imageFile ? `${(imageFile.size / (1024 * 1024)).toFixed(2)} MB · Ready on device` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center sm:justify-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#D6CFC2] text-xs font-medium hover:border-[#0E0E0E] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={clearImage}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#0E0E0E] mb-1.5">
              Additional Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Deadline, delivery city, or gift instructions..."
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CFC2] text-sm focus:outline-none focus:border-[#0E0E0E]"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3.5 bg-[#0E0E0E] text-white text-sm font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] transition-colors cursor-pointer"
          >
            Prepare Product Request
          </button>
        </form>

        {submitted && (
          <div className="mt-8 pt-8 border-t border-[#E6DEC8] space-y-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#A6823D] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
                  Your Request Details Are Ready
                </h2>
                <p className="text-xs sm:text-sm text-[#57534E] mt-1 leading-relaxed">
                  {imageFile
                    ? 'Note: Standard WhatsApp web links cannot attach local image files automatically. Use your device Share button (when supported) or save the image below and attach it inside the WhatsApp chat.'
                    : 'Click below to open WhatsApp with your custom product request details pre-filled.'}
                </p>
              </div>
            </div>

            <pre className="text-xs text-[#44403C] whitespace-pre-wrap font-sans bg-[#FAF7F2] p-4 border border-[#E6DEC8]">
              {preparedMessage}
            </pre>

            {shareStatus && (
              <p className="text-xs text-[#A6823D] font-medium">{shareStatus}</p>
            )}

            <div className="flex flex-wrap gap-3">
              {canNativeShareFiles && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#C5A059] text-[#0E0E0E] text-xs font-semibold hover:bg-[#D6B46E] cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  Share Image &amp; Details via Device Share
                </button>
              )}

              {imageFile && (
                <button
                  type="button"
                  onClick={handleDownloadImage}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-white border border-[#0E0E0E] text-[#0E0E0E] text-xs font-medium hover:bg-[#FAF7F2] cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Save / Download Image
                </button>
              )}

              {preparedWhatsappUrl && (
                <a
                  href={preparedWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#292524]"
                >
                  <MessageCircle className="w-4 h-4" />
                  Open WhatsApp with Request Text
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
