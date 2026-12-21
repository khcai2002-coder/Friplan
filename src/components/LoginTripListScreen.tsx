import React, { useState } from 'react';
import { useAuth } from '../firebase/AuthProvider';
import { EmptyMap } from './desk/LiveMap';
import { isRealMode } from '../firebase/config';
import { inviteHashFromLink } from '../utils/invite';
import { COVER_IMAGES } from '../data/mockTrips';
import {
  Link2,
  LogOut,
  Mail,
  Plus,
} from 'lucide-react';
import type { Trip, UserRole } from '../types/trip';
import {
  formatTicketDateRange,
  getTicketCountryMeta,
} from '../utils/tripTicketMeta';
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

function InviteLinkForm() {
  const [invalid, setInvalid] = useState(false);
  return (
    <form className="min-w-0 flex-1" onSubmit={event => {
      event.preventDefault();
      const hash = inviteHashFromLink(String(new FormData(event.currentTarget).get('link')));
      if (hash) location.hash = hash;
      else setInvalid(true);
    }}>
      <div className="flex items-center gap-2">
        <input name="link" aria-label="邀请链接" placeholder="粘贴邀请链接" inputMode="url"
          autoComplete="off" onChange={() => setInvalid(false)}
          className="min-w-0 flex-1 min-h-11 px-3 rounded-xl bg-[#FFFDF8] border border-[#3B2E2A]/20" />
        <StickerButton type="submit" variant="secondary">查看邀请</StickerButton>
      </div>
      {invalid && <p role="alert" className="mt-2 text-sm text-red-800">邀请链接无效，请粘贴完整的行程邀请链接。</p>}
    </form>
  );
}

interface LoginTripListScreenProps {
  isLoggedIn: boolean;
  role: UserRole | undefined;
  trips: Trip[];
  onLogin: (method: 'google' | 'email') => void;
  onLogout: () => void;
  onChangeRole: (role: UserRole) => void;
  onSelectTrip: (tripId: string) => void;
  onOpenCreateTrip: () => void;
  onOpenInviteJoin: () => void;
}

