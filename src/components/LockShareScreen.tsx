import React from 'react';
import {
  CheckCircle2,
  Copy,
  Eye,
  Lock,
  ShieldCheck,
  Unlock,
  Users,
} from 'lucide-react';
import type { Trip, UserRole } from '../types/trip';
import { canLockTrip } from '../utils/tripRules';
import { StickerButton } from './NotebookDecor';

interface LockShareScreenProps {
  trip: Trip;
  role: UserRole;
  onCopyInviteLink: () => void;
  onRequestLockTrip: () => void;
  onCopyPureShareLink: () => void;
  onOpenPureSharePreview: () => void;
}

export function LockShareScreen({
  trip,
  role,
  onCopyInviteLink,
  onRequestLockTrip,
  onCopyPureShareLink,
  onOpenPureSharePreview,
}: LockShareScreenProps) {
  const isLocked = trip.status === 'locked';
  const organizerCanLock = canLockTrip(role, trip.status);

  return (
    <div className="max-w-5xl mx-auto px-4 pt-4 pb-24">
      <header className="mb-5">
        <p className="text-xs text-[#6E5D57]">
          {trip.title} · 锁定与纯行程分享
        </p>
        <h1 className="font-serif text-2xl font-bold text-[#3B2E2A] mt-0.5">
          同行成员、历史锁定与纯行程分享
        </h1>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Members + Lock Status */}
        <div className="lg:col-span-6 space-y-5">
          {/* Member List Card */}
          <section
            aria-label="同行成员名单"
            className="notebook-card rounded-2xl p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#C85A32]" />
                <h2 className="font-serif text-lg font-bold text-[#3B2E2A]">
                  同行成员（{trip.members.length}人）
                </h2>
              </div>
              <span className="font-mono text-xs text-[#6E5D57]">
                邀请码 {trip.inviteCode}
              </span>
            </div>

            <ul className="divide-y divide-dashed divide-[#3B2E2A]/12 mb-4">
              {trip.members.map((member) => (
                <li
                  key={member.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      style={{ backgroundColor: member.avatarBg }}
                      className="w-9 h-9 rounded-full text-[#FFFDF8] text-sm font-bold flex items-center justify-center shrink-0"
                    >
                      {member.name.slice(0, 1)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#3B2E2A] truncate">
                        {member.name}
                      </p>
                      <p className="text-xs text-[#85726B] font-mono truncate">
                        {member.mockEmail}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 ${
                      member.role === 'organizer'
                        ? 'bg-[#C85A32] text-[#FFFDF8]'
                        : 'bg-[#F5EDE0] text-[#6E5D57]'
                    }`}
                  >
                    {member.role === 'organizer' ? '发起人' : '同行朋友'}
                  </span>
                </li>
              ))}
            </ul>

            <StickerButton
              variant="secondary"
              size="md"
              className="w-full"
              onClick={onCopyInviteLink}
            >
              <Copy className="w-4 h-4 text-[#C85A32]" />
              <span>一键复制邀请链接</span>
            </StickerButton>
          </section>

          {/* Trip Lock Status Card */}
          <section
            aria-label="行程锁定状态"
            className="notebook-card rounded-2xl p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                {isLocked ? (
                  <Lock className="w-5 h-5 text-[#C85A32]" />
                ) : (
                  <Unlock className="w-5 h-5 text-[#5A7D66]" />
                )}
                <h2 className="font-serif text-lg font-bold text-[#3B2E2A]">
                  行程状态管理
                </h2>
              </div>

              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap ${
                  isLocked
                    ? 'bg-[#3B2E2A] text-[#FFFDF8]'
                    : 'bg-[#EEF4F0] text-[#5A7D66]'
                }`}
              >
                {isLocked ? '已锁定为历史记录' : '进行中'}
              </span>
            </div>

            <p className="text-sm text-[#6E5D57] leading-relaxed">
              {isLocked
                ? '此行程已经锁定归档，P2 行程编辑、新增事项以及 P4 投票与备忘均已设为严格只读，保留旅途完整原貌。'
                : '旅程结束后，发起人可将手账锁定为历史只读档案，防止后续误改日程或投票。'}
            </p>

            <div className="mt-4">
              {isLocked ? (
                <div className="rounded-xl bg-[#FAF5EB] border border-dashed border-[#3B2E2A]/20 px-4 py-3 text-xs text-[#6E5D57] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#5A7D66] shrink-0" />
                  <span>当前为只读历史记录（已封存）</span>
                </div>
              ) : organizerCanLock ? (
                <StickerButton
                  variant="danger"
                  size="md"
                  className="w-full"
                  onClick={onRequestLockTrip}
                >
                  <Lock className="w-4 h-4" />
                  <span>锁定为历史记录</span>
                </StickerButton>
              ) : (
                <div className="rounded-xl bg-[#FAF5EB] border border-dashed border-[#3B2E2A]/20 px-4 py-3 text-xs text-[#6E5D57]">
                  仅发起人可执行「锁定为历史记录」操作（你当前以同行朋友身份体验）。
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right column: Pure Itinerary Share Card */}
        <div className="lg:col-span-6">
          <section
            aria-label="纯行程公开分享"
            className="notebook-card rounded-2xl p-5 sm:p-6"
          >
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck className="w-5 h-5 text-[#C85A32]" />
              <h2 className="font-serif text-lg font-bold text-[#3B2E2A]">
                纯行程只读分享
              </h2>
            </div>

            <p className="text-sm text-[#4A3B36] leading-relaxed">
              发给想参考路线的朋友或家人时，使用「纯行程分享」即可一键脱敏，只展示清爽的日程时间轴、地点顺序与公开估算预算。
            </p>

            <div className="mt-4 rounded-xl bg-[#FAF5EB] border border-dashed border-[#3B2E2A]/18 p-4 space-y-2 text-xs">
              <p className="font-semibold text-[#3B2E2A]">脱敏保护清单：</p>
              <ul className="space-y-1.5 text-[#6E5D57]">
                <li>✓ 公开展示：每日时间安排、地点名称、攻略参考、多币种估算预算</li>
                <li>✕ 严格隐藏：外部网盘/相册照片链接</li>
                <li>✕ 严格隐藏：公开与私密备忘录、投票讨论</li>
                <li>✕ 严格隐藏：成员邮箱、邀请码与任何个人资料</li>
              </ul>
            </div>

            <div className="mt-5 flex flex-col sm:flex-row gap-3">
              <StickerButton
                variant="primary"
                size="md"
                className="flex-1"
                onClick={onCopyPureShareLink}
              >
                <Copy className="w-4 h-4" />
                <span>生成并复制纯行程分享链接</span>
              </StickerButton>

              <StickerButton
                variant="amber"
                size="md"
                className="flex-1"
                onClick={onOpenPureSharePreview}
              >
                <Eye className="w-4 h-4" />
                <span>预览纯行程分享页</span>
              </StickerButton>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
