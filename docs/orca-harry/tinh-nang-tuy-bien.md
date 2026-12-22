# Orca Harry và Orca Dev: các tính năng đã tùy biến

Cập nhật: 22/12/2026. Nhánh `mobile-git-graph-screen` (workspace coffinfish), chưa push. Bản app mới nhất: **Orca Harry 0.0.78+10** (versionCode 51, gói `com.stably.orca.mobile.four`).

Tài liệu này giúp khi gộp code mới từ remote `origin-author`: biết mình đã sửa gì, nằm ở đâu, chỗ nào dễ xung đột.

## Ba nơi chứa code tùy biến

| Nơi | Chạy ở đâu | Ghi chú |
|---|---|---|
| **Trang mobile-web** (`build:mobile-web`) | Do PC phục vụ xuống điện thoại | Chỉ có khi điện thoại kết nối **Orca Dev (cổng 6799)**. Orca gốc (6768) phục vụ trang gốc nên không có. |
| **App Android** (APK, thư mục `mobile/`) | Trên điện thoại | Có với mọi computer: màn hình native, và lớp "shell" chèn nút hoặc điều khiển lên trang của PC (`MobileWebShellBarRoom.kt`, `BAR_WATCH_SCRIPT`, `MobileWebShellAttachments.kt`). |
| **Desktop** (`src/`, `build:electron-vite`) | Cửa sổ Orca Dev trên PC | Chỉ bản dev. |

Phần shell chèn vào trang gốc là phần **dễ vỡ nhất** khi Orca gốc đổi cấu trúc trang. Sau mỗi lần gộp code mới cần kiểm tra lại.

## Mobile

### Git Graph
- Màn hình Git Graph trên điện thoại hiển thị **tất cả nhánh**.
- Tùy chọn hiện nhánh remote (mặc định tắt) và hiện worktree (mặc định bật). Nhánh đang được checkout ở worktree khác có huy hiệu riêng.
- Ô chọn nhánh (combobox) có tìm kiếm, nhánh local xếp trước.
- Nút về commit hiện tại (HEAD), dòng đó nháy sáng khoảng 1,2 giây.
- Mở được từ menu session (nhảy đến nhánh của session) và từ menu repo (nhảy đến nhánh gốc). Back quay về đúng màn hình trước, không về Source Control.
- **Đổi tên remote** (`git remote rename`), ngoài việc sửa URL như trước.

### Nút Recent và bảng Recent
- Nút Recent luôn nằm **thứ 2 từ phải** trên mọi thanh trên cùng; màn hình không có nút nào bên phải thì Recent ở góc phải. Nút này do shell chèn nên có cả trên Orca gốc.
- Nút mờ đi cùng thanh trên khi workspace đang tải.
- Nút ẩn khi xem ảnh toàn màn hình.
- Ba tab:
  - **Bots first** (mặc định): bot ở trên, session gom theo repo.
  - **By computer**: theo computer, trong đó bot trước rồi đến repo. Bấm vào tên computer thì mở trang computer đó.
  - **Timeline**.
- Mỗi computer có màu riêng, cố định theo host id. Màu này dùng chung ở Recent, Feed và Agents.
- Không còn dòng riêng cho Agent history và Git Graph. Hai mục này mở từ **menu của repo**.
- Repo vẫn được giữ trong danh sách cho đến khi người dùng xóa khỏi Recent.
- Các nút **Home** (về Feed), **Agents**, **Bots**, **Xóa lịch sử Recent** (có xác nhận).
- Sửa lỗi: mở session từ Recent rồi bấm Back thì về đúng danh sách.

### Danh sách workspace và màn hình computer
- Gộp các nhánh và worktree của cùng một git repo thành một project (tùy chọn, mặc định bật). Workspace do bot tạo có huy hiệu bot.
- Mỗi dòng workspace có biểu tượng session hoặc terminal kèm số lượng, và nút nhanh Agent history, Git Graph, File.
- Dòng session:
  - Tên giống Agent history: tên Claude tự đặt hoặc tên đặt bằng `/rename`.
  - **Dòng thứ hai** chữ nhỏ kiểu 9remote: ⑂ nhánh · giờ (HH:MM nếu trong ngày) · dung lượng MB.
  - Nút ⋮ sát mép phải.
  - Chấm xanh khi session đang chạy, chấm xám khi không. Chấm nhỏ bằng chấm của nhánh; nhánh chỉ xanh khi có thứ đang chạy thật.
  - Tự cập nhật, kèm nút refresh.
- Hiệu ứng khi chạm và nhấn giữ rõ hơn.

### Menu session (ở Recent, màn hình computer và danh sách session)
- Mở Git Graph ở nhánh của session.
- **Copy session ID** (đầu menu hiện 8 ký tự đầu của ID và dung lượng).
- **Copy lệnh resume**, ví dụ `claude --resume <id>`.
- **Xóa lịch sử**: xóa file transcript thật của agent (ví dụ file `.jsonl` của Claude) qua lệnh `aiVault.deleteSession` của host. Phải xác nhận 2 lần. Có cả ở màn hình Agent history (nhấn giữ). Host desktop chuyển file vào Thùng rác thay vì xóa hẳn.
- **Đóng session**: phải xác nhận 2 lần.
- Session do bot tạo có huy hiệu, tên bot và cảnh báo riêng trước khi xóa hoặc đóng.

