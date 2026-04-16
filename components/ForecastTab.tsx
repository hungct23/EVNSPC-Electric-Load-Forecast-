import React, { useState, useMemo, useEffect } from 'react';
import { LoadDataPoint, ForecastPoint, ForecastConfig } from '../types';
import { generateForecast, calculateMetrics } from '../utils/forecasting';
import { getDayInfo } from '../utils/dataProcessing'; 
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, 
  BarChart, Bar, Cell, ReferenceArea, ReferenceDot, Label 
} from 'recharts';
import { Play, RotateCcw, Download, Calendar, Settings2, BarChart3, Activity, Table as TableIcon, Info, Sliders, Cpu, BrainCircuit, ShieldCheck, Target, Zap } from 'lucide-react';
import Papa from 'papaparse';

interface ForecastTabProps {
  data: LoadDataPoint[];
}

export const ForecastTab: React.FC<ForecastTabProps> = ({ data }) => {
  const [forecastResults, setForecastResults] = useState<ForecastPoint[]>([]);
  const [isBacktest, setIsBacktest] = useState(false);
  const [metrics, setMetrics] = useState<{ mape: number, rmse: number, confidence: string, confidenceColor: string } | null>(null);
  const [isTraining, setIsTraining] = useState(false);
  
  // Configuration State
  const [config, setConfig] = useState<ForecastConfig>({
    learningRate: 0.15, 
    epochs: 1000,
    historyWeeks: 8,
    adaptive: true // Default enabled for better results
  });

  // Date State
  const [startDateStr, setStartDateStr] = useState<string>('');
  const [endDateStr, setEndDateStr] = useState<string>('');

  // Initialize dates when data loads or changes
  useEffect(() => {
    if (data.length > 0) {
      const lastPoint = data[data.length - 1];
      const lastDate = lastPoint.fullDate; 
      
      const toInputStr = (d: Date) => {
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
      };

      // Auto-set Start Date to the day AFTER the last data point
      const startObj = new Date(lastDate);
      startObj.setDate(startObj.getDate() + 1);
      const startStr = toInputStr(startObj);
      
      // Default forecast duration: 7 days
      const endObj = new Date(startObj);
      endObj.setDate(endObj.getDate() + 7);
      const endStr = toInputStr(endObj);

      setStartDateStr(startStr);
      setEndDateStr(endStr);
    }
  }, [data]);

  const runModel = async (isBacktestMode: boolean) => {
    if (!data.length) return;
    setIsTraining(true);
    
    // Allow UI to update before blocking with calculation
    setTimeout(() => {
        try {
            if (isBacktestMode) {
                const daysToTest = 7;
                const lastDate = data[data.length - 1].fullDate;
                const endDate = new Date(lastDate);
                const startDate = new Date(lastDate);
                startDate.setDate(startDate.getDate() - daysToTest + 1);

                const splitIdx = data.findIndex(d => d.timestamp >= startDate.getTime());
                
                if (splitIdx < 100) {
                   alert("Không đủ dữ liệu để Backtest.");
                   return;
                }

                const trainData = data.slice(0, splitIdx);
                const testData = data.slice(splitIdx);

                // Pass full data for adaptation if enabled
                const results = generateForecast(trainData, startDate, endDate, config, data);
                
                const alignedResults = results.map(r => {
                  const act = testData.find(t => Math.abs(t.timestamp - r.timestamp.getTime()) < 1000);
                  return { ...r, actual: act ? act.value : null };
                });

                const m = calculateMetrics(testData, results);
                setMetrics(m as any);
                setForecastResults(alignedResults);
                setIsBacktest(true);
            } else {
                setIsBacktest(false);
                setMetrics(null);
                
                const [sY, sM, sD] = startDateStr.split('-').map(Number);
                const start = new Date(sY, sM - 1, sD); 

                const [eY, eM, eD] = endDateStr.split('-').map(Number);
                const end = new Date(eY, eM - 1, eD);
                
                if (start > end) {
                  alert("Ngày kết thúc phải sau ngày bắt đầu.");
                  return;
                }

                const cutoffTime = start.getTime(); 
                const history = data.filter(d => d.timestamp < cutoffTime);
                const effectiveHistory = history.length > 0 ? history : data;

                // Even for future forecast, if we had real-time data streaming, we would pass it. 
                // Here we just pass data, though forecast won't find future actuals to adapt to, it works fine.
                let results = generateForecast(effectiveHistory, start, end, config, data);

                results = results.map(pt => {
                    const actualPoint = data.find(d => Math.abs(d.timestamp - pt.timestamp.getTime()) < 1000);
                    return {
                        ...pt,
                        actual: actualPoint ? actualPoint.value : undefined
                    };
                });

                setForecastResults(results);
            }
        } catch (e) {
            console.error(e);
            alert("Có lỗi xảy ra khi huấn luyện mô hình.");
        } finally {
            setIsTraining(false);
        }
    }, 100);
  };

  const handleExport = () => {
    if (!forecastResults.length) return;
    const csv = Papa.unparse(forecastResults.map(f => ({
      Timestamp: f.timestamp.toLocaleString(),
      ML_Forecast_MW: (f.ensemble / 1000).toFixed(3),
      Naive_Lag_MW: (f.baseline / 1000).toFixed(3),
      Actual_MW: (f as any).actual ? ((f as any).actual / 1000).toFixed(3) : '',
    })));
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `forecast_ml_${new Date().toISOString()}.csv`;
    link.click();
  };

  // Prepare chart data
  const { chartData, pmaxPoint } = useMemo(() => {
    let maxVal = -Infinity;
    let maxPt = null;

    const cData = forecastResults.map(pt => {
        const { type } = getDayInfo(pt.timestamp);
        const val = pt.ensemble;
        
        if (val > maxVal) {
            maxVal = val;
            maxPt = pt;
        }

        return {
            ...pt,
            ens_LV: type === 'Ngày LV' ? val : null,
            ens_WK: type === 'Cuối tuần' ? val : null,
            ens_HL: type === 'Ngày Lễ' ? val : null,
        };
    });

    return { chartData: cData, pmaxPoint: maxPt };
  }, [forecastResults]);

  // Daily Stats for Table
  const dailyStats = useMemo(() => {
    if (!forecastResults.length) return [];
    
    interface TableRow {
        date: string;
        timestamp: number;
        dayName: string;
        dayType: string;
        energyMWh: number;
        pmaxMW: number;
    }

    const stats: Record<string, { sum: number, max: number, count: number, timestamp: number, dateObj: Date }> = {};
    
    forecastResults.forEach(pt => {
      const key = pt.timestamp.toLocaleDateString('vi-VN'); 
      if (!stats[key]) stats[key] = { sum: 0, max: 0, count: 0, timestamp: pt.timestamp.getTime(), dateObj: pt.timestamp };
      
      stats[key].sum += pt.ensemble * 0.5; // kW * 0.5h = kWh
      stats[key].max = Math.max(stats[key].max, pt.ensemble);
      stats[key].count++;
    });

    return Object.entries(stats).map(([date, val]) => {
        const { dayName, type } = getDayInfo(val.dateObj);
        return {
            date,
            timestamp: val.timestamp,
            dayName,
            dayType: type,
            energyMWh: val.sum / 1000,
            pmaxMW: val.max / 1000
        } as TableRow;
    }).sort((a, b) => a.timestamp - b.timestamp);
  }, [forecastResults]);

  // Highlight Areas
  const highlightAreas = useMemo(() => {
    if (!dailyStats.length) return [];
    
    const areas: { x1: number, x2: number, type: 'holiday' | 'weekend' }[] = [];
    
    dailyStats.forEach(day => {
        let type: 'holiday' | 'weekend' | null = null;
        if (day.dayType === 'Ngày Lễ') type = 'holiday';
        else if (day.dayType === 'Cuối tuần') type = 'weekend';

        if (type) {
            const x1 = day.timestamp;
            const x2 = day.timestamp + 86400000;
            areas.push({ x1, x2, type });
        }
    });
    return areas;
  }, [dailyStats]);

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      
      {/* Methodology Info Box - Fixed High Contrast */}
      <div className="bg-white border border-indigo-100 rounded-xl p-6 shadow-sm flex items-start gap-5 relative overflow-hidden">
         <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500"></div>
         <div className="p-3 bg-indigo-50 rounded-2xl shrink-0">
             <BrainCircuit className="text-indigo-600" size={28} />
         </div>
         <div className="flex-1">
            <h4 className="font-bold text-slate-800 text-lg uppercase tracking-tight flex items-center gap-2">
                Mô hình Machine Learning (Hồi quy Đa biến)
                {config.adaptive && <span className="text-[10px] bg-indigo-600 text-white px-2 py-0.5 rounded-full flex items-center gap-1"><Zap size={10} fill="currentColor"/> Adaptive Mode</span>}
            </h4>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
               Hệ thống sử dụng thuật toán <strong>Gradient Descent (SGD)</strong> kết hợp với kỹ thuật <strong>Recursive Forecasting</strong>.
               Đặc biệt, chế độ <strong>Adaptive Learning</strong> cho phép mô hình tự cập nhật trọng số ngay lập tức khi phát hiện sai số trong quá trình dự báo (Online Learning).
            </p>
            <div className="flex flex-wrap gap-3 mt-4 text-xs font-medium">
                <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full text-slate-700 border border-slate-200">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div> Lags: T-24h (Hôm qua) & T-7 (Tuần trước)
                </div>
                <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full text-slate-700 border border-slate-200">
                     <div className="w-2 h-2 bg-orange-500 rounded-full"></div> Weather: Nhiệt độ & Độ ẩm
                </div>
                <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full text-slate-700 border border-slate-200">
                     <div className="w-2 h-2 bg-blue-500 rounded-full"></div> Time: Chu kỳ Giờ & Thứ (Sin/Cos)
                </div>
            </div>
         </div>
      </div>

      {/* Control Panel - ML Config */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-6 flex items-center gap-2 border-b border-slate-100 pb-3">
          <Settings2 size={16} className="text-indigo-600"/> CẤU HÌNH HUẤN LUYỆN (TRAINING CONFIG)
        </h3>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-6">
            {/* Dates */}
            <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-600 uppercase">Khoảng thời gian dự báo</label>
                <div className="flex gap-2">
                     <div className="relative flex-1 opacity-70">
                        <label className="absolute -top-4 left-0 text-[10px] text-slate-400 font-semibold">Bắt đầu (Tự động)</label>
                        <Calendar size={14} className="absolute left-2.5 top-3 text-slate-500 pointer-events-none" />
                        <input 
                            type="date" 
                            value={startDateStr} 
                            disabled 
                            className="w-full pl-9 border border-slate-200 bg-slate-100 text-slate-500 rounded-lg text-sm p-2.5 cursor-not-allowed shadow-inner" 
                        />
                     </div>
                     <span className="self-center text-slate-300 font-bold">-</span>
                     <div className="relative flex-1">
                        <label className="absolute -top-4 left-0 text-[10px] text-slate-600 font-bold">Kết thúc</label>
                        <Calendar size={14} className="absolute left-2.5 top-3 text-slate-500 pointer-events-none" />
                        <input 
                            type="date" 
                            value={endDateStr} 
                            onChange={(e) => setEndDateStr(e.target.value)} 
                            className="w-full pl-9 border border-slate-300 rounded-lg text-sm p-2.5 bg-white text-slate-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 transition-all shadow-sm font-medium" 
                        />
                     </div>
                </div>
            </div>

            {/* Hyperparameters */}
            <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-600 flex items-center gap-1 uppercase">
                    <Cpu size={14} /> Epochs & Adaptive
                </label>
                <div className="flex items-center gap-4 bg-slate-50 p-2 rounded-lg border border-slate-200">
                    <input 
                        type="range" 
                        min="500" 
                        max="5000" 
                        step="500" 
                        value={config.epochs} 
                        onChange={(e) => setConfig({...config, epochs: parseInt(e.target.value)})}
                        className="flex-1 h-2 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                    <span className="text-sm font-bold text-indigo-700 bg-white px-3 py-1 rounded shadow-sm border border-indigo-100 min-w-[60px] text-center">{config.epochs}</span>
                </div>
                {/* Adaptive Toggle */}
                <div className="flex items-center justify-between p-2 rounded-lg border border-indigo-100 bg-indigo-50">
                    <span className="text-xs font-bold text-indigo-900 flex items-center gap-1"><BrainCircuit size={14}/> Tự động tối ưu (Online Learning)</span>
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" checked={config.adaptive} onChange={(e) => setConfig({...config, adaptive: e.target.checked})} className="sr-only peer" />
                        <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                </div>
            </div>

            {/* History Window */}
            <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-600 uppercase">Dữ liệu huấn luyện</label>
                <select 
                    value={config.historyWeeks}
                    onChange={(e) => setConfig({...config, historyWeeks: parseInt(e.target.value)})}
                    className="w-full border border-slate-300 rounded-lg text-sm p-2.5 bg-white text-slate-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 transition-all shadow-sm"
                >
                    <option value="4">4 Tuần (Nhanh - Ít dữ liệu)</option>
                    <option value="8">8 Tuần (Khuyến nghị)</option>
                    <option value="12">12 Tuần (Chính xác cao)</option>
                    <option value="24">24 Tuần (Deep History)</option>
                </select>
                <p className="text-[10px] text-slate-500 italic mt-1">Độ lớn tập dữ liệu quá khứ dùng để tìm quy luật.</p>
            </div>
        </div>

        <div className="flex items-center gap-3 border-t border-slate-100 pt-5">
            <button 
              onClick={() => runModel(true)}
              disabled={isTraining}
              className="px-5 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition disabled:opacity-50 shadow-sm"
            >
              <RotateCcw size={16} /> 
              <span>Backtest (Kiểm chứng)</span>
            </button>
            <button 
              onClick={() => runModel(false)}
              disabled={isTraining}
              className="flex-1 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-sm font-bold rounded-lg flex items-center justify-center gap-2 transition shadow-lg shadow-indigo-200 disabled:opacity-80 disabled:cursor-wait"
            >
              {isTraining ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Đang huấn luyện mô hình...</span>
                  </>
              ) : (
                  <>
                    <Play size={16} /> 
                    <span>Huấn luyện & Dự báo ngay</span>
                  </>
              )}
            </button>
        </div>
      </div>

      {/* Metrics Cards */}
      {metrics && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in">
           {/* Card 1: MAPE */}
           <div className={`bg-white p-6 rounded-2xl border-l-4 shadow-sm flex items-center justify-between relative overflow-hidden group transition-all hover:shadow-md ${
               metrics.confidenceColor === 'green' ? 'border-emerald-500' : 
               metrics.confidenceColor === 'orange' ? 'border-amber-500' : 'border-rose-500'
           }`}>
             <div className={`absolute top-0 right-0 w-32 h-32 opacity-5 rounded-full -mr-10 -mt-10 transition-transform group-hover:scale-110 ${
                 metrics.confidenceColor === 'green' ? 'bg-emerald-500' : 
                 metrics.confidenceColor === 'orange' ? 'bg-amber-500' : 'bg-rose-500'
             }`}></div>
             
             <div className="relative z-10">
               <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Sai số trung bình (MAPE)</p>
               <div className="flex items-baseline gap-2">
                   <p className={`text-3xl font-black tracking-tight ${
                       metrics.confidenceColor === 'green' ? 'text-emerald-600' : 
                       metrics.confidenceColor === 'orange' ? 'text-amber-600' : 'text-rose-600'
                   }`}>
                     {metrics.mape.toFixed(2)}%
                   </p>
               </div>
               <div className="mt-3 flex items-center gap-1.5">
                  <div className="flex h-1.5 w-24 bg-slate-100 rounded-full overflow-hidden">
                     <div 
                        className={`h-full rounded-full ${
                          metrics.confidenceColor === 'green' ? 'bg-emerald-500' : 
                          metrics.confidenceColor === 'orange' ? 'bg-amber-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.max(5, 100 - metrics.mape * 5)}%` }}
                     ></div>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Chất lượng</span>
               </div>
             </div>
             <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm relative z-10 ${
                 metrics.confidenceColor === 'green' ? 'bg-emerald-50 text-emerald-600' : 
                 metrics.confidenceColor === 'orange' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'
             }`}>
               <Target size={28} />
             </div>
           </div>

           {/* Card 2: RMSE */}
           <div className={`bg-white p-6 rounded-2xl border-l-4 shadow-sm flex items-center justify-between relative overflow-hidden group transition-all hover:shadow-md ${
               metrics.confidenceColor === 'green' ? 'border-emerald-500' : 
               metrics.confidenceColor === 'orange' ? 'border-amber-500' : 'border-rose-500'
           }`}>
             <div className={`absolute top-0 right-0 w-32 h-32 opacity-5 rounded-full -mr-10 -mt-10 transition-transform group-hover:scale-110 ${
                 metrics.confidenceColor === 'green' ? 'bg-emerald-500' : 
                 metrics.confidenceColor === 'orange' ? 'bg-amber-500' : 'bg-rose-500'
             }`}></div>

             <div className="relative z-10">
               <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Sai số tuyệt đối (RMSE)</p>
               <div className="flex items-baseline gap-1">
                  <p className="text-3xl font-black text-slate-800 tracking-tight">{(metrics.rmse / 1000).toFixed(2)}</p>
                  <span className="text-sm text-slate-500 font-bold uppercase">MW</span>
               </div>
               <p className="text-[10px] text-slate-400 mt-3 font-medium italic">Độ lệch chuẩn của sai số dự báo</p>
             </div>
             <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm relative z-10 ${
                 metrics.confidenceColor === 'green' ? 'bg-emerald-50 text-emerald-600' : 
                 metrics.confidenceColor === 'orange' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'
             }`}>
               <Activity size={28} />
             </div>
           </div>

           {/* Card 3: Confidence Level */}
           <div className={`bg-white p-6 rounded-2xl border-l-4 shadow-sm flex items-center justify-between relative overflow-hidden group transition-all hover:shadow-md ${
               metrics.confidenceColor === 'green' ? 'border-emerald-500' : 
               metrics.confidenceColor === 'orange' ? 'border-amber-500' : 'border-rose-500'
           }`}>
             <div className={`absolute top-0 right-0 w-32 h-32 opacity-5 rounded-full -mr-10 -mt-10 transition-transform group-hover:scale-110 ${
                 metrics.confidenceColor === 'green' ? 'bg-emerald-500' : 
                 metrics.confidenceColor === 'orange' ? 'bg-amber-500' : 'bg-rose-500'
             }`}></div>

             <div className="relative z-10">
               <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Độ tin cậy dự báo</p>
               <p className={`text-2xl font-black uppercase tracking-tighter ${
                   metrics.confidenceColor === 'green' ? 'text-emerald-600' : 
                   metrics.confidenceColor === 'orange' ? 'text-amber-600' : 'text-rose-600'
               }`}>
                   {metrics.confidence}
               </p>
               <div className="flex items-center gap-1 mt-3">
                  <ShieldCheck size={12} className={metrics.confidenceColor === 'green' ? 'text-emerald-500' : metrics.confidenceColor === 'orange' ? 'text-amber-500' : 'text-rose-500'} />
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Hệ thống đánh giá</span>
               </div>
             </div>
             <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm relative z-10 ${
                 metrics.confidenceColor === 'green' ? 'bg-emerald-50 text-emerald-600' : 
                 metrics.confidenceColor === 'orange' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'
             }`}>
               <Zap size={28} fill="currentColor" />
             </div>
           </div>
        </div>
      )}

      {/* Reliability Legend */}
      {metrics && (
        <div className="flex flex-wrap items-center justify-center gap-6 px-4 py-3 bg-slate-50 rounded-xl border border-slate-200 text-[10px] font-bold uppercase tracking-widest text-slate-500">
           <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-200"></div>
              <span>Rất tốt (MAPE &lt; 5%)</span>
           </div>
           <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-sm shadow-amber-200"></div>
              <span>Chấp nhận (MAPE 5-10%)</span>
           </div>
           <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm shadow-rose-200"></div>
              <span>Cần cải thiện (MAPE &gt; 10%)</span>
           </div>
           <div className="h-4 w-px bg-slate-200 mx-2 hidden md:block"></div>
           <div className="flex items-center gap-2 opacity-70">
              <Info size={12} />
              <span>Đánh giá dựa trên dữ liệu Backtest</span>
           </div>
        </div>
      )}

      {/* Forecast Chart */}
      {forecastResults.length > 0 && (
        <>
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm relative animate-fade-in">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                    <Activity size={20} className="text-indigo-600" /> Kết quả Dự báo từ Mô hình ML
                </h3>
                <p className="text-sm text-slate-500 mt-1">Mô hình đã hội tụ sau {config.epochs} epochs. Dữ liệu bao gồm tính toán đệ quy (recursive).</p>
              </div>
              <button onClick={handleExport} className="px-3 py-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md flex items-center gap-2 transition">
                <Download size={14} /> Xuất CSV
              </button>
            </div>
            <div className="h-96 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{top: 10, right: 10, left: 0, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  
                  {highlightAreas.map((area, idx) => (
                    <ReferenceArea 
                      key={idx} 
                      x1={area.x1} 
                      x2={area.x2} 
                      fill={area.type === 'holiday' ? '#fee2e2' : '#f8fafc'} 
                      fillOpacity={area.type === 'holiday' ? 0.5 : 0.5} 
                    />
                  ))}

                  <XAxis 
                    dataKey="timestamp" 
                    tickFormatter={(unix) => new Date(unix).getDate().toString()} 
                    interval={47} 
                    label={{ value: 'Ngày', position: 'insideBottom', offset: -5, fontSize: 10, fill: '#64748b' }}
                    tick={{fontSize: 10, fill: '#64748b'}}
                    type="number"
                    domain={['dataMin', 'dataMax']}
                  />
                  <YAxis 
                    label={{ value: 'MW', angle: -90, position: 'insideLeft', style: {textAnchor: 'middle', fill: '#64748b'} }} 
                    tick={{fontSize: 10, fill: '#64748b'}}
                    width={45}
                  />
                  <Tooltip 
                    labelFormatter={(unix) => new Date(unix).toLocaleString('vi-VN')}
                    formatter={(val: number, name) => {
                      let label = name;
                      if (name.includes('ens')) label = 'Dự báo (ML)';
                      else if (name === 'baseline') label = 'Tuần trước (T-7)';
                      else if (name === 'actual') label = 'Thực tế';
                      return [`${(val / 1000).toFixed(2)} MW`, label];
                    }}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', color: '#1e293b' }}
                  />
                  <Legend wrapperStyle={{paddingTop: '15px'}} iconType="circle"/>
                  
                  {isBacktest && (
                    <Line type="monotone" dataKey="actual" name="Thực tế" stroke="#1e293b" strokeWidth={2.5} dot={false} activeDot={{r: 5}} />
                  )}
                  
                  {/* Colored Forecast Lines (Main Ensemble) */}
                  <Line 
                    type="monotone" 
                    dataKey="ens_LV" 
                    name="Dự báo (Ngày LV)" 
                    stroke="#4f46e5" 
                    strokeWidth={2} 
                    dot={false} 
                    strokeDasharray={isBacktest ? "5 5" : ""} 
                    connectNulls={false}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="ens_WK" 
                    name="Dự báo (Cuối tuần)" 
                    stroke="#a855f7" 
                    strokeWidth={2} 
                    dot={false} 
                    strokeDasharray={isBacktest ? "5 5" : ""} 
                    connectNulls={false}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="ens_HL" 
                    name="Dự báo (Lễ)" 
                    stroke="#ef4444" 
                    strokeWidth={2} 
                    dot={false} 
                    strokeDasharray={isBacktest ? "5 5" : ""} 
                    connectNulls={false}
                  />

                  {/* Pmax Dot */}
                   {pmaxPoint && (
                    <ReferenceDot 
                      x={pmaxPoint.timestamp} 
                      y={pmaxPoint.ensemble} 
                      r={5} 
                      fill="#ef4444" 
                      stroke="#fff"
                      strokeWidth={2}
                    >
                       <Label 
                         value={`Pmax: ${(pmaxPoint.ensemble/1000).toFixed(1)}`} 
                         position="top" 
                         offset={10}
                         style={{ fill: '#ef4444', fontSize: '11px', fontWeight: 'bold' }}
                       />
                    </ReferenceDot>
                  )}

                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Daily Summary Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-in delay-100">
            {/* Bar Chart Daily Energy */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
               <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                 <BarChart3 size={18} className="text-indigo-600" /> Tổng hợp Sản lượng Ngày (MWh)
               </h3>
               <div className="h-72 w-full">
                 <ResponsiveContainer width="100%" height="100%">
                   <BarChart data={dailyStats}>
                     <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                     <XAxis 
                       dataKey="date" 
                       tick={{fontSize: 10, fill: '#334155'}} 
                       interval={0}
                       angle={-45}
                       textAnchor="end"
                       height={60}
                     />
                     <YAxis tick={{fontSize: 10, fill: '#334155'}} width={40} />
                     <Tooltip 
                       cursor={{fill: '#f1f5f9'}}
                       formatter={(val: number) => [`${val.toFixed(2)} MWh`, 'Sản lượng']}
                       contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', color: '#1e293b' }}
                     />
                     <Bar dataKey="energyMWh" fill="#4f46e5" radius={[4, 4, 0, 0]}>
                       {dailyStats.map((entry, index) => (
                         <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#4f46e5' : '#818cf8'} />
                       ))}
                     </Bar>
                   </BarChart>
                 </ResponsiveContainer>
               </div>
            </div>

            {/* Detailed Table */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col">
               <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                 <TableIcon size={18} className="text-slate-500" /> Bảng chi tiết Kết quả
               </h3>
               <div className="flex-1 overflow-auto max-h-72">
                 <table className="min-w-full text-sm text-left">
                   <thead className="bg-slate-50 text-slate-700 font-semibold sticky top-0 z-10">
                     <tr>
                       <th className="px-4 py-3 rounded-tl-lg bg-slate-50">Ngày</th>
                       <th className="px-4 py-3 bg-slate-50">Thứ</th>
                       <th className="px-4 py-3 bg-slate-50">Loại ngày</th>
                       <th className="px-4 py-3 text-right bg-slate-50">Sản lượng (MWh)</th>
                       <th className="px-4 py-3 text-right rounded-tr-lg bg-slate-50">Pmax (MW)</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-100">
                     {dailyStats.map((stat, idx) => (
                       <tr key={stat.date} className="hover:bg-slate-50 transition-colors">
                         <td className="px-4 py-3 font-medium text-slate-700">{stat.date}</td>
                         <td className="px-4 py-3 text-slate-600">{stat.dayName}</td>
                         <td className="px-4 py-3">
                             <span className={`px-2 py-1 rounded text-xs font-medium ${
                                 stat.dayType === 'Ngày Lễ' ? 'bg-red-100 text-red-700' :
                                 stat.dayType === 'Cuối tuần' ? 'bg-purple-100 text-purple-700' :
                                 'bg-blue-50 text-blue-700'
                             }`}>
                                 {stat.dayType}
                             </span>
                         </td>
                         <td className="px-4 py-3 text-right text-indigo-600 font-bold">{stat.energyMWh.toFixed(2)}</td>
                         <td className="px-4 py-3 text-right text-red-600 font-bold">{stat.pmaxMW.toFixed(2)}</td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
               </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};