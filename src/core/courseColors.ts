import { Course } from '../types/timetable';

export interface CourseColorTheme {
  key: string;
  cardBg: string;
  cardBorder: string;
  cardHover: string;
  textStrong: string;
  textMuted: string;
  accentBar: string;
  dot: string;
  chipBg: string;
}

const PALETTE: Record<string, CourseColorTheme> = {
  indigo: {
    key: 'indigo',
    cardBg: 'bg-[#EEF2FF]',
    cardBorder: 'border-[#C7D2FE]',
    cardHover: 'hover:border-[#6366F1]',
    textStrong: 'text-[#1E1B4B]',
    textMuted: 'text-[#4338CA]',
    accentBar: 'bg-[#4F46E5]',
    dot: 'bg-[#4F46E5]',
    chipBg: 'bg-[#E0E7FF] text-[#3730A3]',
  },
  sky: {
    key: 'sky',
    cardBg: 'bg-[#F0F9FF]',
    cardBorder: 'border-[#BAE6FD]',
    cardHover: 'hover:border-[#0284C7]',
    textStrong: 'text-[#0C4A6E]',
    textMuted: 'text-[#0369A1]',
    accentBar: 'bg-[#0284C7]',
    dot: 'bg-[#0284C7]',
    chipBg: 'bg-[#E0F2FE] text-[#075985]',
  },
  teal: {
    key: 'teal',
    cardBg: 'bg-[#F0FDFA]',
    cardBorder: 'border-[#99F6E4]',
    cardHover: 'hover:border-[#0D9488]',
    textStrong: 'text-[#134E4A]',
    textMuted: 'text-[#0F766E]',
    accentBar: 'bg-[#0D9488]',
    dot: 'bg-[#0D9488]',
    chipBg: 'bg-[#CCFBF1] text-[#115E59]',
  },
  violet: {
    key: 'violet',
    cardBg: 'bg-[#F5F3FF]',
    cardBorder: 'border-[#DDD6FE]',
    cardHover: 'hover:border-[#7C3AED]',
    textStrong: 'text-[#2E1065]',
    textMuted: 'text-[#6D28D9]',
    accentBar: 'bg-[#7C3AED]',
    dot: 'bg-[#7C3AED]',
    chipBg: 'bg-[#EDE9FE] text-[#5B21B6]',
  },
  blue: {
    key: 'blue',
    cardBg: 'bg-[#EFF6FF]',
    cardBorder: 'border-[#BFDBFE]',
    cardHover: 'hover:border-[#2563EB]',
    textStrong: 'text-[#172554]',
    textMuted: 'text-[#1D4ED8]',
    accentBar: 'bg-[#2563EB]',
    dot: 'bg-[#2563EB]',
    chipBg: 'bg-[#DBEAFE] text-[#1E40AF]',
  },
  amber: {
    key: 'amber',
    cardBg: 'bg-[#FFFBEB]',
    cardBorder: 'border-[#FDE68A]',
    cardHover: 'hover:border-[#D97706]',
    textStrong: 'text-[#451A03]',
    textMuted: 'text-[#B45309]',
    accentBar: 'bg-[#D97706]',
    dot: 'bg-[#D97706]',
    chipBg: 'bg-[#FEF3C7] text-[#92400E]',
  },
  rose: {
    key: 'rose',
    cardBg: 'bg-[#FFF1F2]',
    cardBorder: 'border-[#FECDD3]',
    cardHover: 'hover:border-[#E11D48]',
    textStrong: 'text-[#4C0519]',
    textMuted: 'text-[#BE123C]',
    accentBar: 'bg-[#E11D48]',
    dot: 'bg-[#E11D48]',
    chipBg: 'bg-[#FFE4E6] text-[#9F1239]',
  },
};

const PALETTE_KEYS = Object.keys(PALETTE);

export function getCourseColorTheme(course: Course | undefined | null): CourseColorTheme {
  if (!course) return PALETTE.indigo;
  if (course.colorKey && PALETTE[course.colorKey]) {
    return PALETTE[course.colorKey];
  }
  let hash = 0;
  for (let i = 0; i < course.code.length; i++) {
    hash = (hash * 31 + course.code.charCodeAt(i)) >>> 0;
  }
  return PALETTE[PALETTE_KEYS[hash % PALETTE_KEYS.length]];
}

export const COURSE_COLOR_OPTIONS = PALETTE_KEYS;