### Thông tin session
- Session ID xem và copy được, dung lượng MB, giờ của lần nhắn (prompt) cuối.
- **Your prompts** (kiểu 9remote):
  - Nút danh sách ở đầu mọi màn hình chat, cả session lẫn bot.
  - Mỗi dòng có số thứ tự, giờ, prompt và dòng trả lời. Bấm để nhảy tới tin nhắn đó.
  - Có nút copy, và nút đưa prompt vào ô soạn để gửi lại (không tự gửi).

### Claude code mode
- Tạo session mới bằng mục "Claude · Code mode" trong bảng mở tab mới.
- Mở và chat tiếp được session code mode do công cụ khác tạo.
- Biểu tượng code mode thay cho biểu tượng Claude ở mọi nơi: danh sách session, Recent, màn hình computer, đầu màn hình chat, tab. Trên desktop: thanh tab, đầu pane, thanh bên.
- Khi resume một session khác mode thì có cảnh báo: tiếp tục thì chuyển sang đúng mode của session cũ, hủy thì không đổi gì.
- Bot không tự bật code mode.

### Hàng phím Terminal 2 tầng (giống 9remote)
- Bật mặc định. Tắt và bật ở **Cài đặt > Terminal > Key row > Two-row key pad**, hoặc nút thanh trượt góc dưới trái của hàng phím. Menu của màn hình Terminal có mục mở thẳng phần cài đặt phím.
- **Trang cố định:**
  - Hàng 1: ESC (giữ = bảng NUM), ^C (giữ = ^D), ⌫WORD, / (giữ = \), ↑, **DEL**, PGUP.
  - Hàng 2: TAB (giữ = ⇧TAB), CTRL, ALT, ←, ↓, →, PGDN.
- **Bảng NUM** từ 0 đến 20. Có tùy chọn tự Enter sau khi chọn số.
- **Trang riêng** (tối đa 10):
  - Thêm phím vào vị trí bất kỳ, nhấn giữ rồi kéo sang hàng hoặc trang khác.
  - Thêm, xóa, sắp xếp lại trang; trang cố định ẩn được, có nút đặt lại.
- Sửa lỗi: DEL không xóa khi ở cuối dòng (nay gửi `ESC [3~`), mũi tên ^← to bằng ^→.

### Xem ảnh đính kèm
- Vuốt ngang chuyển ảnh, dừng ở ảnh đầu và ảnh cuối.
- Hiện số thứ tự "n / N", tự cập nhật khi xóa ảnh.
- Nút Xóa ảnh có xác nhận; xóa hết thì đóng màn hình xem.
- Trên Orca gốc, phần này do shell của app vẽ thêm. Ảnh trong tin nhắn đã gửi chỉ có ẩn nút Recent.

## Desktop (Orca Dev)
- Biến `ORCA_DEV_WS_PORT` cho bản dev chưa đóng gói, để phục vụ điện thoại thẳng ở cổng 6799 (`main-process-runtime-launch.ts`).
- WM_CLASS riêng `orca-dev`, để thanh taskbar không gộp chung với bản gốc. Biểu tượng có chữ "D".
- Thanh bên gộp các project dùng chung một git repo (tùy chọn, mặc định bật, chỉ thay đổi cách hiển thị).
- Huy hiệu bot cho workspace do bot tạo (`WorktreeCardBotBadge.tsx`).
- Biểu tượng code mode ở thanh tab, đầu pane, thanh bên và hộp xem trước terminal.

## Ngoài code (máy hai-pc)
- `orca-dev`, `orca-dev --headless`, `orca-dev --stop`: mở Orca Dev có cửa sổ hoặc chạy ngầm (dịch vụ `orca-dev-host.service`, cổng 6799).
- `orca-gui`, `orca-gui --headless`: mở Orca gốc có cửa sổ hoặc chạy ngầm (cổng 6768).
- Workspace mới đặt ở `/media/EXT4_SSD/orca-workspaces`.

## Commit chính (theo thứ tự)
`e09a1535cac`, `b174766d3ca`, `406d3f5f098`, `7d2db686b90`, `9d81808af14` (vòng Recent, Git Graph, code mode đầu tiên) · `55e749d4cbe` (thông tin session, Your prompts) · `2b26310bc34`, `a184f00f4c9` (hàng phím 2 tầng) · `6a13f7adeca` (code mode) · `6c0cf5ee425` (gộp repo, huy hiệu bot trên desktop) · `d9a5bf325b7` (NUM), `aa4c2a361a5` (nút trong Recent) · `4008da88189` (sửa Back, bản +8) · vòng +9 tới `89d9cf79b29` · `4064ae10311` (xem ảnh, bản +10).

## Lưu ý khi gộp từ origin-author
- Các vùng dễ xung đột:
  - `mobile/src/navigation`, `recent-screens.ts`, `mobile/src/terminal/...`, các file `en.json`;
  - phần shell Android (`MobileWebShell*.kt`);
  - thanh bên desktop (`WorktreeCard*`);
  - `main-process-runtime-launch.ts`.
- Trang mobile-web có giới hạn 235 asset; bản +9 đang dùng 232.
- Sau khi gộp:
  - Chạy lại typecheck (`NODE_OPTIONS=--max-old-space-size=8192`, mobile dùng `--compiler=bun`), test và kiểm tra bản dịch.
  - Build `build:electron-vite`, `build:mobile-web` và APK (tăng +N).
  - Thử lại các phần shell chèn vào trang trên Orca gốc.
