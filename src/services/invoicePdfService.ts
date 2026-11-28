import { jsPDF } from 'jspdf';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../lib/firebase';
import { isSafeImageUrl } from '../data/seedCatalog';
import type { OrderRecord, PublicInvoiceRecord } from '../types/store';

export type PrintableInvoiceData = Pick<
  OrderRecord | PublicInvoiceRecord,
  | 'orderId'
  | 'invoiceNumber'
  | 'customerDetails'
  | 'products'
  | 'totalQuantity'
  | 'subtotal'
  | 'discount'
  | 'deliveryCharges'
  | 'grandTotal'
  | 'paymentMethod'
  | 'paymentStatus'
  | 'orderStatus'
  | 'createdAt'
> & {
  brandName?: string;
  tagline?: string;
  logoUrl?: string;
  whatsappContact?: string;
};

function formatDateTime(value: PrintableInvoiceData['createdAt']): string {
  if (!value) {
    return new Date().toLocaleString('en-PK', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
  if (typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    return value.toDate().toLocaleString('en-PK', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
  const d = new Date(value as string | Date);
  return Number.isNaN(d.getTime())
    ? new Date().toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })
    : d.toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' });
}

function formatRs(amount: number): string {
  return `PKR ${Math.round(amount).toLocaleString('en-PK')}`;
}

async function loadImageAsDataUrl(url: string, timeoutMs = 2500): Promise<string | null> {
  if (!isSafeImageUrl(url)) return null;

  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        const maxSize = 140;
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        canvas.width = Math.max(1, Math.round((img.width || 64) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 64) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      }
    };
    img.src = url;
  });
}

