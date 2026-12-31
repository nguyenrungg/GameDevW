import type { Quality, Settings } from "../../settings.ts";
import { Modal } from "./Modal.tsx";

export const KEYS: [string, string][] = [
  ["W A S D", "Di chuyển"], ["Chuột", "Xoay camera"], ["Shift", "Chạy nhanh"], ["Space", "Nhảy"], ["C (giữ)", "Ngồi"], ["Chuột trái", "Tấn công"],
  ["E", "Làm nhiệm vụ, nhặt, giữ để cứu"], ["Q", "Dùng vật phẩm"], ["R", "Phá hoại (Gián điệp)"], ["H", "Điều tra nghề thật (Điều tra viên)"], ["G", "Kỹ năng nghề"], ["V (giữ)", "Kiểm tra thiết bị"], ["X", "Kỹ năng thức tỉnh"], ["Tab (giữ)", "Thông tin trận, nhiệm vụ"],
  ["M", "Bản đồ lớn"], ["P", "Người chơi"], ["T", "Thu gọn nhiệm vụ"], ["Enter", "Trò chuyện"], ["F1", "Bảng phím"], ["Esc", "Mở menu"],
];
const QUALITIES: [Quality, string, string][] = [["low", "Thấp", "Máy văn phòng"], ["medium", "Trung bình", "Cân bằng"], ["high", "Cao", "Nhiều chi tiết"]];

/** The page can only enter full screen right after a click, so this is called from click handlers. */
export function goFullscreen(on: boolean): void {
  if (on === (document.fullscreenElement !== null)) return;
  // Some browsers refuse; the game works in a window as well.
  void (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {});
}

export function SettingsModal({ settings, onChange, onClose }: { settings: Settings; onChange(next: Settings): void; onClose(): void }) {
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => onChange({ ...settings, [key]: value });
  const percent = (key: "volume" | "effects" | "ambience" | "scale", text: string, min = 0) => (
    <label className="slide">
      <span>{text}</span>
      <input type="range" min={min} max={1} step={0.05} value={settings[key]} style={{ "--fill": `${((settings[key] - min) / (1 - min)) * 100}%` } as React.CSSProperties} onChange={(e) => set(key, Number(e.target.value))} />
      <output>{Math.round(settings[key] * 100)}%</output>
    </label>
  );
  const check = (key: "invertY" | "showStats" | "reduceMotion", text: string) => <label className="switch"><span>{text}</span><input type="checkbox" checked={settings[key]} onChange={(e) => set(key, e.target.checked)} /></label>;
  return (
    <Modal title="Cài đặt" icon="gear" wide onClose={onClose}>
      <div className="two">
        <section>
          <h3>Hình ảnh</h3>
          <fieldset className="choice">
            <legend>Chất lượng</legend>
            {QUALITIES.map(([id, text, about]) => <label key={id}><input type="radio" name="quality" checked={settings.quality === id} onChange={() => set("quality", id)} /><b>{text}</b><small>{about}</small></label>)}
          </fieldset>
          {percent("scale", "Độ phân giải 3D", 0.5)}
          <label className="switch"><span>Toàn màn hình</span><input type="checkbox" checked={settings.fullscreen} onChange={(e) => { set("fullscreen", e.target.checked); goFullscreen(e.target.checked); }} /></label>
          {check("reduceMotion", "Giảm hiệu ứng chuyển động")}
          {check("showStats", "Hiện thông số")}
          <h3>Âm thanh</h3>
          {percent("volume", "Âm lượng chung")}
          {percent("effects", "Tiếng động")}
          {percent("ambience", "Tiếng nền")}
        </section>
        <section>
          <h3>Điều khiển</h3>
          <label className="slide">
            <span>Độ nhạy chuột</span>
            <input type="range" min={0.2} max={3} step={0.1} value={settings.sensitivity} style={{ "--fill": `${((settings.sensitivity - 0.2) / 2.8) * 100}%` } as React.CSSProperties} onChange={(e) => set("sensitivity", Number(e.target.value))} />
            <output>{settings.sensitivity.toFixed(1)}</output>
          </label>
          {check("invertY", "Đảo trục dọc")}
          <dl className="keys">{KEYS.map(([key, text]) => <div key={key}><dt>{key}</dt><dd>{text}</dd></div>)}</dl>
          <h3>Ngôn ngữ</h3>
          <fieldset className="choice pair">
            <legend className="sr-only">Ngôn ngữ</legend>
            <label><input type="radio" name="language" checked readOnly /><b>Tiếng Việt</b></label>
            <label className="off"><input type="radio" name="language" disabled /><b>English</b><small>Sắp ra mắt</small></label>
          </fieldset>
        </section>
      </div>
      <p className="note">Cài đặt được lưu trên trình duyệt này.</p>
    </Modal>
  );
}
