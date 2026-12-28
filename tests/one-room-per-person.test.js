// Canh quy tắc trong docs/specs/one-room-per-person.md.
// Mỗi test dùng ngày riêng để không đụng lịch của test khác.
import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {startTestServer} from './support/app-server.js';

const SEN = 1;
const TRUC = 2;
const MAI = 3;
const PERSON_BUSY = 'Bạn đã có một lịch đặt phòng khác trong khoảng thời gian này. Vui lòng chọn khung giờ khác.';
const seriesBusy = (dates) =>
  `Bạn đã có lịch đặt phòng khác trùng giờ vào ngày ${dates}. Chưa đặt buổi nào trong chuỗi, vui lòng chọn khung giờ khác.`;

let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.stop(); });

const mustBook = async (overrides) => {
  const response = await app.book(overrides);
  assert.equal(response.status, 201, `không dựng được dữ liệu: ${JSON.stringify(response.body)}`);
};

const cancel = async (title) => {
  const target = (await app.listBookings()).find((item) => item.title === title);
  assert.equal((await app.api(`/api/bookings/${target.id}/cancel`, 'PATCH', {scope: 'single'})).status, 200);
};

const onDate = async (date) => (await app.listBookings())
  .filter((item) => item.date === date)
  .map(({roomId, owner, startTime, endTime, status}) => ({roomId, owner, startTime, endTime, status}));

const slot = (roomId, startTime, endTime, status = 'booked', owner = 'Nam') =>
  ({roomId, owner, startTime, endTime, status});

// Gửi yêu cầu phải bị từ chối, rồi so toàn bộ lịch trong CSDL trước và sau.
const assertRejected = async (overrides, message) => {
  const saved = await app.listBookings();
  const response = await app.book(overrides);
  const savedAfter = await app.listBookings();
  assert.equal(response.status, 409);
  assert.equal(response.body.error, message);
  assert.deepEqual(savedAfter, saved, 'dữ liệu phải giữ nguyên khi bị từ chối');
  return response;
};

test('C1: cùng người, khác phòng, cùng khung giờ thì bị từ chối', async () => {
  await mustBook({roomId: SEN, date: '2099-01-05'});
  await assertRejected({roomId: TRUC, date: '2099-01-05'}, PERSON_BUSY);
  assert.deepEqual(await onDate('2099-01-05'), [slot(SEN, '09:00', '10:00')]);
});

test('C2: cùng người, khác phòng, liền kề phía sau và phía trước đều được nhận', async () => {
  await mustBook({roomId: SEN, date: '2099-01-06'});
  assert.equal((await app.book({roomId: TRUC, date: '2099-01-06', startTime: '10:00', endTime: '11:00'})).status, 201);
  assert.equal((await app.book({roomId: TRUC, date: '2099-01-06', startTime: '08:00', endTime: '09:00'})).status, 201);
  assert.deepEqual(await onDate('2099-01-06'), [
    slot(TRUC, '08:00', '09:00'), slot(SEN, '09:00', '10:00'), slot(TRUC, '10:00', '11:00'),
  ]);
});

test('C3: lịch cũ đã hủy thì đặt được phòng khác cùng khung giờ', async () => {
  await mustBook({roomId: SEN, date: '2099-01-07', title: 'C3 đã hủy'});
  await cancel('C3 đã hủy');
  assert.equal((await app.book({roomId: TRUC, date: '2099-01-07'})).status, 201);
  assert.deepEqual(await onDate('2099-01-07'), [
    slot(SEN, '09:00', '10:00', 'cancelled'), slot(TRUC, '09:00', '10:00'),
  ]);
});

test('C3: có một lịch đã hủy nhưng vẫn còn lịch Đã đặt cùng giờ thì bị từ chối', async () => {
  await mustBook({roomId: SEN, date: '2099-01-08', title: 'C3 hủy rồi đặt lại'});
  await cancel('C3 hủy rồi đặt lại');
  await mustBook({roomId: SEN, date: '2099-01-08'});
  await assertRejected({roomId: TRUC, date: '2099-01-08'}, PERSON_BUSY);
});

const PARTIAL_OVERLAPS = [
  ['lấn phần cuối', '2099-02-02', '09:30', '10:30'],
  ['lấn phần đầu', '2099-02-03', '08:30', '09:30'],
  ['nằm gọn bên trong', '2099-02-04', '09:15', '09:45'],
  ['bao trùm', '2099-02-05', '08:00', '11:00'],
  ['lấn một phút cuối', '2099-02-06', '09:59', '11:00'],
  ['lấn một phút đầu', '2099-02-07', '08:00', '09:01'],
];
for (const [label, date, startTime, endTime] of PARTIAL_OVERLAPS) {
  test(`C4: khác phòng, chồng một phần (${label} ${startTime}–${endTime}) thì bị từ chối`, async () => {
    await mustBook({roomId: SEN, date});
    await assertRejected({roomId: TRUC, date, startTime, endTime}, PERSON_BUSY);
  });
}

test('C5: hai người khác nhau đặt hai phòng cùng khung giờ đều được nhận', async () => {
  await mustBook({roomId: SEN, date: '2099-01-09', owner: 'Nam'});
  assert.equal((await app.book({roomId: TRUC, date: '2099-01-09', owner: 'Hà'})).status, 201);
  assert.deepEqual(await onDate('2099-01-09'), [
    slot(SEN, '09:00', '10:00'), slot(TRUC, '09:00', '10:00', 'booked', 'Hà'),
  ]);
});

