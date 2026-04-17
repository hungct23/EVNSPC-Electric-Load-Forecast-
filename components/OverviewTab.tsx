import React, { useMemo, useState, useEffect } from 'react';
import { LoadDataPoint, DailyStat, MonthlyStat, ENERGY_FACTOR } from '../types';
import { getDayInfo } from '../utils/dataProcessing';
import { 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  Line, ReferenceArea, Legend, ComposedChart, ReferenceDot, Label,
  ScatterChart, Scatter, ZAxis, BarChart, Bar
} from 'recharts';
import { TrendingUp, TrendingDown, Battery, Calendar, Filter, RefreshCw, AlertTriangle, ThermometerSun, Info, Clock, Zap } from 'lucide-react';

interface OverviewTabProps {
  data: LoadDataPoint[];
  dailyData: DailyStat[];
  monthlyData: Record<string, MonthlyStat>;
  isWeatherSimulated?: boolean;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ data, dailyData, monthlyData, isWeatherSimulated }) => {
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>({ start: '', end: '' });

  // Initialize date range with full data range on load
  useEffect(() => {
    if (data.length > 0 && !dateRange.start) {
      const start = data[0].fullDate.toISOString().split('T')[0];
      const end = data[data.length - 1].fullDate.toISOString().split('T')[0];
      setDateRange({ start, end });
    }
  }, [data]);

  // Filter data based on selected range
  const filteredData = useMemo(() => {
    if (!dateRange.start || !dateRange.end) return data;
    const startTime = new Date(dateRange.start).getTime();
    const endTime = new Date(dateRange.end).getTime() + 86400000; // Include end day
    return data.filter(d => d.timestamp >= startTime && d.timestamp < endTime);
  }, [data, dateRange]);

  // Calculate KPIs and Pmax Point
  const { kpis, pmaxPoint } = useMemo(() => {
    if (!filteredData.length) return { kpis: null, pmaxPoint: null };
    const totalEnergy = filteredData.reduce((sum, d) => sum + d.value * ENERGY_FACTOR, 0) / 1000000; // GWh
    
    let maxVal = -Infinity;
    let minVal = Infinity;
    let maxDate = '';
    let minDate = '';
    let maxPoint = null;

    filteredData.forEach(d => {
      if (d.value > maxVal) {
        maxVal = d.value;
        maxDate = `${d.dateStr} ${d.timeLabel}`;
        maxPoint = d;
      }
      if (d.value < minVal) {
        minVal = d.value;
        minDate = `${d.dateStr} ${d.timeLabel}`;
      }
    });

    return { 
      kpis: { 
        totalEnergy, 
        maxLoad: maxVal / 1000, 
        minLoad: minVal / 1000,
        avgLoad: (filteredData.reduce((sum, d) => sum + d.value, 0) / filteredData.length) / 1000,
        maxDate,
        minDate
      },
      pmaxPoint: maxPoint
    };
  }, [filteredData]);

  // Hourly Distribution Analysis
  const hourlyAnalysis = useMemo(() => {
    if (!filteredData.length) return [];
    const hourlyMap: Record<number, { sum: number, count: number }> = {};
    
    filteredData.forEach(d => {
      const hour = Math.floor((d.gIndex - 1) / 2);
      if (!hourlyMap[hour]) hourlyMap[hour] = { sum: 0, count: 0 };
      hourlyMap[hour].sum += d.value;
      hourlyMap[hour].count += 1;
    });

    return Object.entries(hourlyMap).map(([hour, data]) => ({
      hour: parseInt(hour),
      timeLabel: `${hour.padStart(2, '0')}:00`,
      avgLoad: parseFloat(((data.sum / data.count) / 1000).toFixed(2))
    })).sort((a, b) => a.hour - b.hour);
  }, [filteredData]);

  // Top 5 Peak Days
  const topPeakDays = useMemo(() => {
    if (!dailyData.length) return [];
    return [...dailyData]
      .sort((a, b) => b.max - a.max)
      .slice(0, 5);
  }, [dailyData]);

  // Weather Correlation Data
  const weatherAnalysis = useMemo(() => {
    if (!filteredData.length) return { scatterData: [], correlation: 0 };
    
    // Sample data for performance if too large
    const step = Math.max(1, Math.floor(filteredData.length / 500));
    const scatterData = filteredData.filter((_, i) => i % step === 0).map(d => ({
      temp: d.temp,
      load: parseFloat((d.value / 1000).toFixed(2)),
      timestamp: d.timestamp
    }));

    // Calculate Pearson Correlation
    const n = scatterData.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
    
    scatterData.forEach(d => {
      sumX += d.temp;
      sumY += d.load;
      sumXY += d.temp * d.load;
      sumX2 += d.temp * d.temp;
      sumY2 += d.load * d.load;
    });

    const numerator = (n * sumXY) - (sumX * sumY);
    const xVar = (n * sumX2 - sumX * sumX);
    const yVar = (n * sumY2 - sumY * sumY);
    const denominator = Math.sqrt(xVar * yVar);
    const correlation = denominator === 0 ? 0 : numerator / denominator;
    
    // Simple Linear Regression Slope: b = (n*sumXY - sumX*sumY) / (n*sumX2 - (sumX)^2)
    const slope = xVar === 0 ? 0 : numerator / xVar;
    const avgLoad = sumY / n;
    const percentChangePerDegree = avgLoad === 0 ? 0 : (slope / avgLoad) * 100;

    return { scatterData, correlation, percentChangePerDegree };
  }, [filteredData]);

  // Prepare Chart Data with Split Series for Coloring
  const chartData = useMemo(() => {
    const dataset = filteredData;
    const step = dataset.length > 2000 ? 4 : 1; 
    
    return dataset.filter((_, i) => i % step === 0).map(d => {
      const valMW = parseFloat((d.value / 1000).toFixed(2));
      const { type } = getDayInfo(d.fullDate);
      
      return {
        ...d,
        valueMW: valMW,
        // Split into 3 series for coloring
        val_LV: type === 'Ngày LV' ? valMW : null,
        val_WK: type === 'Cuối tuần' ? valMW : null,
        val_HL: type === 'Ngày Lễ' ? valMW : null,
      };
    });
  }, [filteredData]);

  // Highlight Areas
  const highlightAreas = useMemo(() => {
    if (!dateRange.start || !dateRange.end) return [];
    
    const start = new Date(dateRange.start);
    const end = new Date(dateRange.end);
    const areas: { x1: number, x2: number, type: 'holiday' | 'weekend' }[] = [];
    
    let current = new Date(start);
    current.setHours(0,0,0,0);
    const endTime = end.getTime() + 86400000;

    while (current.getTime() < endTime) {
        const { isHoliday, isWeekend } = getDayInfo(current);
        const type = isHoliday ? 'holiday' : isWeekend ? 'weekend' : null;
        
        if (type) {
            const x1 = current.getTime();
            const x2 = x1 + 86400000;
            const prev = areas[areas.length - 1];
            if (prev && prev.type === type && prev.x2 === x1) {
                prev.x2 = x2;
            } else {
                areas.push({ x1, x2, type });
            }
        }
        current.setDate(current.getDate() + 1);
    }
    return areas;
  }, [dateRange]);

  const setPresetRange = (days: number) => {
    if (!data.length) return;
    const endObj = data[data.length - 1].fullDate;
    const startObj = new Date(endObj.getTime() - (days * 24 * 60 * 60 * 1000));
    
    setDateRange({
      start: startObj.toISOString().split('T')[0],
      end: endObj.toISOString().split('T')[0]
    });
  };

  const setFullRange = () => {
    if (!data.length) return;
    setDateRange({
      start: data[0].fullDate.toISOString().split('T')[0],
      end: data[data.length - 1].fullDate.toISOString().split('T')[0]
    });
  };
  
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const date = new Date(label);
      const { dayName, type } = getDayInfo(date);
      // Find the active value (since we have 3 split lines, only one might be active or all null if hovering gap)
      // Actually tooltip receives all defined payloads. We filter for valueMW or check the split ones.
      const valPoint = payload.find((p: any) => p.dataKey === 'val_LV' || p.dataKey === 'val_WK' || p.dataKey === 'val_HL');
      const tempPoint = payload.find((p: any) => p.dataKey === 'temp');

      return (
        <div className="bg-white p-3 border border-slate-200 rounded-lg shadow-lg text-xs md:text-sm z-50">
          <p className="font-bold text-slate-800 mb-1">{date.toLocaleString('vi-VN')}</p>
          <div className="flex items-center gap-2 mb-2 text-slate-500">
             <span className="font-medium text-slate-700">{dayName}</span>
             <span className={`px-1.5 py-0.5 rounded text-[10px] border ${
                 type === 'Ngày Lễ' ? 'bg-red-50 text-red-600 border-red-100' :
                 type === 'Cuối tuần' ? 'bg-purple-50 text-purple-600 border-purple-100' :
                 'bg-blue-50 text-blue-600 border-blue-100'
             }`}>{type}</span>
          </div>
          {valPoint && (
             <p className="font-semibold text-slate-700">
               Công suất: <span className="text-slate-900">{valPoint.value} MW</span>
             </p>
          )}
          {tempPoint && (
             <p className="font-semibold text-orange-500">
               Nhiệt độ: {tempPoint.value} °C
             </p>
          )}
        </div>
      );
    }
    return null;
  };

  const [selectedYear, setSelectedYear] = useState<string>('');

  // Get available years from monthlyData
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    Object.keys(monthlyData).forEach(key => {
      const year = key.split('/')[1];
      if (year) years.add(year);
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [monthlyData]);

  // Set default year to the latest one
  useEffect(() => {
    if (availableYears.length > 0 && !selectedYear) {
      setSelectedYear(availableYears[0]);
    }
  }, [availableYears]);

  // Filter monthly data by year
  const filteredMonthlyData = useMemo(() => {
    if (!selectedYear) return monthlyData;
    const filtered: Record<string, MonthlyStat> = {};
    Object.entries(monthlyData).forEach(([key, stat]) => {
      if (key.endsWith(`/${selectedYear}`)) {
        filtered[key] = stat;
      }
    });
    return filtered;
  }, [monthlyData, selectedYear]);

  // Monthly Stats Section Redesign
  const monthlyStatsContent = useMemo(() => {
    const entries = (Object.entries(filteredMonthlyData) as [string, MonthlyStat][])
      .sort((a, b) => {
        const m1 = parseInt(a[0].split('/')[0]);
        const m2 = parseInt(b[0].split('/')[0]);
        return m1 - m2;
      });

    if (entries.length === 0) return null;

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {entries.map(([key, stat]) => {
          const month = key.split('/')[0];
          const avgDaily = (stat.totalSum / stat.days) / 1000000;
          
          return (
            <div key={key} className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm hover:shadow-xl hover:shadow-indigo-500/5 hover:border-indigo-200 transition-all duration-300 group">
              <div className="flex justify-between items-center mb-4">
                <span className="text-lg font-black text-slate-900 group-hover:text-indigo-600 transition-colors tracking-tight">Tháng {month}</span>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{selectedYear}</span>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-tight">Sản lượng:</span>
                  <span className="text-sm font-black text-slate-900">{(stat.totalSum / 1000000).toFixed(2)} GWh</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-tight">TB Ngày:</span>
                  <span className="text-sm font-black text-indigo-600 tracking-tight">{avgDaily.toFixed(3)} GWh</span>
                </div>
                <div className="pt-3 mt-3 border-t border-slate-100 flex justify-between items-end">
                  <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Pmax</p>
                    <p className="text-lg font-black text-rose-600 leading-none">{(stat.pmax / 1000).toFixed(1)} <span className="text-[10px] font-bold">MW</span></p>
                  </div>
                  <p className="text-[10px] font-bold text-slate-400 text-right leading-tight bg-slate-50 px-2 py-1 rounded-lg">
                    {stat.pmaxDate.split(' ')[0]}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }, [filteredMonthlyData, selectedYear]);

  if (!data.length) return null;

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Warning if simulated */}
      {isWeatherSimulated && (
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-r-lg shadow-sm flex items-start gap-3">
              <AlertTriangle className="text-yellow-500 shrink-0 mt-0.5" size={20} />
              <div>
                  <h4 className="font-bold text-yellow-800 text-sm">Dữ liệu thời tiết đang được giả lập</h4>
                  <p className="text-sm text-yellow-700 mt-1">
                      Hệ thống không tìm thấy dữ liệu thời tiết thực tế cho khoảng thời gian hoặc địa điểm này. 
                      Biểu đồ nhiệt độ và các tính toán liên quan đang sử dụng mô hình giả lập.
                  </p>
              </div>
          </div>
      )}

      {/* Date Filter Controls */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-slate-700 font-medium">
          <Filter size={18} className="text-orange-500"/>
          <span>Bộ lọc thời gian:</span>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <input 
            type="date" 
            value={dateRange.start}
            onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white focus:ring-2 focus:ring-orange-200 outline-none"
          />
          <span className="text-slate-400">-</span>
          <input 
            type="date" 
            value={dateRange.end}
            onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white focus:ring-2 focus:ring-orange-200 outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => setPresetRange(7)} className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg transition">
            7 ngày
          </button>
          <button onClick={() => setPresetRange(30)} className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg transition">
            30 ngày
          </button>
          <button onClick={setFullRange} className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg transition flex items-center gap-1">
            <RefreshCw size={12} /> Toàn bộ
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-slate-500">Tổng sản lượng</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{kpis?.totalEnergy.toFixed(2)} GWh</h3>
            </div>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Battery size={20} />
            </div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-slate-500">Phụ tải Trung bình</p>
              <h3 className="text-2xl font-bold text-orange-600 mt-1">{kpis?.avgLoad.toFixed(1)} MW</h3>
            </div>
            <div className="p-2 bg-orange-50 text-orange-600 rounded-lg">
              <Zap size={20} />
            </div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-slate-500">Công suất Pmax</p>
              <h3 className="text-2xl font-bold text-red-600 mt-1">{kpis?.maxLoad.toFixed(0)} MW</h3>
              <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                <Calendar size={10}/> {kpis?.maxDate}
              </p>
            </div>
            <div className="p-2 bg-red-50 text-red-600 rounded-lg">
              <TrendingUp size={20} />
            </div>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-medium text-slate-500">Công suất Pmin</p>
              <h3 className="text-2xl font-bold text-green-600 mt-1">{kpis?.minLoad.toFixed(0)} MW</h3>
              <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                <Calendar size={10}/> {kpis?.minDate}
              </p>
            </div>
            <div className="p-2 bg-green-50 text-green-600 rounded-lg">
              <TrendingDown size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Main Chart */}
      <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-slate-800">Biểu đồ phụ tải (Load Profile)</h3>
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1">
              <span className="w-8 h-1 bg-blue-500 block rounded-sm"></span> 
              <span className="text-slate-600">Ngày LV</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-8 h-1 bg-purple-500 block rounded-sm"></span> 
              <span className="text-slate-600">Cuối tuần</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-8 h-1 bg-red-500 block rounded-sm"></span> 
              <span className="text-slate-600">Lễ/Tết</span>
            </div>
          </div>
        </div>
        
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              
              {/* Highlight Backgrounds */}
              {highlightAreas.map((area, idx) => (
                <ReferenceArea 
                  key={idx} 
                  x1={area.x1} 
                  x2={area.x2} 
                  fill={area.type === 'holiday' ? '#fee2e2' : '#f1f5f9'} 
                  fillOpacity={0.4} 
                />
              ))}

              <XAxis 
                dataKey="timestamp" 
                tickFormatter={(unix) => new Date(unix).toLocaleDateString('vi-VN')} 
                minTickGap={50}
                style={{ fontSize: '11px' }}
                tick={{ fill: '#334155' }}
                type="number"
                domain={['dataMin', 'dataMax']}
              />
              <YAxis 
                yAxisId="power"
                style={{ fontSize: '11px' }}
                tick={{ fill: '#334155' }}
                label={{ value: 'MW', angle: -90, position: 'insideLeft', style: { fill: '#334155', textAnchor: 'middle' } }} 
              />
              <YAxis 
                yAxisId="temp"
                orientation="right"
                domain={['auto', 'auto']}
                style={{ fontSize: '11px' }}
                tick={{ fill: '#f59e0b' }}
                label={{ value: '°C', angle: 90, position: 'insideRight', style: { fill: '#f59e0b' } }} 
              />
              
              <Tooltip content={<CustomTooltip />} />
              
              {/* Plot 3 lines for different day types */}
              {/* Note: connectNulls=true to bridge gaps within the same day type if any, but main separation is by day */}
              <Line 
                yAxisId="power"
                type="monotone" 
                dataKey="val_LV" 
                name="Ngày LV"
                stroke="#3b82f6" 
                strokeWidth={2} 
                dot={false}
                connectNulls={false}
              />
              <Line 
                yAxisId="power"
                type="monotone" 
                dataKey="val_WK" 
                name="Cuối tuần"
                stroke="#a855f7" 
                strokeWidth={2} 
                dot={false}
                connectNulls={false}
              />
              <Line 
                yAxisId="power"
                type="monotone" 
                dataKey="val_HL" 
                name="Ngày Lễ"
                stroke="#ef4444" 
                strokeWidth={2} 
                dot={false}
                connectNulls={false}
              />

              <Line 
                yAxisId="temp"
                type="monotone" 
                dataKey="temp" 
                name="Nhiệt độ"
                stroke="#fbbf24" 
                strokeWidth={1.5}
                dot={false}
                strokeDasharray="3 3"
              />

              {/* Pmax Reference Dot */}
              {pmaxPoint && (
                <ReferenceDot 
                  yAxisId="power"
                  x={pmaxPoint.timestamp} 
                  y={pmaxPoint.value / 1000} 
                  r={5} 
                  fill="#ef4444" 
                  stroke="#fff"
                  strokeWidth={2}
                >
                   <Label 
                     value={`Pmax: ${(pmaxPoint.value/1000).toFixed(1)}`} 
                     position="top" 
                     offset={10}
                     style={{ fill: '#ef4444', fontSize: '11px', fontWeight: 'bold' }}
                   />
                </ReferenceDot>
              )}

            </ComposedChart>
          </ResponsiveContainer>
        </div>
        
        {/* Insight Box */}
        <div className="mt-4 p-4 bg-blue-50 border border-blue-100 rounded-lg flex items-start gap-3">
          <div className="mt-0.5 text-blue-600"><TrendingUp size={18} /></div>
          <div>
            <h4 className="text-sm font-bold text-blue-900 mb-1">Nhận định sơ bộ:</h4>
            <p className="text-sm text-blue-800 leading-relaxed">
              Dữ liệu hiển thị từ <span className="font-semibold">{new Date(dateRange.start).toLocaleDateString('vi-VN')}</span> đến <span className="font-semibold">{new Date(dateRange.end).toLocaleDateString('vi-VN')}</span>. 
              Màu xanh: Ngày làm việc, Tím: Cuối tuần, Đỏ: Ngày Lễ. 
              Pmax đạt {kpis?.maxLoad.toFixed(0)} MW tại {kpis?.maxDate}.
            </p>
          </div>
        </div>
      </div>

      {/* Smart Insights Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Hourly Distribution Chart */}
        <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
          <div className="flex items-center gap-2 mb-6">
            <Clock className="text-blue-500" size={20} />
            <h3 className="text-lg font-bold text-slate-800">Đặc tính Phụ tải theo Giờ (Trung bình)</h3>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlyAnalysis}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} label={{ value: 'MW', angle: -90, position: 'insideLeft', fontSize: 10 }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  cursor={{ fill: '#f8fafc' }}
                />
                <Bar dataKey="avgLoad" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-slate-500 mt-4 italic">
            * Biểu đồ thể hiện mức tiêu thụ trung bình tại mỗi khung giờ trong giai đoạn đã chọn.
          </p>
        </div>

        {/* Top Peak Days & Insights */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
              <TrendingUp size={14} /> Top 5 Ngày có Pmax cao nhất
            </h3>
            <div className="space-y-3">
              {topPeakDays.map((day, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <div className="flex items-center gap-3">
                    <span className={`w-6 h-6 flex items-center justify-center rounded-full text-[10px] font-bold ${idx === 0 ? 'bg-red-100 text-red-600' : 'bg-slate-200 text-slate-600'}`}>
                      {idx + 1}
                    </span>
                    <span className="text-sm font-medium text-slate-700">{day.dateStr}</span>
                    {day.isHoliday && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded">Lễ</span>}
                  </div>
                  <span className="text-sm font-bold text-slate-900">{(day.max / 1000).toFixed(1)} MW</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-slate-900 to-slate-800 p-6 rounded-xl shadow-lg text-white">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Info size={14} /> Thông tin vận hành
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Hệ số phụ tải (LF):</span>
                <span className="text-sm font-bold text-emerald-400">
                  {kpis ? ((kpis.avgLoad / kpis.maxLoad) * 100).toFixed(1) : 0}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Độ lệch Pmax/Pmin:</span>
                <span className="text-sm font-bold text-orange-400">
                  {kpis ? (kpis.maxLoad / kpis.minLoad).toFixed(2) : 0} lần
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed pt-2 border-t border-white/10">
                Gợi ý: Hệ số LF càng cao (gần 100%) thể hiện phụ tải càng ổn định, giúp tối ưu hóa việc vận hành nguồn điện.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Weather Impact Analysis Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <ThermometerSun className="text-orange-500" size={20} />
              Ảnh hưởng của Nhiệt độ đối với Phụ tải
            </h3>
            <div className="flex items-center gap-2 bg-orange-50 px-3 py-1 rounded-full">
              <span className="text-[10px] font-bold text-orange-600 uppercase tracking-wider">Hệ số tương quan:</span>
              <span className="text-sm font-black text-orange-700">{weatherAnalysis.correlation.toFixed(3)}</span>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 10, bottom: 20, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  type="number" 
                  dataKey="temp" 
                  name="Nhiệt độ" 
                  unit="°C" 
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  label={{ value: 'Nhiệt độ (°C)', position: 'insideBottom', offset: -10, fontSize: 10, fill: '#64748b' }}
                />
                <YAxis 
                  type="number" 
                  dataKey="load" 
                  name="Phụ tải" 
                  unit=" MW" 
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  label={{ value: 'Công suất (MW)', angle: -90, position: 'insideLeft', fontSize: 10, fill: '#64748b' }}
                />
                <ZAxis type="number" range={[20, 20]} />
                <Tooltip 
                  cursor={{ strokeDasharray: '3 3' }}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  formatter={(value: any, name: string) => [value, name]}
                />
                <Scatter 
                  name="Dữ liệu thực tế" 
                  data={weatherAnalysis.scatterData} 
                  fill="#f97316" 
                  fillOpacity={0.5}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm flex flex-col">
          <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
            <Info size={14} /> Phân tích chuyên sâu
          </h3>
          <div className="space-y-4 flex-1">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-xs font-bold text-slate-500 uppercase mb-1">Mức độ tương quan</p>
              <p className="text-sm font-medium text-slate-800 leading-relaxed">
                {Math.abs(weatherAnalysis.correlation) > 0.7 ? 'Tương quan rất mạnh. Nhiệt độ là yếu tố quyết định hàng đầu đến nhu cầu sử dụng điện.' :
                 Math.abs(weatherAnalysis.correlation) > 0.4 ? 'Tương quan trung bình. Nhiệt độ có ảnh hưởng đáng kể nhưng còn phụ thuộc vào các yếu tố khác.' :
                 'Tương quan yếu. Phụ tải ít nhạy cảm với biến động nhiệt độ trong khoảng dữ liệu này.'}
              </p>
            </div>
            <div className="p-4 bg-orange-50 rounded-xl border border-orange-100">
              <p className="text-xs font-bold text-orange-600 uppercase mb-1">Dự báo xu hướng</p>
              <p className="text-sm font-medium text-orange-800 leading-relaxed">
                Khi nhiệt độ tăng 1°C, phụ tải có xu hướng <span className="font-bold">{weatherAnalysis.percentChangePerDegree >= 0 ? 'tăng' : 'giảm'}</span> khoảng <span className="font-bold">{Math.abs(weatherAnalysis.percentChangePerDegree).toFixed(1)}%</span> so với mức trung bình.
              </p>
            </div>
          </div>
          <p className="text-[10px] text-slate-400 italic mt-4">
            * Hệ số tương quan Pearson (r) nằm trong khoảng [-1, 1]. Giá trị càng gần 1 thể hiện sự tỷ lệ thuận rõ rệt.
          </p>
        </div>
      </div>

      {/* Monthly Stats Redesigned */}
      <div className="bg-slate-50/50 p-6 rounded-2xl border border-slate-100 shadow-sm overflow-hidden" id="monthly-stats-section">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-2">
            <Calendar className="text-blue-500" size={22} />
            <h3 className="text-xl font-black text-slate-800 tracking-tight">Thống kê theo Tháng</h3>
          </div>
          
          <div className="flex items-center gap-3 bg-white p-1 rounded-lg border border-slate-200 shadow-sm">
            <span className="text-xs font-bold text-slate-500 px-2">Năm:</span>
            {availableYears.map(year => (
              <button
                key={year}
                onClick={() => setSelectedYear(year)}
                className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${
                  selectedYear === year 
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-100' 
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {year}
              </button>
            ))}
          </div>
        </div>

        {monthlyStatsContent}

        {Object.keys(filteredMonthlyData).length === 0 && (
          <div className="py-12 text-center">
            <p className="text-slate-400 text-sm italic">Không có dữ liệu cho năm {selectedYear}</p>
          </div>
        )}
      </div>
    </div>
  );
};