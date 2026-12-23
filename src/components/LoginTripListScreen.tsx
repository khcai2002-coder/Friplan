import React, { useState } from 'react';
import { useAuth } from '../firebase/AuthProvider';
import { EmptyMap } from './desk/LiveMap';
import { isRealMode } from '../firebase/config';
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
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, busy, error, clearError } = useAuth();
  const [register, setRegister] = useState(false);
  const field = 'block mt-1 w-full min-h-11 px-3 rounded-xl bg-[#FFFDF8] border border-[#3B2E2A]/20';

  return (
    <form className="mt-6" onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const email = String(data.get('email'));
      const password = String(data.get('password'));
      if (register) void signUpWithEmail(email, password, String(data.get('displayName')));
      else void signInWithEmail(email, password);
    }}>
      <fieldset disabled={busy} className="space-y-3 text-sm text-[#3B2E2A] disabled:opacity-60">
        <StickerButton type="button" variant="primary" size="lg" className="w-full" onClick={signInWithGoogle}>
          使用 Google 账号登录
        </StickerButton>
        {register && (
          <label className="block">显示名称
            <input className={field} name="displayName" autoComplete="nickname" required pattern=".*\S.*" title="请输入显示名称" />
          </label>
        )}
        <label className="block">邮箱
          <input className={field} name="email" type="email" autoComplete="username" required />
        </label>
        <label className="block">密码（至少 6 个字符）
          <input className={field} name="password" type="password" minLength={6} required
            autoComplete={register ? 'new-password' : 'current-password'} />
        </label>
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <StickerButton type="submit" variant="amber" size="lg" className="w-full">
          {busy ? '处理中…' : register ? '注册并登录' : '邮箱密码登录'}
        </StickerButton>
        <button type="button" className="w-full min-h-11 underline" onClick={() => {
          clearError();
          setRegister(!register);
        }}>
          {register ? '已有账号？去登录' : '还没有账号？注册'}
        </button>
      </fieldset>
    </form>
  );
}

export function LoginTripListScreen({ onLogin }: { onLogin: (method: 'google' | 'email') => void }) {
  const [emailInput, setEmailInput] = useState('amu.demo@friplan.example');
  const [showEmailForm, setShowEmailForm] = useState(false);

  if (isRealMode) {
    return (
      <main className="fixed inset-0 flex items-center justify-center bg-cream px-4">
        <EmptyMap />
        <section role="dialog" aria-labelledby="login-title"
          className="relative w-full max-w-sm max-h-[calc(100dvh-4rem)] overflow-y-auto rounded-3xl bg-sand border border-kraft p-5 sm:p-7 shadow-xl">
          <h1 id="login-title" className="flex items-center gap-2 font-serif text-2xl font-bold">
            <DoodleCompass className="size-7 text-terracotta-dark" />
            Friplan 旅伴纪
          </h1>
          <LoginForm />
        </section>
      </main>
    );
  }
  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Editorial notebook hero cover card */}
        <div className="lg:col-span-6 relative">
          <div className="notebook-card-solid rounded-3xl p-4 sm:p-5 relative">
            <WashiTape position="top-left" />
            <WashiTape position="top-right" />
            <div className="relative rounded-2xl overflow-hidden aspect-[16/10] bg-[#EFE3CE]">
              <EditorialImage
                src={COVER_IMAGES.lisbon}
                alt="里斯本暖阳与黄色复古电车"
                className="w-full h-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#2B1F1B]/80 via-[#2B1F1B]/25 to-transparent" />
              <div className="absolute bottom-3.5 left-4 right-4 text-[#FFFDF8]">
                <p className="text-xs tracking-wide opacity-90">
                  温暖手账风 · 熟人结伴旅行本
                </p>
                <p className="font-serif text-lg sm:text-xl font-bold mt-0.5 leading-snug">
                  把每一次出发，贴进同一本旅行手账
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-[#6E5D57] px-1">
              <span className="inline-flex items-center gap-1.5">
                <DoodleCompass className="w-4 h-4 text-[#C85A32]" />
                路线串联 · 多币种估算
              </span>
              <span className="inline-flex items-center gap-1.5">
                <DoodleNotebook className="w-4 h-4 text-[#D98A3C]" />
                24小时投票自动入表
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
                Friplan 旅伴纪
              </span>
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#3B2E2A] leading-snug">
              和熟人朋友一起，
              <br />
              慢悠悠规划下一趟旅程
            </h1>
            <p className="mt-2.5 text-sm text-[#6E5D57] leading-relaxed">
              熟人邀请制协作手账，无需手机号短信验证，也不开放陌生人注册。点击下方任意方式即可进入离线演示数据体验完整流程。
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
                <span>使用 Google 账号登录</span>
              </StickerButton>

              {!showEmailForm ? (
                <StickerButton
                  variant="secondary"
                  size="lg"
                  className="w-full"
                  onClick={() => setShowEmailForm(true)}
                >
                  <Mail className="w-4 h-4 text-[#C85A32]" />
                  <span>邮箱密码登录</span>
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
                      受邀成员邮箱（演示账号）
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
                      立即进入演示行程
                    </StickerButton>
                    <button
                      type="button"
                      onClick={() => setShowEmailForm(false)}
                      className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#6E5D57] hover:bg-[#EFE4D2] cursor-pointer"
                    >
                      收起
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-dashed border-[#3B2E2A]/15 flex items-center justify-between text-xs text-[#6E5D57]">
              <span>纯本地演示原型 · 零真实个人隐私数据</span>
              <span>熟人邀请制手账</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
