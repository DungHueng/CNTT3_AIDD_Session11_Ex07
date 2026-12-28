# Một người giữ hai phòng cùng giờ

Ngày làm: 28/12/2026. Đặc tả đầy đủ: `docs/specs/one-room-per-person.md`.

## A. Specification

**Quy tắc:** một người không được có hai lịch "Đã đặt" chồng lấn thời gian, kể cả ở hai phòng khác nhau. Lịch đã hủy không tính. Lịch liền kề được phép. Người đặt xác định theo trường `owner`, vì ứng dụng không có đăng nhập (`AGENTS.md`, mục 6).

| ID | Loại | Tình huống | Kết quả mong đợi |
|---|---|---|---|
| C1 | Từ chối | Cùng người, khác phòng, cùng khung giờ | 409, không có lịch mới |
| C2 | Ranh giới | Cùng người, khác phòng, liền kề trước hoặc sau | Được nhận |
| C3 | Đường đúng | Lịch cũ đã hủy, đặt phòng khác cùng giờ | Được nhận |
| C4 | Từ chối | Chồng một phần: lấn đầu, lấn cuối, nằm trong, bao trùm, lấn một phút | 409, không có lịch mới |
| C5 | Đường đúng | Hai người khác nhau, hai phòng, cùng giờ | Cả hai được nhận |
| C6 | Từ chối | Chuỗi lặp có tuần vướng lịch phòng khác | 409, không lưu buổi nào |
| C7 | Ranh giới | Cùng giờ, khác ngày | Được nhận |
| C8 | Từ chối | Đặt một buổi trùng một buổi trong chuỗi lặp ở phòng khác | 409 |
| C9 | Đường đúng | Tuần giữa chỉ có lịch đã hủy và lịch liền kề | Chuỗi được tạo đủ |
| C10 | Giữ hành vi cũ | Phòng đang chọn đã có lịch | Vẫn báo lỗi trùng phòng như trước |
| C11 | Ranh giới | Hai yêu cầu gửi đồng thời | Chỉ một được nhận |

**Tuần bị vướng khi đặt lặp:** từ chối cả chuỗi nếu có ít nhất một tuần người đặt đang giữ phòng khác. `skipConflicts` không vượt qua được. Riêng tuần mà chính phòng đang chọn đã có lịch thì giữ luồng cũ trong `weekly-booking.md`: hỏi và cho "Đặt các tuần còn trống".

## B. Kết quả RED

`npm test` tại commit `7aef9bf`, chưa sửa code: 30 test, 15 pass, 15 fail. 8 test có sẵn đều pass; 22 test mới có 7 pass, 15 fail. Ảnh: `evidence/01-test-red.png`.

| Tiêu chí | Tên test | Kết quả RED | Lý do |
|---|---|---|---|
| C1 | cùng người, khác phòng, cùng khung giờ thì bị từ chối | FAIL | `201 !== 409`: code cũ chỉ kiểm tra theo `room_id` |
| C2 | cùng người, khác phòng, liền kề phía sau và phía trước đều được nhận | PASS | Code cũ không kiểm tra theo người nên không chặn gì. Test giữ cho bản sửa không chặn nhầm |
| C3 | lịch cũ đã hủy thì đặt được phòng khác cùng khung giờ | PASS | Như C2 |
| C3 | có một lịch đã hủy nhưng vẫn còn lịch Đã đặt cùng giờ thì bị từ chối | FAIL | `201 !== 409` |
| C4 | khác phòng, chồng một phần (6 test: 09:30–10:30, 08:30–09:30, 09:15–09:45, 08:00–11:00, 09:59–11:00, 08:00–09:01) | FAIL (cả 6) | `201 !== 409` |
| C5 | hai người khác nhau đặt hai phòng cùng khung giờ đều được nhận | PASS | Như C2 |
| C6 | chuỗi lặp có tuần giữa vướng phòng khác thì từ chối cả chuỗi | FAIL | `201 !== 409`: vòng lặp chỉ kiểm tra phòng đang chọn |
| C6 | tuần vướng nằm cuối chuỗi vẫn bị phát hiện | FAIL | Như trên |
| C6 | vướng nhiều tuần thì nêu đủ các ngày | FAIL | Như trên |
| C6 | skipConflicts không vượt qua được quy tắc | FAIL | Như trên |
| C6 | chuỗi vừa vướng phòng vừa vướng người thì từ chối cả chuỗi | FAIL | Như trên |
| C7 | cùng người, khác phòng, cùng giờ nhưng khác ngày thì được nhận | PASS | Như C2 |
| C8 | đặt một buổi trùng một buổi giữa chuỗi lặp ở phòng khác thì bị từ chối | FAIL | `201 !== 409` |
| C9 | tuần giữa chỉ có lịch đã hủy và lịch liền kề thì chuỗi lặp được tạo đủ | PASS | Như C2 |
| C10 | phòng đã bị người khác đặt thì vẫn báo lỗi trùng phòng như cũ | PASS | Hành vi có sẵn, cần giữ |
| C10 | chuỗi lặp vướng lịch cùng phòng vẫn đặt được các tuần còn trống | PASS | Hành vi có sẵn, cần giữ |
| C11 | hai yêu cầu đồng thời, hai phòng cùng giờ, chỉ một được nhận | FAIL | Nhận `[201, 201]`, mong `[201, 409]` |

