export type FrameShape =
  | "rect"
  | "rounded"
  | "circle"
  | "oval"
  | "triangle"
  | "heart"
  | "star"
  | "hexagon"
  | "arch";

export type LayoutId = "photo-top" | "split" | "full-bleed";
export type MonthLabelStyle = "ko" | "en" | "num";
export type LunarMode = "off" | "key" | "all";
export type ThemeId = "clean" | "vintage" | "handwriting";

/** 사진 한 장의 배치. offset은 프레임(도형) 박스 크기에 대한 비율. */
export interface PhotoSlot {
  imageId: string | null;
  /** 1 = 프레임을 꽉 채우는 크기(cover) */
  scale: number;
  offsetX: number;
  offsetY: number;
  /** null이면 전체 기본 프레임을 따른다 */
  frame: FrameShape | null;
}

export interface ImageMeta {
  id: string;
  name: string;
  width: number;
  height: number;
}

export interface CustomHoliday {
  id: string;
  month: number;
  day: number;
  name: string;
  /** true면 휴일(일요일 색)로 표시 */
  isOff: boolean;
}

export interface Holiday {
  /** YYYY-MM-DD */
  date: string;
  name: string;
  isOff: boolean;
}

export interface CalendarDoc {
  year: number;
  paper: {
    presetId: string;
    /** 재단선 기준 크기(방향 반영됨) */
    widthMm: number;
    heightMm: number;
    bleedMm: number;
  };
  theme: ThemeId;
  /** 빈 칸에 NOTES 라벨 (손그림 격자 테마) */
  showNotes: boolean;
  /** 달력 아래 자간 넓힌 연도 (손그림 격자 테마) */
  showYearFooter: boolean;
  weekStart: 0 | 1;
  monthLabel: MonthLabelStyle;
  lunar: LunarMode;
  showHolidayNames: boolean;
  layout: LayoutId;
  frame: FrameShape;
  fonts: { title: string; body: string };
  colors: {
    background: string;
    text: string;
    /** 격자 선 */
    line: string;
    /** 보조 글자(음력, 기념일, 연도) */
    muted: string;
    sunday: string;
    saturday: string;
    accent: string;
  };
  customHolidays: CustomHoliday[];
  cover: { enabled: boolean; title: string };
  /** 0 = 표지, 1..12 = 월 */
  photos: PhotoSlot[];
  images: Record<string, ImageMeta>;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
