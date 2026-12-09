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
        <div className="stamp flex min-w-0 items-center gap-2">
          <Globe2 size={14} strokeWidth={1.75} className="flex-none" />
          <span className="truncate sm:hidden">
            {trip.country_code} · {trip.currency_code}
          </span>
          <span className="hidden sm:inline">
            {trip.country_code} · {trip.currency_code} ·{' '}
            {formatDate(trip.start_date)} — {formatDate(trip.end_date)}
          </span>
        </div>
        <div className="flex flex-none items-center gap-2">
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
          <button
            className="tag flex items-center gap-1"
            onClick={onToggleMembers}
            title={membersOpen ? 'Hide members' : 'Show members'}
          >
            <Users size={12} /> {members.length}
          </button>
        </div>
      </div>

      <h1
        className="display m-0 mt-3 text-4xl leading-[1.08] sm:text-5xl"
        style={{ overflowWrap: 'anywhere' }}
      >
        {trip.name}
      </h1>
      <div className="num mt-3 flex min-w-0 items-center gap-3 text-sm">
        <span className="truncate">{trip.origin}</span>
        <span className="border-outline inline-block w-10 flex-none border-t" />
        <span className="truncate">{trip.destination}</span>
      </div>

      <div className="header-rail rule-top mt-5 pt-4">
        <div className="flex -space-x-2">
          {members.slice(0, 4).map((member) => (
            <Avatar key={member.id} name={member.name} colour={member.colour} />
          ))}
          {members.length > 4 && (
            <span className="tag tag-active num !min-h-7 !px-2">
              +{members.length - 4}
            </span>
          )}
        </div>
        <span className="stamp ml-auto hidden sm:inline">
          {trip.status === 'closed'
            ? 'TRIP CLOSED'
            : isAdmin
              ? 'YOU ARE ADMIN'
              : 'YOU ARE A MEMBER'}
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
