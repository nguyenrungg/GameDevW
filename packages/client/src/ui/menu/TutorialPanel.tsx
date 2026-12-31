import { useEffect, useRef, useState, type ReactNode } from "react";
import { awakenedAbout, awakenedSkills, duties, dutyIds, matchConfig as c, officeMap, professionIds, professions, roomConfig, skills, weapons, type ProfessionId } from "@its/shared";
import { Icon, type IconName } from "./icons.tsx";
import { Modal } from "./Modal.tsx";

const CODES: [code: string, key: string, text: string][] = [
  ["KeyW", "W", "Tiến"], ["KeyA", "A", "Sang trái"], ["KeyS", "S", "Lùi"], ["KeyD", "D", "Sang phải"], ["ShiftLeft", "Shift", "Chạy nhanh, có giới hạn"], ["Space", "Space", "Nhảy"],
  ["KeyC", "C", "Giữ để ngồi: đi chậm, không tiếng động"], ["KeyE", "E", "Làm nhiệm vụ, nhặt đồ, giữ để cứu"], ["KeyQ", "Q", "Dùng vật phẩm"], ["KeyG", "G", "Dùng kỹ năng của nghề"], ["KeyH", "H", "Điều tra nghề thật (chỉ Điều tra viên)"], ["KeyV", "V", "Giữ để kiểm tra trạm: nhiệm vụ, khóa, dấu vết"], ["KeyR", "R", "Phá hoại (chỉ Gián điệp)"], ["KeyX", "X", "Kỹ năng thức tỉnh (chỉ Gián điệp, khi Boss thoát)"],
];

/** Every key lights up when it is pressed, so a player can try them before the first match. */
function Controls({ onPractice }: { onPractice(): void }) {
  const [tried, setTried] = useState<ReadonlySet<string>>(new Set());
  const pad = useRef<HTMLDivElement>(null);
  // A dialog that opens gives the focus to whatever carries this attribute; React does not write it into the page.
  useEffect(() => { pad.current?.setAttribute("autofocus", ""); pad.current?.focus(); }, []);
  const add = (code: string) => setTried((s) => new Set(s).add(code));
  const total = CODES.length + 1, done = tried.size;
  return (
    <>
      <p>Bấm thử từng phím. Phím nào nhận được sẽ sáng lên.</p>
      <div ref={pad} className="keypad" tabIndex={0} role="group" aria-label="Vùng thử phím" onPointerDown={(e) => { if (e.button === 0) add("Mouse0"); }}
        onKeyDown={(e) => { if (e.target === e.currentTarget && CODES.some(([code]) => code === e.code)) { e.preventDefault(); add(e.code); } }}>
        {CODES.map(([code, key, text]) => <div key={code} className={tried.has(code) ? "hit" : ""}><kbd>{key}</kbd>{text}</div>)}
        <div className={tried.has("Mouse0") ? "hit" : ""}><kbd>Chuột trái</kbd>Tấn công</div>
        <div><kbd>Chuột</kbd>Xoay camera và ngắm</div>
        <div><kbd>Tab</kbd>Giữ để xem bản đồ và nhiệm vụ</div>
        <div><kbd>M</kbd>Bản đồ lớn</div>
        <div><kbd>P</kbd>Người chơi</div>
        <div><kbd>Enter</kbd>Trò chuyện</div>
      </div>
      <p role="status">{done === total ? "Bạn đã thử hết các phím." : `Đã thử ${done}/${total}.`}</p>
      <button type="button" className="line" onClick={onPractice}><Icon name="run" />Vào bản đồ tập một mình</button>
    </>
  );
}