export async function generateInvoicePdfBlob(data: PrintableInvoiceData): Promise<Blob> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const brand = (data.brandName || 'POONCH COLLECTIONS').toUpperCase();
  const tagline = data.tagline || 'Beauty, Style & Fragrance – All in One Place.';

  // Preload logo and up to first 25 unique product thumbnails safely in parallel
  const logoPromise = data.logoUrl ? loadImageAsDataUrl(data.logoUrl, 2000) : Promise.resolve(null);
  const thumbMap = new Map<string, string | null>();
  await Promise.all([
    logoPromise,
    ...data.products.slice(0, 25).map(async (item) => {
      if (!thumbMap.has(item.productId)) {
        const encoded = await loadImageAsDataUrl(item.imageUrl, 1800);
        thumbMap.set(item.productId, encoded);
      }
    }),
  ]);
  const logoDataUrl = await logoPromise;

  const paintPageBackground = () => {
    doc.setFillColor(250, 247, 242); // Cream #FAF7F2
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    doc.setDrawColor(197, 160, 89); // Champagne Gold border #C5A059
    doc.setLineWidth(0.4);
    doc.rect(6, 6, pageWidth - 12, pageHeight - 12);
  };

  paintPageBackground();

  // Header Banner
  doc.setFillColor(14, 14, 14); // Black #0E0E0E
  doc.rect(margin, margin, contentWidth, 30, 'F');
  doc.setDrawColor(197, 160, 89);
  doc.setLineWidth(0.8);
  doc.line(margin, margin + 30, margin + contentWidth, margin + 30);

  let brandTextX = margin + 6;
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'JPEG', margin + 5, margin + 5, 20, 20);
      brandTextX = margin + 29;
    } catch {
      // Skip logo image if invalid
    }
  }

  doc.setTextColor(197, 160, 89);
  doc.setFont('times', 'bold');
  doc.setFontSize(17);
  doc.text(brand, brandTextX, margin + 13);

  doc.setTextColor(230, 222, 200);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(tagline, brandTextX, margin + 19);

  doc.setTextColor(250, 247, 242);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('OFFICIAL ORDER INVOICE', pageWidth - margin - 6, margin + 12, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(197, 160, 89);
  doc.text(`Invoice #: ${data.invoiceNumber}`, pageWidth - margin - 6, margin + 18, {
    align: 'right',
  });
  doc.setTextColor(214, 211, 209);
  doc.text(`Order ID: ${data.orderId}`, pageWidth - margin - 6, margin + 23.5, {
    align: 'right',
  });

  let y = margin + 37;

  // Order Metadata + Customer Cards side by side
  const leftCardW = (contentWidth - 6) * 0.54;
  const rightCardW = contentWidth - 6 - leftCardW;
  const rightCardX = margin + leftCardW + 6;

  const fullAddress = [
    data.customerDetails.deliveryAddress,
    data.customerDetails.area ? `Area: ${data.customerDetails.area}` : '',
    `City: ${data.customerDetails.city || 'Pakistan'}`,
  ]
    .filter(Boolean)
    .join(', ');

  const wrappedAddr = doc.splitTextToSize(fullAddress, leftCardW - 10);
  const notesText = data.customerDetails.notes?.trim()
    ? doc.splitTextToSize(`Notes: ${data.customerDetails.notes.trim()}`, leftCardW - 10)
    : [];
  const infoCardHeight = Math.max(42, 24 + wrappedAddr.length * 4.2 + notesText.length * 4.2);

  // Left card: Customer Details
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(230, 222, 200);
  doc.setLineWidth(0.35);
  doc.rect(margin, y, leftCardW, infoCardHeight, 'FD');

  doc.setTextColor(166, 130, 61);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('BILLED & DELIVERED TO', margin + 5, y + 6.5);

  doc.setTextColor(14, 14, 14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(data.customerDetails.customerName, margin + 5, y + 12.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(68, 64, 60);
  doc.text(`Phone: ${data.customerDetails.customerPhone}`, margin + 5, y + 17.5);
  doc.text(wrappedAddr, margin + 5, y + 22.5);
  if (notesText.length > 0) {
    doc.setTextColor(120, 113, 108);
    doc.text(notesText, margin + 5, y + 22.5 + wrappedAddr.length * 4.2 + 1.5);
  }

  // Right card: Order Metadata
  doc.setFillColor(255, 255, 255);
  doc.rect(rightCardX, y, rightCardW, infoCardHeight, 'FD');

  doc.setTextColor(166, 130, 61);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('INVOICE DETAILS', rightCardX + 5, y + 6.5);

  const metaRows: [string, string][] = [
    ['Invoice #:', data.invoiceNumber],
    ['Order ID:', data.orderId],
    ['Order Date:', formatDateTime(data.createdAt)],
    ['Order Status:', data.orderStatus.toUpperCase()],
    ['Total Items:', `${data.totalQuantity} item${data.totalQuantity === 1 ? '' : 's'}`],
  ];

  let metaY = y + 12.5;
  doc.setFontSize(8.5);
  for (const [label, val] of metaRows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120, 113, 108);
    doc.text(label, rightCardX + 5, metaY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(14, 14, 14);
    const valText = doc.splitTextToSize(val, rightCardW - 34);
    doc.text(valText[0] || val, rightCardX + rightCardW - 5, metaY, { align: 'right' });
    metaY += 5.4;
  }

  y += infoCardHeight + 7;

  // Table Header Drawer
  const colIdxX = margin + 4;
  const colProdX = margin + 12;
  const colQtyX = margin + contentWidth - 62;
  const colUnitX = margin + contentWidth - 36;
  const colTotalX = margin + contentWidth - 4;

  const drawTableHeader = (startY: number) => {
    doc.setFillColor(14, 14, 14);
    doc.rect(margin, startY, contentWidth, 9, 'F');
    doc.setTextColor(197, 160, 89);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('#', colIdxX, startY + 6);
    doc.text('PRODUCT DESCRIPTION', colProdX, startY + 6);
    doc.text('QTY', colQtyX, startY + 6, { align: 'right' });
    doc.text('UNIT PRICE', colUnitX, startY + 6, { align: 'right' });
    doc.text('SUBTOTAL', colTotalX, startY + 6, { align: 'right' });
    return startY + 9;
  };

  y = drawTableHeader(y);

  // Table Rows with automatic pagination for 10+ products
  const bottomSafeLimit = pageHeight - 28;
  for (let i = 0; i < data.products.length; i++) {
    const item = data.products[i];
    const thumb = thumbMap.get(item.productId) || null;
    const textOffset = thumb ? 13 : 0;
    const maxNameWidth = colQtyX - (colProdX + textOffset) - 10;
    const wrappedName = doc.splitTextToSize(item.name, maxNameWidth);
    const hasSale = item.effectiveUnitPrice < item.unitPrice;
    const rowHeight = Math.max(thumb ? 14 : 11, wrappedName.length * 4.4 + (hasSale ? 5 : 4));

    if (y + rowHeight > bottomSafeLimit) {
      doc.addPage();
      paintPageBackground();
      y = margin + 2;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(166, 130, 61);
      doc.text(`${brand} · Invoice ${data.invoiceNumber} (Continued)`, margin, y + 4);
      y += 8;
      y = drawTableHeader(y);
    }

    if (i % 2 === 0) {
      doc.setFillColor(255, 255, 255);
    } else {
      doc.setFillColor(246, 241, 232);
    }
    doc.setDrawColor(230, 222, 200);
    doc.setLineWidth(0.2);
    doc.rect(margin, y, contentWidth, rowHeight, 'FD');

    if (thumb) {
      try {
        doc.addImage(thumb, 'JPEG', colProdX, y + 2, 10, 10);
      } catch {
        // Ignore invalid thumbnail
      }
    }

    doc.setTextColor(120, 113, 108);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(String(i + 1), colIdxX, y + 6.5);

    doc.setTextColor(14, 14, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(wrappedName, colProdX + textOffset, y + 6);

    if (item.categoryName) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(120, 113, 108);
      doc.text(item.categoryName, colProdX + textOffset, y + 6 + wrappedName.length * 4.1);
    }

    doc.setTextColor(14, 14, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(String(item.quantity), colQtyX, y + 6.5, { align: 'right' });

    doc.text(formatRs(item.effectiveUnitPrice), colUnitX, y + 6.5, { align: 'right' });
    if (hasSale) {
      doc.setFontSize(7.2);
      doc.setTextColor(120, 113, 108);
      doc.text(`Reg: ${formatRs(item.unitPrice)}`, colUnitX, y + 10.5, { align: 'right' });
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(14, 14, 14);
    doc.text(formatRs(item.lineTotal), colTotalX, y + 6.5, { align: 'right' });

    y += rowHeight;
  }

  // Totals Summary Block (move to new page if insufficient room)
  const totalsBlockHeight = 52;
  if (y + totalsBlockHeight > pageHeight - 24) {
    doc.addPage();
    paintPageBackground();
    y = margin + 4;
  } else {
    y += 8;
  }

  const summaryWidth = 86;
  const summaryX = margin + contentWidth - summaryWidth;

  // Left Confirmation Box
  const leftNoteW = contentWidth - summaryWidth - 8;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(230, 222, 200);
  doc.rect(margin, y, leftNoteW, 40, 'FD');
  doc.setTextColor(166, 130, 61);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('CONFIRMATION & DELIVERY POLICY', margin + 5, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(87, 83, 78);
  const policyText = doc.splitTextToSize(
    `Thank you for choosing ${brand}. Orders are personally confirmed by our concierge on WhatsApp (${data.whatsappContact || '+92 346 6726207'}) prior to nationwide dispatch.`,
    leftNoteW - 10
  );
  doc.text(policyText, margin + 5, y + 13);

  // Right Totals Card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(197, 160, 89);
  doc.setLineWidth(0.45);
  doc.rect(summaryX, y, summaryWidth, 40, 'FD');

  let ty = y + 7.5;
  const drawSummaryLine = (label: string, val: string, isAccent = false) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(87, 83, 78);
    doc.text(label, summaryX + 5, ty);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(isAccent ? 166 : 14, isAccent ? 130 : 14, isAccent ? 61 : 14);
    doc.text(val, summaryX + summaryWidth - 5, ty, { align: 'right' });
    ty += 6.2;
  };

  drawSummaryLine(`Subtotal (${data.totalQuantity} items)`, formatRs(data.subtotal));
  drawSummaryLine('Discount', data.discount > 0 ? `- ${formatRs(data.discount)}` : 'PKR 0', data.discount > 0);
  drawSummaryLine(
    'Delivery Charges',
    data.deliveryCharges === 0 ? 'Free' : formatRs(data.deliveryCharges)
  );

  // Grand Total Gold Strip
  doc.setFillColor(14, 14, 14);
  doc.rect(summaryX, y + 27, summaryWidth, 13, 'F');
  doc.setTextColor(197, 160, 89);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('GRAND TOTAL', summaryX + 5, y + 35);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.text(formatRs(data.grandTotal), summaryX + summaryWidth - 5, y + 35, { align: 'right' });

  // Footer on last page
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(120, 113, 108);
  doc.text(
    `${brand} · ${tagline} · Order Support on WhatsApp`,
    pageWidth / 2,
    pageHeight - 11,
    { align: 'center' }
  );

  return doc.output('blob');
}

export async function downloadInvoicePdf(data: PrintableInvoiceData): Promise<Blob> {
  const blob = await generateInvoicePdfBlob(data);
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = `Poonch-Collections-Invoice-${data.orderId}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  return blob;
}

export async function generateShippingLabelPdfBlob(
  data: PrintableInvoiceData & {
    courierName?: string;
    trackingNumber?: string;
    shipperAddress?: string;
  }
): Promise<Blob> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [105, 148], // Standard A6 / 4x6 Courier Thermal & A4 Printable Slip
  });

  const pageW = 105;
  const pageH = 148;
  const pad = 6;
  const boxW = pageW - pad * 2;
  const brand = (data.brandName || 'POONCH COLLECTIONS').toUpperCase();
  const parcelCode = data.trackingNumber?.trim() || data.orderId;
  const isPaid = data.paymentStatus === 'paid';
  const isCod =
    !isPaid && (data.paymentMethod === 'Cash on Delivery' || data.paymentStatus === 'cod_due');

  const drawFrame = () => {
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageW, pageH, 'F');
    doc.setDrawColor(14, 14, 14);
    doc.setLineWidth(0.5);
    doc.rect(pad, pad, boxW, pageH - pad * 2);
  };

  drawFrame();

  // Header strip
  doc.setFillColor(14, 14, 14);
  doc.rect(pad, pad, boxW, 15, 'F');
  doc.setTextColor(197, 160, 89);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text('EXPRESS PARCEL DISPATCH', pad + 3, pad + 5);
  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.text(brand, pad + 3, pad + 11.5);

  doc.setFillColor(197, 160, 89);
  doc.rect(pageW - pad - 22, pad + 2.5, 19, 6, 'F');
  doc.setTextColor(14, 14, 14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text(isPaid ? 'PREPAID' : isCod ? 'COD' : 'PARCEL', pageW - pad - 12.5, pad + 6.5, {
    align: 'center',
  });
  doc.setTextColor(214, 211, 209);
  doc.setFontSize(6);
  doc.text(
    (data.courierName?.trim() || 'PostEx / Express').slice(0, 22),
    pageW - pad - 3,
    pad + 12.5,
    { align: 'right' }
  );

  let y = pad + 15;

  // Barcode & Tracking Strip
  doc.setDrawColor(14, 14, 14);
  doc.setLineWidth(0.4);
  doc.line(pad, y + 19, pad + boxW, y + 19);

  doc.setTextColor(14, 14, 14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text(`Order: ${data.orderId}`, pad + 3, y + 4.5);
  doc.text(`Inv: ${data.invoiceNumber}`, pageW - pad - 3, y + 4.5, { align: 'right' });

  // Deterministic vector barcode
  let bx = pad + 8;
  const barEndMax = pageW - pad - 8;
  const codeUpper = parcelCode.toUpperCase();
  doc.setFillColor(14, 14, 14);
  for (let i = 0; i < codeUpper.length && bx < barEndMax; i++) {
    const ch = codeUpper.charCodeAt(i);
    const widths = [
      ((ch % 3) + 1) * 0.35,
      (((ch >> 1) % 2) + 1) * 0.35,
      (((ch >> 2) % 3) + 1) * 0.35,
      (((ch >> 3) % 2) + 1) * 0.35,
    ];
    for (let j = 0; j < widths.length && bx < barEndMax; j++) {
      if (j % 2 === 0) {
        doc.rect(bx, y + 6.5, widths[j], 7.5, 'F');
      }
      bx += widths[j] + 0.4;
    }
  }
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.5);
  doc.text(parcelCode, pageW / 2, y + 17, { align: 'center' });

  y += 19;

  // Consignee + COD box split
  const splitX = pad + boxW * 0.6;
  const fullAddr = [
    data.customerDetails.deliveryAddress,
    data.customerDetails.area ? `Area: ${data.customerDetails.area}` : '',
  ]
    .filter(Boolean)
    .join(', ');
  const addrLines = doc.splitTextToSize(fullAddr, boxW * 0.6 - 6);
  const consigneeH = Math.max(29, 18 + addrLines.length * 3.4);

  doc.setFillColor(250, 247, 242);
  doc.rect(splitX, y, pad + boxW - splitX, consigneeH, 'F');
  doc.setDrawColor(14, 14, 14);
  doc.line(splitX, y, splitX, y + consigneeH);
  doc.line(pad, y + consigneeH, pad + boxW, y + consigneeH);

  // Left: Consignee
  doc.setTextColor(87, 83, 78);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.text('DELIVER TO (CONSIGNEE)', pad + 3, y + 4.5);

  doc.setTextColor(14, 14, 14);
  doc.setFontSize(8.5);
  doc.text(data.customerDetails.customerName, pad + 3, y + 9);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(data.customerDetails.customerPhone, pad + 3, y + 13);
  doc.setFontSize(6.8);
  doc.text(addrLines, pad + 3, y + 17);

  doc.setFillColor(14, 14, 14);
  const cityLabel = (data.customerDetails.city || 'PAKISTAN').toUpperCase();
  const cityW = Math.min(boxW * 0.52, doc.getTextWidth(cityLabel) + 6);
  doc.rect(pad + 3, y + consigneeH - 6.5, cityW, 4.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text(cityLabel, pad + 5, y + consigneeH - 3.4);

  // Right: COD / Amount to Collect
  doc.setTextColor(87, 83, 78);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.text(isPaid ? 'AMOUNT PAID' : 'AMOUNT TO COLLECT', splitX + 3, y + 4.5);
  doc.setTextColor(14, 14, 14);
  doc.setFontSize(11);
  doc.text(isPaid ? 'PKR 0' : formatRs(data.grandTotal), splitX + 3, y + 10.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(68, 64, 60);
  doc.text(`Pieces: ${data.totalQuantity}`, splitX + 3, y + 16.5);
  doc.text(data.paymentMethod.slice(0, 22), splitX + 3, y + 20.5);
  doc.text(formatDateTime(data.createdAt).slice(0, 24), splitX + 3, y + 24.5);

  y += consigneeH;

  // Items Header
  doc.setFillColor(243, 237, 226);
  doc.rect(pad, y, boxW, 6, 'F');
  doc.line(pad, y + 6, pad + boxW, y + 6);
  doc.setTextColor(14, 14, 14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.3);
  doc.text('ITEM DESCRIPTION', pad + 3, y + 4.2);
  doc.text('QTY × RATE / TOTAL', pageW - pad - 3, y + 4.2, { align: 'right' });
  y += 6;

  // Packing rows (auto-paginate if many products)
  for (let i = 0; i < data.products.length; i++) {
    const item = data.products[i];
    const nameLines = doc.splitTextToSize(`${i + 1}. ${item.name}`, boxW * 0.56);
    const rowH = Math.max(6, nameLines.length * 3.2 + 2.4);

    if (y + rowH > pageH - 28) {
      doc.addPage([105, 148], 'portrait');
      drawFrame();
      y = pad + 4;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(14, 14, 14);
      doc.text(`${brand} · ${data.orderId} (Continued)`, pad + 3, y + 3);
      y += 6;
      doc.setFillColor(243, 237, 226);
      doc.rect(pad, y, boxW, 6, 'F');
      doc.line(pad, y + 6, pad + boxW, y + 6);
      doc.setFontSize(6.3);
      doc.text('ITEM DESCRIPTION', pad + 3, y + 4.2);
      doc.text('QTY × RATE / TOTAL', pageW - pad - 3, y + 4.2, { align: 'right' });
      y += 6;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(14, 14, 14);
    doc.text(nameLines, pad + 3, y + 4);
    doc.setFont('helvetica', 'bold');
    doc.text(
      `${item.quantity} × ${Math.round(item.effectiveUnitPrice)} = ${formatRs(item.lineTotal)}`,
      pageW - pad - 3,
      y + 4,
      { align: 'right' }
    );
    y += rowH;
    doc.setDrawColor(230, 222, 200);
    doc.line(pad, y, pad + boxW, y);
  }

  // Totals Footer
  if (y + 24 > pageH - pad) {
    doc.addPage([105, 148], 'portrait');
    drawFrame();
    y = pad + 4;
  }

  doc.setFillColor(250, 247, 242);
  doc.rect(pad, y, boxW, 17, 'F');
  doc.setDrawColor(14, 14, 14);
  doc.line(pad, y, pad + boxW, y);
  doc.line(pad, y + 17, pad + boxW, y + 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(68, 64, 60);
  doc.text(`Subtotal (${data.totalQuantity} items)`, pad + 3, y + 4.5);
  doc.text(formatRs(data.subtotal), pageW - pad - 3, y + 4.5, { align: 'right' });
  doc.text(
    `Discount: ${data.discount > 0 ? `- ${formatRs(data.discount)}` : 'PKR 0'}`,
    pad + 3,
    y + 8.5
  );
  doc.text(
    `Delivery: ${data.deliveryCharges === 0 ? 'Free' : formatRs(data.deliveryCharges)}`,
    pageW - pad - 3,
    y + 8.5,
    { align: 'right' }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(14, 14, 14);
  doc.text('GRAND TOTAL', pad + 3, y + 14);
  doc.text(formatRs(data.grandTotal), pageW - pad - 3, y + 14, { align: 'right' });

  // Shipper footer at bottom of frame
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.3);
  doc.setTextColor(14, 14, 14);
  doc.text(
    `Shipper: ${brand} (${data.whatsappContact || '+92 346 6726207'})`,
    pad + 3,
    pageH - pad - 4
  );
  doc.setFont('helvetica', 'normal');
  doc.text(`Status: ${data.orderStatus.toUpperCase()}`, pageW - pad - 3, pageH - pad - 4, {
    align: 'right',
  });

  return doc.output('blob');
}

export async function downloadShippingLabelPdf(
  data: PrintableInvoiceData & {
    courierName?: string;
    trackingNumber?: string;
    shipperAddress?: string;
  }
): Promise<Blob> {
  const blob = await generateShippingLabelPdfBlob(data);
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = `Poonch-Collections-Label-${data.orderId}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  return blob;
}

export async function uploadInvoicePdfToStorage(
  orderId: string,
  invoiceNumber: string,
  pdfBlob: Blob
): Promise<{ url: string; storageUploaded: boolean }> {
  const filePath = `invoices/${orderId}/${invoiceNumber}.pdf`;
  const storageRef = ref(storage, filePath);

  const uploadWithTimeout = Promise.race([
    (async () => {
      await uploadBytes(storageRef, pdfBlob, {
        contentType: 'application/pdf',
        contentDisposition: `inline; filename="${invoiceNumber}.pdf"`,
      });
      return getDownloadURL(storageRef);
    })(),
    new Promise<never>((_, reject) =>
      window.setTimeout(() => reject(new Error('Storage upload timed out')), 7000)
    ),
  ]);

  const url = await uploadWithTimeout;
  return { url, storageUploaded: true };
}

export function canSharePdfFile(): boolean {
  if (typeof navigator === 'undefined' || !navigator.share || !navigator.canShare) {
    return false;
  }
  try {
    const testFile = new File(['test'], 'invoice.pdf', { type: 'application/pdf' });
    return navigator.canShare({ files: [testFile] });
  } catch {
    return false;
  }
}

export async function sharePdfFileNatively(
  data: PrintableInvoiceData,
  pdfBlob: Blob,
  message: string
): Promise<boolean> {
  if (!canSharePdfFile()) return false;
  const file = new File([pdfBlob], `Poonch-Collections-Invoice-${data.orderId}.pdf`, {
    type: 'application/pdf',
  });
  await navigator.share({
    title: `Poonch Collections Invoice ${data.invoiceNumber}`,
    text: message,
    files: [file],
  });
  return true;
}
