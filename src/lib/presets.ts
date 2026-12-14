import type { CalendarDoc, ThemeId, FrameShape, PhotoSlot, WeekdayLabelStyle } from "./types";

/** 화면 배경의 픽셀을 mm로 바꿀 때 쓰는 기준. 글자·여백이 mm 비례라서 이 값으로 화면 크기를 '종이'처럼 다룬다. */
export const SCREEN_DPI = 300;
export const pxToMm = (px: number) => (px * 25.4) / SCREEN_DPI;

export interface PaperPreset {
  id: string;
  label: string;
  group: "print" | "screen";
  /** mm (인쇄용). 화면용은 px에서 환산 */
  w: number;
  h: number;
  /** 화면용 픽셀 [가로, 세로] */
  px?: [number, number];
  /** 화면용: 기기 화면에서 가려지는 위·아래 영역 (기기 고유 방향 기준) */
  safe?: SafeArea;
}

/** 화면 위·아래에서 시스템 UI가 덮는 높이(화면 높이 대비 비율)와 미리보기에 표시할 이름 */
export interface SafeArea {
  top: number;
  bottom: number;
  topLabel: string;
  bottomLabel: string;
}

/**
 * 잠금 화면: 위는 상태 막대·날짜·시계·위젯, 아래는 손전등·카메라 버튼과 홈 막대.
 * (iPhone 16 Pro 874pt 기준 시계·위젯이 약 210pt, 버튼이 아래 약 95pt)
 */
export const PHONE_SAFE: SafeArea = { top: 0.24, bottom: 0.11, topLabel: "시계·위젯", bottomLabel: "손전등·카메라 버튼" };
/** macOS: 위 메뉴 막대(노치 포함 약 37pt), 아래 Dock(기본 크기 약 80pt). 1280×832pt 기준 */
export const MAC_SAFE: SafeArea = { top: 0.045, bottom: 0.1, topLabel: "메뉴 막대", bottomLabel: "Dock" };
/** 일반 노트북(Windows 작업 표시줄 48px/1080, macOS Dock도 대부분 덮이게 조금 넉넉히) */
export const LAPTOP_SAFE: SafeArea = { top: 0, bottom: 0.08, topLabel: "", bottomLabel: "작업 표시줄·Dock" };

const screen = (id: string, label: string, w: number, h: number, safe: SafeArea): PaperPreset => ({
  id,
  label,
  group: "screen",
  w: pxToMm(w),
  h: pxToMm(h),
  px: [w, h],
  safe,
});

export const PAPER_PRESETS: PaperPreset[] = [
  { id: "a3", label: "A3", group: "print", w: 297, h: 420 },
  { id: "a4", label: "A4", group: "print", w: 210, h: 297 },
  { id: "a5", label: "A5", group: "print", w: 148, h: 210 },
  { id: "postcard", label: "엽서", group: "print", w: 100, h: 148 },
  { id: "desk", label: "탁상용", group: "print", w: 210, h: 150 },
  { id: "custom", label: "직접 입력 (mm)", group: "print", w: 0, h: 0 },
  screen("iphone-pro", "iPhone 16·17 Pro", 1206, 2622, PHONE_SAFE),
  screen("galaxy-s25", "Galaxy S25", 1080, 2340, { ...PHONE_SAFE, top: 0.23, bottom: 0.1, bottomLabel: "바로가기 버튼" }),
  screen("macbook-air-13", "MacBook Air 13″", 2560, 1664, MAC_SAFE),
  screen("laptop-fhd", "노트북 FHD", 1920, 1080, LAPTOP_SAFE),
  { id: "custom-screen", label: "화면 직접 입력 (px)", group: "screen", w: 0, h: 0 },
];

type Paper = CalendarDoc["paper"];

/**
 * 프리셋을 골랐을 때의 용지.
 * 인쇄용: 탁상용처럼 원래 가로인 규격은 그대로, 나머지는 현재 방향 유지.
 * 화면용: 기기 고유 방향 그대로, 재단 여백 없음.
 */
