'use client';

import { useState } from 'react';
import { Check, Copy, Globe2, Lock, Users } from 'lucide-react';
import { formatDate } from '@/lib/format';
import type { Member, Trip } from '@/lib/types';
import { ThemeToggle } from './ThemeToggle';
import { Avatar, Button } from './ui';

export function TripHeader({
  trip,
  members,
  currentMemberId,
  onCopyLink,
  onCloseTrip,
  onToggleMembers,
  membersOpen,
}: {
  trip: Trip;
  members: Member[];
  currentMemberId: string | null;
  onCopyLink: () => void;
  onCloseTrip: () => void;
  onToggleMembers: () => void;
  membersOpen: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const me = members.find((m) => m.id === currentMemberId);
  const isAdmin = me?.role === 'admin';

  return (
    <header className="mb-8">
      <div className="flex items-start justify-between gap-3">
        <div className="stamp flex items-center gap-2 min-w-0">
          <Globe2 size={14} strokeWidth={1.75} className="flex-none" />
          <span className="sm:hidden truncate">{trip.country_code} · {trip.currency_code}</span>
          <span className="hidden sm:inline">
            {trip.country_code} · {trip.currency_code} · {formatDate(trip.start_date)} — {formatDate(trip.end_date)}
          </span>
        </div>
        <div className="flex items-center gap-2 flex-none">
          <ThemeToggle />
          <button
            className="tag tag-active num"
            onClick={() => {
              onCopyLink();
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            title="Copy invite link"
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? 'COPIED' : trip.join_code}
          </button>
          <button className="tag flex items-center gap-1" onClick={onToggleMembers} title={membersOpen ? 'Hide members' : 'Show members'}>
            <Users size={12} /> {members.length}
          </button>
        </div>
      </div>

      <h1 className="display text-4xl sm:text-5xl leading-[1.08] mt-3 m-0" style={{ overflowWrap: 'anywhere' }}>{trip.name}</h1>
      <div className="flex items-center gap-3 mt-3 num text-sm min-w-0">
        <span className="truncate">{trip.origin}</span>
        <span className="inline-block w-10 border-t border-outline flex-none" />
        <span className="truncate">{trip.destination}</span>
      </div>

      <div className="header-rail mt-5 pt-4 rule-top">
        <div className="flex -space-x-2">
          {members.slice(0, 4).map((member) => (
            <Avatar key={member.id} name={member.name} colour={member.colour} />
          ))}
          {members.length > 4 && (
            <span className="tag tag-active !px-2 !min-h-7 num">+{members.length - 4}</span>
          )}
        </div>
        <span className="stamp ml-auto hidden sm:inline">
          {trip.status === 'closed' ? 'TRIP CLOSED' : isAdmin ? 'YOU ARE ADMIN' : 'YOU ARE A MEMBER'}
        </span>
        {isAdmin && trip.status === 'active' && (
          <Button variant="outline" size="small" onClick={onCloseTrip}>
            <Lock size={12} /> Close trip
          </Button>
        )}
      </div>
    </header>
  );
}
