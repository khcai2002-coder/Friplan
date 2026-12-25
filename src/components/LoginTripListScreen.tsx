import React, { useRef, useState } from 'react';
import { useAuth } from '../firebase/AuthProvider';
import { useT } from '../i18n';
import { EmptyMap } from './desk/LiveMap';
import { isRealMode } from '../firebase/config';
import { guestLoginEnabled } from '../utils/guestLogin';
import { COVER_IMAGES } from '../data/mockTrips';
import { Mail } from 'lucide-react';
import {
  DoodleCompass,
  DoodleNotebook,
  DoodleSuitcase,
  EditorialImage,
  StickerButton,
  WashiTape,
} from './NotebookDecor';

function LoginForm() {
  const { t } = useT();
<<<<<<< HEAD
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, signInAsGuest, resetPassword, busy, error, clearError } = useAuth();
  const [register, setRegister] = useState(false);
  const [showGuest, setShowGuest] = useState(false);
  const [needEmail, setNeedEmail] = useState(false);
  const [resetSentEmail, setResetSentEmail] = useState('');
  const emailRef = useRef<HTMLInputElement>(null);
  const guestEnabled = guestLoginEnabled(import.meta.env.VITE_GUEST_LOGIN);
=======
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword, busy, error, clearError } = useAuth();
  const [register, setRegister] = useState(false);
  const [needEmail, setNeedEmail] = useState(false);
  const [resetSentEmail, setResetSentEmail] = useState('');
  const emailRef = useRef<HTMLInputElement>(null);