export function paperForPreset(id: string, current: Paper): Paper {
  const p = PAPER_PRESETS.find((x) => x.id === id);
  if (!p) return current;
  if (id === "custom") return { ...current, presetId: id, pixels: undefined };
  if (id === "custom-screen") {
    const px = current.pixels ?? { width: 1080, height: 2340 };
    return { presetId: id, widthMm: pxToMm(px.width), heightMm: pxToMm(px.height), bleedMm: 0, pixels: px };
  }
  if (p.px) {
    return { presetId: id, widthMm: p.w, heightMm: p.h, bleedMm: 0, pixels: { width: p.px[0], height: p.px[1] } };
  }
  const landscape = current.widthMm > current.heightMm;
  const [w, h] = landscape === p.w > p.h ? [p.w, p.h] : [p.h, p.w];
  return { ...current, presetId: id, widthMm: w, heightMm: h, pixels: undefined };
}

/** 가로·세로 방향 바꾸기 (화면용이면 픽셀도) */
export function swapOrientation(paper: Paper): Paper {
  return {
    ...paper,
    widthMm: paper.heightMm,
    heightMm: paper.widthMm,
    ...(paper.pixels ? { pixels: { width: paper.pixels.height, height: paper.pixels.width } } : {}),
  };
}

/**
 * 화면 배경에서 기기 UI에 가려지는 위·아래 높이(mm). 인쇄용이면 null.
 * 기기 고유 방향과 같으면 그 기기 값, 직접 입력이거나 방향을 돌렸으면 세로=휴대폰, 가로=노트북으로 본다.
 */
export function safeArea(paper: Paper): (SafeArea & { topMm: number; bottomMm: number }) | null {
  if (!paper.pixels) return null;
  const portrait = paper.heightMm > paper.widthMm;
  const p = PAPER_PRESETS.find((x) => x.id === paper.presetId);
  const native = p?.px && p.safe && p.px[1] > p.px[0] === portrait ? p.safe : null;
  const s = native ?? (portrait ? PHONE_SAFE : LAPTOP_SAFE);
  return { ...s, topMm: paper.heightMm * s.top, bottomMm: paper.heightMm * s.bottom };
}

/** 화면 크기를 픽셀로 직접 입력 */
export function withPixels(paper: Paper, width: number, height: number): Paper {
  return { ...paper, presetId: "custom-screen", bleedMm: 0, pixels: { width, height }, widthMm: pxToMm(width), heightMm: pxToMm(height) };
}

export const FRAMES: { id: FrameShape; label: string }[] = [
  { id: "rect", label: "사각형" },
  { id: "rounded", label: "둥근 사각형" },
  { id: "circle", label: "원" },
  { id: "oval", label: "타원" },
  { id: "triangle", label: "삼각형" },
  { id: "heart", label: "하트" },
  { id: "star", label: "별" },
  { id: "hexagon", label: "육각형" },
  { id: "arch", label: "아치" },
  { id: "page", label: "페이지 전체" },
];

/** 한글을 지원하는 Google Fonts 위주. weights가 하나뿐인 폰트는 굵게가 합성된다. */
export const FONTS: { family: string; label: string; weights: number[]; korean: boolean }[] = [
  { family: "Noto Sans KR", label: "Noto Sans KR", weights: [400, 700], korean: true },
  { family: "Noto Serif KR", label: "Noto Serif KR", weights: [400, 700], korean: true },
  { family: "Nanum Gothic", label: "나눔고딕", weights: [400, 700], korean: true },
  { family: "Nanum Myeongjo", label: "나눔명조", weights: [400, 700], korean: true },
  { family: "Nanum Pen Script", label: "나눔손글씨 펜", weights: [400], korean: true },
  { family: "Gowun Dodum", label: "고운돋움", weights: [400], korean: true },
  { family: "Gowun Batang", label: "고운바탕", weights: [400, 700], korean: true },
  { family: "IBM Plex Sans KR", label: "IBM Plex Sans KR", weights: [400, 700], korean: true },
  { family: "Gothic A1", label: "Gothic A1", weights: [400, 700], korean: true },
  { family: "Hahmlet", label: "함렛", weights: [400, 700], korean: true },
  { family: "Black Han Sans", label: "검은고딕", weights: [400], korean: true },
  { family: "Do Hyeon", label: "도현", weights: [400], korean: true },
  { family: "Jua", label: "주아", weights: [400], korean: true },
  { family: "Gaegu", label: "개구", weights: [400, 700], korean: true },
  { family: "Song Myung", label: "송명", weights: [400], korean: true },
  { family: "Patrick Hand", label: "Patrick Hand (영문 손글씨)", weights: [400], korean: false },
  { family: "Special Elite", label: "Special Elite (영문 타자기)", weights: [400], korean: false },
  { family: "Playfair Display", label: "Playfair Display (영문)", weights: [400, 700], korean: false },
  { family: "DM Serif Display", label: "DM Serif Display (영문)", weights: [400], korean: false },
  { family: "Montserrat", label: "Montserrat (영문)", weights: [400, 700], korean: false },
];

