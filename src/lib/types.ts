export type FrameShape =
  | "rect"
  | "rounded"
  | "circle"
  | "oval"
  | "triangle"
  | "heart"
  | "star"
  | "hexagon"
  | "arch"
  /** 사진이 페이지 전체(재단 여백 포함)를 덮고 달력이 그 위에 올라간다 */
  | "page";

export type MonthLabelStyle = "ko" | "en" | "num";
export type WeekdayLabelStyle = "ko" | "en";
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
  /** month/day가 양력인지 음력인지. 없으면 양력 */
  calendar?: "solar" | "lunar";
  /** 날짜 칸을 꾸미는 방식. 없으면 none */
  colorMode?: DateColorMode;
  color?: string;
}

export type DateColorMode = "none" | "text" | "background";

export interface Holiday {
  /** YYYY-MM-DD */
  date: string;
  name: string;
  isOff: boolean;
  /** 커스텀 기념일이 지정한 날짜 글자색 */
  textColor?: string;
  /** 커스텀 기념일이 지정한 날짜 칸 배경색 */
  bgColor?: string;
}

export interface CalendarDoc {
  year: number;
  paper: {
    presetId: string;
    /** 재단선 기준 크기(방향 반영됨) */
    widthMm: number;
    heightMm: number;
    bleedMm: number;
    /** 화면 배경용이면 정확한 픽셀 크기(방향 반영됨). 이때 mm는 SCREEN_DPI 기준으로 환산한 값 */
    pixels?: { width: number; height: number };
  };
  theme: ThemeId;
  /** '페이지 전체' 프레임에서 날짜 칸도 판 없이 투명하게 */
  transparentCells: boolean;
  weekStart: 0 | 1;
  monthLabel: MonthLabelStyle;
  /** 요일 머리: 한글(일 월 화) / 영어(SUN MON TUE) */
  weekdayLabel: WeekdayLabelStyle;
  lunar: LunarMode;
  showHolidayNames: boolean;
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
