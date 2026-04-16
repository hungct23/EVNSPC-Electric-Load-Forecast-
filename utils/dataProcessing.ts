import Papa from 'papaparse';
import { RawCsvRow, LoadDataPoint, DailyStat, MonthlyStat, WeekdayPattern, ENERGY_FACTOR } from '../types';

const FIXED_HOLIDAYS = ['01/01', '30/04', '01/05', '02/09', '03/09'];
// Simplified Tet ranges for demo
const TET_RANGES = [
  { start: '2024-02-08', end: '2024-02-14' },
  { start: '2025-01-28', end: '2025-02-02' }
];

export const DAY_NAMES = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

export const parseViNumber = (str: string | undefined): number => {
  if (!str) return 0;
  // Handle Vietnamese format: 1.234,56 or 1234
  // Remove dots (thousands separator), replace comma with dot (decimal)
  const cleanStr = str.toString().replace(/\./g, '').replace(',', '.').trim();
  return parseFloat(cleanStr) || 0;
};

const parseDate = (str: string | undefined): Date | null => {
  if (!str) return null;
  const parts = str.split('/');
  if (parts.length !== 3) return null;
  const d = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const y = parseInt(parts[2], 10);
  return new Date(y, m - 1, d);
};

export const checkHoliday = (dateObj: Date): boolean => {
  const day = String(dateObj.getDate()).padStart(2, '0');
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  if (FIXED_HOLIDAYS.includes(`${day}/${month}`)) return true;
  const isoDate = dateObj.toLocaleDateString('en-CA'); // YYYY-MM-DD local
  for (let range of TET_RANGES) {
    if (isoDate >= range.start && isoDate <= range.end) return true;
  }
  return false;
};

export const getDayInfo = (date: Date) => {
  const dayIndex = date.getDay();
  const dayName = DAY_NAMES[dayIndex];
  const isHoliday = checkHoliday(date);
  const isWeekend = dayIndex === 0 || dayIndex === 6;
  
  let type = 'Ngày LV'; // Working day
  if (isHoliday) type = 'Ngày Lễ';
  else if (isWeekend) type = 'Cuối tuần';

  return { dayName, type, isHoliday, isWeekend };
};

// Simulated fallback if API fails or future date
const getSimulatedWeather = (date: Date, hour: number, lat: number) => {
  const month = date.getMonth();
  const region = lat > 16 ? 'north' : 'south';
  let baseTemp = region === 'north' ? ((month < 3 || month > 10) ? 18 : 30) : 29;
  const hourOffset = (hour - 14) * (Math.PI / 12);
  const temp = parseFloat((baseTemp + Math.cos(hourOffset) * 5 + (Math.random() - 0.5) * 2).toFixed(1));
  const humidity = Math.max(40, Math.min(95, 70 - Math.cos(hourOffset) * 20 + (Math.random() - 0.5) * 10));
  const rain = Math.random() > 0.8 ? parseFloat((Math.random() * 5).toFixed(1)) : 0;
  return { temp, humidity, rain };
};

