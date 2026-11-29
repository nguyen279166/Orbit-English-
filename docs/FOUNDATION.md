# M1 — từ nút bấm tới PostgreSQL

1. Web gửi `POST /api/v1/study/completions` với `{ "studyDate": "2026-11-28", "track": "listen" }`. Vite chuyển `/api` sang Express; browser vẫn gọi cùng origin. `GET /api/v1/study` đọc lại `{today, entries}` để dựng nhật ký.
2. Express kiểm tra host/origin, yêu cầu JSON, rồi dùng `completionSchema` từ `packages/contracts` để kiểm tra ngày, kỹ năng và field dư. Service lấy ngày học theo `Asia/Ho_Chi_Minh` và từ chối ngày tương lai. Cho phép ngày cũ để nhập tiến độ bản demo hoặc hoàn thành buổi học đã mở trước nửa đêm.
3. `StudyCompletion` có khóa chính ghép `(studyDate, track)`. `createMany({skipDuplicates: true})` để PostgreSQL quyết định yêu cầu nào được ghi khi hai tab bấm cùng lúc. Không cần kiểu “SELECT trước, nếu chưa có thì INSERT”, vì hai tab có thể cùng đọc thấy chưa có.
4. Web chỉ hiện hoàn thành khi API xác nhận. Nếu request timeout nhưng DB đã ghi, bấm lại vẫn an toàn. Test tích hợp gửi bốn POST đồng thời và đếm đúng một dòng trong PostgreSQL. Test browser xóa localStorage rồi refresh để chứng minh UI không đọc nhầm kết quả từ cache cũ.

**Phân biệt ngày học với thời gian ghi:** `studyDate` là ngày trên lịch; `createdAt` là một thời điểm có múi giờ. M1 đánh dấu tối đa một lần cho mỗi kỹ năng mỗi ngày. Chức năng lịch sử nhiều lượt luyện cùng kỹ năng sẽ cần mô hình khác, không nên nhân bản dòng `StudyCompletion` để giả lập.

**Điểm cắt của mốc này:** giao diện vẫn là prototype JavaScript; API, contracts và test dùng TypeScript. Bài tập hiện lấy từ dữ liệu của prototype; bảng `Lesson` và seed chỉ chuẩn bị cho thư viện ở M2. Draft vẫn ở localStorage. Build hiện kiểm tra bundle web; chưa phải gói triển khai production.
