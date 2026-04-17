import React from 'react';
import { LayoutDashboard, Activity, Zap, Menu, Upload, MapPin, Settings, RefreshCw, Info, AlertTriangle } from 'lucide-react';
import { TabView } from '../types';

interface LayoutProps {
  currentTab: TabView;
  onTabChange: (tab: TabView) => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  children: React.ReactNode;
  dataLoaded: boolean;
  locationName: string;
  onLocationChange: (loc: string) => void;
  customCoords: { lat: number, lon: number };
  onCustomCoordsChange: (coords: { lat: number, lon: number }) => void;
  onRefreshData: () => void;
  isProcessing: boolean;
}

export const Layout: React.FC<LayoutProps> = ({ 
  currentTab, 
  onTabChange, 
  onFileUpload, 
  children,
  dataLoaded,
  locationName,
  onLocationChange,
  customCoords,
  onCustomCoordsChange,
  onRefreshData,
  isProcessing
}) => {
  return (
    <div className="flex h-screen bg-slate-50/50 overflow-hidden font-sans selection:bg-indigo-100 selection:text-indigo-700">
      {/* Sidebar */}
      <aside className="w-72 bg-slate-900 text-slate-300 hidden md:flex flex-col z-30 shadow-2xl">
        {/* Logo Section */}
        <div className="p-8 pb-4">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-indigo-900/50 rotate-3 hover:rotate-0 transition-transform duration-300">
              <Zap size={28} fill="currentColor" />
            </div>
            <div>
              <h1 className="font-black text-white leading-tight text-xl tracking-tight">LoadExpert</h1>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em]">Forecasting Suite</p>
            </div>
          </div>

          {/* Location Picker */}
          <div className="space-y-4">
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-4">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 block flex items-center gap-2">
                <MapPin size={12} className="text-indigo-400" /> Vùng điều độ
              </label>
              <select 
                value={locationName}
                onChange={(e) => onLocationChange(e.target.value)}
                className="w-full bg-transparent text-sm font-bold text-white outline-none cursor-pointer appearance-none"
              >
                <option className="bg-slate-900" value="HCM">TP. Hồ Chí Minh</option>
                <option className="bg-slate-900" value="CT">TP. Cần Thơ</option>
                <option className="bg-slate-900" value="DN">Đồng Nai</option>
                <option className="bg-slate-900" value="BD">Bình Dương</option>
                <option className="bg-slate-900" value="BRVT">Bà Rịa - Vũng Tàu</option>
                <option className="bg-slate-900" value="CUSTOM">Khác (Tùy chỉnh)</option>
              </select>
              
              {locationName === 'CUSTOM' && (
                <div className="mt-4 pt-4 border-t border-slate-700/50 grid grid-cols-1 gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500 font-bold">Vĩ độ:</span>
                    <input 
                      type="number" 
                      className="w-20 bg-slate-800 text-white text-[10px] p-1 rounded outline-none text-right"
                      value={customCoords.lat}
                      onChange={e => onCustomCoordsChange({...customCoords, lat: parseFloat(e.target.value) || 0})}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500 font-bold">Kinh độ:</span>
                    <input 
                      type="number" 
                      className="w-20 bg-slate-800 text-white text-[10px] p-1 rounded outline-none text-right"
                      value={customCoords.lon}
                      onChange={e => onCustomCoordsChange({...customCoords, lon: parseFloat(e.target.value) || 0})}
                    />
                  </div>
                </div>
              )}

              <button
                onClick={onRefreshData}
                disabled={!dataLoaded || isProcessing}
                className="w-full mt-4 flex items-center justify-center gap-2 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black uppercase tracking-tight rounded-xl transition-all disabled:opacity-30 shadow-lg shadow-indigo-900/50 group"
              >
                <RefreshCw size={14} className={isProcessing ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'} />
                Đồng bộ thời tiết
              </button>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 mt-8 space-y-2 overflow-y-auto custom-scrollbar">
          <p className="px-4 text-[10px] font-black text-slate-600 uppercase tracking-[0.2em] mb-4">Phân tích chuyên sâu</p>
          
          <button
            onClick={() => onTabChange(TabView.OVERVIEW)}
            className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl text-sm font-bold transition-all duration-300 group ${
              currentTab === TabView.OVERVIEW 
                ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-900/50 translate-x-1' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard size={20} className={currentTab === TabView.OVERVIEW ? 'text-white' : 'text-slate-500 group-hover:text-indigo-400'} />
            Tổng quan Dashboard
          </button>

          <button
            onClick={() => onTabChange(TabView.PATTERN)}
            className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl text-sm font-bold transition-all duration-300 group ${
              currentTab === TabView.PATTERN 
                ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-900/50 translate-x-1' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Activity size={20} className={currentTab === TabView.PATTERN ? 'text-white' : 'text-slate-500 group-hover:text-indigo-400'} />
            Phân tích Hình dạng
          </button>

          <button
            onClick={() => onTabChange(TabView.FORECAST)}
            className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl text-sm font-bold transition-all duration-300 group ${
              currentTab === TabView.FORECAST 
                ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-900/50 translate-x-1' 
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <div className="relative">
              <Zap size={20} className={currentTab === TabView.FORECAST ? 'text-white' : 'text-slate-500 group-hover:text-indigo-400'} />
              {dataLoaded && <div className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-500 rounded-full border-2 border-slate-900 animate-pulse"></div>}
            </div>
            Dự báo ML Ensemble
          </button>

          <div className="pt-8 opacity-50">
            <p className="px-4 text-[10px] font-black text-slate-600 uppercase tracking-[0.2em] mb-4">Hỗ trợ & Thông tin</p>
            <button
              onClick={() => onTabChange(TabView.INFO)}
              className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl text-sm font-bold transition-all duration-300 group ${
                currentTab === TabView.INFO 
                  ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-900/50 translate-x-1' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Info size={20} className={currentTab === TabView.INFO ? 'text-white' : 'text-slate-500 group-hover:text-indigo-400'} />
              Tài liệu hướng dẫn
            </button>
          </div>
        </nav>

        {/* Footer */}
        <div className="p-8 border-t border-slate-800 bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-slate-700 to-slate-600 border border-slate-600 flex items-center justify-center text-[10px] font-black text-white">
              CTH
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold text-white truncate">Châu Thêm Hưng</p>
              <p className="text-[9px] text-slate-500 uppercase tracking-wider font-bold">Admin EVNSPC</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC]">
        <header className="h-20 bg-white/50 backdrop-blur-md border-b border-slate-200/60 flex items-center justify-between px-10 z-20 sticky top-0">
          <div className="flex items-center gap-4">
            <button className="md:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-600">
              <Menu size={24} />
            </button>
            <div className="hidden md:block">
              <div className="flex items-center gap-2 text-slate-400 mb-1">
                <span className="text-[10px] font-black uppercase tracking-widest leading-none">Phòng điều độ</span>
                <span className="text-slate-200">/</span>
                <span className="text-[10px] font-black uppercase tracking-widest leading-none text-indigo-500">Live Analytics</span>
              </div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                {currentTab === TabView.OVERVIEW && 'Dashboard Giám sát Phụ tải'}
                {currentTab === TabView.PATTERN && 'Phân tích Đặc tính Hàng ngày'}
                {currentTab === TabView.FORECAST && 'Mô hình Dự báo Chuyên sâu'}
                {currentTab === TabView.INFO && 'Trung tâm Hướng dẫn & File mẫu'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {!dataLoaded && (
              <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 text-[11px] font-bold rounded-xl border border-amber-100 animate-pulse">
                <AlertTriangle size={14} /> Hệ thống trống (Chờ nhập CSV)
              </div>
            )}
            
            <label className="cursor-pointer group flex items-center gap-3 px-6 py-2.5 bg-slate-900 hover:bg-indigo-600 text-white text-xs font-black uppercase tracking-widest rounded-2xl transition-all duration-300 shadow-xl shadow-slate-200 hover:shadow-indigo-200 hover:-translate-y-0.5 active:translate-y-0">
              <Upload size={16} className="group-hover:scale-110 transition-transform" />
              <span>Import Dataset</span>
              <input type="file" accept=".csv" className="hidden" onChange={onFileUpload} />
            </label>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-10 scroll-smooth custom-scrollbar">
          <div className="max-w-7xl mx-auto space-y-10">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};