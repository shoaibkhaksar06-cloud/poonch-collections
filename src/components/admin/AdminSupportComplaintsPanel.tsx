import { useMemo, useState } from 'react';
import {
  Check,
  MessageCircle,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { buildWhatsAppUrl } from '../../lib/whatsapp';
import {
  complaintService,
  formatSupportDate,
  returnRequestService,
} from '../../services/supportService';
import { SafeImage } from '../SafeImage';
import type {
  ComplaintStatus,
  CustomerComplaint,
  ReturnExchangeRequest,
  ReturnExchangeStatus,
} from '../../types/store';

interface AdminSupportComplaintsPanelProps {
  complaints: CustomerComplaint[];
  returnRequests: ReturnExchangeRequest[];
  brandName: string;
  notify: (type: 'ok' | 'err', text: string) => void;
}

const COMPLAINT_STATUS_OPTIONS: { value: ComplaintStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
];

const RETURN_STATUS_OPTIONS: { value: ReturnExchangeStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
];

export function AdminSupportComplaintsPanel({
  complaints,
  returnRequests,
  brandName,
  notify,
}: AdminSupportComplaintsPanelProps) {
  const [activeTab, setActiveTab] = useState<'complaints' | 'returns'>('complaints');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  const [complaintEdits, setComplaintEdits] = useState<
    Record<string, { status: ComplaintStatus; adminNotes: string }>
  >({});
  const [returnEdits, setReturnEdits] = useState<
    Record<string, { status: ReturnExchangeStatus; adminNotes: string }>
  >({});

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return complaints.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (q) {
        const hay = `${c.referenceId} ${c.customerName} ${c.customerPhone} ${c.orderNumber} ${c.category} ${c.productName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [complaints, statusFilter, searchQuery]);

  const filteredReturns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return returnRequests.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.referenceId} ${r.customerName} ${r.customerPhone} ${r.orderNumber} ${r.productName} ${r.requestType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [returnRequests, statusFilter, searchQuery]);

  const handleSaveComplaint = async (c: CustomerComplaint) => {
    const draft = complaintEdits[c.id] || { status: c.status, adminNotes: c.adminNotes };
    setBusyId(c.id);
    try {
      await complaintService.updateAdmin(c.id, draft);
      notify('ok', `Updated complaint ${c.referenceId} (${draft.status}).`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update complaint.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteComplaint = async (c: CustomerComplaint) => {
    setBusyId(c.id);
    try {
      await complaintService.remove(c.id);
      notify('ok', `Deleted complaint ${c.referenceId}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete complaint.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveReturn = async (r: ReturnExchangeRequest) => {
    const draft = returnEdits[r.id] || { status: r.status, adminNotes: r.adminNotes };
    setBusyId(r.id);
    try {
      await returnRequestService.updateAdmin(r.id, draft);
      notify('ok', `Updated return/exchange ${r.referenceId} (${draft.status}).`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update return request.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReturn = async (r: ReturnExchangeRequest) => {
    setBusyId(r.id);
    try {
      await returnRequestService.remove(r.id);
      notify('ok', `Deleted request ${r.referenceId}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to delete request.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-[#0E0E0E]">
          Customer Support, Complaints &amp; Returns
        </h1>
        <p className="text-sm text-[#57534E] mt-1">
          Inspect submitted customer complaints and return/exchange requests, update resolution status, add internal notes, and reply on WhatsApp.
        </p>
      </div>

      {/* Tabs & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E6DEC8] p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('complaints');
              setStatusFilter('all');
            }}
            className={`px-4 py-2 text-xs font-semibold border cursor-pointer ${
              activeTab === 'complaints'
                ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                : 'bg-[#FAF7F2] text-[#0E0E0E] border-[#E6DEC8]'
            }`}
          >
            Complaints ({complaints.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('returns');
              setStatusFilter('all');
            }}
            className={`px-4 py-2 text-xs font-semibold border cursor-pointer ${
              activeTab === 'returns'
                ? 'bg-[#0E0E0E] text-white border-[#0E0E0E]'
                : 'bg-[#FAF7F2] text-[#0E0E0E] border-[#E6DEC8]'
            }`}
          >
            Return &amp; Exchange Requests ({returnRequests.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ref ID, phone, name..."
              className="pl-8 pr-3 py-1.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs w-56"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
          >
            <option value="all">All Statuses</option>
            {(activeTab === 'complaints' ? COMPLAINT_STATUS_OPTIONS : RETURN_STATUS_OPTIONS).map(
              (opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              )
            )}
          </select>
        </div>
      </div>

      {activeTab === 'complaints' ? (
        filteredComplaints.length === 0 ? (
          <div className="bg-white border border-[#E6DEC8] p-10 text-center text-sm text-[#57534E]">
            No customer complaints found.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredComplaints.map((c) => {
              const draft = complaintEdits[c.id] || {
                status: c.status,
                adminNotes: c.adminNotes || '',
              };
              const isBusy = busyId === c.id;
              const replyUrl = buildWhatsAppUrl(
                c.customerPhone,
                `Assalam-o-Alaikum ${c.customerName}! Regarding your ${brandName} support ticket ${c.referenceId} (${c.category}): `
              );

              return (
                <div
                  key={c.id}
                  className="bg-white border border-[#E6DEC8] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-bold text-[#A6823D]">
                        {c.referenceId} · {c.category}
                      </p>
                      <h3 className="font-semibold text-base text-[#0E0E0E] mt-1">
                        {c.customerName}{' '}
                        <span className="text-xs font-normal text-[#57534E] tabular-nums">
                          ({c.customerPhone})
                        </span>
                      </h3>
                      <p className="text-xs text-[#57534E] mt-0.5">
                        {c.orderNumber ? `Order: ${c.orderNumber} · ` : ''}
                        {c.productName ? `Product: ${c.productName} · ` : ''}
                        Created: {formatSupportDate(c.createdAt)} · Updated:{' '}
                        {formatSupportDate(c.updatedAt)}
                      </p>
                    </div>

                    {replyUrl && (
                      <a
                        href={replyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp Customer
                      </a>
                    )}
                  </div>

                  <p className="text-sm text-[#292524] bg-[#FAF7F2] border border-[#F3EDE2] p-3.5 whitespace-pre-line">
                    {c.description}
                  </p>

                  {c.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewImg(c.imageUrl)}
                      className="block w-24 h-24 overflow-hidden border border-[#E6DEC8] cursor-pointer"
                    >
                      <SafeImage
                        src={c.imageUrl}
                        alt={`Complaint attachment ${c.referenceId}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-[#F3EDE2]">
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                        Resolution Status
                      </label>
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          setComplaintEdits((prev) => ({
                            ...prev,
                            [c.id]: {
                              ...draft,
                              status: e.target.value as ComplaintStatus,
                            },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs font-medium"
                      >
                        {COMPLAINT_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-6">
                      <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                        Internal Admin Notes
                      </label>
                      <input
                        type="text"
                        value={draft.adminNotes}
                        onChange={(e) =>
                          setComplaintEdits((prev) => ({
                            ...prev,
                            [c.id]: { ...draft, adminNotes: e.target.value },
                          }))
                        }
                        placeholder="Add internal resolution notes..."
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3 flex items-end gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveComplaint(c)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Save
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteComplaint(c)}
                        aria-label={`Delete complaint ${c.referenceId}`}
                        className="p-2 border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredReturns.length === 0 ? (
        <div className="bg-white border border-[#E6DEC8] p-10 text-center text-sm text-[#57534E]">
          No return or exchange requests found.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReturns.map((r) => {
            const draft = returnEdits[r.id] || {
              status: r.status,
              adminNotes: r.adminNotes || '',
            };
            const isBusy = busyId === r.id;
            const replyUrl = buildWhatsAppUrl(
              r.customerPhone,
              `Assalam-o-Alaikum ${r.customerName}! Regarding your ${brandName} ${r.requestType.toUpperCase()} request ${r.referenceId} (Order ${r.orderNumber}): `
            );

            return (
              <div
                key={r.id}
                className="bg-white border border-[#E6DEC8] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs font-bold text-[#A6823D] uppercase">
                      {r.referenceId} · {r.requestType} · {r.issueCategory.replace(/_/g, ' ')}
                    </p>
                    <h3 className="font-semibold text-base text-[#0E0E0E] mt-1">
                      {r.customerName}{' '}
                      <span className="text-xs font-normal text-[#57534E] tabular-nums">
                        ({r.customerPhone})
                      </span>
                    </h3>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      Order: <strong>{r.orderNumber}</strong> · Product:{' '}
                      <strong>{r.productName}</strong> · Submitted:{' '}
                      {formatSupportDate(r.createdAt)} · Updated:{' '}
                      {formatSupportDate(r.updatedAt)}
                    </p>
                  </div>

                  {replyUrl && (
                    <a
                      href={replyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp Customer
                    </a>
                  )}
                </div>

                <p className="text-sm text-[#292524] bg-[#FAF7F2] border border-[#F3EDE2] p-3.5 whitespace-pre-line">
                  {r.issueDescription}
                </p>

                {r.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewImg(r.imageUrl)}
                    className="block w-24 h-24 overflow-hidden border border-[#E6DEC8] cursor-pointer"
                  >
                    <SafeImage
                      src={r.imageUrl}
                      alt={`Return attachment ${r.referenceId}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-[#F3EDE2]">
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                      Approval Status
                    </label>
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setReturnEdits((prev) => ({
                          ...prev,
                          [r.id]: {
                            ...draft,
                            status: e.target.value as ReturnExchangeStatus,
                          },
                        }))
                      }
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs font-medium"
                    >
                      {RETURN_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                      Admin Inspection Notes
                    </label>
                    <input
                      type="text"
                      value={draft.adminNotes}
                      onChange={(e) =>
                        setReturnEdits((prev) => ({
                          ...prev,
                          [r.id]: { ...draft, adminNotes: e.target.value },
                        }))
                      }
                      placeholder="Approval reason, courier note, refund/exchange decision..."
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-end gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSaveReturn(r)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#0E0E0E] text-white text-xs font-semibold hover:bg-[#C5A059] hover:text-[#0E0E0E] cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Save
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteReturn(r)}
                      aria-label={`Delete request ${r.referenceId}`}
                      className="p-2 border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewImg(null)}
            aria-label="Close attachment preview"
            className="absolute top-4 right-4 p-2 bg-white text-[#0E0E0E] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewImg}
            alt="Customer support attachment"
            className="max-w-full max-h-[85vh] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
