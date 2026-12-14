import type { CalendarDoc, ThemeId, FrameShape, LayoutId, PhotoSlot } from "./types";

export const PAPER_PRESETS = [
  { id: "a3", label: "A3", w: 297, h: 420 },
  { id: "a4", label: "A4", w: 210, h: 297 },
  { id: "a5", label: "A5", w: 148, h: 210 },
  { id: "postcard", label: "엽서", w: 100, h: 148 },
  { id: "desk", label: "탁상용", w: 210, h: 150 },
  { id: "custom", label: "직접 입력", w: 0, h: 0 },
] as const;

export const LAYOUTS: { id: LayoutId; label: string }[] = [
  { id: "photo-top", label: "사진 위 · 달력 아래" },
  { id: "split", label: "좌우 분할" },
  { id: "full-bleed", label: "전면 사진" },
];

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

/** 영문 전용 폰트에서 한글이 나올 때 쓰는 폰트, NOTES 라벨 폰트 */
export const KOREAN_FALLBACK_FONT = "Gowun Dodum";
export const NOTES_FONT = "Archivo Black";

export interface Theme {
  label: string;
  description: string;
  /** clean: 곧은 선 / handdrawn: 손으로 그은 잉크 선 */
  grid: "clean" | "handdrawn";
  /** 종이 결 텍스처 */
  paper: boolean;
  /** en: 요일을 항상 영문 대문자로 / follow: 월 표기 설정을 따름 */
  weekdays: "en" | "follow";
  fonts: CalendarDoc["fonts"];
  colors: CalendarDoc["colors"];
}

export const THEMES: Record<ThemeId, Theme> = {
  clean: {
    label: "깔끔",
    description: "곧은 선, 흰 종이",
    grid: "clean",
    paper: false,
    weekdays: "follow",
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
    weekdays: "follow",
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
  return { ...doc, theme, fonts: { ...t.fonts }, colors: { ...t.colors } };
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
    lunar: "off",
    showHolidayNames: true,
    layout: "photo-top",
    frame: "rect",
    theme: "vintage",
    showNotes: true,
    transparentCells: false,
    fonts: { ...THEMES.vintage.fonts },
    colors: { ...THEMES.vintage.colors },
    customHolidays: [],
    cover: { enabled: true, title: "" },
    photos: Array.from({ length: 13 }, emptySlot),
    images: {},
  };
}