function Professions() {
  const [id, setId] = useState<ProfessionId>("programmer");
  return (
    <>
      <p>Bạn tự chọn nghề trong phòng chờ. Mỗi nghề có tối đa hai người. Bạn có thể khai một nghề khác để đánh lừa mọi người.</p>
      <div className="jobs" role="group" aria-label="Các nghề">{professionIds.map((p) => <button key={p} type="button" aria-pressed={p === id} onClick={() => setId(p)}>{professions[p].name}</button>)}</div>
      <p className="tell"><b>{professions[id].name}</b>{professions[id].about}. Khi làm nhiệm vụ đúng chuyên môn, bạn được xem gợi ý. Nhiệm vụ của nghề khác bạn vẫn làm được.</p>
      <p className="tell"><b>Kỹ năng: {skills[id].name}</b>{skills[id].about} Mỗi trận dùng được {c.skills[id].charges} lần, cách nhau {c.skills[id].cooldown} giây.</p>
      <p>Hãy kiểm tra trước khi tin: khóa, chỗ vừa sửa và dấu vết đều có thể bị làm giả. Giữ V cạnh trạm trong {c.inspectTime} giây để xem kỹ.</p>
    </>
  );
}

const ATTACKS: { id: "slam" | "charge" | "pulse"; name: string; tip: string }[] = [
  { id: "slam", name: "Giáng đòn", tip: "Lùi ra xa ngay khi Boss giơ tay." }, { id: "charge", name: "Lao tới", tip: "Bước sang ngang, đừng chạy thẳng." }, { id: "pulse", name: "Xung năng lượng", tip: "Ra khỏi vùng đỏ hoặc nấp sau vật cản." },
];
function Boss() {
  const [at, setAt] = useState(0);
  const a = ATTACKS[at]!, rule = c.boss.attacks[a.id];
  return (
    <>
      <p><b>{c.boss.name}</b> bị nhốt sau ba cánh cổng ở cuối hành lang đông. Chỉ Gián điệp thả được Boss. Nếu đội xong mọi nhiệm vụ chính trước lúc đó thì thắng luôn. Boss nhìn, nghe tiếng chân, tiếng súng và tìm quanh nơi thấy bạn lần cuối.</p>
      <p>Lúc đầu giáp chặn {c.boss.armor * 100}% sát thương. Mỗi nhiệm vụ chính hoàn thành làm giáp yếu đi. Lựu choáng giữ Boss đứng yên {c.grenade.bossStun} giây.</p>
      <div className="jobs three" role="group" aria-label="Đòn của Boss">{ATTACKS.map((x, i) => <button key={x.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>{x.name}</button>)}</div>
      <p className="tell"><b>Báo trước {rule.windup.toLocaleString("vi-VN")} giây</b>Sát thương {rule.damage}/{c.maxHp} máu, có từ giai đoạn {rule.stage}. {a.tip}</p>
    </>
  );
}

function Awakening() {
  const [id, setId] = useState<ProfessionId>("programmer");
  return (
    <>
      <p>Khi Boss thoát ra, mọi Gián điệp thức tỉnh và ai cũng thấy họ là ai. {awakenedAbout.replace("của bạn", "của họ")} Họ và Boss không làm hại nhau.</p>
      <div className="jobs" role="group" aria-label="Các nghề">{professionIds.map((p) => <button key={p} type="button" aria-pressed={p === id} onClick={() => setId(p)}>{professions[p].name}</button>)}</div>
      <p className="tell"><b>{awakenedSkills[id].name}</b>{awakenedSkills[id].about} Hồi sau {c.awakening.skills[id].cooldown} giây.</p>
      <p className="tell"><b>Cách chống</b>{awakenedSkills[id].counter}</p>
      <p>Mỗi kỹ năng có {c.awakening.cast.toLocaleString("vi-VN")} giây chuẩn bị. Đánh trúng lúc đó là kỹ năng bị ngắt. Lựu choáng cũng phá mọi hiệu ứng.</p>
    </>
  );
}

const li = (...items: ReactNode[]) => <ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
const minutes = (s: number) => `${s} giây`;

export function TutorialPanel({ onClose, onPractice }: { onClose(): void; onPractice(): void }) {
  const [at, setAt] = useState(0);
  const pages: { title: string; icon: IconName; body: ReactNode }[] = [
    { title: "Điều khiển", icon: "mouse", body: <Controls onPractice={onPractice} /> },
    { title: "Nghề IT", icon: "chip", body: <Professions /> },
    { title: "Role", icon: "person", body: <>
      <p>Trong sảnh chờ, mỗi trận bạn nhận {c.duties.offered} Role ngẫu nhiên. Tới trạm chọn Role hoặc bấm nút Role, chọn một rồi xác nhận; chưa xác nhận thì chưa sẵn sàng được. Đổi được trong ba Role đó tới khi sẵn sàng. Chỉ mình bạn biết Role của mình tới khi hết trận.</p>
      {li(...dutyIds.map((d) => <><b>{duties[d].name}</b>: {duties[d].about}</>))}
      <p>Mọi người chọn Role trước khi chia phe, nên Role không cho biết ai là Gián điệp.</p>
    </> },
    { title: "Nhiệm vụ", icon: "mission", body: <>
      <p>Giữ Tab để xem việc cần làm và chỗ làm. Có năm dạng:</p>
      {li(<><b>Trả lời tại máy</b>: đọc code, cấu hình mạng, phân tích dữ liệu, bảo mật.</>, <><b>Sửa bằng tay</b>: nối dây, bật cầu dao đủ tải, vặn núm đúng thông số.</>, <><b>Thay linh kiện</b>: danh sách ghi hai phòng trở lên, trong đó có một phòng sai. Nhặt bằng E, đem về trạm, nhấn E để lắp. Mỗi lần mang được một linh kiện, gục thì rơi ra.</>, <><b>Lắp ráp máy</b>: gom đủ 2 hoặc 3 linh kiện khác nhau, ai đem về cũng được. Kéo từng món vào đúng khe, đúng thứ tự rồi bật thử.</>, <><b>Đi kiểm tra</b>: tới từng thiết bị và giữ V {c.inspectTime} giây, rồi về trạm trả lời.</>)}
      {li(<><b>Nhiệm vụ chính</b> làm giáp Boss yếu đi.</>, <><b>Nhiệm vụ phụ</b> để lại vật phẩm tại trạm.</>, <><b>Nhiệm vụ cá nhân</b> theo nghề thật của bạn, thưởng một vật phẩm.</>, "Một người trả lời, người khác xem và góp ý.", <>Trả lời sai phải chờ {minutes(c.tasks.wrongDelay)} và câu hỏi đổi.</>, "Trạm mất điện hoặc hỏng thì chưa làm được. Bật công tắc hoặc giữ E để sửa.")}
    </> },
    { title: "Boss", icon: "skull", body: <Boss /> },
    { title: "Phòng giam", icon: "lock", body: <>
      <p>Boss bị giữ bởi ba lớp. Trạng thái của chúng luôn hiện ở góc trái, và thiết bị có dấu vàng trên bản đồ.</p>
      {li(<><b>Nguồn điện</b>: máy phát và tủ ắc quy ở phòng máy phát.</>, <><b>An ninh</b>: máy chủ camera và bảng điều khiển cổng ở phòng an ninh.</>, <><b>Cửa phòng giam</b>: chỉ mở được khi cả hai lớp trên bị phá, sớm nhất là {minutes(c.containment.notBefore)} sau khi vào trận.</>, <>Cửa cần {c.containment.openTime} giây để mở. Giữ E {c.repairTime} giây ở một thiết bị hỏng để khôi phục lớp đó: cửa dừng ngay và tự đóng dần.</>)}
      <p>Phòng đông người thì phải phá nhiều thiết bị cùng lúc hơn.</p>
    </> },
    { title: "Thức tỉnh", icon: "bolt", body: <Awakening /> },
    { title: "Gián điệp", icon: "mask", body: <>
      <p>Phòng từ {roomConfig.minPlayers} người có Gián điệp: 1 người, 2 người khi phòng có từ 8, 3 người khi có từ 12. Gián điệp thuộc phe Boss và nhận ra nhau.</p>
      {li(<><b>Đánh dấu</b> một người để Boss biết vị trí gần đúng trong {minutes(c.spy.mark.time)}.</>, <><b>Làm hỏng thiết bị</b>: thiết bị ngừng sau {minutes(c.spy.jam.delay)}, đủ để rời đi.</>, <><b>Cắt điện</b> toàn bộ. Đèn khẩn cấp vẫn sáng yếu.</>, <><b>Che camera</b> của khu mình đang đứng trong {minutes(c.spy.cover.time)}.</>)}
      <p>Mục tiêu đầu tiên là thả Boss: phá đủ thiết bị của hai lớp, rồi đứng ở cửa phòng giam và nhấn E.</p>
      <p>Bấm R khi bạn là Gián điệp. Phụ kiện nghề không bao giờ cho biết ai là Gián điệp.</p>
    </> },
    { title: "Điều tra", icon: "search", body: <>
      <p>Không ai được trò chơi chỉ mặt. Hãy ghép các dấu hiệu:</p>
      <p>Có {officeMap.cameras.length} camera. Xem chúng ở màn hình giám sát tại sảnh, phòng làm việc hoặc phòng an ninh bằng phím E. Lúc xem bạn đứng yên và vẫn bị tấn công. Khu mất điện thì camera ở đó tắt.</p>
      {li("Ai ở gần thiết bị ngay trước khi nó hỏng?", "Người khai nghề mạng có làm được việc của nghề mạng không?", "Ai luôn đứng một mình lúc mất điện?", "Người chơi đã thành Ghost biết Gián điệp là ai, nhưng không nói được với người sống.")}
    </> },
    { title: "Họp và bỏ phiếu", icon: "vote", body: <>
      {li(<>Đến điểm họp và bấm E. Mỗi người gọi được {c.meeting.each} lần mỗi trận (Phát ngôn viên {c.duties.speaker.meetings} lần), sau {minutes(c.meeting.notBefore)} đầu tiên.</>, <>Mọi người có {minutes(c.meeting.time)} để nhắn tin và bỏ phiếu. Bạn có thể chọn “Không loại ai”.</>, "Người nhiều phiếu nhất bị loại và thành Ghost. Hòa phiếu thì không ai bị loại.", ...(c.meeting.tellSide ? ["Kết quả cho biết người bị loại có phải Gián điệp không."] : ["Không ai được cho biết người bị loại thuộc phe nào.", "Danh sách không cho biết ai đã chết. Phiếu cho người đã chết vẫn được tính."]), "Loại nhầm người sẽ làm đội yếu đi trước Boss.", "Khi Boss đã thoát ra thì không họp được nữa.")}
    </> },
    { title: "Thắng và thua", icon: "flag", body: <>
      {li(<><b>Boss còn bị nhốt</b>: phe thường thắng ngay khi xong mọi nhiệm vụ chính.</>, <><b>Boss đã thoát</b>: phe thường phải tiêu diệt Boss và còn ít nhất một người. Gián điệp còn sống hay không không quan trọng.</>, <><b>Phe Boss và Gián điệp thắng</b> khi phe thường không còn ai đứng vững.</>, <>Trận không giới hạn thời gian.</>)}
      <p>Hết máu thì bạn gục trong {minutes(c.downedTime)}. Đồng đội giữ E {minutes(c.reviveTime)} để cứu, chỉ {minutes(c.reviveTimeWithKit)} nếu có bộ cứu hộ. Quá hạn, bạn thành Ghost. Không có thông báo nào khi một người gục: hãy tự nhìn, hoặc nghe tiếng kêu cứu ở gần. Người gục nhấn E để kêu, hoặc nhắn tin.</p>
      <p>Mỗi người mang một vũ khí ({Object.values(weapons).map((w) => w.name.toLowerCase()).join(", ")}) và một vật phẩm.</p>
    </> },
  ];
  const page = pages[at]!;
  return (
    <Modal title="Hướng dẫn" icon="cap" wide onClose={onClose}>
      <div className="lesson">
        <nav aria-label="Các phần">{pages.map((p, i) => <button key={p.title} type="button" aria-current={i === at ? "step" : undefined} onClick={() => setAt(i)}><Icon name={p.icon} />{p.title}</button>)}</nav>
        <article key={at}>
          <h3><small>{at + 1}/{pages.length}</small>{page.title}</h3>
          {page.body}
          <footer>
            <button type="button" className="line" disabled={at === 0} onClick={() => setAt(at - 1)}><Icon name="back" />Trước</button>
            {at < pages.length - 1 ? <button type="button" className="line bright" onClick={() => setAt(at + 1)}>Tiếp<Icon name="chevron" /></button> : <button type="button" className="line bright" onClick={onClose}>Đã hiểu</button>}
          </footer>
        </article>
      </div>
    </Modal>
  );
}