>>>>>>> origin/main
  const field = 'block mt-1 w-full min-h-11 px-3 rounded-xl bg-[#FFFDF8] border border-[#3B2E2A]/20';
  const formError = needEmail ? t('login.resetNeedEmail') : error;

  function clearMessages() {
    if (error) clearError();
    if (needEmail) setNeedEmail(false);
    if (resetSentEmail) setResetSentEmail('');
  }

  async function handleForgotPassword() {
    clearMessages();
    const input = emailRef.current;
    const email = input?.value.trim() ?? '';
    if (!email || !input?.validity.valid) {
      setNeedEmail(true);
      input?.focus();
      return;
    }
    if (await resetPassword(email)) setResetSentEmail(email);
  }

  return (
<<<<<<< HEAD
    <div className="mt-6">
      <form onChange={clearMessages} onSubmit={event => {
        event.preventDefault();
        clearMessages();
        const data = new FormData(event.currentTarget);
        const email = String(data.get('email'));
        const password = String(data.get('password'));
        if (register) void signUpWithEmail(email, password, String(data.get('displayName')));
        else void signInWithEmail(email, password);
      }}>
        <fieldset disabled={busy} className="space-y-3 text-sm text-[#3B2E2A] disabled:opacity-60">
          <StickerButton type="button" variant="primary" size="lg" className="w-full" onClick={() => {
            clearMessages();
            void signInWithGoogle();
          }}>
            {t('login.googleButton')}
          </StickerButton>
          {register && (
            <label className="block">{t('login.displayName')}
              <input className={field} name="displayName" autoComplete="nickname" required pattern=".*\S.*" title={t('login.displayNameRequired')} />
            </label>
          )}
          <label className="block">{t('login.email')}
            <input ref={emailRef} className={field} name="email" type="email" autoComplete="username" required />
          </label>
          <label className="block">{t('login.passwordMinSix')}
            <input className={field} name="password" type="password" minLength={6} required
              autoComplete={register ? 'new-password' : 'current-password'} />
          </label>
          {!register && (
            <button type="button" className="w-full min-h-11 underline" onClick={() => void handleForgotPassword()}>
              {t('login.forgotPassword')}
            </button>
          )}
          {formError && <p role="alert" className="text-red-800 break-words">{formError}</p>}
          {!formError && resetSentEmail && (
            <p role="status" className="text-sage-deep break-words">{t('login.resetSent', { email: resetSentEmail })}</p>
          )}
          <StickerButton type="submit" variant="amber" size="lg" className="w-full">
            {busy ? t('login.busy') : register ? t('login.signUpAndIn') : t('login.emailButton')}
          </StickerButton>
          <button type="button" className="w-full min-h-11 underline" onClick={() => {
            clearMessages();
            setRegister(!register);
          }}>
            {register ? t('login.haveAccount') : t('login.noAccount')}
          </button>
        </fieldset>
      </form>
      {guestEnabled && (
        <div className="mt-4 pt-4 border-t border-dashed border-[#3B2E2A]/20">
          {!showGuest ? (
            <StickerButton type="button" variant="secondary" size="lg"
              className="w-full whitespace-normal text-center" disabled={busy}
              onClick={() => {
                clearMessages();
                setShowGuest(true);
              }}>
              {t('login.guestButton')}
            </StickerButton>
          ) : (
            <form onChange={clearMessages} onSubmit={event => {
              event.preventDefault();
              clearMessages();
              const data = new FormData(event.currentTarget);
              void signInAsGuest(String(data.get('guestName') ?? ''));
            }}>
              <fieldset disabled={busy} className="space-y-3 text-sm text-[#3B2E2A] disabled:opacity-60">
                <label className="block">{t('login.guestName')}
                  <input className={field} name="guestName" autoComplete="nickname" maxLength={20}
                    required pattern=".*\S.*" title={t('login.displayNameRequired')} />
                </label>
                <p className="text-xs text-[#6E5D57] leading-relaxed break-words">{t('login.guestWarning')}</p>
                <StickerButton type="submit" variant="secondary" size="lg" className="w-full whitespace-normal text-center">
                  {busy ? t('login.busy') : t('login.guestEnter')}
                </StickerButton>
                <button type="button" className="w-full min-h-11 underline" onClick={() => {
                  clearMessages();
                  setShowGuest(false);
                }}>
                  {t('login.collapse')}
                </button>
              </fieldset>
            </form>
          )}
        </div>
      )}
    </div>
=======
    <form className="mt-6" onChange={clearMessages} onSubmit={event => {
      event.preventDefault();
      clearMessages();
      const data = new FormData(event.currentTarget);
      const email = String(data.get('email'));
      const password = String(data.get('password'));
      if (register) void signUpWithEmail(email, password, String(data.get('displayName')));
      else void signInWithEmail(email, password);
    }}>
      <fieldset disabled={busy} className="space-y-3 text-sm text-[#3B2E2A] disabled:opacity-60">
        <StickerButton type="button" variant="primary" size="lg" className="w-full" onClick={() => {
          clearMessages();
          void signInWithGoogle();
        }}>
          {t('login.googleButton')}
        </StickerButton>
        {register && (
          <label className="block">{t('login.displayName')}
            <input className={field} name="displayName" autoComplete="nickname" required pattern=".*\S.*" title={t('login.displayNameRequired')} />
          </label>
        )}
        <label className="block">{t('login.email')}
          <input ref={emailRef} className={field} name="email" type="email" autoComplete="username" required />
        </label>
        <label className="block">{t('login.passwordMinSix')}
          <input className={field} name="password" type="password" minLength={6} required
            autoComplete={register ? 'new-password' : 'current-password'} />
        </label>
        {!register && (
          <button type="button" className="w-full min-h-11 underline" onClick={() => void handleForgotPassword()}>
            {t('login.forgotPassword')}
          </button>
        )}
        {formError && <p role="alert" className="text-red-800 break-words">{formError}</p>}
        {!formError && resetSentEmail && (
          <p role="status" className="text-sage-deep break-words">{t('login.resetSent', { email: resetSentEmail })}</p>
        )}
        <StickerButton type="submit" variant="amber" size="lg" className="w-full">
          {busy ? t('login.busy') : register ? t('login.signUpAndIn') : t('login.emailButton')}
        </StickerButton>
        <button type="button" className="w-full min-h-11 underline" onClick={() => {
          clearMessages();
          setRegister(!register);
        }}>
          {register ? t('login.haveAccount') : t('login.noAccount')}
        </button>
      </fieldset>
    </form>
>>>>>>> origin/main
  );
}

