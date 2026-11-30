import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Layers,
  Mic,
  SlidersHorizontal,
} from 'lucide-react';
import { ScreenId, ThemeMode } from '../types/orbit';

interface LandingViewProps {
  dueCount: number | null;
  lessonCount: number | null;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  onEnterFlightDeck: () => void;
  onOpenFeaturedLesson: () => void;
  onNavigate: (screen: ScreenId) => void;
}

type HardwarePreviewChannel = 'transcript' | 'cards' | 'recorder';

const WAVE_HEIGHTS = [24, 52, 76, 40, 92, 66, 44, 96, 58, 32, 78, 86, 48, 64, 36, 70, 52, 28];

import HERO_IMG from '../assets/images/hero_orbit_recorder_1796014141330.jpg';
import STUDIO_IMG from '../assets/images/studio_mic_desk_1796014142531.jpg';
import MACRO_IMG from '../assets/images/feature_tape_macro_1796014143017.jpg';

function ResilientImage({
  src,
  alt,
  fallbackLabel,
  className,
}: {
  src: string;
  alt: string;
  fallbackLabel: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`w-full h-full min-h-[240px] bg-[var(--oe-oled-bg)] text-[var(--oe-oled-muted)] flex flex-col items-center justify-center p-6 text-center ${className || ''}`}
      >
        <span className="font-mono-tech text-xs text-[var(--oe-oled-ice)]">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function LandingView({
  dueCount,
  lessonCount,
  theme,
  onChangeTheme,
  onEnterFlightDeck,
  onOpenFeaturedLesson,
  onNavigate,
}: LandingViewProps) {
  const [channel, setChannel] = useState<HardwarePreviewChannel>('transcript');

  return (
    <div className="space-y-16 sm:space-y-20 pb-10">
      {/* 1. Flagship Editorial Hero */}
      <section className="pt-2 sm:pt-4 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left: Bold Headline & Proposition */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-8 py-2">
            <div className="space-y-5">
              <div className="text-xs font-mono-tech text-[var(--oe-accent-cobalt)] font-medium">
                ORBIT ENGLISH · TRẠM HỌC TIẾNG ANH CÁ NHÂN
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-[var(--oe-ink-primary)] leading-[1.06] text-balance">
                Nghe sâu, bắt cụm từ, nhớ lâu.
              </h1>

              <p className="text-base sm:text-lg text-[var(--oe-ink-secondary)] leading-relaxed max-w-xl">
                Trạm tự học tiếng Anh lấy cảm hứng từ máy thu âm hiện trường. Mọi bài nghe B1–B2, bản chép, thẻ ghi nhớ và nhật ký nằm gọn trong một không gian tĩnh tại, không quảng cáo hay thông báo làm nhiễu.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onEnterFlightDeck}
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-[var(--oe-accent-signal)] hover:bg-[var(--oe-accent-signal-hover)] text-[var(--oe-accent-signal-ink)] font-semibold text-sm rounded transition-colors whitespace-nowrap shrink-0"
                >
                  Mở trạm học (Flight Deck)
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onOpenFeaturedLesson}
                  className="inline-flex items-center gap-2 px-5 py-3.5 bg-[var(--oe-bg-surface)] hover:bg-[var(--oe-bg-raised)] text-[var(--oe-ink-primary)] border border-[var(--oe-border-strong)] font-medium text-sm rounded transition-colors whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-4 h-4 text-[var(--oe-accent-cobalt)]" aria-hidden="true" />
                  Thử bài “A useful code review”
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-[var(--oe-border-grid)]">
              <div>
                <div className="font-mono-tech text-xl sm:text-2xl font-bold text-[var(--oe-ink-primary)]">
                  {lessonCount ?? '—'} bài
                </div>
                <div className="text-xs text-[var(--oe-ink-muted)] mt-0.5">Hội thoại thực chiến B1–B2</div>
              </div>
              <div>
                <div className="font-mono-tech text-xl sm:text-2xl font-bold text-[var(--oe-ink-primary)]">
                  {dueCount ?? '—'} thẻ
                </div>
                <div className="text-xs text-[var(--oe-ink-muted)] mt-0.5">Sẵn sàng ôn trong hàng đợi</div>
              </div>
              <div>
                <div className="font-mono-tech text-xl sm:text-2xl font-bold text-[var(--oe-ink-primary)]">
                  20 phút
                </div>
                <div className="text-xs text-[var(--oe-ink-muted)] mt-0.5">Một phiên học khép kín</div>
              </div>
            </div>
          </div>

          {/* Right: 16:9 Flagship Hardware Product Photography */}
          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-md overflow-hidden border border-[var(--oe-border-grid)] bg-[var(--oe-oled-bg)]">
              <ResilientImage
                src={HERO_IMG}
                alt="Thiết bị thu âm hiện trường bằng nhôm phay và màn hình OLED hiển thị sóng âm"
                fallbackLabel="OE-01 FIELD RECORDER"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5 flex items-end justify-between gap-4">
                <div>
                  <div className="font-mono-tech text-[11px] text-[#6ec4e8]">
                    OE-01 · FIELD WORKSTATION
                  </div>
                  <div className="text-sm font-medium text-[#f0ede6] mt-0.5">
                    Cảm hứng từ máy thu âm hiện trường: sắc nét, ít phân tâm, thao tác một chạm.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Recessed OLED Live Console Preview */}
      <section
        id="trai-nghiem"
        className="oe-oled rounded-md p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
      >
        <div className="lg:col-span-5 space-y-5">
          <div className="font-mono-tech text-xs text-[var(--oe-oled-ice)]">
            XEM THỬ TRỰC TIẾP · KHÔNG CẦN ĐĂNG KÝ
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--oe-oled-ink)] text-balance">
            Ba chế độ chính trên cùng một bảng điều khiển
          </h2>
          <p className="text-sm text-[var(--oe-oled-muted)] leading-relaxed">
            Chuyển nhanh giữa bản chép tương tác, hàng đợi ôn thẻ giãn cách và máy thu âm hiện trường. Bạn cũng có thể đổi ngay tông màu nền tại đây.
          </p>

          <div className="flex flex-col gap-2" role="group" aria-label="Chọn mô-đun hiển thị">
            {(
              [
                {
                  id: 'transcript',
                  label: '01. Bản chép & Bắt cụm từ',
                  sub: 'Nghe kèm đánh dấu cụm từ nguyên câu',
                },
                {
                  id: 'cards',
                  label: '02. Ôn thẻ 4 mức (SRS)',
                  sub: 'Again / Hard / Good / Easy bằng phím 1–4',
                },
                {
                  id: 'recorder',
                  label: '03. Phòng thu Nói & Bàn viết',
                  sub: 'Thu âm micro hoặc bấm giờ không tiếng ồn',
                },
              ] as const
            ).map((tab) => {
              const active = channel === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChannel(tab.id)}
                  className={`p-3.5 rounded border text-left transition-colors ${
                    active
                      ? 'bg-[#22262d] border-[var(--oe-oled-accent)] text-[var(--oe-oled-ink)]'
                      : 'bg-[#121417] border-[var(--oe-oled-border)] text-[var(--oe-oled-muted)] hover:text-[var(--oe-oled-ink)]'
                  }`}
                >
                  <div className="font-mono-tech text-xs font-semibold">{tab.label}</div>
                  <div className="text-xs opacity-80 mt-0.5">{tab.sub}</div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--oe-oled-border)]">
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--oe-oled-muted)]">
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Tông màu giao diện
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeTheme('alabaster')}
                className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
                  theme === 'alabaster'
                    ? 'bg-[#f6f4ef] text-[#181a1d] border-[#f6f4ef]'
                    : 'bg-transparent text-[var(--oe-oled-muted)] border-[var(--oe-oled-border)] hover:text-[var(--oe-oled-ink)]'
                }`}
              >
                Nhôm ấm
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('night')}
                className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
                  theme === 'night'
                    ? 'bg-[var(--oe-oled-accent)] text-[#141517] border-[var(--oe-oled-accent)]'
                    : 'bg-transparent text-[var(--oe-oled-muted)] border-[var(--oe-oled-border)] hover:text-[var(--oe-oled-ink)]'
                }`}
              >
                Than dịu
              </button>
            </div>
          </div>
        </div>

        {/* Right: Simulated Hardware Screen Display */}
        <div className="lg:col-span-7 bg-[#0d0f12] border border-[var(--oe-oled-border)] rounded-md p-6 sm:p-8 flex flex-col justify-between min-h-[340px] gap-6">
          <div className="flex items-center justify-between text-xs font-mono-tech text-[var(--oe-oled-muted)] border-b border-[var(--oe-oled-border)] pb-3">
            <span>
              {channel === 'transcript' && 'CH-01 · THƯ VIỆN B1/B2'}
              {channel === 'cards' && 'CH-02 · HÀNG ĐỢI ÔN THẺ'}
              {channel === 'recorder' && 'CH-03 · STUDIO NÓI & VIẾT'}
            </span>
            <span className="text-[var(--oe-oled-ice)]">
              {channel === 'transcript' && 'MINH HỌA'}
              {channel === 'cards' && `${dueCount ?? '—'} THẺ ĐẾN HẠN`}
              {channel === 'recorder' && 'MINH HỌA'}
            </span>
          </div>

          {channel === 'transcript' && (
            <div className="space-y-5 my-auto">
              <div className="flex items-end gap-1.5 h-16" aria-hidden="true">
                {WAVE_HEIGHTS.map((h, i) => (
                  <div
                    key={i}
                    style={{ height: `${h}%` }}
                    className={`flex-1 rounded-[1px] ${
                      i >= 4 && i <= 9 ? 'bg-[var(--oe-oled-accent)]' : 'bg-[#2a2f38]'
                    }`}
                  />
                ))}
              </div>
              <p className="text-lg sm:text-xl text-[var(--oe-oled-ink)] leading-relaxed">
                “Yes, I wanted to{' '}
                <span className="underline decoration-2 underline-offset-4 decoration-[var(--oe-oled-accent)] text-[var(--oe-oled-accent)] font-semibold">
                  point out
                </span>{' '}
                the retry loop in the upload worker—it blocks the main queue when the network drops.”
              </p>
              <div className="bg-[#16191e] border border-[#2a2e35] rounded p-3.5 text-xs text-[var(--oe-oled-muted)]">
                Nghĩa tiếng Việt: <strong className="text-[var(--oe-oled-ink)]">chỉ ra, nêu rõ một điểm cần chú ý</strong>
              </div>
            </div>
          )}

          {channel === 'cards' && (
            <div className="space-y-5 my-auto">
              <div className="font-mono-tech text-xs text-[var(--oe-oled-ice)]">
                THẺ MINH HỌA · A USEFUL CODE REVIEW
              </div>
              <div className="font-display text-3xl sm:text-4xl font-bold text-[var(--oe-oled-ink)]">
                walk through
              </div>
              <p className="text-sm text-[var(--oe-oled-muted)]">
                “Can we walk through that function together so I see which timeout value triggers it?”
              </p>
              <div className="grid grid-cols-4 gap-2 pt-1 font-mono-tech text-xs">
                <span className="py-2 text-center rounded border border-[#5c3636] text-[#f2a3a3]">
                  Again
                </span>
                <span className="py-2 text-center rounded border border-[#5a4a2a] text-[#f1cc7a]">
                  Hard
                </span>
                <span className="py-2 text-center rounded border border-[#2d5866] text-[#83d2ec]">
                  Good
                </span>
                <span className="py-2 text-center rounded border border-[#2b5847] text-[#7ed9b4]">
                  Easy
                </span>
              </div>
            </div>
          )}

          {channel === 'recorder' && (
            <div className="space-y-5 my-auto">
              <div className="font-mono-tech text-xs text-[var(--oe-oled-accent)]">
                ĐỀ LUYỆN NÓI 45 GIÂY · CODE REVIEW FOLLOW-UP
              </div>
              <p className="text-base text-[var(--oe-oled-ink)] leading-relaxed">
                “Explain in 45 seconds one technical issue you would point out in a pull request and suggest a practical trade-off.”
              </p>
              <div className="grid grid-cols-16 gap-1 h-5" aria-hidden="true">
                {Array.from({ length: 16 }).map((_, i) => (
                  <div
                    key={i}
                    className={`rounded-[2px] ${
                      i < 9
                        ? 'bg-[var(--oe-oled-ice)]'
                        : i < 12
                          ? 'bg-[var(--oe-oled-accent)]'
                          : 'bg-[#252930]'
                    }`}
                  />
                ))}
              </div>
              <div className="text-xs text-[var(--oe-oled-muted)]">
                Đồng bộ với khung viết đếm từ và đối chiếu bản sửa trước ngay bên cạnh.
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--oe-oled-border)]">
            <span className="font-mono-tech text-xs text-[var(--oe-oled-muted)]">
              Sẵn sàng chạy trực tiếp trên trình duyệt
            </span>
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  channel === 'transcript'
                    ? 'library'
                    : channel === 'cards'
                      ? 'review'
                      : 'studio',
                )
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--oe-oled-accent)] hover:underline"
            >
              Mở màn hình này ngay
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* 3. Editorial Feature Spreads with Photography */}
      <section id="chu-trinh" className="space-y-12">
        <div className="border-b border-[var(--oe-border-grid)] pb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono-tech text-xs text-[var(--oe-accent-cobalt)] font-medium">
              CHU TRÌNH HỌC TẬP 5 BƯỚC
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--oe-ink-primary)] mt-1">
              Mọi công cụ xoay quanh một vòng lặp duy nhất
            </h2>
          </div>
          <span className="text-xs text-[var(--oe-ink-muted)]">
            Chọn bài → Nghe/Đọc → Lưu cụm từ → Ôn thẻ → Nói & Viết
          </span>
        </div>

        {/* Spread A: Macro Hardware Photo + Input/Memory Loop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] rounded-md overflow-hidden border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)]">
              <ResilientImage
                src={MACRO_IMG}
                alt="Phím cơ và núm xoay nhôm của bàn điều khiển âm thanh"
                fallbackLabel="TACTILE CONTROLS"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <h3 className="font-display text-2xl font-bold text-[var(--oe-ink-primary)]">
                Từ đoạn hội thoại thực tế thành thẻ nhớ có ngữ cảnh
              </h3>
              <p className="text-sm sm:text-base text-[var(--oe-ink-secondary)] leading-relaxed">
                Thay vì học từ đơn rời rạc, bạn bấm chọn trực tiếp cụm động từ như{' '}
                <strong className="text-[var(--oe-ink-primary)]">point out</strong>,{' '}
                <strong className="text-[var(--oe-ink-primary)]">walk through</strong> hay{' '}
                <strong className="text-[var(--oe-ink-primary)]">narrow down</strong> ngay trong bản chép để giữ lại trọn vẹn câu gốc và mốc thời gian.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--oe-border-grid)]">
              <div>
                <div className="font-mono-tech text-xs text-[var(--oe-accent-signal)] font-semibold">
                  01. Thư viện B1/B2
                </div>
                <p className="text-xs text-[var(--oe-ink-secondary)] mt-1 leading-relaxed">
                  Tìm kiếm nhanh theo chủ đề, phát kèm tốc độ 0.85x–1.15x và 1 câu hỏi đọc hiểu.
                </p>
              </div>
              <div>
                <div className="font-mono-tech text-xs text-[var(--oe-accent-cobalt)] font-semibold">
                  02. Bắt cụm từ
                </div>
                <p className="text-xs text-[var(--oe-ink-secondary)] mt-1 leading-relaxed">
                  Xem trước nguyên câu, ghi nghĩa tiếng Việt ngắn gọn rồi lưu vào hàng đợi.
                </p>
              </div>
              <div>
                <div className="font-mono-tech text-xs text-[var(--oe-accent-ok)] font-semibold">
                  03. Ôn thẻ 1 chạm
                </div>
                <p className="text-xs text-[var(--oe-ink-secondary)] mt-1 leading-relaxed">
                  Lật thẻ bằng phím Space, chấm điểm Again / Hard / Good / Easy bằng phím 1–4.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Spread B: Studio & Honest Log + Documentary Desk Photo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-6 border-t border-[var(--oe-border-grid)]">
          <div className="lg:col-span-7 space-y-6 order-2 lg:order-1">
            <div className="space-y-2">
              <h3 className="font-display text-2xl font-bold text-[var(--oe-ink-primary)]">
                Luyện nói, viết lại bản nháp và theo dõi trung thực
              </h3>
              <p className="text-sm sm:text-base text-[var(--oe-ink-secondary)] leading-relaxed">
                Phòng thu hỗ trợ cả thu âm micro thực tế lẫn chế độ chỉ bấm giờ khi không tiện nói to. Nhật ký 7 ngày phân tách minh bạch giữa ngày nghỉ hoàn toàn (0 phút) và ngày chưa có dữ liệu.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--oe-bg-surface)] hover:bg-[var(--oe-bg-raised)] border border-[var(--oe-border-strong)] text-xs font-semibold text-[var(--oe-ink-primary)] rounded transition-colors"
              >
                <Mic className="w-3.5 h-3.5 text-[var(--oe-accent-signal)]" aria-hidden="true" />
                Mở Studio Nói · Viết
              </button>
              <button
                type="button"
                onClick={() => onNavigate('log')}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--oe-bg-surface)] hover:bg-[var(--oe-bg-raised)] border border-[var(--oe-border-strong)] text-xs font-semibold text-[var(--oe-ink-primary)] rounded transition-colors"
              >
                <Layers className="w-3.5 h-3.5 text-[var(--oe-accent-cobalt)]" aria-hidden="true" />
                Xem Nhật ký học 7 ngày
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 order-1 lg:order-2">
            <div className="aspect-[4/3] rounded-md overflow-hidden border border-[var(--oe-border-grid)] bg-[var(--oe-bg-inset)]">
              <ResilientImage
                src={STUDIO_IMG}
                alt="Góc bàn học yên tĩnh với micro thu âm kim loại và sổ ghi chép dưới ánh sáng cửa sổ"
                fallbackLabel="QUIET STUDY DESK"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4. About / Design Philosophy & Final CTA */}
      <section
        id="thiet-ke"
        className="oe-panel rounded-md p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
      >
        <div className="lg:col-span-8 space-y-2.5">
          <div className="font-mono-tech text-xs text-[var(--oe-accent-cobalt)] font-medium">
            TRIẾT LÝ THIẾT KẾ & QUYỀN RIÊNG TƯ
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--oe-ink-primary)] text-balance">
            Dịu mắt cho phiên học dài, dữ liệu nằm trọn trên máy
          </h2>
          <p className="text-sm sm:text-base text-[var(--oe-ink-secondary)] leading-relaxed">
            Không điểm ảo, không cần tài khoản hay khóa API. Mở Nhặt từ để lưu từ và cụm từ gặp trong lúc học; tra từ điển cục bộ theo mặc định.
          </p>
        </div>

        <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-end">
          <button
            type="button"
            onClick={onEnterFlightDeck}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[var(--oe-accent-signal)] hover:bg-[var(--oe-accent-signal-hover)] text-[var(--oe-accent-signal-ink)] font-semibold text-sm rounded transition-colors whitespace-nowrap"
          >
            Bắt đầu phiên học 20 phút
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('capture')}
            className="inline-flex items-center justify-center px-5 py-2.5 bg-[var(--oe-bg-raised)] hover:bg-[var(--oe-bg-hover)] border border-[var(--oe-border-strong)] text-xs font-medium text-[var(--oe-ink-primary)] rounded transition-colors whitespace-nowrap"
          >
            Mở Nhặt từ
          </button>
        </div>
      </section>
    </div>
  );
}
