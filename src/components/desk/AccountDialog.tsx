import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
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
  const dialog = useRef<HTMLDialogElement>(null);
  const { user, busy, saveAccount } = useAuth();
  const [status, setStatus] = useState<{ kind: AccountChange['kind']; message: string }>();

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>, kind: AccountChange['kind']) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (key: string) => String(data.get(key) ?? '');
    const report = (message: string) => setStatus({ kind, message });
    let change: AccountChange;
    if (kind === 'name') {
      change = { kind, displayName: value('displayName') };
    } else {
      const currentPassword = value('currentPassword');
      if (kind === 'email') {
        change = { kind, currentPassword, newEmail: value('email') };
      } else {
        const password = value('password');
        if (Array.from(password).length < 8) return report('新密码至少需要 8 个字符。');
        if (password !== value('repeat')) return report('两次输入的密码不一致。');
        change = { kind, currentPassword, password };
      }
      form.reset();
    }
    report('正在保存…');
    report(await saveAccount(change));
  }

  function actions(kind: AccountChange['kind'], label: string) {
    return <>
      <button type="submit" className={submit} disabled={busy}>{label}</button>
      <p role="status" className="empty:hidden">{status?.kind === kind && status.message}</p>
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
          <h2 id="account-title" className="text-lg font-bold">帐号设置</h2>
          <button type="button" className="grid size-11 place-items-center" aria-label="关闭" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <form className={section} onSubmit={event => save(event, 'name')}>
          <label className="block">显示名称（1 至 20 个字符）
            <input className={input} name="displayName" autoComplete="nickname" defaultValue={name} required />
          </label>
          <p className="text-espresso-muted">保存后会同步到你加入的所有行程。</p>
          {actions('name', '保存名称')}
        </form>
        {user?.capabilities.canChangeEmail ? <>
          <form className={section} onSubmit={event => save(event, 'email')}>
            <label className="block">新邮箱
              <input className={input} type="email" name="email" autoComplete="email" required />
            </label>
            <PasswordField name="currentPassword" label="当前密码" />
            {actions('email', '发送验证邮件')}
          </form>
          <form className={section} onSubmit={event => save(event, 'password')}>
            <PasswordField name="currentPassword" label="当前密码" />
            <PasswordField name="password" label="新密码（至少 8 个字符）" />
            <PasswordField name="repeat" label="再次输入新密码" />
            {actions('password', '修改密码')}
          </form>
        </> : <p className={section}>邮箱和密码由 Google 帐号管理</p>}
      </div>
    </dialog>
  );
}
