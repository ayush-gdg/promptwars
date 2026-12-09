'use client';

import { useState } from 'react';
import { api } from '@/lib/client';
import { formatDate } from '@/lib/format';
import type { Member, Trip } from '@/lib/types';
import { Avatar, Button, useToast } from './ui';

export function MembersPanel({
  trip,
  members,
  currentMemberId,
  refresh,
}: {
  trip: Trip;
  members: Member[];
  currentMemberId: string | null;
  refresh: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const me = members.find((m) => m.id === currentMemberId);
  const isAdmin = me?.role === 'admin';

  const update = async (member: Member, patch: Record<string, unknown>) => {
    setBusy(member.id);
    try {
      await api(
        `/api/trips/${trip.id}/members/${member.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify(patch),
        },
        trip.id,
      );
      toast('Member updated');
      refresh();
    } catch (error) {
      toast((error as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const link =
    typeof window === 'undefined'
      ? ''
      : `${window.location.origin}/join/${trip.join_code}`;

  return (
    <section className="rule-top pt-5 pb-6">
      <div className="section-head">
        <h2>Travellers</h2>
        <span className="stamp ml-auto">{members.length} PEOPLE</span>
      </div>

      <div className="mb-5 flex items-center gap-2">
        <input
          readOnly
          value={link}
          className="field num min-w-0 !text-xs"
          aria-label="Invite link"
        />
        <Button
          variant="outline"
          size="small"
          onClick={() => {
            void navigator.clipboard?.writeText(link);
            toast('Invite link copied');
          }}
        >
          Copy
        </Button>
      </div>

      <ul
        className="m-0 list-none divide-y p-0"
        style={{ borderColor: 'var(--rule)' }}
      >
        {members.map((member) => (
          <li key={member.id} className="members-row py-3">
            <Avatar name={member.name} colour={member.colour} size={34} />
            <div className="min-w-0 flex-1 basis-full sm:basis-auto">
              <div className="text-sm font-semibold">
                {member.name}{' '}
                {member.id === currentMemberId && (
                  <span className="stamp">(you)</span>
                )}
              </div>
              <div className="stamp mt-1">
                joined {formatDate(member.join_date)}
                {member.left_date
                  ? ` · left ${formatDate(member.left_date)}`
                  : ''}
              </div>
            </div>
            <span
              className={`tag ${member.role === 'admin' ? 'tag-active' : ''}`}
            >
              {member.role}
            </span>
            {isAdmin && (
              <div className="members-actions flex gap-1">
                {member.role !== 'admin' && (
                  <Button
                    variant="outline"
                    size="small"
                    disabled={busy === member.id}
                    onClick={() => update(member, { role: 'admin' })}
                  >
                    Make admin
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="small"
                  disabled={busy === member.id}
                  onClick={() =>
                    update(member, {
                      left: !member.left_date,
                      leftDate: new Date().toISOString().slice(0, 10),
                    })
                  }
                >
                  {member.left_date ? 'Rejoin' : 'Mark left'}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
