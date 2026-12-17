import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Eye,
  FolderOpen,
  Lock,
  MapPin,
  Pencil,
  Plane,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { Member } from '../../../types/trip';
import { DESTINATION_PRESETS } from '../../../data/mockTrips';
import { calculateTripDaysInclusive } from '../../../utils/tripRules';
import {
  formatBoardingPassDate,
  generateBarcodeBars,
  getTicketCountryMeta,
} from '../../../utils/tripTicketMeta';
import type { DrawerProps } from '../DeskModuleDrawers';

const MEMBER_AVATAR_COLORS = [
  '#B85E47',
  '#C98B4B',
  '#5C7756',
  '#6B584C',
  '#4C6D73',
  '#9B6B56',
];

export function BoardingPassDrawer({
  shell,
  activeDrawer,
  trip,
  role,
  currentMember,
  onClose,
  onBackToTrips,
  onToggleRole,
  onCopyInviteLink,
  onOpenAlbumNotice,
  onRequestLockTrip,
  onOpenPureSharePreview,
  onCopyPureShareLink,
  onUpdateTripMeta,
}: DrawerProps) {
  // Boarding Pass inline trip meta editor states
  const [editingTripMeta, setEditingTripMeta] = useState(false);
  const [draftTitle, setDraftTitle] = useState(trip.title);
  const [draftDestination, setDraftDestination] = useState(trip.destination);
  const [draftStartDate, setDraftStartDate] = useState(trip.startDate);
  const [draftEndDate, setDraftEndDate] = useState(trip.endDate);
  const [draftMembers, setDraftMembers] = useState<Member[]>(trip.members);
  const [newMemberName, setNewMemberName] = useState('');

  useEffect(() => {
    setDraftTitle(trip.title);
    setDraftDestination(trip.destination);
    setDraftStartDate(trip.startDate);
    setDraftEndDate(trip.endDate);
    setDraftMembers(trip.members);
    setNewMemberName('');
    setEditingTripMeta(false);
  }, [trip.id, trip.title, trip.destination, trip.startDate, trip.endDate, trip.members, activeDrawer]);

  const isLocked = trip.status === 'locked';

  const meta = getTicketCountryMeta(trip.destination);
  const startParts = formatBoardingPassDate(trip.startDate);
  const endParts = formatBoardingPassDate(trip.endDate);
  const barcodeBars = useMemo(
    () => generateBarcodeBars(`${trip.id}-${trip.inviteCode}`, 180),
    [trip.id, trip.inviteCode]
  );

  if (!shell) return null;
  const { originAnim, closeButton } = shell;

  const previewDraftMeta = getTicketCountryMeta(draftDestination || trip.destination);
  const computedDraftDays = calculateTripDaysInclusive(draftStartDate, draftEndDate);

  const handleAddDraftMember = () => {
    const cleaned = newMemberName.trim();
    if (!cleaned) return;
    const nextColor =
      MEMBER_AVATAR_COLORS[draftMembers.length % MEMBER_AVATAR_COLORS.length];
    setDraftMembers((prev) => [
      ...prev,
      {
        id: `m-custom-${Date.now()}`,
        name: cleaned,
        role: 'friend',
        avatarBg: nextColor,
        mockEmail: `${cleaned.toLowerCase()}.demo@friplan.example`,
      },
    ]);
    setNewMemberName('');
  };

  const handleSaveTripMetaForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    onUpdateTripMeta({
      title: draftTitle.trim() || trip.title,
      destination: draftDestination.trim() || trip.destination,
      startDate: draftStartDate || trip.startDate,
      endDate: draftEndDate || trip.endDate,
      daysCount: computedDraftDays,
      members: draftMembers.length > 0 ? draftMembers : trip.members,
    });
    setEditingTripMeta(false);
  };

  return shell.render(
    <div
      onClick={(e) => e.stopPropagation()}
      className={`${originAnim} w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#FBF7EE] border-2 border-[#49382C]/25 shadow-[0_26px_64px_rgba(73,56,44,0.34)]`}
    >
      {/* Perforated Vintage Airline Header Strip */}
      <div className="bg-[#49382C] text-[#F5EDDC] px-5 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Plane className="w-4 h-4 text-[#D8C4A4] shrink-0" />
          <span className="font-mono text-xs font-bold tracking-[0.22em] uppercase truncate">
            BOARDING PASS · FRIPLAN AIRLINES
          </span>
        </div>
        {closeButton}
      </div>

      {/* Main Boarding Pass Body + Tear-off Barcode Stub */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_148px]">
        <div className="p-5 space-y-4">
          {/* Route & Cover Photo */}
          <div className="flex items-start gap-3.5">
            <img
              src={trip.coverImage}
              alt={trip.title}
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-xl object-cover border-2 border-[#D8C4A4] shadow-xs shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[11px] font-mono text-[#7C6552]">
                <span>FRIPLAN TRIP</span>
                <span>•</span>
                <span className="text-[#B85E47] font-bold">
                  {trip.countdownLabel}
                </span>
              </div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#49382C] mt-0.5 leading-tight">
                {trip.title}
              </h2>
              <p className="text-xs text-[#705C4E] mt-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#B85E47] shrink-0" />
                <span>{trip.destination}</span>
                <span className="font-mono text-[#8A7462]">
                  ({meta.countryEn} · {meta.airportCode})
                </span>
              </p>
            </div>
            {!isLocked && (
              <button
                type="button"
                data-testid="boarding-edit-toggle"
                onClick={() => setEditingTripMeta((v) => !v)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer border transition-colors ${
                  editingTripMeta
                    ? 'bg-[#49382C] text-[#FBF7EE] border-[#49382C]'
                    : 'bg-[#F5EDDC] text-[#49382C] border-[#D8C4A4] hover:border-[#B85E47] hover:text-[#B85E47]'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{editingTripMeta ? '取消编辑' : '编辑旅行资料'}</span>
              </button>
            )}
          </div>

          {/* Inline Live Trip Info & Destination-Map Sync Editor */}
          {editingTripMeta && !isLocked && (
            <form
              data-testid="boarding-edit-form"
              onSubmit={handleSaveTripMetaForm}
              className="rounded-xl bg-[#F5EDDC]/90 border-2 border-[#B85E47]/35 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#3E2F25]">
                  动态编辑旅行资料（更换目的地将同步切换国家名与水彩地图）
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="trip-meta-title-input"
                    className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                  >
                    旅行名称
                  </label>
                  <input
                    id="trip-meta-title-input"
                    data-testid="trip-meta-title-input"
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-semibold text-[#3E2F25] focus:outline-none focus:border-[#B85E47]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="trip-meta-destination-input"
                    className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                  >
                    目的地（自动联动国家 & 地图）
                  </label>
                  <input
                    id="trip-meta-destination-input"
                    data-testid="trip-meta-destination-input"
                    type="text"
                    value={draftDestination}
                    onChange={(e) => setDraftDestination(e.target.value)}
                    placeholder="如：日本 · 京都"
                    className="w-full h-9 px-2.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-semibold text-[#3E2F25] focus:outline-none focus:border-[#B85E47]"
                  />
                </div>
              </div>

              {/* Quick Destination Presets */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] text-[#7D6A5B]">快捷切换：</span>
                  {DESTINATION_PRESETS.map((preset) => (
                    <button
                      key={preset.airportCode}
                      type="button"
                      data-testid={`dest-preset-${preset.airportCode}`}
                      onClick={() => {
                        setDraftDestination(preset.destination);
                        if (
                          draftTitle === trip.title &&
                          !draftTitle.includes(preset.city)
                        ) {
                          setDraftTitle(`${preset.city}旅伴漫游`);
                        }
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                        draftDestination.includes(preset.city)
                          ? 'bg-[#B85E47] text-[#FBF7EE] border-[#B85E47]'
                          : 'bg-[#FCF8EE] text-[#49382C] border-[#D8C4A4] hover:border-[#B85E47]'
                      }`}
                    >
                      {preset.destination} ({preset.airportCode})
                    </button>
                  ))}
                </div>
                <p className="font-mono text-[10.5px] text-[#5C7756] font-semibold">
                  联动预览：{previewDraftMeta.country} · {previewDraftMeta.cityEn} ({previewDraftMeta.airportCode}) · 自动切换对应手绘水彩地图
                </p>
              </div>

              {/* Start & End Date */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 items-end">
                <div>
                  <label
                    htmlFor="trip-meta-start-input"
                    className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                  >
                    出发日期
                  </label>
                  <input
                    id="trip-meta-start-input"
                    data-testid="trip-meta-start-input"
                    type="date"
                    value={draftStartDate}
                    onChange={(e) => setDraftStartDate(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-mono text-[#3E2F25]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="trip-meta-end-input"
                    className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                  >
                    返回日期
                  </label>
                  <input
                    id="trip-meta-end-input"
                    data-testid="trip-meta-end-input"
                    type="date"
                    value={draftEndDate}
                    onChange={(e) => setDraftEndDate(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-mono text-[#3E2F25]"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 h-9 rounded-lg bg-[#FCF8EE] border border-dashed border-[#D8C4A4] px-2.5 flex items-center justify-between text-xs font-mono font-bold text-[#B85E47]">
                  <span>天数</span>
                  <span>{computedDraftDays} DAYS</span>
                </div>
              </div>

              {/* Companion Roster Editor */}
              <div className="space-y-1.5">
                <span className="block text-[10.5px] font-bold text-[#705C4E]">
                  同行人数（{draftMembers.length} 人）
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {draftMembers.map((m) => (
                    <span
                      key={m.id}
                      className="inline-flex items-center gap-1 pl-1.5 pr-2 py-0.5 rounded-full bg-[#FCF8EE] border border-[#D8C4A4] text-[11px] text-[#3E2F25]"
                    >
                      <span
                        className="w-4 h-4 rounded-full text-[9px] font-bold text-[#FBF7EE] flex items-center justify-center"
                        style={{ backgroundColor: m.avatarBg }}
                      >
                        {m.name.slice(0, 1)}
                      </span>
                      <span>{m.name}</span>
                      {m.role !== 'organizer' && draftMembers.length > 1 && (
                        <button
                          type="button"
                          aria-label={`移除旅伴 ${m.name}`}
                          onClick={() =>
                            setDraftMembers((prev) =>
                              prev.filter((x) => x.id !== m.id)
                            )
                          }
                          className="text-[#8A7462] hover:text-[#B85E47] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    data-testid="trip-meta-add-member-input"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDraftMember();
                      }
                    }}
                    placeholder="输入新旅伴昵称..."
                    className="flex-1 h-8 px-2.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs text-[#3E2F25]"
                  />
                  <button
                    type="button"
                    onClick={handleAddDraftMember}
                    className="h-8 px-2.5 rounded-lg bg-[#49382C] text-[#FBF7EE] text-[11px] font-bold cursor-pointer"
                  >
                    + 添加旅伴
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingTripMeta(false)}
                  className="h-9 px-3 rounded-xl bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-semibold text-[#705C4E] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  data-testid="boarding-save-meta-btn"
                  className="h-9 px-4 rounded-xl bg-[#B85E47] hover:bg-[#A04E39] text-[#FBF7EE] text-xs font-bold cursor-pointer"
                >
                  保存并同步地图
                </button>
              </div>
            </form>
          )}

          {/* Ticket Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[#F5EDDC]/85 border border-[#D8C4A4]/75">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#8A7462]">
                DEPART 出发
              </p>
              <p className="font-mono text-sm font-bold text-[#49382C] tabular-nums mt-0.5">
                {startParts.monthDay}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#8A7462]">
                RETURN 返回
              </p>
              <p className="font-mono text-sm font-bold text-[#49382C] tabular-nums mt-0.5">
                {endParts.monthDay}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#8A7462]">
                DURATION 天数
              </p>
              <p className="font-mono text-sm font-bold text-[#B85E47] tabular-nums mt-0.5">
                {trip.daysCount} DAYS
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#8A7462]">
                GROUP 同行
              </p>
              <p className="font-mono text-sm font-bold text-[#49382C] tabular-nums mt-0.5">
                {trip.members.length} 人同行
              </p>
            </div>
          </div>

          {/* Companions & Demo Role Switch */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#49382C] inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#B85E47]" />
                同行旅伴（当前视角：{currentMember.name} ·{' '}
                {role === 'organizer' ? '发起人' : '同行朋友'}）
              </span>
              <button
                type="button"
                data-testid="boarding-role-switch"
                onClick={onToggleRole}
                className="min-h-[32px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-[11px] font-semibold text-[#49382C] hover:border-[#B85E47] hover:text-[#B85E47] cursor-pointer"
              >
                切换体验身份
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {trip.members.map((m) => (
                <span
                  key={m.id}
                  className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full text-xs border ${
                    m.id === currentMember.id
                      ? 'bg-[#FAECE7] border-[#B85E47]/50 text-[#49382C] font-bold'
                      : 'bg-[#F5EDDC]/65 border-[#D8C4A4]/80 text-[#705C4E]'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-[#FBF7EE]"
                    style={{ backgroundColor: m.avatarBg }}
                  >
                    {m.name.slice(0, 1)}
                  </span>
                  <span>{m.name}</span>
                  <span className="text-[10px] opacity-75">
                    {m.role === 'organizer' ? '发起人' : '旅伴'}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {/* Trip Management Actions (Also serves as Mobile Zero-Navbar Hub!) */}
          <div className="pt-2 border-t border-dashed border-[#49382C]/18 grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="boarding-back-trips"
              onClick={() => {
                onClose();
                onBackToTrips();
              }}
              className="min-h-[42px] px-3 rounded-xl bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-bold text-[#49382C] hover:border-[#B85E47] hover:text-[#B85E47] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>返回行程列表</span>
            </button>

            <button
              type="button"
              data-testid="boarding-copy-invite"
              onClick={onCopyInviteLink}
              className="min-h-[42px] px-3 rounded-xl bg-[#B85E47] text-[#FBF7EE] hover:bg-[#A04E39] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>邀请好友 ({trip.inviteCode})</span>
            </button>

            <button
              type="button"
              data-testid="boarding-pure-share-preview"
              onClick={() => {
                onClose();
                onOpenPureSharePreview();
              }}
              className="min-h-[42px] px-3 rounded-xl bg-[#FBF7EE] border border-[#49382C]/20 text-xs font-semibold text-[#49382C] hover:bg-[#F5EDDC] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#5C7756]" />
              <span>纯行程只读预览</span>
            </button>

            <button
              type="button"
              data-testid="boarding-copy-pure-share"
              onClick={onCopyPureShareLink}
              className="min-h-[42px] px-3 rounded-xl bg-[#FBF7EE] border border-[#49382C]/20 text-xs font-semibold text-[#49382C] hover:bg-[#F5EDDC] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[#B85E47]" />
              <span>复制纯行程链接</span>
            </button>

            <button
              type="button"
              data-testid="boarding-open-album"
              onClick={() => {
                onClose();
                onOpenAlbumNotice();
              }}
              className="min-h-[42px] px-3 rounded-xl bg-[#FBF7EE] border border-[#49382C]/20 text-xs font-semibold text-[#49382C] hover:bg-[#F5EDDC] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#4C6D73]" />
              <span>外链团队云相册</span>
            </button>

            {role === 'organizer' && !isLocked ? (
              <button
                type="button"
                data-testid="boarding-lock-trip"
                onClick={() => {
                  onClose();
                  onRequestLockTrip();
                }}
                className="min-h-[42px] px-3 rounded-xl bg-[#FAECE7] border border-[#B85E47]/40 text-xs font-bold text-[#8E3F2C] hover:bg-[#F5DDD5] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>锁定归档行程</span>
              </button>
            ) : (
              <div className="min-h-[42px] px-3 rounded-xl bg-[#F5EDDC]/70 border border-dashed border-[#D8C4A4] text-[11px] font-semibold text-[#7C6552] inline-flex items-center justify-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>{isLocked ? '行程已锁定归档' : '仅发起人可锁定'}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Perforated Barcode Tear-Off Stub */}
        <div className="border-t md:border-t-0 md:border-l border-dashed border-[#49382C]/25 bg-[#F5EDDC]/90 px-4 py-4 flex flex-row md:flex-col items-center justify-between gap-3">
          <div className="text-left md:text-center">
            <span className="block font-mono text-[10px] tracking-[0.2em] text-[#8A7462] uppercase">
              STUB CODE
            </span>
            <span className="font-mono text-sm font-bold text-[#49382C]">
              {meta.countryCode}-{startParts.codeDigits}
            </span>
          </div>

          <svg
            viewBox="0 0 180 38"
            aria-hidden="true"
            className="w-32 md:w-28 h-8 md:h-28 md:rotate-90"
          >
            {barcodeBars.map((bar, idx) => (
              <rect
                key={idx}
                x={bar.x}
                y="2"
                width={bar.width}
                height="34"
                fill="#49382C"
                rx="0.4"
              />
            ))}
          </svg>

          <span className="font-mono text-[10px] font-bold tracking-widest text-[#B85E47]">
            {trip.inviteCode}
          </span>
        </div>
      </div>
    </div>
  );
}
