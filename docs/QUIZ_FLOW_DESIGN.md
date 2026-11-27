# Luồng làm bài DiamondQuiz

## Hành trình chính

```mermaid
flowchart LR
  A[Trang môn] --> B[Chọn một đề]
  B --> J{Có bài đang làm dở?}
  J -- Không --> C[Chuẩn bị lượt làm]
  J -- Có --> K[Chọn tiếp tục hoặc làm bài mới]
  K -- Tiếp tục --> F
  K -- Làm bài mới --> C
  C --> D{Gộp thêm đề?}
  D -- Có --> E[Chọn đề và tỉ lệ]
  E --> C
  D -- Không --> F[Làm bài]
  F --> G{Rời phòng làm bài?}
  G -- Lưu và thoát --> A
  A -- Chọn lại đề --> B
  F --> H[Xác nhận nộp]
  H -- Xem câu chưa làm --> F
  H -- Nộp bài --> I[Kết quả và xem lại]
  I -- Ôn câu sai hoặc bỏ trống --> F
  I -- Làm lại toàn bộ --> F
```

## Vai trò từng màn

| Màn | Việc người học cần làm | Quy tắc giao diện |
| --- | --- | --- |
| Trang môn | Nhìn danh sách, chọn đề | Mỗi đề chỉ có một nút Làm bài; tên đề dài được xuống dòng; bộ lọc chỉ hiện khi có tag |
| Chọn lượt làm | Tiếp tục bài dở hoặc chuẩn bị bài mới | Chỉ hiện sau khi bấm Làm bài trên đề có lượt đang lưu |
| Chuẩn bị | Chọn luyện tập hoặc thi thử, thứ tự và số câu | Gộp đề nằm ở bước này để trang môn gọn |
| Chọn đề gộp | Tìm đề, chọn thêm, tùy chỉnh tỉ lệ nếu muốn | Danh sách cuộn riêng; nút áp dụng dễ chạm; chỉ báo số đề đã chọn |
| Làm bài | Đọc câu hỏi và chọn đáp án | Ưu tiên nội dung, không lặp tên môn và tên đề; điều hướng và nộp luôn trong tầm tay |
| Thoát | Quyết định ở lại hay lưu rồi rời đi | Lưu đáp án, vị trí câu, thứ tự câu và lựa chọn đang làm trên thiết bị |
| Nộp | Xem số câu bỏ trống rồi quyết định | Có lối quay tới câu chưa làm; nộp là quyết định riêng với thoát |
| Kết quả | Xem điểm, câu sai, câu bỏ trống và giải thích | Câu sai và bỏ trống tách riêng; đáp án dài trình bày thành hàng đọc liền mạch |

**Ôn lại** lấy câu sai và câu bỏ trống của chính lượt vừa nộp. **Làm lại toàn bộ đề** lấy lại bộ câu ban đầu của lượt đó, kể cả sau khi đã ôn riêng và mở lại bài. Sổ tay câu sai toàn tài khoản là lối đi khác.

## Kích thước và trạng thái đã kiểm tra

- 320 px: trang môn có tên dài, môn không có tag, chọn đề gộp, màn kết quả và đáp án dài.
- 390 px: làm bài, thoát, nộp, kết quả và ôn lại.
- 768 px và 1280 px: bố cục làm bài không tràn ngang.
- Đã thử lưu và trở về đúng câu, tải lại trang, nộp, ôn câu sai hoặc bỏ trống, rồi làm lại đủ bộ câu gốc trên bản local dùng dữ liệu mẫu.
- Đã thử thi thử với đồng hồ, câu nhiều đáp án, đổi câu rồi quay lại và nộp; bảng câu hỏi giữ kín đúng/sai trước khi nộp.

## Tag

- Dùng một kiểu nhãn thống nhất, không gắn icon cho từng tag. Đề không có tag thì không hiện nhãn.
- Năm dùng màu xám; nguồn đề dùng tím xanh; loại đề dùng xanh ngọc. `VTTU_2026` được hiển thị thành `VTTU` và `2026`.
- Bộ lọc tên là “Lọc đề”, khớp tag chính xác; không suy đoán tag từ tên đề.

## Quyết định còn để bàn

- Nhân vật: cú học y đã được chọn; dấu hiệu DiamondQuiz nằm trên bìa sách dưới dạng kim cương có dấu chọn. Bốn biểu cảm dùng trong các màn làm bài đã được cập nhật từ nhân vật này.
- Chỉ nghiệm thu giao diện với dữ liệu thật sau khi duyệt bản local; dữ liệu mẫu chưa đại diện cho mọi dạng câu hỏi và độ dài nội dung.