Mỗi test từ chối so toàn bộ danh sách lịch đọc từ CSDL qua API trước và sau yêu cầu, không chỉ so mã HTTP. Test chạy trên máy chủ thật với CSDL tạm, không dùng mock.

## C. Kết quả GREEN

`npm test` tại commit `031f4ab`. Ảnh: `evidence/02-test-green.png`.

| Nội dung | Kết quả |
|---|---|
| Số test trước khi sửa | 30 (15 pass, 15 fail) |
| Số test sau khi sửa | 30 |
| Số test PASS | 30 |
| Số test FAIL | 0 |
| File code thay đổi | `server/index.js` (23 dòng thêm, 1 dòng bớt). `tests/` không đổi |
| Xử lý đặt đơn | Sau bước kiểm tra trùng phòng, tìm lịch "Đã đặt" của cùng `owner` ở phòng khác, cùng ngày, chồng giờ. Có thì trả 409 |
| Xử lý đặt lặp | Kiểm tra mọi tuần trước khi lưu. Một tuần vướng thì trả 409 cho cả chuỗi. Việc lưu chuỗi vẫn nằm trong transaction có sẵn |
| Thông báo lỗi | Đặt đơn: `Bạn đã có một lịch đặt phòng khác trong khoảng thời gian này. Vui lòng chọn khung giờ khác.` Đặt lặp: `Bạn đã có lịch đặt phòng khác trùng giờ vào ngày 11/01/2027. Chưa đặt buổi nào trong chuỗi, vui lòng chọn khung giờ khác.` |

Frontend không cần sửa: form đã hiện sẵn trường `error`. Phản hồi mới không có `partialConflict`, nên hộp thoại "Đặt các tuần còn trống" không mở. Lỗi trùng phòng vẫn là `Phòng đã có người đặt trong giờ này`.

## D. Kết quả REFACTOR

`npm test` tại commit `ee4ff30`: 30 pass, 0 fail, không sửa test. Ảnh: `evidence/03-test-refactor.png`.

| Nội dung dọn | Lý do |
|---|---|
| Gộp điều kiện ngày, trạng thái, chồng giờ vào hằng `BOOKED_OVERLAP`, dùng chung cho kiểm tra phòng và kiểm tra người | Công thức chồng giờ bị viết hai lần |
| Hai hàm `isRoomTaken(day)` và `holdsOtherRoom(day)` dùng chung cho đặt đơn và đặt lặp | Đọc thẳng ra quy tắc, hai luồng không lệch nhau |
| Thay hai vòng `for` bằng `filter` | Gọn hơn 13 dòng, cùng kết quả |

Transaction khi lưu chuỗi: đã đọc lại, đúng sẵn (`BEGIN`, `COMMIT`, `ROLLBACK` khi lỗi) nên không sửa.

## E. Mutation Testing

Mỗi lần làm hỏng đúng một chỗ trong `server/index.js`, chạy cả bộ test, khôi phục ngay. Ảnh: `evidence/04-mutation-results.png`.

| Mutation | Logic bị làm yếu | Test phải phát hiện | Kết quả |
|---|---|---|---|
| M1 | Chỉ so giờ bắt đầu (bằng nhau mới tính trùng) | C4 chồng lấn một phần | Đỏ, 7 fail: cả 6 test C4 và một test C6 |
| M2 | Chỉ kiểm tra cùng phòng | C1 khác phòng | Đỏ, 16 fail, có C1 |
| M3 | Bỏ điều kiện trạng thái, lịch đã hủy cũng bị tính | C3, C9 | Đỏ, 2 fail: C3 và C9 |
| M4 | Chuỗi lặp chỉ kiểm tra tuần đầu | C6 | Đỏ, 5 fail: cả 5 test C6 |