export const MONTH_NAMES_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** 영문 전용 폰트에서 한글이 나올 때 쓰는 폰트 */
export const KOREAN_FALLBACK_FONT = "Gowun Dodum";

export interface Theme {
  label: string;
  description: string;
  /** clean: 곧은 선 / handdrawn: 손으로 그은 잉크 선 */
  grid: "clean" | "handdrawn";
  /** 종이 결 텍스처 */
  paper: boolean;
  /** 테마를 고를 때 함께 정해지는 요일 표기 (고른 뒤 따로 바꿀 수 있다) */
  weekdays: WeekdayLabelStyle;
  fonts: CalendarDoc["fonts"];
  colors: CalendarDoc["colors"];
}

export const THEMES: Record<ThemeId, Theme> = {
  clean: {
    label: "깔끔",
    description: "곧은 선, 흰 종이",
    grid: "clean",
    paper: false,
    weekdays: "ko",
    fonts: { title: "Noto Serif KR", body: "Noto Sans KR" },
    colors: {
      background: "#ffffff",
      text: "#222222",
      line: "#222222",
      muted: "#8a8a8a",
      accent: "#222222",
      sunday: "#d6453d",
      saturday: "#2f6bd6",
    },
  },
  vintage: {
    label: "빈티지 저널",
    description: "손그림 잉크 격자, 바랜 미색 종이",
    grid: "handdrawn",
    paper: true,
    weekdays: "en",
    fonts: { title: "Special Elite", body: "Patrick Hand" },
    colors: {
      background: "#F2EBDD",
      text: "#292621",
      line: "#211F1C",
      muted: "#827A6D",
      accent: "#C96F4F",
      sunday: "#C96F4F",
      saturday: "#5E7A8C",
    },
  },
  handwriting: {
    label: "손글씨",
    description: "손그림 격자, 한글 손글씨",
    grid: "handdrawn",
    paper: false,
    weekdays: "ko",
    fonts: { title: "Nanum Pen Script", body: "Gaegu" },
    colors: {
      background: "#FFFDF7",
      text: "#3A3530",
      line: "#4A443D",
      muted: "#9A9086",
      accent: "#E07A5F",
      sunday: "#E07A5F",
      saturday: "#5B8DB8",
    },
  },
};

/** 테마를 고르면 그 테마의 폰트·색상도 같이 적용한다 (이후 따로 바꿀 수 있음) */
export function applyTheme(doc: CalendarDoc, theme: ThemeId): CalendarDoc {
  const t = THEMES[theme];
  return { ...doc, theme, weekdayLabel: t.weekdays, fonts: { ...t.fonts }, colors: { ...t.colors } };
}

export function emptySlot(): PhotoSlot {
  return { imageId: null, scale: 1, offsetX: 0, offsetY: 0, frame: null };
}

export function defaultDoc(): CalendarDoc {
  return {
    year: new Date().getFullYear() + 1,
    paper: { presetId: "a4", widthMm: 210, heightMm: 297, bleedMm: 0 },
    weekStart: 0,
    monthLabel: "ko",
    weekdayLabel: THEMES.vintage.weekdays,
    lunar: "off",
    showHolidayNames: true,
    frame: "rect",
    theme: "vintage",
    transparentCells: false,
    fonts: { ...THEMES.vintage.fonts },
    colors: { ...THEMES.vintage.colors },
    customHolidays: [],
    cover: { enabled: true, title: "" },
    photos: Array.from({ length: 13 }, emptySlot),
    images: {},
  };
}
