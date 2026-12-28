# Đặc tả: Một người không giữ hai phòng cùng giờ (`one-room-per-person`)

## 1. Mục tiêu nghiệp vụ

Hiện hệ thống chỉ chặn hai lịch trùng giờ trong **cùng một phòng**. Một người vẫn đặt được Phòng Sen và Phòng Trúc cùng khung giờ, làm một phòng bị giữ mà không ai dùng.

Quy tắc mới: **một người không được có hai lịch "Đã đặt" chồng lấn thời gian, kể cả khi hai lịch ở hai phòng khác nhau.**

## 2. Phạm vi áp dụng

- Áp dụng khi tạo lịch qua `POST /api/bookings`, cho cả đặt một buổi và đặt lặp hằng tuần.
- "Người" là trường `owner` của lịch, so khớp chính xác. Ứng dụng không có đăng nhập (`AGENTS.md`, mục 6), giao diện luôn gửi `owner = "Nam"`.
- Giữ nguyên các quy tắc đang có: giờ kết thúc phải sau giờ bắt đầu, lịch nằm trọn trong một ngày, đặt lặp từ 2 đến 12 tuần, hai lịch cùng phòng không được chồng giờ.
- Không xử lý các lịch đã lỡ trùng nhau trong cơ sở dữ liệu từ trước khi có quy tắc này.

## 3. Trạng thái được tính là chiếm lịch

| Trạng thái | Lưu trong CSDL | Có chiếm thời gian của người đặt không |
|---|---|---|
| Đã đặt | `booked` | Có |
| Đã hủy | `cancelled` | Không |

Mỗi buổi trong một chuỗi lặp là một lịch riêng, được tính như lịch đơn.

## 4. Định nghĩa xung đột thời gian

Mỗi lịch là một khoảng nửa mở `[bắt đầu, kết thúc)`, tính theo ngày giờ đầy đủ. Hai lịch A và B chồng lấn khi:

`A.bắt đầu < B.kết thúc` **và** `A.kết thúc > B.bắt đầu`

Vì mỗi lịch nằm trọn trong một ngày, điều này tương đương: cùng `date`, và khoảng giờ chồng lấn theo công thức trên.

| Lịch A | Lịch B (cùng ngày) | Kết quả |
|---|---|---|
| 09:00–10:00 | 09:00–10:00 | Trùng |
| 09:00–10:00 | 09:30–10:30 | Trùng |
| 09:00–10:00 | 08:30–09:30 | Trùng |
| 09:00–10:00 | 10:00–11:00 | Không trùng |
| 09:00–10:00 | 10:01–11:00 | Không trùng |

## 5. Tiêu chí nghiệm thu

Nếu không ghi khác, người đặt là Nam và lịch có sẵn là Phòng Sen 09:00–10:00, trạng thái "Đã đặt".

| ID | Loại | Đầu vào | Kết quả mong đợi |
|---|---|---|---|
| C1 | Từ chối | Nam đặt Phòng Trúc, cùng ngày, 09:00–10:00 | 409, thông báo ở mục 8. Không có lịch mới. Lịch Phòng Sen giữ nguyên |
| C2 | Ranh giới | Nam đặt Phòng Trúc 10:00–11:00, hoặc 08:00–09:00 | 201, cả hai lịch đều "Đã đặt" |
| C3 | Đường đúng | Nam hủy lịch Phòng Sen, rồi đặt Phòng Trúc 09:00–10:00 | 201. Lịch cũ vẫn "Đã hủy", lịch mới "Đã đặt" |
| C4 | Từ chối | Nam đặt Phòng Trúc chồng một phần: 09:30–10:30, 08:30–09:30, 09:15–09:45, 08:00–11:00; chồng đúng một phút: 09:59–11:00, 08:00–09:01 | 409 cho từng trường hợp, không có lịch mới |
| C5 | Đường đúng | Hà đặt Phòng Trúc, cùng ngày, 09:00–10:00 | 201, cả hai lịch đều "Đã đặt" |
| C6 | Từ chối | Nam đặt lặp nhiều tuần ở Phòng Trúc, có một tuần (giữa hoặc cuối chuỗi) trùng lịch Phòng Sen | 409, nêu ngày vướng. Không lưu buổi nào của chuỗi, kể cả khi gửi `skipConflicts: true` |
| C7 | Ranh giới | Nam đặt Phòng Trúc 09:00–10:00 vào ngày khác | 201 |
| C8 | Từ chối | Nam có chuỗi lặp ở Phòng Sen, đặt một buổi Phòng Trúc trùng một buổi giữa chuỗi | 409, không có lịch mới |
| C9 | Đường đúng | Nam đặt lặp ở Phòng Trúc; tuần giữa chỉ có một lịch đã hủy trùng giờ, và một lịch "Đã đặt" liền kề | 201, tạo đủ mọi buổi |
| C10 | Giữ hành vi cũ | Phòng đang chọn đã có lịch trùng giờ | Vẫn báo lỗi trùng phòng như trước (mục 6 và 8) |
| C11 | Ranh giới | Nam gửi đồng thời hai yêu cầu, hai phòng, cùng giờ | Đúng một yêu cầu được nhận |

