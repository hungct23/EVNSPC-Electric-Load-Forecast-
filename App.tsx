import React, { useState, useCallback } from 'react';
import { Layout } from './components/Layout';
import { OverviewTab } from './components/OverviewTab';
import { PatternTab } from './components/PatternTab';
import { ForecastTab } from './components/ForecastTab';
import { InfoTab } from './components/InfoTab';
import { processCsvData } from './utils/dataProcessing';
import { LoadDataPoint, DailyStat, MonthlyStat, TabView } from './types';
import { AlertCircle, FileText } from 'lucide-react';

export default function App() {
  const [currentTab, setCurrentTab] = useState<TabView>(TabView.OVERVIEW);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // App State
  const [locationName, setLocationName] = useState('HCM');
  const [customCoords, setCustomCoords] = useState({ lat: 21.0285, lon: 105.8542 }); // Default Hanoi
  const [data, setData] = useState<LoadDataPoint[]>([]);
  const [dailyData, setDailyData] = useState<DailyStat[]>([]);
  const [monthlyData, setMonthlyData] = useState<Record<string, MonthlyStat>>({});
  const [isWeatherSimulated, setIsWeatherSimulated] = useState(false);
  const [currentFile, setCurrentFile] = useState<File | null>(null);

  const processFile = async (file: File, locName: string, coords: { lat: number, lon: number }) => {
    setIsLoading(true);
    setError(null);

    try {
      // Determine Coordinates based on selection
      let selectedCoords = { lat: 10.8231, lon: 106.6297 }; // Default HCM
      
      if (locName === 'CUSTOM') {
         selectedCoords = coords;
      } else {
         selectedCoords = locName === 'HCM' ? { lat: 10.8231, lon: 106.6297 } 
                   : locName === 'CT' ? { lat: 10.0452, lon: 105.7469 }
                   : locName === 'DN' ? { lat: 10.9412, lon: 106.8227 }
                   : locName === 'BD' ? { lat: 11.3325, lon: 106.6042 }
                   : locName === 'BRVT' ? { lat: 10.4939, lon: 107.1700 }
                   : { lat: 10.8231, lon: 106.6297 };
      }

      const result = await processCsvData(file, selectedCoords);
      setData(result.processed);
      setDailyData(result.daily);
      setMonthlyData(result.monthly);
      setIsWeatherSimulated(result.isWeatherSimulated);
    } catch (err: any) {
      setError("Lỗi xử lý file CSV. Vui lòng kiểm tra định dạng (Ngày;G1...G48).");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCurrentFile(file);
    // Use current state values
    await processFile(file, locationName, customCoords);
  }, [locationName, customCoords]);

  const handleRefreshData = useCallback(async () => {
    if (currentFile) {
      await processFile(currentFile, locationName, customCoords);
    }
  }, [currentFile, locationName, customCoords]);

  const renderContent = () => {
    if (currentTab === TabView.INFO) {
      return <InfoTab />;
    }

    if (isLoading) {
      return (
        <div className="flex flex-col items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-orange-600 mb-4"></div>
          <p className="text-slate-600 font-medium">Đang xử lý dữ liệu lớn...</p>
        </div>
      );
    }

    if (!data.length) {
      return (
        <div className="flex flex-col items-center justify-center h-[calc(100vh-8rem)] bg-white rounded-xl border-2 border-dashed border-slate-300 hover:border-orange-200 transition-colors group">
          <div className="w-20 h-20 bg-orange-50 text-orange-500 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
            <FileText size={40} />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Chưa có dữ liệu</h2>
          <p className="text-slate-500 max-w-md text-center mb-8">
            Hệ thống yêu cầu file CSV định dạng sản lượng điện (48 chu kỳ).
            <br />
            Hỗ trợ định dạng EVNSPC xuất từ CMIS/MDMS.
          </p>
          <div className="flex flex-col items-center gap-4">
            <label className="px-8 py-3 bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white font-bold rounded-lg cursor-pointer transition shadow-lg shadow-orange-200 flex items-center gap-2">
              <span className="text-lg">+</span> Tải lên File CSV
              <input type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
            </label>
            <button 
              onClick={() => setCurrentTab(TabView.INFO)}
              className="text-sm text-slate-500 hover:text-orange-600 font-medium transition-colors underline underline-offset-4"
            >
              Xem hướng dẫn & Tải file mẫu
            </button>
          </div>
          {error && (
             <div className="mt-6 p-4 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100 flex items-center gap-2 max-w-lg">
               <AlertCircle size={20} className="shrink-0" /> {error}
             </div>
          )}
        </div>
      );
    }

    switch (currentTab) {
      case TabView.OVERVIEW:
        return <OverviewTab data={data} dailyData={dailyData} monthlyData={monthlyData} isWeatherSimulated={isWeatherSimulated} />;
      case TabView.PATTERN:
        return <PatternTab data={data} />;
      case TabView.FORECAST:
        return <ForecastTab data={data} />;
      default:
        return null;
    }
  };

  return (
    <Layout 
      currentTab={currentTab} 
      onTabChange={setCurrentTab} 
      onFileUpload={handleFileUpload}
      dataLoaded={data.length > 0}
      locationName={locationName}
      onLocationChange={setLocationName}
      customCoords={customCoords}
      onCustomCoordsChange={setCustomCoords}
      onRefreshData={handleRefreshData}
      isProcessing={isLoading}
    >
      {renderContent()}
    </Layout>
  );
}