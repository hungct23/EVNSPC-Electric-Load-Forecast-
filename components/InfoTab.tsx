import React from 'react';
import { Info, Download, FileText, Zap, BrainCircuit, Activity, Github, ShieldCheck } from 'lucide-react';

export const InfoTab: React.FC = () => {
  return (
    <div className="space-y-8 animate-fade-in pb-10">
      {/* Header Section */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-3xl p-8 md:p-12 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-orange-500 opacity-10 rounded-full -mr-20 -mt-20 blur-3xl"></div>
        <div className="relative z-10 max-w-3xl">
          <h2 className="text-3xl md:text-4xl font-black tracking-tight mb-4">Hệ thống Dự báo Phụ tải Thông minh</h2>
          <p className="text-slate-300 text-lg leading-relaxed mb-8">
            Giải pháp chuyên nghiệp cho việc phân tích, đánh giá và dự báo nhu cầu tiêu thụ điện năng dựa trên dữ liệu lịch sử và các yếu tố ngoại cảnh như thời tiết và lịch nghỉ lễ.
          </p>
          <div className="flex flex-wrap gap-4">
            <a 
              href="/sample_load_data.csv" 
              download 
              className="px-6 py-3 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl transition-all flex items-center gap-2 shadow-lg shadow-orange-900/20"
            >
              <Download size={20} />
              Tải File mẫu (CSV)
            </a>
          </div>
        </div>
      </div>

      {/* Features Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all group">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
            <Activity size={24} />
          </div>
          <h3 className="font-bold text-slate-800 text-lg mb-2">Phân tích Đa chiều</h3>
          <p className="text-slate-600 text-sm leading-relaxed">
            Tự động phân loại dữ liệu theo ngày làm việc, cuối tuần và ngày lễ. Tính toán các chỉ số Pmax, Pmin và tổng sản lượng GWh.
          </p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all group">
          <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
            <BrainCircuit size={24} />
          </div>
          <h3 className="font-bold text-slate-800 text-lg mb-2">Machine Learning</h3>
          <p className="text-slate-600 text-sm leading-relaxed">
            Sử dụng thuật toán Gradient Descent với cơ chế Adaptive Learning (Online Learning) để dự báo chính xác nhu cầu phụ tải tương lai.
          </p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all group">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
            <ShieldCheck size={24} />
          </div>
          <h3 className="font-bold text-slate-800 text-lg mb-2">Đánh giá Độ tin cậy</h3>
          <p className="text-slate-600 text-sm leading-relaxed">
            Hệ thống tự động tính toán sai số MAPE và RMSE thông qua tính năng Backtest để đảm bảo kết quả dự báo luôn ở mức tối ưu.
          </p>
        </div>
      </div>

      {/* Data Format Guide */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 bg-slate-50 flex items-center gap-3">
          <FileText className="text-slate-500" size={20} />
          <h3 className="font-bold text-slate-800">Hướng dẫn Định dạng Dữ liệu (CSV)</h3>
        </div>
        <div className="p-6">
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            Hệ thống yêu cầu file CSV có định dạng cột tương thích với dữ liệu xuất từ MDMS/CMIS của EVN. Các cột tối thiểu bao gồm:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">1</div>
                <div>
                  <p className="font-bold text-slate-800 text-sm">Cột Ngày (Date)</p>
                  <p className="text-xs text-slate-500 mt-1">Định dạng: DD/MM/YYYY (Ví dụ: 01/01/2024)</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">2</div>
                <div>
                  <p className="font-bold text-slate-800 text-sm">Cột Chu kỳ (G1 - G48)</p>
                  <p className="text-xs text-slate-500 mt-1">Giá trị công suất (kW) cho mỗi 30 phút trong ngày.</p>
                </div>
              </div>
            </div>
            <div className="bg-slate-900 rounded-xl p-4 font-mono text-[10px] text-emerald-400 overflow-x-auto">
              <p className="text-slate-500 mb-2"># Ví dụ cấu trúc file:</p>
              <p>Ngày;G1;G2;G3;...;G48</p>
              <p>01/01/2024;1200;1150;1100;...;1300</p>
              <p>02/01/2024;1250;1200;1150;...;1350</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
