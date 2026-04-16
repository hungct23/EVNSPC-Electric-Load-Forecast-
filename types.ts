export interface RawCsvRow {
  [key: string]: string | undefined;
}

export interface LoadDataPoint {
  fullDate: Date;
  dateStr: string;
  timeLabel: string;
  timestamp: number;
  value: number; // Power in kW
  gIndex: number; // 1-48
  isWeekend: boolean;
  isHoliday: boolean;
  dayOfWeek: number;
  temp: number;
  humidity?: number;
  rain?: number;
}

export interface DailyStat {
  date: Date;
  dateStr: string;
  sum: number; // Energy in kWh
  max: number; // Power in kW
  isWeekend: boolean;
  isHoliday: boolean;
}

export interface MonthlyStat {
  totalSum: number;
  days: number;
  pmax: number;
  pmaxDate: string;
  dailyMax: number;
  dailyMaxDate: string;
}

export interface ForecastPoint {
  timestamp: Date;
  dateStr: string;
  timeLabel: string;
  ensemble: number; // ML Prediction
  baseline: number; // Simple Lag (Last Week)
  regression: number; // ML Prediction raw
  trend: number;    
  isHoliday?: boolean;
  dayOfWeek?: number;
}

export interface WeekdayPattern {
  dayName: string; // T2, T3...
  dayIndex: number; // 1 (Mon) - 0 (Sun)
  data: { timeLabel: string; value: number }[]; // 48 points
}

export interface ForecastConfig {
  learningRate: number; // Alpha for Gradient Descent
  epochs: number; // Number of training iterations
  historyWeeks: number; // Training window
  adaptive: boolean; // NEW: Enable Online Learning
}

export enum TabView {
  OVERVIEW = 'overview',
  PATTERN = 'pattern',
  FORECAST = 'forecast',
  INFO = 'info'
}

export const ENERGY_FACTOR = 0.5; // Power (kW) * 0.5h = Energy (kWh)