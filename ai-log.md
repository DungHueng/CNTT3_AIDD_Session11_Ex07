# Nhật ký giao việc

## 1. Lời giao đã dùng

Cả bài dùng một lời giao dài gồm 14 mục. Bảng trích nguyên văn câu chính của từng giai đoạn, không chép toàn bộ. Cột cuối ghi việc kiểm do agent (Claude Code) thực hiện.

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào và quyết gì |
|---|---|---|---|
| 1 (khảo sát) | "Đọc code hiện tại trước khi thay đổi." | Đọc `AGENTS.md`, đặc tả đặt lặp, server, giao diện, test. Báo thư mục chưa có Git. | Tạo repo, commit bản gốc `e94dc35`. `npm test`: 8/8 pass. |
| 1 (đặc tả) | "Hoàn thành tài liệu trước khi viết test." | `docs/specs/one-room-per-person.md`, 11 tiêu chí. | Đối chiếu với `weekly-booking.md`, tách tuần vướng vì phòng với tuần vướng vì người. |
| 1 (RED) | "Chỉ viết test." / "Không sửa code nghiệp vụ." | `tests/one-room-per-person.test.js`, 22 test. | `npm test`: 15 đỏ, đọc từng dòng lỗi, đều do API nhận lịch đáng lẽ phải từ chối. Commit riêng. |
| 1 (GREEN) | "Không sửa file test." | Thêm kiểm tra theo người vào `server/index.js`. | `npm test`: 30 xanh. `git diff -- tests` trống. |
| 1 (REFACTOR) | "Loại bỏ logic trùng lặp." | Gom điều kiện chồng giờ về một chỗ, tách hai hàm kiểm tra. | `npm test`: vẫn 30 xanh. |
| 1 (mutation) | "Chỉ làm hỏng một vị trí." | 4 mutation theo đề, thêm 6 mutation. | Cả 10 đều đỏ. Khôi phục, `git diff` của `server/` trống. |
| 1 (web) | "Thực hiện kiểm thử bằng thao tác thực tế trên web." | Script điều khiển Chrome thao tác trên form, lưu ảnh. | Đọc bảng `bookings` sau mỗi bước, mở từng ảnh xem lại. |
| 1 (commit) | "Phần commit sẽ luôn là "Submit homework"" | Mọi commit dùng thông điệp này, chỉ đứng tên người nộp. | Ghi mã commit của từng giai đoạn trong `answers.md`. |

Tệp đã tạo: `docs/specs/one-room-per-person.md`, `tests/one-room-per-person.test.js`, `answers.md`, `ai-log.md`, `evidence/` (8 ảnh). Tệp đã sửa: `server/index.js`.

## 2. Kết quả test

| Mốc | Lệnh | Dòng tổng kết (tests, pass, fail) | Dòng lỗi chính | Commit |
|---|---|---|---|---|
| Trước khi làm | `npm test` | tests 8, pass 8, fail 0 | Không có | `e94dc35` |
| Đỏ (nếu bài có) | `npm test` | tests 30, pass 15, fail 15 | `201 !== 409`; C11 nhận `[201, 201]`, mong `[201, 409]` | `7aef9bf` |
| Xanh | `npm test` | tests 30, pass 30, fail 0 | Không có | `031f4ab` |
| Sau refactor | `npm test` | tests 30, pass 30, fail 0 | Không có | `ee4ff30` |

## 3. Thử làm hỏng

| Làm hỏng chỗ nào | Test đỏ hay xanh | Mình làm gì tiếp |
|---|---|---|
| M1: chỉ so giờ bắt đầu | Đỏ (7 fail) | Không cần thêm test |
| M1b: chỉ xét giờ bắt đầu của lịch cũ nằm trong khung mới | Đỏ (4 fail) | Không cần thêm test |
| M2: chỉ kiểm tra cùng phòng | Đỏ (16 fail) | Không cần thêm test |
| M3: lịch đã hủy cũng bị tính | Đỏ (2 fail) | Không cần thêm test |
| M3b: lịch "Đã đặt" không được tính | Đỏ (16 fail) | Không cần thêm test |
| M4: chuỗi lặp chỉ kiểm tra tuần đầu | Đỏ (5 fail) | Không cần thêm test |
| M5: `<` thành `<=` | Đỏ (2 fail) | Không cần thêm test |
| M6: `>` thành `>=` | Đỏ (1 fail) | Không cần thêm test |
| M7: bỏ điều kiện người đặt | Đỏ (2 fail) | Không cần thêm test |
| M8: `skipConflicts` vượt được quy tắc | Đỏ (2 fail) | Không cần thêm test |

## 4. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: Ảnh `06-recurring-booking-rejected.png` lần đầu không thấy câu thông báo từ chối, vì ô "Số tuần lặp" đẩy câu đó xuống dưới mép màn hình. Ảnh như vậy không chứng minh được gì.
- Phát hiện bằng cách nào: Mở từng ảnh xem lại sau khi chụp. Dòng chữ và CSDL mà script đọc được thì đã đúng từ lần đầu.
- Đã xử lý và kiểm lại ra sao: Thao tác lại đúng trường hợp B với khung nhìn cao hơn. Thông báo giống lần đầu, CSDL không thêm dòng nào, ảnh mới thấy đủ câu.

Việc phát sinh khác: ảnh terminal đỏ phải chụp lại vài lần (sai vị trí cuộn, sai font tiếng Việt), đều chụp khi code chưa sửa.

Chỗ dễ sai trong yêu cầu: đặc tả đặt lặp cũ cho phép bỏ qua tuần trùng, còn chính sách mới từ chối cả chuỗi. Áp chính sách mới cho mọi tuần trùng sẽ làm hỏng chức năng cũ. Đã tách theo nguyên nhân (phòng bận hay người bận) và canh cả hai bằng C6 và C10.

## 5. Giải thích bằng lời của mình

Phần này do agent soạn nháp, người nộp cần đọc và viết lại bằng lời của mình.

- Test nào canh quy tắc, nó gửi gì và mong gì? Test C1 đặt Phòng Sen 09:00–10:00 cho Nam, rồi gửi `POST /api/bookings` đặt Phòng Trúc cùng giờ. Test mong mã 409, đúng câu thông báo mới, và danh sách lịch không đổi. Test C6 gửi `repeatWeekly: true, weeks: 3` với một tuần vướng, mong không có buổi nào được lưu. Test C2 và C5 canh chiều ngược lại: lịch liền kề và lịch của người khác không bị chặn nhầm.
- Bộ test còn chưa canh điều gì? Chưa có test tự động cho giao diện. Chưa canh trường hợp `owner` viết khác nhau cho cùng một người, ví dụ `Nam` và `nam`: hệ thống coi là hai người. Chưa canh giờ sai định dạng như `9:00` gửi thẳng vào API. Các lịch đã trùng nhau từ trước khi có quy tắc không được dò lại.
