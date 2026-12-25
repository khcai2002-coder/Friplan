import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { getInvite, joinTrip, RemovedFromTripError, type Invite } from '../firebase/trips';
import { useT } from '../i18n';
import type { Trip } from '../types/trip';
import { DoodleSuitcase, StickerButton } from './NotebookDecor';
import { GuestNoticeBanner } from './GuestNoticeBanner';

interface JoinTripScreenProps {
  token: string | null;
  user: Pick<User, 'uid' | 'displayName'>;
  trips: Trip[];
  onClose: (tripId?: string) => void;
}

export function JoinTripScreen({ token, user, trips, onClose }: JoinTripScreenProps) {
  const { t } = useT();
  const [invite, setInvite] = useState<Invite | null | undefined>(token ? undefined : null);
  const [draft, setDraft] = useState<string>();
  const [joining, setJoining] = useState(false);
  const [joinedId, setJoinedId] = useState<string>();
  const [error, setError] = useState('');
  const [removedByOrganizer, setRemovedByOrganizer] = useState(false);
  const name = draft ?? user.displayName?.trim().slice(0, 20) ?? '';

  useEffect(() => {
    if (!token) return;
    let active = true;
    getInvite(token).then(result => {
      if (active) setInvite(result);
    }).catch(() => {
      if (active) setError(t('join.loadFailed'));
    });
    return () => { active = false; };
  }, [token]);

  // Existing members go straight to their desk, preserving their name and role.
  const existing = trips.find(trip => trip.id === invite?.tripId);
  useEffect(() => {
    const id = existing?.id ?? joinedId;
    if (id) onClose(id);
  }, [existing, joinedId, onClose]);

  async function join() {
    if (!token || !invite || !name.trim() || joining || removedByOrganizer) return;
    setJoining(true);
    setError('');
    try {
      const id = await joinTrip(user, token, name.trim());
      if (id) setJoinedId(id);
      else setInvite(null);
    } catch (failure) {
      if (failure instanceof RemovedFromTripError) {
        setRemovedByOrganizer(true);
      } else {
        setError(t('join.joinFailed'));
      }
    } finally {
      setJoining(false);
    }
  }

  return (
<<<<<<< HEAD
    <div className="min-h-[calc(100vh-var(--test-banner-h,0px))] flex flex-col text-[#3B2E2A]">
      <GuestNoticeBanner />
      <main className="flex-1 grid place-items-center px-4 py-10">
        <section className="notebook-card rounded-3xl p-6 w-full min-w-0 max-w-md space-y-4">
=======
    <main className="min-h-[calc(100vh-var(--test-banner-h,0px))] grid place-items-center px-4 py-10 text-[#3B2E2A]">
      <section className="notebook-card rounded-3xl p-6 w-full min-w-0 max-w-md space-y-4">
>>>>>>> origin/main
        <h1 className="flex items-center gap-2 font-serif text-xl font-bold">
          <DoodleSuitcase className="w-6 h-6 text-[#C85A32]" /> {t('join.title')}
        </h1>
        {invite === undefined && !error && <p role="status">{t('join.loading')}</p>}
        {invite === null && <p role="alert">{t('join.invalidInvite')}</p>}
        {invite && !existing && !removedByOrganizer && (
          <form className="space-y-4" onSubmit={event => {
            event.preventDefault();
            void join();
          }}>
            <p className="break-words">{t('join.invitedBy', { name: invite.organizerName })}</p>
            <h2 className="font-serif text-2xl font-bold break-words">{invite.tripTitle}</h2>
            <label className="block text-sm">{t('join.nameLabel')}
              <input required maxLength={20} autoComplete="nickname" value={name} disabled={joining}
                onChange={event => setDraft(event.target.value)}
                className="block mt-2 w-full min-h-11 px-3 text-base rounded-xl bg-[#FFFDF8] border border-[#3B2E2A]/20" />
            </label>
            <StickerButton type="submit" size="lg" className="w-full disabled:opacity-60"
              disabled={joining || !name.trim()}>
              {joining ? t('join.joining') : t('join.joinButton')}
            </StickerButton>
          </form>
        )}
        {removedByOrganizer && <p role="alert" className="text-red-800">{t('join.removedByOrganizer')}</p>}
        {!removedByOrganizer && error && <p role="alert" className="text-red-800">{error}</p>}
        <button type="button" className="w-full min-h-11 underline" disabled={joining}
          onClick={() => onClose()}>{t('join.backToDesk')}</button>
        </section>
      </main>
    </div>
  );
}
