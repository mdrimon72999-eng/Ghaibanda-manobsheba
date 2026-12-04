import { useMemo, useState } from 'react';
import { Mail, MapPin, Phone, Search } from 'lucide-react';
import type { Member } from '../types';

interface MemberDirectoryProps {
  members: Member[];
}

function getInitials(name: string): string {
  const clean = name.replace(/\(.*?\)/g, '').trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase() || 'M';
}

export function MemberDirectory({ members }: MemberDirectoryProps) {
  const [filterType, setFilterType] = useState<'all' | 'executive' | 'general'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((member) => {
      if (filterType !== 'all' && member.memberType !== filterType) {
        return false;
      }
      if (!q) return true;
      return (
        member.fullName.toLowerCase().includes(q) ||
        member.designation.toLowerCase().includes(q) ||
        (member.district || '').toLowerCase().includes(q) ||
        member.phone.toLowerCase().includes(q)
      );
    });
  }, [members, filterType, searchQuery]);

  const executiveCount = members.filter((m) => m.memberType === 'executive').length;
  const generalCount = members.filter((m) => m.memberType === 'general').length;

  return (
    <section className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-stone-900">
            Member Directory & Designations
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            সদস্য তালিকা ও পদবি · {executiveCount} Executive · {generalCount} General Members
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Interactive Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl border border-stone-200">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterType === 'all'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              All ({members.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('executive')}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterType === 'executive'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Executive ({executiveCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('general')}
              className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterType === 'general'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              General ({generalCount})
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or designation..."
              aria-label="Search members"
              className="w-full sm:w-60 min-h-[42px] pl-9 pr-3 py-2 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/30 focus:border-emerald-800"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center">
          <p className="text-sm font-medium text-stone-700">
            No members match your current filter.
          </p>
          <p className="text-xs text-stone-500 mt-1">
            Try clearing the search query or switching committee tabs.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((member) => (
            <article
              key={member.id}
              className="bg-white border border-stone-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                {member.avatarUrl ? (
                  <img
                    src={member.avatarUrl}
                    alt={member.fullName}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-xl object-cover border border-stone-200 shrink-0 bg-stone-100"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-emerald-950/10 text-emerald-900 font-display font-bold text-base flex items-center justify-center shrink-0 border border-emerald-900/15">
                    {getInitials(member.fullName)}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-emerald-800">
                    {member.designation}
                  </p>
                  <h3 className="font-display text-base font-bold text-stone-900 mt-0.5 leading-snug">
                    {member.fullName}
                  </h3>
                  <p className="text-xs text-stone-500 mt-1">
                    {member.memberType === 'executive' ? 'Executive Committee' : 'General Member'}
                    {' · '}
                    Joined {member.joinedYear}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-stone-100 space-y-1.5 text-xs text-stone-600">
                <a
                  href={`tel:${member.phone}`}
                  className="flex items-center gap-2 hover:text-emerald-900 transition-colors font-mono"
                >
                  <Phone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  <span>{member.phone}</span>
                </a>
                {member.email && (
                  <a
                    href={`mailto:${member.email}`}
                    className="flex items-center gap-2 hover:text-emerald-900 transition-colors truncate"
                  >
                    <Mail className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span className="truncate">{member.email}</span>
                  </a>
                )}
                {member.district && (
                  <div className="flex items-center gap-2 text-stone-500">
                    <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span>{member.district}</span>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