## 6. Chính sách tuần bị vướng khi đặt lặp

**Từ chối toàn bộ chuỗi nếu có ít nhất một tuần mà người đặt đã giữ phòng khác trùng giờ.**

- Kiểm tra tất cả các tuần trước khi lưu. Không lưu một phần chuỗi.
- Không đưa ra lựa chọn "Đặt các tuần còn trống". Cờ `skipConflicts: true` không vượt qua được quy tắc này.

Đặc tả `weekly-booking.md` đã có một luồng khác cho tuần mà **phòng đang chọn** bị trùng: hỏi người dùng rồi cho đặt các tuần còn trống. Luồng đó giữ nguyên, kể cả khi lịch chiếm phòng là của chính người đặt.

| Tuần bị vướng vì | Xử lý |
|---|---|
| Phòng đang chọn đã có lịch (của bất kỳ ai) | Như cũ: báo ngày trùng, cho chọn "Đặt các tuần còn trống" |
| Người đặt đang giữ **phòng khác** | Mới: từ chối cả chuỗi |
| Chuỗi có cả hai loại vướng | Từ chối cả chuỗi |
| Mọi tuần đều bị trùng phòng | Như cũ: `Tất cả các tuần được chọn đều đã có lịch đặt` |

## 7. Các trường hợp biên

1. Liền kề ở cả hai đầu (giờ kết thúc bằng giờ bắt đầu) được phép; chồng một phút bị từ chối.
2. Cùng giờ nhưng khác ngày không phải xung đột.
3. Cùng khung giờ có một lịch đã hủy và một lịch "Đã đặt": vẫn bị từ chối vì lịch "Đã đặt".
4. Tuần vướng nằm cuối chuỗi vẫn phải bị phát hiện.
5. Khi bị từ chối, toàn bộ dữ liệu lịch trước và sau phải giống hệt nhau.
6. Hai yêu cầu gửi cùng lúc không được lọt cả hai.

## 8. Thông báo lỗi cho người dùng

Phản hồi giữ cấu trúc hiện có: mã 409 và `{error: "<câu tiếng Việt>"}`. Giao diện hiện câu này dưới nút `Đặt phòng`.

| Trường hợp | Thông báo |
|---|---|
| Đặt một buổi, người đặt bận phòng khác (mới) | `Bạn đã có một lịch đặt phòng khác trong khoảng thời gian này. Vui lòng chọn khung giờ khác.` |
| Đặt lặp, người đặt bận phòng khác (mới) | `Bạn đã có lịch đặt phòng khác trùng giờ vào ngày 21/12/2026. Chưa đặt buổi nào trong chuỗi, vui lòng chọn khung giờ khác.` Nhiều ngày thì cách nhau bằng dấu phẩy |
| Đặt một buổi, phòng đã bị chiếm (cũ) | `Phòng đã có người đặt trong giờ này` |

- Ngày trong câu thông báo viết `DD/MM/YYYY`. Phản hồi của đặt lặp kèm `conflictDates` dạng `YYYY-MM-DD`.
- Phản hồi mới không có `partialConflict`, để giao diện không mở hộp thoại "Đặt các tuần còn trống".
- Nếu phòng đang chọn đã bị chiếm **và** người đặt cũng bận phòng khác, đặt một buổi vẫn báo lỗi trùng phòng như trước.