const fetchRealWeather = async (lat: number, lon: number, startDate: Date, endDate: Date) => {
    // API requires YYYY-MM-DD
    const formatDate = (d: Date) => d.toISOString().split('T')[0];
    const startStr = formatDate(startDate);
    const endStr = formatDate(endDate);
    
    // Open-Meteo Archive API
    const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${startStr}&end_date=${endStr}&hourly=temperature_2m,relative_humidity_2m,rain&timezone=auto`;
    
    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error('Weather API Error');
        const json = await res.json();
        return { data: json.hourly, isSimulated: false };
    } catch (e) {
        console.warn("Could not fetch real weather, using simulation:", e);
        return { data: null, isSimulated: true };
    }
};

export const calculateWeekdayPatterns = (data: LoadDataPoint[]): WeekdayPattern[] => {
  const patterns: WeekdayPattern[] = [];
  
  for (let d = 0; d < 7; d++) {
    const dayData = data.filter(p => p.dayOfWeek === d);
    if (dayData.length === 0) continue;

    const hourlyData: { timeLabel: string; value: number }[] = [];
    for (let g = 1; g <= 48; g++) {
      const points = dayData.filter(p => p.gIndex === g);
      if (points.length === 0) continue;
      
      const avg = points.reduce((sum, p) => sum + p.value, 0) / points.length;
      const hours = Math.floor((g - 1) / 2);
      const mins = (g - 1) % 2 === 0 ? '00' : '30';
      hourlyData.push({
        timeLabel: `${hours}:${mins}`,
        value: parseFloat((avg / 1000).toFixed(2)) // MW
      });
    }
    patterns.push({
      dayName: DAY_NAMES[d],
      dayIndex: d,
      data: hourlyData
    });
  }
  
  const sorted = [...patterns].sort((a, b) => {
    const idxA = a.dayIndex === 0 ? 7 : a.dayIndex;
    const idxB = b.dayIndex === 0 ? 7 : b.dayIndex;
    return idxA - idxB;
  });

  return sorted;
};

export const processCsvData = (
  file: File, 
  location: { lat: number, lon: number }
): Promise<{ processed: LoadDataPoint[], daily: DailyStat[], monthly: Record<string, MonthlyStat>, isWeatherSimulated: boolean }> => {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      delimiter: ";", // Common for VN CSVs
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const rawData = results.data as RawCsvRow[];
        let processed: LoadDataPoint[] = [];
        const daily: DailyStat[] = [];
        const monthly: Record<string, MonthlyStat> = {};

        // 1. First Pass: Parse basics and find date range
        let minDate: Date | null = null;
        let maxDate: Date | null = null;

        rawData.forEach(row => {
          const dateKey = Object.keys(row).find(k => k.toLowerCase().includes('ngay') || k.toLowerCase().includes('ngày'));
          if (!dateKey) return;
          const dateObj = parseDate(row[dateKey]);
          if (dateObj) {
            if (!minDate || dateObj < minDate) minDate = dateObj;
            if (!maxDate || dateObj > maxDate) maxDate = dateObj;
          }
        });

        // 2. Fetch Weather (if range exists)
        let weatherData: any = null;
        let isWeatherSimulated = false;

        if (minDate && maxDate) {
          const wResult = await fetchRealWeather(location.lat, location.lon, minDate, maxDate);
          weatherData = wResult.data;
          isWeatherSimulated = wResult.isSimulated;
          
          // Fallback check: if date is in future, it's simulated even if API returns success (usually api won't return future data in archive endpoint)
          const now = new Date();
          if (maxDate > now) isWeatherSimulated = true; 
        } else {
          isWeatherSimulated = true;
        }

        // 3. Second Pass: Build Data Points
        rawData.forEach(row => {
          const dateKey = Object.keys(row).find(k => k.toLowerCase().includes('ngay') || k.toLowerCase().includes('ngày'));
          if (!dateKey) return;
          
          const dateStr = row[dateKey];
          const dateObj = parseDate(dateStr);
          if (!dateObj || isNaN(dateObj.getTime())) return;

          const { dayName, type, isHoliday, isWeekend } = getDayInfo(dateObj);
          const dayOfWeek = dateObj.getDay();
          const monthKey = `${String(dateObj.getMonth() + 1).padStart(2, '0')}/${dateObj.getFullYear()}`;

          let dailySum = 0;
          let dailyMax = -Infinity;

          if (!monthly[monthKey]) {
            monthly[monthKey] = { totalSum: 0, days: 0, pmax: -Infinity, pmaxDate: '', dailyMax: -Infinity, dailyMaxDate: '' };
          }

          // Weather index helper (OpenMeteo returns hourly array starting from minDate 00:00)
          const daysDiff = minDate ? Math.floor((dateObj.getTime() - minDate.getTime()) / (1000 * 3600 * 24)) : 0;
          
          for (let i = 1; i <= 48; i++) {
            const key = `G${i}`;
            const val = parseViNumber(row[key]);

            if (val >= 0) {
              const hours = Math.floor((i - 1) / 2);
              const mins = (i - 1) % 2 === 0 ? '00' : '30';
              const timeLabel = `${String(hours).padStart(2, '0')}:${mins}`;
              const timestamp = dateObj.getTime() + (hours * 60 + parseInt(mins)) * 60000;
              
              // Get Weather
              let w = { temp: 0, humidity: 0, rain: 0 };
              if (weatherData && weatherData.time) {
                // Approximate index: (days * 24) + hours. OpenMeteo is hourly.
                const wIdx = (daysDiff * 24) + hours;
                if (weatherData.temperature_2m[wIdx] !== undefined) {
                    w.temp = weatherData.temperature_2m[wIdx];
                    w.humidity = weatherData.relative_humidity_2m[wIdx];
                    w.rain = weatherData.rain[wIdx];
                } else {
                    w = getSimulatedWeather(dateObj, hours, location.lat);
                }
              } else {
                 w = getSimulatedWeather(dateObj, hours, location.lat);
              }

              processed.push({
                fullDate: dateObj,
                dateStr: dateStr || '',
                timeLabel,
                timestamp,
                value: val,
                gIndex: i,
                isWeekend,
                isHoliday,
                dayOfWeek,
                temp: w.temp,
                humidity: w.humidity,
                rain: w.rain
              });

              dailySum += val * ENERGY_FACTOR;
              if (val > dailyMax) dailyMax = val;

              if (val > monthly[monthKey].pmax) {
                monthly[monthKey].pmax = val;
                monthly[monthKey].pmaxDate = `${dateStr} ${timeLabel}`;
              }
            }
          }

          if (dailyMax > -Infinity) {
            daily.push({
              date: dateObj,
              dateStr: dateStr || '',
              sum: dailySum,
              max: dailyMax,
              isWeekend,
              isHoliday
            });

            monthly[monthKey].totalSum += dailySum;
            monthly[monthKey].days += 1;

            if (dailySum > monthly[monthKey].dailyMax) {
              monthly[monthKey].dailyMax = dailySum;
              monthly[monthKey].dailyMaxDate = dateStr || '';
            }
          }
        });

        processed.sort((a, b) => a.timestamp - b.timestamp);
        
        resolve({ processed, daily, monthly, isWeatherSimulated });
      },
      error: (err) => reject(err)
    });
  });
};