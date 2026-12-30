# vuquangit calculator v3 (Máy tính + Lịch)

Một app PWA duy nhất. Mặc định mở vào Máy tính; bấm "Lịch" trên thanh tiêu đề để sang Lịch (mở thẳng "Tất cả sự kiện").
Nút ba gạch ở góc trái mở menu: Máy tính, Clipboard, Thông báo và mục "Sao lưu, khôi phục" gồm (Đồng bộ Google Drive, Xuất JSON, Nhập JSON).
Trong Lịch có thanh điều hướng luôn ở trên cùng: Tất cả sự kiện, tìm kiếm (hiện ô tìm sự kiện, mặc định ẩn).
Bấm giữ hoặc bấm đúp vào chữ "Tháng .." giữa hai nút < > để chọn ngày/tháng/năm chạy đến. Nút "+ Thêm sự kiện" chỉ có ở màn Tất cả sự kiện (mặc định lọc "Của tôi", còn Tất cả / Ngày lễ).
Chữ "Lịch (n)" trên thanh tiêu đề: (n) đỏ nhấp nháy khi có n sự kiện đang trong thời gian nhắc trước (hoặc tới ngày sự kiện) mà chưa bấm hoàn thành; hết ngày sự kiện thì tắt. Nút tròn ở mỗi dòng sự kiện (trên cây bút) = đã hoàn thành kỳ này, chỉ bấm được khi đã tới ngày nhắc hoặc ngày sự kiện, bấm lần nữa để bỏ.

Máy tính: góc trái ô kết quả có nút "Copy", "Paste" (dán số đã copy, bỏ dấu phân nhóm, khoảng cách, chữ; giữ dấu thập phân); "Copy" để copy kết quả. Nút "Lịch sử" ở cùng hàng: bấm để bật/tắt lịch sử, bấm giữ để mở đầy đủ.

## Clipboard (tab bên phải Lịch)

"Dán" lưu chữ đang copy vào danh sách (mặc định 10 mục mới nhất, đổi ở menu > Clipboard > Bộ nhớ Clipboard; giống mục trên cùng thì bỏ qua). Bấm đúp hoặc giữ "Xoá tất cả" để xoá danh sách và clipboard của máy. Chỉ lưu trên máy, không đồng bộ Drive, không nằm trong JSON sao lưu.

## Scan (mở từ tab Office)

Chụp (Máy ảnh) hoặc chọn nhiều ảnh, kéo thả đổi vị trí, cắt 4 góc, chọn bộ lọc, tạo PDF. Xử lý hoàn toàn trên máy, không đồng bộ Drive, không nằm trong file JSON sao lưu. Chỉ giữ 1 file cuối. Bấm vào file để mở, bấm giữ (máy tính: chuột phải) để đổi tên hoặc xoá. Khi xem file: chụm 2 ngón hoặc chạm 2 lần để phóng to.

## Các file

- `scan.js`, `scanimg.js`, `scan.css`: tab Scan

- `index.html`: giao diện, máy tính, khởi động
- `cal.js`, `cal.css`: màn hình Lịch
- `lunar.js`: đổi dương/âm lịch, Can Chi, giờ hoàng đạo, tiết khí (múi giờ Việt Nam)
- `core.js`: sự kiện lặp, gộp dữ liệu (bản mới nhất thắng, dấu xoá)
- `sync.js`: lưu trên máy, đồng bộ Google Drive, xuất/nhập JSON
- `holidays.js`: tự thêm 1 lần các ngày lễ Việt Nam (dương và âm, lặp hàng năm) vào danh sách sự kiện; sửa/xoá được, xoá rồi không tự thêm lại
- `config.js`: chỗ dán Google Client ID
- `sw.js`: chạy offline (nhớ đổi tên cache trong `sw.js` khi sửa file)

## Cách đồng bộ hoạt động

- Mỗi sự kiện và mỗi dòng lịch sử máy tính có mã riêng và giờ sửa gần nhất.
- Bấm "Đồng bộ Google Drive": app lấy dữ liệu trên Drive, gộp với dữ liệu trên máy (bản nào mới hơn thì thắng), rồi ghi kết quả về cả hai nơi.
- Máy bị Apple xoá bộ nhớ: bấm Đồng bộ là kéo lại toàn bộ từ Drive.
- Xoá một sự kiện hoặc dòng lịch sử: nội dung bị xoá sạch, trên Drive chỉ còn "dấu xoá" (mã + giờ xoá) để các máy khác biết đã xoá, tránh bị sống lại.
- Trước mỗi lần ghi đè, app giữ bản cũ thành file sao lưu trên Drive, chỉ giữ 3 bản gần nhất.
- Dữ liệu nằm trong thư mục ẩn của app trên Drive (không thấy trong Drive thường, không lẫn file khác).
- "Dữ liệu từ" là ngày tạo của sự kiện cũ nhất.

## Tạo Google Client ID (làm một lần)

1. Vào https://console.cloud.google.com, tạo Project mới.
2. APIs & Services > Library > bật "Google Drive API".
3. APIs & Services > OAuth consent screen: chọn External, điền tên app và email, thêm email của bạn vào Test users.
4. Data Access (Scopes) > thêm scope `.../auth/drive.appdata`.
5. Credentials > Create credentials > OAuth client ID > loại "Web application".
6. Authorized JavaScript origins: thêm `https://vqit.github.io` (đúng địa chỉ trang GitHub Pages của app).
7. Copy Client ID, dán vào `config.js`, upload lại lên GitHub.

Mỗi người dùng Drive của chính họ. Người khác muốn dùng chung thì Xuất JSON rồi gửi cho họ Nhập JSON.

## Lịch kinh tế (tin đỏ USD)

- `.github/workflows/econ.yml` chạy `econ/fetch.py` theo lịch, ghi `econ.json` (không tự tạo tay file này).
- Lịch, dự báo, kỳ trước: Forex Factory. Số kỳ này: Myfxbook RSS (chỉ có trong ngày, không chắc ghép được mọi tin).
- Cài một lần: upload đủ file (kể cả `.github/workflows/econ.yml`), vào tab Actions > "Lich kinh te" > Run workflow.

Về giao diện hôm nay: bấm đúp hoặc bấm giữ vào khối ngày dương/âm lịch ở đầu trang.

Thông báo sắp đầy: khi Máy tính hoặc Clipboard còn từ 3 chỗ trở xuống sẽ hiện banner. Bật/tắt ở menu bánh răng > Thông báo.
