import React from 'react';
import { LayoutDashboard, Activity, Zap, Menu, Upload, MapPin, Settings, RefreshCw, Info } from 'lucide-react';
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
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 hidden md:flex flex-col shadow-sm z-20">
        <div className="p-6 border-b border-slate-100 flex items-center gap-3 bg-white">
          <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-red-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-orange-200">
            <Zap size={24} fill="currentColor" />
          </div>
          <div>
            <h1 className="font-bold text-slate-800 leading-tight text-lg">Load Forecast</h1>
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Châu Thêm Hưng</p>
          </div>
        </div>

        {/* Location Selector - Enhanced */}
        <div className="px-4 py-6">
          <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block flex items-center gap-1">
             <MapPin size={12} /> Khu vực dự báo
          </label>
          <div className="relative mb-3">
            <select 
              value={locationName}
              onChange={(e) => onLocationChange(e.target.value)}
              className="w-full text-sm font-medium text-slate-700 border-2 border-slate-200 rounded-lg p-2.5 bg-slate-50 focus:border-orange-500 focus:ring-0 outline-none transition-all cursor-pointer hover:border-slate-300 appearance-none"
            >
              <option value="HCM">TP. Hồ Chí Minh</option>
              <option value="CT">TP. Cần Thơ</option>
              <option value="DN">Đồng Nai</option>
              <option value="BD">Bình Dương</option>
              <option value="BRVT">Bà Rịa - Vũng Tàu</option>
              <option value="CUSTOM">Khác (Tùy chỉnh)</option>
            </select>
            <div className="absolute right-3 top-3 pointer-events-none text-slate-400">
              <Settings size={14} />
            </div>
          </div>

          {locationName === 'CUSTOM' && (
             <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs mb-3">
                <div className="mb-2">
                   <label className="block text-slate-500 mb-1">Vĩ độ (Lat)</label>
                   <input 
                     type="number" 
                     className="w-full p-1 border rounded"
                     value={customCoords.lat}
                     onChange={e => onCustomCoordsChange({...customCoords, lat: parseFloat(e.target.value) || 0})}
                   />
                </div>
                <div>
                   <label className="block text-slate-500 mb-1">Kinh độ (Lon)</label>
                   <input 
                     type="number" 
                     className="w-full p-1 border rounded"
                     value={customCoords.lon}
                     onChange={e => onCustomCoordsChange({...customCoords, lon: parseFloat(e.target.value) || 0})}
                   />
                </div>
             </div>
          )}

          <button
            onClick={onRefreshData}
            disabled={!dataLoaded || isProcessing}
            className="w-full mt-1 flex items-center justify-center gap-2 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed border border-slate-200"
          >
             <RefreshCw size={14} className={isProcessing ? 'animate-spin' : ''} />
             Cập nhật khu vực
          </button>
        </div>

        <nav className="px-4 space-y-1 flex-1">
          <button
            onClick={() => onTabChange(TabView.OVERVIEW)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
              currentTab === TabView.OVERVIEW 
                ? 'bg-orange-50 text-orange-700 shadow-sm border border-orange-100' 
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard size={18} />
            Tổng quan
          </button>
          <button
            onClick={() => onTabChange(TabView.PATTERN)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
              currentTab === TabView.PATTERN 
                ? 'bg-orange-50 text-orange-700 shadow-sm border border-orange-100' 
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Activity size={18} />
            Phân tích Đặc trưng
          </button>
          <button
            onClick={() => onTabChange(TabView.FORECAST)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
              currentTab === TabView.FORECAST 
                ? 'bg-orange-50 text-orange-700 shadow-sm border border-orange-100' 
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Zap size={18} />
            Dự báo Phụ tải
          </button>
          <button
            onClick={() => onTabChange(TabView.INFO)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
              currentTab === TabView.INFO 
                ? 'bg-orange-50 text-orange-700 shadow-sm border border-orange-100' 
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Info size={18} />
            Giới thiệu & HDSD
          </button>
        </nav>

        <div className="p-4 text-center">
            <p className="text-[10px] text-slate-400">© 2024 Châu Thêm Hưng</p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-50">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shadow-sm z-10 sticky top-0">
          <div className="md:hidden">
            <Menu className="text-slate-600" />
          </div>
          <div className="hidden md:block">
            <h2 className="text-sm font-semibold text-slate-700">
              {currentTab === TabView.OVERVIEW && 'Dashboard Tổng quan'}
              {currentTab === TabView.PATTERN && 'Phân tích & Pattern'}
              {currentTab === TabView.FORECAST && 'Chạy Mô hình Dự báo'}
              {currentTab === TabView.INFO && 'Giới thiệu Hệ thống'}
            </h2>
          </div>
          <div className="ml-auto flex items-center gap-4">
             {!dataLoaded && <span className="text-xs text-orange-600 font-medium bg-orange-50 px-3 py-1 rounded-full animate-pulse">Vui lòng tải dữ liệu CSV</span>}
            <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-all shadow-lg shadow-slate-200">
              <Upload size={16} />
              <span>Nhập dữ liệu (CSV)</span>
              <input type="file" accept=".csv" className="hidden" onChange={onFileUpload} />
            </label>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8 scroll-smooth">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};