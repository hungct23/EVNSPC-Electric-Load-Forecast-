# Hệ thống Dự báo Phụ tải Thông minh (Load Forecast System)

Ứng dụng web chuyên dụng để phân tích, trực quan hóa và dự báo nhu cầu tiêu thụ điện năng (phụ tải) dựa trên dữ liệu lịch sử và các yếu tố ngoại cảnh.

## 🚀 Tính năng chính

- **Tổng quan (Overview)**: Theo dõi các chỉ số KPI quan trọng (Pmax, Pmin, Sản lượng), phân tích ảnh hưởng của nhiệt độ thông qua biểu đồ phân tán và hệ số tương quan.
- **Phân tích Đặc trưng (Pattern Analysis)**: Trực quan hóa biểu đồ phụ tải theo ngày, tuần và tháng. Phân loại đặc tính phụ tải theo ngày làm việc và ngày nghỉ.
- **Dự báo Phụ tải (Forecast)**: Sử dụng mô hình Machine Learning (Gradient Descent) để dự báo nhu cầu tương lai. Tích hợp Backtest để đánh giá độ tin cậy (MAPE, RMSE).
- **Quản lý Dữ liệu**: Hỗ trợ nhập dữ liệu từ file CSV (định dạng EVN/MDMS). Cung cấp file mẫu để người dùng dễ dàng tiếp cận.

## 🛠 Công nghệ sử dụng

- **Frontend**: React 18+, TypeScript, Vite.
- **Styling**: Tailwind CSS.
- **Biểu đồ**: Recharts.
- **Icons**: Lucide React.
- **Xử lý dữ liệu**: PapaParse.

## 📦 Cài đặt và Chạy thử

1. **Clone repository**:
   ```bash
   git clone <your-repo-url>
   cd load-forecast-system
   ```

2. **Cài đặt dependencies**:
   ```bash
   npm install
   ```

3. **Chạy ở chế độ phát triển (Development)**:
   ```bash
   npm run dev
   ```

4. **Build cho sản xuất (Production)**:
   ```bash
   npm run build
   ```

## 📊 Định dạng dữ liệu đầu vào

Hệ thống yêu cầu file CSV có cấu trúc:
- Cột đầu tiên: **Ngày** (Định dạng DD/MM/YYYY).
- Các cột tiếp theo: **G1 đến G48** (Giá trị công suất cho mỗi chu kỳ 30 phút).
- Dấu phân cách: Dấu chấm phẩy (`;`).

## 👤 Tác giả

- **Châu Thêm Hưng**

## 📄 Bản quyền

© 2024 Châu Thêm Hưng. Mọi quyền được bảo lưu.
