# M2 — một lần ôn, một bản ghi

Thư viện đọc bài gốc từ bảng `Lesson`. Khi lưu một cụm từ, `POST /api/v1/cards` giữ nguyên câu ví dụ, nghĩa tự điền và nguồn bài học. PostgreSQL chặn thẻ trùng nguồn, cụm từ chuẩn hóa và câu. Thẻ mới đến hạn ngay; `GET /api/v1/cards/due` trả tối đa 50 thẻ theo thứ tự đến hạn.

## Hai tab cùng ôn một thẻ

1. Khi mở thẻ, UI nhận `version`. Khi bấm chấm, UI tạo `requestId` và gửi cả hai cùng `grade`.
2. API kiểm tra Zod, rồi mở transaction. Nếu `requestId` đã được ghi với đúng thẻ, grade và version, API trả lại kết quả cũ. Dùng lại mã với nội dung khác sẽ bị từ chối.
3. Nếu chưa ghi, API cập nhật với điều kiện `WHERE id = … AND version = …`, rồi thêm bản ghi `CardReview` trong cùng transaction. Nếu bước thêm log lỗi, PostgreSQL rollback cả lịch mới. Tab khác dùng version cũ không thể ghi đè. Nó nhận `409` và cần tải hàng đợi lại.
4. Nếu mạng làm mất phản hồi, lần thử lại phải dùng **cùng** `requestId`. Không tạo mã khác cho cùng lần chấm. Số lượt ôn hôm nay đọc từ chính `CardReview`, không có bộ đếm riêng dễ bị cộng hai lần.

## Lịch ôn ban đầu

Đây là scheduler theo quy tắc, **không phải FSRS hay thuật toán Anki**. `Again` đặt lịch 10 phút; `Hard` ít nhất 6 giờ, tăng 1,2 lần; `Good` ít nhất 1 ngày, tăng 2 lần; `Easy` ít nhất 3 ngày, tăng 3 lần. Giới hạn trên 365 ngày. `dueAt` là thời điểm tuyệt đối; nhật ký tách ngày theo giờ Việt Nam. Unit test truyền thời gian cố định; test tích hợp chạy trên PostgreSQL thật.