export function LoginTripListScreen({ onLogin }: { onLogin: (method: 'google' | 'email') => void }) {
  const { t } = useT();
  const [emailInput, setEmailInput] = useState('amu.demo@friplan.example');
  const [showEmailForm, setShowEmailForm] = useState(false);

  if (isRealMode) {
    return (
      <main className="fixed inset-x-0 bottom-0 top-[var(--test-banner-h,0px)] flex items-center justify-center bg-cream px-4">
        <EmptyMap />
        <section role="dialog" aria-labelledby="login-title"
          className="relative w-full max-w-sm max-h-[calc(100dvh-var(--test-banner-h,0px)-4rem)] overflow-y-auto rounded-3xl bg-sand border border-kraft p-5 sm:p-7 shadow-xl">
          <h1 id="login-title" className="flex items-center gap-2 font-serif text-2xl font-bold">
            <DoodleCompass className="size-7 text-terracotta-dark" />
            {t('login.brandName')}
          </h1>
          <LoginForm />
        </section>
      </main>
    );
  }
  return (
    <main className="min-h-[calc(100vh-var(--test-banner-h,0px))] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Editorial notebook hero cover card */}
        <div className="lg:col-span-6 relative">
          <div className="notebook-card-solid rounded-3xl p-4 sm:p-5 relative">
            <WashiTape position="top-left" />
            <WashiTape position="top-right" />
            <div className="relative rounded-2xl overflow-hidden aspect-[16/10] bg-[#EFE3CE]">
              <EditorialImage
                src={COVER_IMAGES.lisbon}
                alt={t('login.heroAlt')}
                className="w-full h-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#2B1F1B]/80 via-[#2B1F1B]/25 to-transparent" />
              <div className="absolute bottom-3.5 left-4 right-4 text-[#FFFDF8]">
                <p className="text-xs tracking-wide opacity-90">
                  {t('login.heroEyebrow')}
                </p>
                <p className="font-serif text-lg sm:text-xl font-bold mt-0.5 leading-snug">
                  {t('login.heroHeadline')}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-[#6E5D57] px-1">
              <span className="inline-flex items-center gap-1.5">
                <DoodleCompass className="w-4 h-4 text-[#C85A32]" />
                {t('login.featureRoute')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <DoodleNotebook className="w-4 h-4 text-[#D98A3C]" />
                {t('login.featureVote')}
              </span>
            </div>
          </div>
        </div>

        {/* Sign-in panel */}
        <div className="lg:col-span-6">
          <div className="notebook-card rounded-3xl p-6 sm:p-8">
            <div className="flex items-center gap-2.5 mb-3">
              <DoodleSuitcase className="w-7 h-7 text-[#C85A32]" />
              <span className="font-serif text-2xl font-bold text-[#3B2E2A] tracking-tight">
                {t('login.brandName')}
              </span>
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#3B2E2A] leading-snug">
              {t('login.headingLine1')}
              <br />
              {t('login.headingLine2')}
            </h1>
            <p className="mt-2.5 text-sm text-[#6E5D57] leading-relaxed">
              {t('login.subtitle')}
            </p>

            <div className="mt-6 space-y-3">
              <StickerButton
                variant="primary"
                size="lg"
                className="w-full"
                onClick={() => onLogin('google')}
              >
                <span
                  aria-hidden="true"
                  className="w-5 h-5 rounded-full bg-[#FFFDF8] text-[#C85A32] font-bold text-xs flex items-center justify-center"
                >
                  G
                </span>
                <span>{t('login.googleButton')}</span>
              </StickerButton>

              {!showEmailForm ? (
                <StickerButton
                  variant="secondary"
                  size="lg"
                  className="w-full"
                  onClick={() => setShowEmailForm(true)}
                >
                  <Mail className="w-4 h-4 text-[#C85A32]" />
                  <span>{t('login.emailButton')}</span>
                </StickerButton>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onLogin('email');
                  }}
                  className="rounded-2xl bg-[#FAF5EB] border border-dashed border-[#3B2E2A]/20 p-4 space-y-3"
                >
                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-medium text-[#6E5D57] mb-1"
                    >
                      {t('login.demoEmailLabel')}
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      required
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFFDF8] border border-[#3B2E2A]/20 text-sm text-[#3B2E2A] focus:outline-none focus:border-[#C85A32]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <StickerButton
                      type="submit"
                      variant="amber"
                      size="md"
                      className="flex-1"
                    >
                      {t('login.demoEnterButton')}
                    </StickerButton>
                    <button
                      type="button"
                      onClick={() => setShowEmailForm(false)}
                      className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#6E5D57] hover:bg-[#EFE4D2] cursor-pointer"
                    >
                      {t('login.collapse')}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-dashed border-[#3B2E2A]/15 flex items-center justify-between text-xs text-[#6E5D57]">
              <span>{t('login.demoFooterLeft')}</span>
              <span>{t('login.demoFooterRight')}</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