test('C6: chuỗi lặp có tuần giữa vướng phòng khác thì từ chối cả chuỗi', async () => {
  await mustBook({roomId: SEN, date: '2099-03-09'});
  const response = await assertRejected(
    {roomId: TRUC, date: '2099-03-02', startTime: '09:30', endTime: '10:30', repeatWeekly: true, weeks: 3},
    seriesBusy('09/03/2099'),
  );
  assert.deepEqual(response.body.conflictDates, ['2099-03-09']);
  assert.equal(response.body.partialConflict, undefined, 'không được mời đặt các tuần còn trống');
});

test('C6: tuần vướng nằm cuối chuỗi vẫn bị phát hiện', async () => {
  await mustBook({roomId: SEN, date: '2099-04-20'});
  await assertRejected({roomId: TRUC, date: '2099-04-06', repeatWeekly: true, weeks: 3}, seriesBusy('20/04/2099'));
});

test('C6: vướng nhiều tuần thì nêu đủ các ngày', async () => {
  await mustBook({roomId: SEN, date: '2099-05-04'});
  await mustBook({roomId: MAI, date: '2099-05-18'});
  await assertRejected(
    {roomId: TRUC, date: '2099-05-04', repeatWeekly: true, weeks: 3},
    seriesBusy('04/05/2099, 18/05/2099'),
  );
});

test('C6: skipConflicts không vượt qua được quy tắc', async () => {
  await mustBook({roomId: SEN, date: '2099-06-08'});
  await assertRejected(
    {roomId: TRUC, date: '2099-06-01', repeatWeekly: true, weeks: 3, skipConflicts: true},
    seriesBusy('08/06/2099'),
  );
});

test('C6: chuỗi vừa vướng phòng vừa vướng người thì từ chối cả chuỗi', async () => {
  await mustBook({roomId: TRUC, date: '2099-07-06', owner: 'Hà'});
  await mustBook({roomId: SEN, date: '2099-07-13'});
  await assertRejected(
    {roomId: TRUC, date: '2099-07-06', repeatWeekly: true, weeks: 3, skipConflicts: true},
    seriesBusy('13/07/2099'),
  );
});

test('C7: cùng người, khác phòng, cùng giờ nhưng khác ngày thì được nhận', async () => {
  await mustBook({roomId: SEN, date: '2099-01-12'});
  assert.equal((await app.book({roomId: TRUC, date: '2099-01-13'})).status, 201);
  assert.deepEqual(await onDate('2099-01-13'), [slot(TRUC, '09:00', '10:00')]);
});

test('C8: đặt một buổi trùng một buổi giữa chuỗi lặp ở phòng khác thì bị từ chối', async () => {
  await mustBook({roomId: SEN, date: '2099-08-03', repeatWeekly: true, weeks: 3});
  await assertRejected({roomId: TRUC, date: '2099-08-10'}, PERSON_BUSY);
});

test('C9: tuần giữa chỉ có lịch đã hủy và lịch liền kề thì chuỗi lặp được tạo đủ', async () => {
  await mustBook({roomId: SEN, date: '2099-09-14', title: 'C9 đã hủy'});
  await cancel('C9 đã hủy');
  await mustBook({roomId: SEN, date: '2099-09-14', startTime: '10:00', endTime: '11:00'});
  const response = await app.book({roomId: TRUC, date: '2099-09-07', title: 'C9 chuỗi', repeatWeekly: true, weeks: 3});
  assert.equal(response.status, 201);
  const saved = (await app.listBookings()).filter((item) => item.title === 'C9 chuỗi');
  assert.deepEqual(saved.map((item) => item.date), ['2099-09-07', '2099-09-14', '2099-09-21']);
});

test('C10: phòng đã bị người khác đặt thì vẫn báo lỗi trùng phòng như cũ', async () => {
  await mustBook({roomId: TRUC, date: '2099-01-14', owner: 'Hà'});
  await assertRejected({roomId: TRUC, date: '2099-01-14'}, 'Phòng đã có người đặt trong giờ này');
  // Nam bận thêm phòng khác: câu báo lỗi trùng phòng không đổi.
  await mustBook({roomId: SEN, date: '2099-01-14'});
  await assertRejected({roomId: TRUC, date: '2099-01-14'}, 'Phòng đã có người đặt trong giờ này');
});

test('C10: chuỗi lặp vướng lịch cùng phòng vẫn đặt được các tuần còn trống', async () => {
  await mustBook({roomId: TRUC, date: '2099-10-12', title: 'C10 của Nam'});
  const series = {roomId: TRUC, date: '2099-10-05', title: 'C10 chuỗi', repeatWeekly: true, weeks: 3};
  const response = await assertRejected(series, 'Một số tuần đã có lịch đặt');
  assert.equal(response.body.partialConflict, true);
  assert.deepEqual(response.body.conflictDates, ['2099-10-12']);
  assert.equal((await app.book({...series, skipConflicts: true})).status, 201);
  const saved = (await app.listBookings()).filter((item) => item.title === 'C10 chuỗi');
  assert.deepEqual(saved.map((item) => item.date), ['2099-10-05', '2099-10-19']);
});

test('C11: hai yêu cầu đồng thời, hai phòng cùng giờ, chỉ một được nhận', async () => {
  const responses = await Promise.all([
    app.book({roomId: SEN, date: '2099-01-15'}),
    app.book({roomId: TRUC, date: '2099-01-15'}),
  ]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
  assert.equal((await onDate('2099-01-15')).length, 1);
});
