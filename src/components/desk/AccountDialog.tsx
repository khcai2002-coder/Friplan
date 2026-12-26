import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useT } from '../../i18n';
import { useAuth } from '../../firebase/AuthProvider';
import type { AccountChange } from '../../firebase/account';

const input = 'mt-1 block min-h-11 w-full rounded-lg border border-kraft bg-white px-3 text-base';
const submit = 'min-h-11 rounded-lg bg-terracotta-dark px-4 font-bold text-white disabled:opacity-60';
const section = 'space-y-3 border-t border-kraft py-4';

function PasswordField({ name, label }: { name: string; label: string }) {
  const current = name === 'currentPassword';
  return <label className="block">{label}
    <input className={input} name={name} type="password" required
      autoComplete={current ? 'current-password' : 'new-password'} />
  </label>;
}

export function AccountDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const { t } = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const { user, busy, saveAccount } = useAuth();
  const [status, setStatus] = useState<{ kind: AccountChange['kind']; message: string }>();

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>, kind: Exclude<AccountChange['kind'], 'saveGoogle'>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (key: string) => String(data.get(key) ?? '');
    const report = (message: string) => setStatus({ kind, message });
    let change: AccountChange;
    if (kind === 'name') {
      change = { kind, displayName: value('displayName') };
    } else if (kind === 'saveEmail') {
      const password = value('password');
      if (Array.from(password).length < 8) return report(t('account.passwordMinLength'));
      change = { kind, email: value('email'), password };
    } else {
      const currentPassword = value('currentPassword');
      if (kind === 'email') {
        change = { kind, currentPassword, newEmail: value('email') };
      } else {
        const password = value('password');
        if (Array.from(password).length < 8) return report(t('account.passwordMinLength'));
        if (password !== value('repeat')) return report(t('account.passwordMismatch'));
        change = { kind, currentPassword, password };
      }
      form.reset();
    }
    report(t('account.saving'));
    report(await saveAccount(change));
  }

  async function saveGoogle() {
    if (busy) return;
    setStatus({ kind: 'saveGoogle', message: t('account.saving') });
    setStatus({ kind: 'saveGoogle', message: await saveAccount({ kind: 'saveGoogle' }) });
  }

  function actions(kind: AccountChange['kind'], label: string) {
    return <>
      <button type="submit" className={submit} disabled={busy}>{label}</button>
      <p role="status" className="empty:hidden break-words">{status?.kind === kind && status.message}</p>
    </>;
  }

  return (
    <dialog ref={dialog} aria-labelledby="account-title"
      className="m-auto max-h-[90dvh] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-xl bg-sand text-sm text-espresso shadow-xl backdrop:bg-black/40"
      onCancel={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key !== 'Tab') return;
        const fields = event.currentTarget.querySelectorAll<HTMLElement>('button:enabled,input:enabled');
        const first = fields[0], last = fields[fields.length - 1];
        if (document.activeElement === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}>
      <div className="px-4">
        <div className="flex items-center justify-between py-2">
          <h2 id="account-title" className="text-lg font-bold">{t('account.title')}</h2>
          <button type="button" className="grid size-11 place-items-center" aria-label={t('common.close')} onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <form className={section} onSubmit={event => save(event, 'name')}>
          <label className="block">{t('account.displayNameLabel')}
            <input className={input} name="displayName" autoComplete="nickname" defaultValue={name} required />
          </label>
          <p className="text-espresso-muted">{t('account.displayNameHint')}</p>
          {actions('name', t('account.saveName'))}
        </form>
        {!user?.capabilities.canSave && (status?.kind === 'saveGoogle' || status?.kind === 'saveEmail') && (
          <p role="status" className="border-t border-kraft py-3 font-medium text-sage-deep break-words">
            {status.message}
          </p>
        )}
        {user?.capabilities.canSave ? (
          <div className={section}>
            <h3 className="text-base font-bold break-words">{t('account.saveTitle')}</h3>
            <p className="text-espresso-muted break-words">{t('account.saveIntro')}</p>
            <button type="button" className={`${submit} w-full cursor-pointer`} disabled={busy}
              onClick={() => void saveGoogle()}>
              {t('account.saveGoogle')}
            </button>
            <p role="status" className="empty:hidden break-words">
              {status?.kind === 'saveGoogle' && status.message}
            </p>
            <form className="space-y-3 border-t border-dashed border-kraft pt-3"
              onSubmit={event => save(event, 'saveEmail')}>
              <label className="block">{t('login.email')}
                <input className={input} type="email" name="email" autoComplete="email" required />
              </label>
              <PasswordField name="password" label={t('account.savePasswordLabel')} />
              {actions('saveEmail', t('account.saveEmailSubmit'))}
            </form>
          </div>
        ) : user?.capabilities.canChangeEmail ? <>
          <form className={section} onSubmit={event => save(event, 'email')}>
            <label className="block">{t('account.newEmail')}
              <input className={input} type="email" name="email" autoComplete="email" required />
            </label>
            <PasswordField name="currentPassword" label={t('account.currentPassword')} />
            {actions('email', t('account.sendVerifyEmail'))}
          </form>
          <form className={section} onSubmit={event => save(event, 'password')}>
            <PasswordField name="currentPassword" label={t('account.currentPassword')} />
            <PasswordField name="password" label={t('account.newPasswordLabel')} />
            <PasswordField name="repeat" label={t('account.repeatPasswordLabel')} />
            {actions('password', t('account.changePassword'))}
          </form>
        </> : <p className={section}>{t('account.googleManaged')}</p>}
      </div>
    </dialog>
  );
}