export function LoginTripListScreen({
  isLoggedIn,
  role,
  trips,
  onLogin,
  onLogout,
  onChangeRole,
  onSelectTrip,
  onOpenCreateTrip,
  onOpenInviteJoin,
}: LoginTripListScreenProps) {
  const [emailInput, setEmailInput] = useState('amu.demo@friplan.example');
  const [showEmailForm, setShowEmailForm] = useState(false);

  const activeTrips = trips.filter((t) => t.status === 'active');
  const lockedTrips = trips.filter((t) => t.status === 'locked');

  const { user, signOut, busy, error } = useAuth();
  if (isRealMode && !user) {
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
  if (!isRealMode && !isLoggedIn) {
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

  return (
    <main className="max-w-5xl mx-auto px-4 pt-5 pb-14">
      {/* Top Notebook Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-dashed border-[#3B2E2A]/20">
        <div className="flex items-center gap-2.5">
          <DoodleSuitcase className="w-6 h-6 text-[#C85A32] shrink-0" />
          <div>
            <h1 className="font-serif text-xl sm:text-2xl font-bold text-[#3B2E2A] leading-none">
              Friplan 旅伴纪
            </h1>
            <p className="text-xs text-[#6E5D57] mt-1">
              我的结伴旅行手账{!isRealMode && ' · 本地已缓存'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={isRealMode ? signOut : onLogout}
          disabled={busy}
          className="min-h-11 px-3 py-1.5 rounded-xl text-xs font-medium text-[#6E5D57] hover:text-[#3B2E2A] hover:bg-[#F5EDE0] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{isRealMode ? '退出登录' : '返回登录页'}</span>
        </button>
      </header>
      {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}

      {/* Role Switcher & Quick Action Bar */}
      <section
        aria-label="身份切换与行程操作"
        className="mt-5 notebook-card rounded-2xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
      >
        {!isRealMode && <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-[#6E5D57]">
            当前体验身份：
          </span>
          <div
            role="group"
            aria-label="当前体验身份切换"
            className="inline-flex items-center p-1 rounded-full bg-[#F5EDE0] border border-[#3B2E2A]/15"
          >
            <button
              type="button"
              onClick={() => onChangeRole('organizer')}
              aria-pressed={role === 'organizer'}
              className={`min-h-11 px-3.5 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                role === 'organizer'
                  ? 'bg-terracotta-dark text-[#FFFDF8] shadow-sm'
                  : 'text-[#6E5D57] hover:text-[#3B2E2A]'
              }`}
            >
              发起人（小林）
            </button>
            <button
              type="button"
              onClick={() => onChangeRole('friend')}
              aria-pressed={role === 'friend'}
              className={`min-h-11 px-3.5 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                role === 'friend'
                  ? 'bg-terracotta-dark text-[#FFFDF8] shadow-sm'
                  : 'text-[#6E5D57] hover:text-[#3B2E2A]'
              }`}
            >
              同行朋友（阿木）
            </button>
          </div>
          <p className="text-xs text-[#6E5D57] w-full sm:w-auto">
            {role === 'organizer'
              ? '可编辑行程明细、锁定历史记录'
              : '可添加/发起投票、协作备忘，无法锁定或改他人日程'}
          </p>
        </div>}

        <div className="flex flex-wrap items-center gap-2.5">
          <StickerButton variant="primary" size="md" onClick={onOpenCreateTrip}>
            <Plus className="w-4 h-4" />
            <span>新建行程</span>
          </StickerButton>
          {!isRealMode && <StickerButton variant="secondary" size="md" onClick={onOpenInviteJoin}>
            <Link2 className="w-4 h-4 text-[#C85A32]" />
            <span>通过邀请链接加入</span>
          </StickerButton>}
        </div>
        {isRealMode && <InviteLinkForm />}
      </section>

      {/* Active Trips */}
      <section className="mt-7" aria-labelledby="active-trips-heading">
        <div className="flex items-baseline justify-between mb-3.5">
          <h2
            id="active-trips-heading"
            className="font-serif text-lg font-bold text-[#3B2E2A]"
          >
            <span className="ink-highlight">进行中的旅程</span>
          </h2>
          <span className="text-xs text-[#6E5D57] font-mono tabular-nums">
            共 {activeTrips.length} 枚票根
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {activeTrips.map((trip) => (
            <TripListCard
              key={trip.id}
              trip={trip}
              onSelect={() => onSelectTrip(trip.id)}
            />
          ))}
        </div>
      </section>

      {/* Locked Historical Trips */}
      <section className="mt-9" aria-labelledby="locked-trips-heading">
        <div className="flex items-baseline justify-between mb-3.5">
          <h2
            id="locked-trips-heading"
            className="font-serif text-lg font-bold text-[#3B2E2A]"
          >
            历史已锁定归档
          </h2>
          <span className="text-xs text-[#6E5D57] font-mono tabular-nums">
            共 {lockedTrips.length} 枚归档票根
          </span>
        </div>

        {lockedTrips.length === 0 ? (
          <div className="notebook-card rounded-2xl p-6 text-center text-sm text-[#6E5D57]">
            暂无已锁定的历史旅程，发起人可在行程右上角「分享与更多」菜单中将结束的行程归档锁定。
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {lockedTrips.map((trip) => (
              <TripListCard
                key={trip.id}
                trip={trip}
                onSelect={() => onSelectTrip(trip.id)}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function CompletedGraphicStamp() {
  return (
    <svg
      viewBox="0 0 80 80"
      role="img"
      aria-label="已完成盖章图案"
      data-testid="completed-stamp-icon"
      className="w-24 h-24 sm:w-[104px] sm:h-[104px] text-[#C85A32]/26 -rotate-12 pointer-events-none select-none"
      fill="none"
    >
      {/* Outer vintage perforated rubber stamp ring */}
      <circle
        cx="40"
        cy="40"
        r="36"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="3.8 2.8"
      />
      {/* Inner double rubber stamp rings */}
      <circle cx="40" cy="40" r="30.5" stroke="currentColor" strokeWidth="2.1" />
      <circle
        cx="40"
        cy="40"
        r="24.5"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeOpacity="0.8"
      />
      {/* Four cardinal decorative diamond stars (pure graphic, zero text) */}
      <path
        d="M40 7.5 L41.6 11.2 L40 14.9 L38.4 11.2 Z M40 65.1 L41.6 68.8 L40 72.5 L38.4 68.8 Z M7.5 40 L11.2 38.4 L14.9 40 L11.2 41.6 Z M65.1 40 L68.8 38.4 L72.5 40 L68.8 41.6 Z"
        fill="currentColor"
        opacity="0.9"
      />
      {/* Diagonal ink dots */}
      <circle cx="20.5" cy="20.5" r="1.4" fill="currentColor" opacity="0.8" />
      <circle cx="59.5" cy="20.5" r="1.4" fill="currentColor" opacity="0.8" />
      <circle cx="20.5" cy="59.5" r="1.4" fill="currentColor" opacity="0.8" />
      <circle cx="59.5" cy="59.5" r="1.4" fill="currentColor" opacity="0.8" />
      {/* Bold hand-inked completion checkmark emblem */}
      <path
        d="M27 41.5 L35.8 50.2 L54 30.2"
        stroke="currentColor"
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TripListCard({
  trip,
  onSelect,
}: {
  trip: Trip;
  onSelect: () => void;
}) {
  const isLocked = trip.status === 'locked';
  const ticketMeta = getTicketCountryMeta(trip.destination);
  const dateRange = formatTicketDateRange(trip.startDate, trip.endDate);

  return (
    <article
      data-testid={`trip-ticket-${trip.id}`}
      className="group relative"
    >
      <button
        type="button"
        onClick={onSelect}
        aria-label={`打开「${trip.title}」旅程手账，${ticketMeta.country}，${trip.startDate} 至 ${trip.endDate}`}
        className="ticket-card w-full text-left rounded-xl overflow-hidden flex items-stretch cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
      >
        {/* Left Ticket Photo Frame */}
        <div className="w-[46%] sm:w-[50%] shrink-0 p-2 sm:p-2.5 bg-[#FFFDF8] flex">
          <div className="relative w-full min-h-[172px] sm:min-h-[192px] rounded-lg overflow-hidden bg-[#EFE3CE]">
            <EditorialImage
              src={trip.coverImage}
              alt={trip.title}
              className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </div>
        </div>

        {/* Right Perforated Ticket Stub */}
        <div className="w-[54%] sm:w-[50%] min-w-0 ticket-stub-bg ticket-serrated-right border-l-[1.5px] border-dashed border-[#3B2E2A]/22 pl-3 pr-4 sm:pl-4 sm:pr-5 py-3 sm:py-3.5 flex flex-col justify-between relative">
          {/* Top & Bottom Semicircular Ticket Tear Notches */}
          <span
            aria-hidden="true"
            className="w-3.5 h-3.5 rounded-full bg-[#FAF5EB] border border-[#3B2E2A]/14 absolute -top-2 -left-[7.5px] z-20 pointer-events-none"
          />
          <span
            aria-hidden="true"
            className="w-3.5 h-3.5 rounded-full bg-[#FAF5EB] border border-[#3B2E2A]/14 absolute -bottom-2 -left-[7.5px] z-20 pointer-events-none"
          />

          {/* Pure Graphic Completion Stamp (no text) stamped lightly at bottom-right BEHIND text */}
          {isLocked && (
            <div
              data-testid="completed-stamp-layer"
              className="absolute inset-0 overflow-hidden z-0 pointer-events-none"
            >
              <div className="absolute -bottom-3 right-1 sm:-bottom-2.5 sm:right-2">
                <CompletedGraphicStamp />
              </div>
            </div>
          )}

          {/* Top Stub Content: Country Name (Large) -> Trip Title (Small) -> Dates */}
          <div className="min-w-0 relative z-10">
            {/* Delicate ornamental ticket header line */}
            <div
              aria-hidden="true"
              className="flex items-center gap-1.5 mb-1.5 opacity-45"
            >
              <span className="h-[1.5px] w-6 bg-[#C85A32] rounded-full" />
              <span className="h-[1px] flex-1 border-t border-dotted border-[#3B2E2A]/45" />
            </div>

            {/* Large Country Headline */}
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#3B2E2A] tracking-tight leading-tight truncate">
              {ticketMeta.country}
            </h3>

            {/* Smaller Trip Title Underneath */}
            <p className="mt-1 text-xs sm:text-[13px] font-medium text-[#4A3B36] leading-snug line-clamp-2">
              {trip.title}
            </p>

            {/* Departure to Return Date */}
            <p className="mt-2 font-mono text-[10px] sm:text-[11px] font-medium text-[#6E5D57] tracking-tight tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
              {dateRange}
            </p>
          </div>

          {/* Bottom Signature Block (Unified handwritten signature style for all languages, layered ABOVE stamp) */}
          <div
            data-testid="ticket-wish-signature"
            className="mt-2.5 pt-1.5 border-t border-dashed border-[#3B2E2A]/15 relative z-10"
          >
            <div className="inline-flex flex-col items-start max-w-full">
              <span
                lang={ticketMeta.isLatinScript ? 'en' : 'ja'}
                className="font-signature text-[19px] sm:text-[24px] font-bold text-[#3B2E2A]/88 leading-[1.35] tracking-normal -rotate-2 origin-bottom-left block py-0.5 pr-2 break-words"
              >
                {ticketMeta.wishSignature}
              </span>
              {/* Delicate fountain-pen signature underline flourish */}
              <svg
                viewBox="0 0 110 10"
                aria-hidden="true"
                className="w-24 sm:w-28 h-2.5 text-[#C85A32]/65 -mt-1.5"
                fill="none"
              >
                <path
                  d="M2 7 C 28 2.5, 68 2, 106 5.5 C 84 6.2, 54 7.5, 32 8.2"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        </div>
      </button>
    </article>
  );
}
