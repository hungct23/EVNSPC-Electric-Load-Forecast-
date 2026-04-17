import React, { useMemo } from 'react';
import { LoadDataPoint, WeekdayPattern } from '../types';
import { calculateWeekdayPatterns } from '../utils/dataProcessing';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, 
  AreaChart, Area, ScatterChart, Scatter, ZAxis
} from 'recharts';
import { Info, Sun, Moon, CalendarDays, Activity, ThermometerSun } from 'lucide-react';

interface PatternTabProps {
  data: LoadDataPoint[];
}

export const PatternTab: React.FC<PatternTabProps> = ({ data }) => {

  const hourlyPattern = useMemo(() => {
    if (!data.length) return [];
    const hourlySums = new Array(48).fill(0);
    const hourlyCounts = new Array(48).fill(0);
    
    data.forEach(d => {
      hourlySums[d.gIndex - 1] += d.value;
      hourlyCounts[d.gIndex - 1]++;
    });

    return hourlySums.map((sum, i) => ({
      time: `${Math.floor(i / 2)}:${i % 2 === 0 ? '00' : '30'}`,
      avgLoad: parseFloat((sum / hourlyCounts[i] / 1000).toFixed(2)) // MW
    }));
  }, [data]);

  const weekdayPatterns = useMemo(() => {
     if (!data.length) return [];
     return calculateWeekdayPatterns(data);
  }, [data]);

  // Transform weekday patterns for Recharts (merge into single objects per time slot)
  const mergedWeekdayData = useMemo(() => {
    if (!weekdayPatterns.length) return [];
    const result = [];
    for (let i = 0; i < 48; i++) {
      const timeLabel = weekdayPatterns[0].data[i].timeLabel;
      const obj: any = { time: timeLabel };
      weekdayPatterns.forEach(wp => {
        obj[wp.dayName] = wp.data[i].value;
      });
      result.push(obj);
    }
    return result;
  }, [weekdayPatterns]);

  // Load Duration Curve (LDC)
  const ldcData = useMemo(() => {
    if (!data.length) return [];
    // Sort all values descending
    const allValues = data.map(d => d.value / 1000).sort((a, b) => b - a);
    // Downsample to 100 points for percentage
    const points = [];
    for (let i = 0; i <= 100; i++) {
      const idx = Math.floor((i / 100) * (allValues.length - 1));
      points.push({
        percent: i,
        load: allValues[idx]
      });
    }
    return points;
  }, [data]);

  // Correlation Analysis Data
  const { correlationData, correlationCoef, correlationInsight } = useMemo(() => {
    if (data.length < 100) return { correlationData: [], correlationCoef: 0, correlationInsight: '' };

    // Create dataset [Temp, Load]
    // Downsample for rendering performance if too large
    const step = data.length > 2000 ? 5 : 1;
    const points = data.filter((_, i) => i % step === 0).map(d => ({
        temp: parseFloat(d.temp.toFixed(1)),
        load: parseFloat((d.value / 1000).toFixed(2)) // MW
    }));

    // Calculate Pearson Correlation Coefficient
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
    const n = points.length;
    
    points.forEach(p => {
        sumX += p.temp;
        sumY += p.load;
        sumXY += p.temp * p.load;
        sumX2 += p.temp * p.temp;
        sumY2 += p.load * p.load;
    });

    const numerator = (n * sumXY) - (sumX * sumY);
    const denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
    const r = denominator === 0 ? 0 : numerator / denominator;

    // Generate Insight text
    let insight = "";
    if (r > 0.7) insight = "Tương quan dương rất mạnh. Phụ tải cực kỳ nhạy cảm với thời tiết (máy lạnh/làm mát). Dự báo cần đặc biệt chú trọng chính xác nhiệt độ.";
    else if (r > 0.4) insight = "Tương quan dương trung bình. Thời tiết có ảnh hưởng đến sự tăng giảm của phụ tải.";
    else if (r > 0) insight = "Tương quan thấp. Phụ tải ít bị ảnh hưởng bởi nhiệt độ (có thể do phụ tải công nghiệp chiếm ưu thế).";
    else insight = "Tương quan âm hoặc không rõ ràng.";

    return { 
        correlationData: points, 
        correlationCoef: r,
        correlationInsight: insight
    };
  }, [data]);

  // Insight Generation logic (Existing)
  const insight = useMemo(() => {
    if (hourlyPattern.length === 0) return null;
    const loads = hourlyPattern.map(p => p.avgLoad);
    
    const morningPeak = Math.max(...loads.slice(18, 22)); // ~9h-11h
    const eveningPeak = Math.max(...loads.slice(36, 40)); // ~18h-20h
    
    const noonLoad = (loads[23] + loads[24] + loads[25]) / 3;
    const hasDip = noonLoad < morningPeak * 0.98;

    return {
      hasDip,
      eveningDominant: eveningPeak > morningPeak,
      peakDiff: Math.abs(eveningPeak - morningPeak).toFixed(2),
      baseLoad: Math.min(...loads).toFixed(2),
      peakLoad: Math.max(...loads).toFixed(2)
    };
  }, [hourlyPattern]);

  if (!data.length) return null;

  const colors = ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#06b6d4', '#3b82f6'];

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Insight Card */}
      <div className="bg-white rounded-[2rem] p-10 border border-slate-200/60 shadow-xl shadow-slate-200/40 flex flex-col md:flex-row gap-10">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center">
              <Info size={24} />
            </div>
            <h3 className="text-xl font-black text-slate-900 tracking-tight">
              Phân tích Đặc tính Vận hành
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-slate-700">
            <div className="bg-slate-50/50 p-6 rounded-2xl border border-slate-100">
              <p className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.2em] mb-3">Hình dạng đồ thị</p>
              <p className="text-sm font-bold leading-relaxed text-slate-800">
                {insight?.hasDip 
                  ? "Đồ thị hình 'Yên ngựa' (Saddle-shaped). Giảm tải trưa rõ rệt từ 11:30 - 13:30. Đây là đặc trưng của khu vực có tỷ trọng sinh hoạt và dịch vụ lớn." 
                  : "Đồ thị dạng 'Công nghiệp'. Phụ tải duy trì ổn định trong giờ hành chính, cho thấy thành phần sản xuất chiếm ưu thế."
                }
              </p>
            </div>
            <div className="bg-slate-50/50 p-6 rounded-2xl border border-slate-100">
              <p className="text-[10px] font-black text-rose-500 uppercase tracking-[0.2em] mb-3">Đỉnh phụ tải (Peak)</p>
              <p className="text-sm font-bold leading-relaxed text-slate-800">
                {insight?.eveningDominant
                  ? `Đỉnh tối (${insight.peakLoad} MW) cao hơn đỉnh ngày. Chênh lệch ${insight.peakDiff} MW. Hệ thống nhạy cảm với tiêu dùng dân dụng vào buổi tối.`
                  : `Đỉnh ngày chiếm ưu thế. Hệ thống chịu áp lực lớn nhất vào giờ cao điểm sản xuất.`
                }
              </p>
            </div>
          </div>
        </div>
        <div className="md:w-72 bg-slate-900 rounded-3xl p-8 flex flex-col justify-center space-y-6 shadow-2xl shadow-indigo-900/20">
          <div>
            <div className="flex justify-between items-center mb-2">
               <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Phụ tải nền</span>
               <span className="text-lg font-black text-indigo-400">{insight?.baseLoad} <span className="text-[10px]">MW</span></span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
               <div className="bg-indigo-500 h-full rounded-full" style={{ width: '40%' }}></div>
            </div>
          </div>
          <div>
            <div className="flex justify-between items-center mb-2">
               <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Phụ tải đỉnh</span>
               <span className="text-lg font-black text-rose-500">{insight?.peakLoad} <span className="text-[10px]">MW</span></span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
               <div className="bg-rose-500 h-full rounded-full" style={{ width: '90%' }}></div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Typical Daily Profile */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex justify-between items-center mb-6">
             <h3 className="font-bold text-slate-800 flex items-center gap-2">
               <Sun size={18} className="text-orange-500" /> Biểu đồ Ngày điển hình
             </h3>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyPattern}>
                <defs>
                  <linearGradient id="colorAvg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="time" interval={4} tick={{fontSize: 10, fill: '#64748b'}} />
                <YAxis tick={{fontSize: 10, fill: '#64748b'}} width={30} />
                <Tooltip 
                  formatter={(val: number) => [`${val} MW`, 'Trung bình']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)', color: '#1e293b' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="avgLoad" 
                  stroke="#8b5cf6" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorAvg)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Load Duration Curve */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex justify-between items-center mb-6">
             <h3 className="font-bold text-slate-800 flex items-center gap-2">
               <Activity size={18} className="text-blue-500" /> Biểu đồ Tần suất (LDC)
             </h3>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={ldcData}>
                 <defs>
                  <linearGradient id="colorLdc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                   dataKey="percent" 
                   type="number" 
                   domain={[0, 100]} 
                   tick={{fontSize: 10, fill: '#64748b'}}
                   label={{ value: '% Thời gian', position: 'insideBottom', offset: -5, fontSize: 10 }} 
                />
                <YAxis tick={{fontSize: 10, fill: '#64748b'}} width={30} />
                <Tooltip 
                  formatter={(val: number) => [`${val.toFixed(2)} MW`]}
                  labelFormatter={(val) => `${val}% Thời gian`}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', color: '#1e293b' }}
                />
                <Area 
                   type="monotone" 
                   dataKey="load" 
                   stroke="#0ea5e9" 
                   fill="url(#colorLdc)"
                   strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Weekday Comparison */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
          <CalendarDays size={18} className="text-green-600" /> So sánh các ngày trong tuần
        </h3>
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={mergedWeekdayData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="time" interval={4} tick={{fontSize: 11, fill: '#64748b'}} />
              <YAxis tick={{fontSize: 11, fill: '#64748b'}} width={30} />
              <Tooltip 
                contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', color: '#1e293b' }}
                itemStyle={{ fontSize: '12px', padding: 0 }}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
              {weekdayPatterns.map((wp, idx) => (
                <Line 
                  key={wp.dayName}
                  type="monotone" 
                  dataKey={wp.dayName} 
                  stroke={colors[idx]} 
                  strokeWidth={wp.dayName === 'Chủ Nhật' ? 2 : 1}
                  strokeDasharray={wp.dayName === 'Chủ Nhật' ? "5 5" : ""}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Correlation Analysis Section (New) */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-8">
        <div className="flex-1">
             <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
               <ThermometerSun size={18} className="text-red-500" /> Tương quan Nhiệt độ - Phụ tải (Weather Sensitivity)
             </h3>
             <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                   <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 10 }}>
                     <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                     <XAxis 
                        type="number" 
                        dataKey="temp" 
                        name="Nhiệt độ" 
                        unit="°C" 
                        domain={['auto', 'auto']}
                        tick={{fontSize: 11, fill: '#64748b'}}
                        label={{ value: 'Nhiệt độ (°C)', position: 'insideBottom', offset: -10, fontSize: 11 }} 
                     />
                     <YAxis 
                        type="number" 
                        dataKey="load" 
                        name="Phụ tải" 
                        unit="MW" 
                        domain={['auto', 'auto']}
                        tick={{fontSize: 11, fill: '#64748b'}}
                        label={{ value: 'Công suất (MW)', angle: -90, position: 'insideLeft', fontSize: 11 }} 
                     />
                     <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ borderRadius: '8px', fontSize: '12px' }}/>
                     <Scatter name="Load vs Temp" data={correlationData} fill="#f97316" fillOpacity={0.6} line={false} />
                   </ScatterChart>
                </ResponsiveContainer>
             </div>
        </div>
        
        <div className="md:w-80 flex flex-col justify-center space-y-4">
             <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                <p className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Hệ số tương quan (Pearson R)</p>
                <div className="flex items-end gap-2">
                    <span className={`text-3xl font-bold ${correlationCoef > 0.7 ? 'text-red-600' : correlationCoef > 0.4 ? 'text-orange-500' : 'text-slate-600'}`}>
                        {correlationCoef.toFixed(3)}
                    </span>
                </div>
                <div className="mt-2 text-xs text-slate-600 italic">
                    (1.0 là tương quan dương hoàn hảo)
                </div>
             </div>
             
             <div className="prose prose-sm text-slate-600 text-sm">
                <p><strong>Ý nghĩa:</strong> {correlationInsight}</p>
                <p className="mt-2 text-slate-500 text-xs bg-yellow-50 p-2 rounded border border-yellow-100">
                    <strong className="text-yellow-700 block mb-1">Ảnh hưởng đến Dự báo:</strong>
                    Khi hệ số R cao, sai số của dự báo thời tiết sẽ tác động lớn đến kết quả dự báo công suất. Mô hình dự báo cần sử dụng biến nhiệt độ làm đầu vào chính.
                </p>
             </div>
        </div>
      </div>
    </div>
  );
};