Sáu mutation làm thêm:

| Mutation | Logic bị làm yếu | Kết quả |
|---|---|---|
| M1b | Chỉ xét giờ bắt đầu của lịch cũ có nằm trong khung mới | Đỏ, 4 fail |
| M3b | Đảo trạng thái, lịch "Đã đặt" không được tính | Đỏ, 16 fail |
| M5 | `<` thành `<=` ở đầu khoảng | Đỏ, 2 fail: C2, C9 |
| M6 | `>` thành `>=` ở cuối khoảng | Đỏ, 1 fail: C2 |
| M7 | Bỏ điều kiện người đặt | Đỏ, 2 fail: C5, C10 |
| M8 | `skipConflicts` vượt được quy tắc | Đỏ, 2 fail: C6 |

Không mutation nào lọt, nên không phải bổ sung test. Sau cùng `git diff` của `server/` trống và `npm test` đạt 30/30.

## F. Kiểm thử giao diện

Chạy `npm run server` và `npm run dev`, mở `http://localhost:5190` bằng Chrome do script điều khiển. Script bấm nút, gõ nội dung, điền phòng, ngày, giờ trên form thật. Máy chủ dùng CSDL riêng cho lần thử (`DB_PATH`). Sau mỗi bước, đọc trực tiếp bảng `bookings` để đối chiếu.

| Trường hợp | Thao tác | Kết quả thực tế | Ảnh |
|---|---|---|---|
| A. Đặt một buổi bị từ chối | Nam đặt Phòng Sen 30/12/2026 09:00–10:00, rồi Phòng Trúc 09:30–10:30 | Hiện "Bạn đã có một lịch đặt phòng khác…". CSDL vẫn 4 dòng, lịch Phòng Sen vẫn "Đã đặt" | `05-single-booking-rejected.png` |
| B. Đặt lặp bị từ chối | Nam có Phòng Trúc 11/01/2027 14:00–15:00, đặt lặp Phòng Sen 4 tuần từ 04/01/2027 | Thông báo nêu ngày 11/01/2027, không mở hộp thoại. CSDL vẫn 5 dòng, không có buổi nào của chuỗi | `06-recurring-booking-rejected.png` |
| C. Đặt liền kề | Nam đặt Phòng Sen 31/12/2026 09:00–10:00, rồi Phòng Trúc 10:00–11:00 | "Đã đặt phòng", có cả hai lịch | `07-adjacent-booking-allowed.png` |
| Thêm: hai người khác nhau | Hà đã có Phòng Trúc 14/12/2026 13:30–14:30 (dữ liệu mẫu), Nam đặt Phòng Sen cùng giờ | Đặt được | `08-my-bookings-after.png` |
| Thêm: lỗi trùng phòng | Nam đặt Phòng Trúc đúng giờ của Hà | Vẫn hiện `Phòng đã có người đặt trong giờ này` | Không chụp |
| Thêm: lịch đã hủy | Hủy lịch Phòng Sen ở A trên `Lịch của tôi`, đặt lại Phòng Trúc 09:30–10:30 | Đặt được, lịch cũ còn thẻ "Đã hủy" | `08-my-bookings-after.png` |

Ảnh `06` chụp ở lần thao tác lại, sau các trường hợp khác, vì lần đầu câu thông báo nằm dưới mép màn hình. Kết quả hai lần giống nhau.

## G. Git History

Thư mục nhận được chưa có Git nên đã tạo repo tại đây. Mọi commit dùng thông điệp `Submit homework` theo yêu cầu của người nộp, thay cho các thông điệp gợi ý trong đề. Phân biệt giai đoạn theo mã commit:

| Giai đoạn | Commit | Tệp |
|---|---|---|
| Bản nhận được | `e94dc35` | toàn bộ dự án |
| RED: đặc tả và test | `7aef9bf` | `docs/specs/one-room-per-person.md`, `tests/one-room-per-person.test.js` |
| GREEN: code | `031f4ab` | `server/index.js` |
| REFACTOR | `ee4ff30` | `server/index.js` |

Báo cáo và ảnh nằm trong một commit riêng sau các commit trên.
