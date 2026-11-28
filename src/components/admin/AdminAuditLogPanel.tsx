import { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import type { AuditLogEntry } from '../../types/store';

function formatLogTime(val: AuditLogEntry['createdAt']): string {
  if (!val) return 'Just now';
  if (typeof val === 'object' && 'toDate' in val && typeof val.toDate === 'function') {
    return val.toDate().toLocaleString('en-PK', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  const d = new Date(val as string | Date);
  return Number.isNaN(d.getTime()) ? 'Recent' : d.toLocaleString('en-PK');
}

export function AdminAuditLogPanel({ logs }: { logs: AuditLogEntry[] }) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.summary.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.entityType.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q)
    );
  }, [logs, search]);

  return (
    <div className="bg-white border border-[#E6DEC8] p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#0E0E0E]">
            Recent Administrative Activity Logs
          </h2>
          <p className="text-xs text-[#57534E] mt-1">
            Audit trail of Owner dashboard updates across products, categories, banners, pages, media, and homepage publishing.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter logs..."
            className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CFC2] text-xs focus:outline-none focus:border-[#0E0E0E]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-sm text-[#57534E]">
          <History className="w-8 h-8 text-[#C5A059] mx-auto mb-2" strokeWidth={1.4} />
          No administrative activity recorded yet. Changes saved in the Owner Dashboard will appear here automatically.
        </div>
      ) : (
        <div className="divide-y divide-[#F3EDE2] border border-[#E6DEC8]">
          {filtered.map((entry) => (
            <div
              key={entry.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 bg-[#0E0E0E] text-[#FAF7F2] font-semibold uppercase tracking-wide text-[10px]">
                    {entry.entityType}
                  </span>
                  <span className="font-semibold text-[#0E0E0E]">{entry.summary}</span>
                </div>
                <p className="text-[11px] text-[#78716C] mt-1">
                  By {entry.actorEmail} · Action: {entry.action}
                </p>
              </div>
              <span className="text-[11px] text-[#57534E] tabular-nums shrink-0">
                {formatLogTime(entry.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
