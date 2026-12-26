# Orca Harry và Orca Dev: các tính năng đã tùy biến

Cập nhật: 25/12/2026. Nhánh `mobile-git-graph-screen` (workspace coffinfish), chưa push. Dựa trên Orca gốc **1.4.318**, giao thức daemon v75. Bản app mới nhất: **Orca Harry 0.0.81+9** (versionCode 61, gói `com.stably.orca.mobile.four`).

Tài liệu này giúp khi gộp code mới từ remote `origin-author`: biết mình đã sửa gì, nằm ở đâu, chỗ nào dễ xung đột.

## Ba nơi chứa code tùy biến

| Nơi                                         | Chạy ở đâu                             | Ghi chú                                                                                                                                                                          |
| ------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Trang mobile-web** (`build:mobile-web`)   | Do PC phục vụ xuống điện thoại         | Có khi điện thoại kết nối **Orca Dev (cổng 6799)** hoặc **Orca Stable (cổng 6768)**, theo code mà mỗi bản đã build. Orca gốc (AppImage) phục vụ trang gốc nên không có.          |
| **App Android** (APK, thư mục `mobile/`)    | Trên điện thoại                        | Có với mọi computer: màn hình native, và lớp "shell" chèn nút hoặc điều khiển lên trang của PC (`MobileWebShellBarRoom.kt`, `BAR_WATCH_SCRIPT`, `MobileWebShellAttachments.kt`). |
| **Desktop** (`src/`, `build:electron-vite`) | Cửa sổ Orca Dev và Orca Stable trên PC | Stable nhận code từ dev qua `orca-stable-update`.                                                                                                                                |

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

- Nút Recent luôn nằm **thứ 2 từ phải** trên mọi thanh trên cùng; màn hình không có nút nào bên phải thì Recent ở góc phải.
  - Trên trang của bản mình, trang tự vẽ nút này. Trên trang của Orca gốc hoặc bản mình cũ, shell trong APK vẽ đè lên thanh.
  - Shell chỉ hiện nút khi vị trí đã đứng yên (`MobileWebShellBarRoom.kt`, `ShellRecentButton.tsx`), nên nút không còn nhảy lúc màn hình đang mở.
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
- Trang của host không có màn hình Home, nên các nút này và dòng của computer khác phải nhờ app mở (`use-recent-navigation.web.ts`). Đường dẫn lạ hiện "This screen could not be opened" với nút về Home.
- App chỉ giao cho trang mỗi giá trị tối đa 16 KB. Danh sách dài hơn được app chia sang khóa thứ hai `orca:recentScreensMore` (`recent-screens-split.ts`); trang không tự chia, và mọi thay đổi đều sửa trên bản đang lưu để không ghi đè danh sách đầy đủ.
- **Computer offline** (Harry gọi bảng này là "màn hình gần đây"):
  - Dòng "Offline since …" kèm nút Reconnect; mọi dòng của computer đó mờ đi, không mở được, và tự sáng lại khi kết nối lại. Menu ⋯ của dòng mờ chỉ còn Copy và Remove.
  - Chỉ coi là offline sau 5 giây mất kết nối (10 giây nếu từ lúc mở app chưa kết nối được lần nào). Giờ điện thoại ngủ không tính (`host-offline-track.ts`).
  - App theo dõi kết nối (`HostOfflineTracker.tsx`) rồi chia sẻ cho trang của host qua khóa `orca:hostOffline`, gồm cả tên các computer. Trang chỉ ghi vào khóa này để nhờ app kết nối lại.
- **Chấm ở đầu dòng là trạng thái session**: xanh khi đang chạy, xám khi nghỉ, dấu hỏi cam khi chờ trả lời. Màu của computer chỉ còn ở tên. **Chấm cam cạnh tên bot** là chuyện khác: bot có Item đang chờ Harry, giống chấm ở đầu trang chat.
  - Mở Recent từ màn hình nào cũng có trạng thái: khi bảng mở, `RecentHostReads.tsx` đọc danh sách của từng computer đang kết nối (10 giây một lần, danh sách bot 20 giây), đóng bảng thì thôi. Không gọi computer đang mất kết nối. Dữ liệu quá 1 phút hoặc chưa đọc được thì để trống.
  - Trang của host chỉ nói chuyện được với computer của nó, nên nó nhờ app đọc các computer còn lại qua khóa `orca:hostOffline` (`watch`, `statuses`; app đọc trong `RecentStatusRelay.tsx`). App cũ không trả lời thì các dòng đó để trống.
  - Dòng bot hiện ảnh đại diện thật (`RecentBotPicture.tsx`), chữ cái chỉ hiện lúc ảnh chưa tải xong hoặc ảnh tải lên của bot ở computer khác.
  - Trang tính màu computer từ mọi computer đã ghép, như app; trước đây nó chỉ biết một computer nên hai máy có thể trùng màu.
- **Ghim (Pin)**: chỉ trong menu ⋯ của dòng và của repo. Dòng ghim nằm ở nhóm **Pinned** trên cùng của cả ba tab, có dấu ghim, theo thứ tự ghim, không lặp lại bên dưới. Repo ghim thì các dòng của nó đi theo.
  - Lưu ở khóa riêng `orca:recentPins` (`recent-pins.ts`) nên xóa lịch sử, giới hạn 50 dòng và trang của host cũ không làm mất. Tối đa 16.000 ký tự, đầy thì báo.
  - Workspace đã bị xóa thì dòng mờ đi, ghi "No longer on this computer", chỉ còn bỏ ghim và chép. Chat được mở tiếp vẫn là dòng ghim cũ; agent trong terminal mở tiếp cũng vậy khi biết ID phiên của nó (xem gộp dòng).
- **Một phiên chỉ có một dòng trên mỗi computer** (`recent-session-merge.ts`). Tab đang mở, dòng điện thoại từng mở và phiên mở lại từ Agent history gộp lại theo **ID phiên của agent**, không theo tên, nên hai phiên trùng tên vẫn là hai dòng. Chưa biết ID thì không gộp. Cùng phiên trên hai computer là hai dòng.
  - Dòng gộp mở tab đang chạy; nhiều tab cùng chạy một phiên thì mở tab hoạt động gần nhất, các tab khác vào từ màn hình repo. Một dòng được ghim thì dòng gộp vẫn ghim. Bỏ ghim, Remove và Undo áp dụng cho mọi dòng đã gộp.
- **Nhãn trạng thái phiên** (`recent-open-panes.ts`): **Closed** khi danh sách tab vừa đọc của computer không còn phiên đó; **Agent ended** khi terminal còn mở nhưng agent đã thoát. Computer mất kết nối, chưa đọc được hoặc dữ liệu quá 1 phút thì không ghi nhãn. Agent bị kill bằng tín hiệu thì host không báo, dòng vẫn như đang mở.
  - Vuốt phải sang trái trên dòng Closed thì hỏi "Remove from Recent?". Chỉ bỏ dòng, không xóa transcript. Dòng ghim thì bỏ luôn ghim.
- **Vuốt trái sang phải: Remove from recent**, nền xám, không hỏi, có **Undo** 10 giây trả dòng về chỗ cũ. Không đóng phiên. Phiên còn mở thì dòng vẫn được liệt kê và app báo "Still listed: its session is open". Dòng ghim và dòng chưa được ghi vào Recent không vuốt được hướng này.

### Phần app vẽ bù cho Orca cũ hoặc bản gốc

- Nút do app vẽ thêm lên trang của host có **màu vàng**: nút Recent, nút Remove image và bộ đếm n / N khi xem ảnh. Nút do trang tự vẽ giữ màu thường.
- Phần không tô màu được (nút của trang bị dời sang cạnh Back, vuốt giữa các ảnh, ghi chat vào Recent) thì báo bằng một dòng ngắn dưới thanh trên cùng, khoảng 6 giây, một lần cho mỗi bản trang của host.
- **Nhấn giữ nút vàng** để xem vì sao vàng, phiên bản Orca của computer và danh sách phần bù. Danh sách này cũng có ở **Edit computer > Added by the app**.
- Danh sách làm lại từ đầu khi host đổi bản trang, và mất khi trang mới đã có đủ. Code: `shell-fill-ins.ts`, `ShellFillInSheet.tsx`, `use-shell-fill-in-notice.ts`. iOS không đánh dấu nút Recent, vì ở đó app không biết trang đã có nút hay chưa.

### Phiên bản Orca của computer

- Chữ nhỏ màu xám ngay sau tên computer. Thiếu chỗ thì phiên bản bị cắt trước, tên giữ nguyên. Computer offline thì hiện phiên bản biết lần cuối, mờ đi.
- Chỗ hiện: danh sách Computers ở Feed và bảng nhấn giữ của nó, tên computer ở Recent (By computer), đầu menu của dòng và của repo ở Recent, menu ⋯ của màn hình computer, menu project, menu workspace, menu session, menu tiêu đề của chat và terminal, menu dòng ở tab Agents, và mục Orca version trong Edit computer. Dòng Bots và Active ở Feed không có vì chật.
- Cách đọc: `1.4.318` là bản chính thức; `1.4.318 · dev e43fc70` và `1.4.318 · stable 7e2eb90` là bản tự build có gửi nhãn; `1.4.318 · self-built` là bản tự build cũ, chưa gửi nhãn.
- Nhãn lấy từ `status.get` lúc kết nối, trường `appBuild` (`app-build.ts`, `build-label.mjs`); không hỏi thêm host. Tên bản theo nhánh lúc build: nhánh kết thúc bằng `stable` là "stable", còn lại là "dev". App chia sẻ cho trang qua khóa `orca:hostVersions` (`host-versions.ts`).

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
- **Bỏ dự án và xóa workspace** (cần host có khả năng `mobile.project-removal.v1`; host cũ thì các mục mới không hiện):
  - **Remove project** có trong menu ⋮ của nhóm dự án và menu của thư mục chính. Chỉ bỏ khỏi Orca, file vẫn còn trên máy. Hộp xác nhận ghi đường dẫn, số workspace và số terminal sẽ đóng; có agent đang chạy hoặc đang chờ thì cảnh báo và hỏi thêm một lần. Bảng Recent không có mục này vì một nhóm ở đó có thể gồm nhiều computer.
  - **Delete** chỉ dành cho worktree phụ còn trên ổ đĩa: ghi rõ sẽ xóa thư mục thật, hiện đường dẫn, báo số thay đổi chưa commit hoặc báo không kiểm tra được. Thư mục chính không có Delete.
  - **Remove from list** thay Delete khi thư mục hoặc repo gốc không còn. Lệnh riêng `worktree.forget` chỉ xóa bản ghi, không đụng ổ đĩa. Không dùng cờ của `worktree.rm` vì host cũ sẽ bỏ qua cờ và xóa thật.
  - Dòng mất thư mục hiện tên thư mục cuối của đường dẫn, kèm nhãn "Folder not found", "Project folder not found" hoặc "Folder can't be reached now". Trường hợp cuối là ổ chưa gắn hoặc không đọc được (`folder-presence.ts`), khi đó không có mục xóa nào.
- Khi computer offline, giờ mất kết nối và nút Reconnect nằm ở một dòng riêng dưới thanh trên cùng, không đè lên nút Recent.
- Từ 1.4.318, màn hình computer **giữ dòng của mình** (`WorktreeListRow`, `HostSectionHeader`), không dùng dòng "Simple" của Orca gốc. Có thêm phần của Orca gốc: gom workspace không đụng tới trong 48 giờ vào dòng "N more", và tự bỏ dấu chưa đọc khi mở workspace.
- Mục **This phone** (gộp nhánh theo repo) trong bảng Workspace options chỉ hiện ở màn hình computer, nơi nó có tác dụng.

### Home

- Danh sách Sessions và Workspaces dùng dòng "Simple" của Orca gốc.
- Dòng Sessions có thêm biểu tượng code mode, chấm và tên computer theo màu riêng.
- Dòng Workspaces có biểu tượng code mode (`SimpleWorkspaceRow.tsx`, `SimpleWorkspaceAgentFaces.tsx`).

### Thanh trên cùng của session và chat bot

- Bấm vào tiêu đề (`MobileSessionTitleBlock.tsx`) để mở menu. Khi có tab đang mở, thanh không còn nút ⋯ hay nút hai gạch.
- Ở chat bot, dòng đầu của menu là **Items**, kèm số mục cần trả lời. Chấm cam sau tiêu đề báo có mục đang chờ.
- Trang một việc của bot, cài đặt bot và các trang con, trang quyền truy cập và Accounts tự vẽ nút Recent (`SheetHeaderPageContext`), nên app không còn vẽ bù màu vàng khi host mới.
- Recent, tab By computer: chỉ nhấn vào tên computer mới mở computer đó, nhấn chỗ khác trên dòng thì thu gọn hoặc mở lại. App nhớ trạng thái này (chung khóa `orca:recentScreensView`). Khi thu gọn, dòng hiện số mục và dấu trạng thái nếu có phiên đang chạy hoặc đang chờ.
- Recent, mọi tab: vuốt một dòng phiên từ phải sang trái để đóng phiên, có một popup xác nhận. Dòng không đóng được thì không vuốt được.
- Đóng phiên trên điện thoại dùng một cách gọi: **Close session** (chat agent, terminal có agent), **Close terminal** (terminal thường), **Close tab** (file, trang web, chat trong nhà của bot vì nó vẫn chạy tiếp). Popup dùng đúng chữ của nút (`close-words.ts`).
- Nút đóng ở menu tiêu đề hỏi trước khi phiên đang chạy hoặc đang chờ; phiên nghỉ đóng luôn. **Close other tabs** nói bao nhiêu phiên sẽ dừng. Phiên của bot, hoặc phiên được agent khác giao việc, thì popup nói rõ. Menu dòng phiên và vuốt ở Recent luôn hỏi.
- **Close and delete history** ở cuối menu tiêu đề: đóng phiên rồi xóa transcript, hỏi hai lần, chạm đúp không qua được cả hai. Đóng không được thì không xóa. Chỉ có khi transcript của agent xóa được, không có ở chat của bot. Dòng của phiên biến mất khỏi Recent, dòng đã ghim ở lại và báo không còn. Orca trên máy đó vẫn giữ một bản tin nhắn của chat trong cơ sở dữ liệu riêng.
- **Nhấn giữ chữ trong chat là chọn chữ**, ở mọi loại chat (bot, chat phụ, phiên trong repo, worker, phòng nhóm): tin của bạn, câu trả lời, suy nghĩ, dòng tool, thông báo, thẻ tin của agent, chữ trong các bảng trượt và thẻ hỏi. Không còn mở menu. Link: chạm để mở, giữ để chọn chữ. Ảnh, nút và dòng danh sách vẫn nhấn giữ như cũ.
- Đang chọn thì chat đứng yên: chữ mới chờ tới khi bỏ chọn, màn hình không tự cuộn (`pressed-text-selection.web.ts`). Chữ nào chọn được là nhờ `READABLE_TEXT_PROPS` và CSS trong `mobile-web-app-page-styles.mjs`; bảng trượt mới có chữ để đọc thì thêm `readableText` cho `BottomDrawer`.
- **Hàng nút dưới tin** (`MobileNativeChatMessageActions.tsx`): tin của bạn có Copy, Edit, Fork, ⋯; câu trả lời cuối lượt có Copy, Fork, ⋯. Nút nào phiên không hỗ trợ thì không hiện. ⋯ chỉ chứa việc chưa có nút, như **Select raw text**. Fork ở tin của bạn chép chat tới hết câu trả lời của lượt đó. Chỉ cần trang của host mới; **Select all** giữ được tay kéo cần thêm app 0.0.81+5 trở lên.
- Khi chưa mở tab nào, nút Items hoặc ⋯ vẫn còn, vì lúc đó tiêu đề không bấm được.
- Hai bên thanh luôn chừa đủ chỗ cho số nút (`NavBar.tsx`), nên tiêu đề dài tự cắt bằng dấu "…" và không đè lên nút.

### ID và dung lượng ở mọi chỗ có dữ liệu lưu trên máy

- **Quy tắc lâu dài của Harry: "tất cả những chỗ nào có dung lượng thì đều phải hiển thị".** Màn hình mới nào liệt kê phiên, bot hoặc transcript thì phải hiện dung lượng, và đầu menu của nó phải có dòng ID và dung lượng.
- **Đầu menu**, dòng riêng dưới tên computer và phiên bản: "ID 9d50d42d · 119 MB" (`SizeCaption.tsx`). Chạm để sao chép ID đầy đủ. ID của phiên là ID của chính agent, dùng được với `claude --resume`. Bot có dòng "Bot b380814a", bên dưới là các dòng dung lượng.
- **Trên dòng**, sau giờ: Recent, danh sách workspace, tab Agents và Feed, dòng bot ở Bots và ở màn hình computer, danh sách chat của bot, thanh bên các tab, Agent history. Dưới 0,1 MB thì ghi KB.
- **Dung lượng của bot tách thành nhiều dòng**, ở menu tiêu đề của chat bot, menu dòng bot, cài đặt bot (Storage) và Session details: "This chat (Home)" hoặc "This chat" với side chat (chỉ khi đang mở một chat), "All Orca Dev chats (số lượng)", "Orca Dev’s workers (số lượng)", "Orca Dev’s memory and files", với tên thật của bot. Dòng gọn ở Feed và Bots chỉ ghi phần chat, ví dụ "1.9 MB chats".
  - Host tính qua lệnh `bots.storage` (`src/main/bots/bot-storage.ts`), giữ kết quả 30 giây. Worker lấy từ sổ giao việc của Orca, không đoán theo thư mục. Worker chạy trong terminal, ở máy khác hoặc đã mất transcript thì ghi "not sized". Mỗi file chỉ tính một lần, là của worker hoặc của chat.
  - Phần không đọc được ghi "—". Host cũ chỉ có dòng "All … chats".
  - Số chat là số file transcript. Trước bản +9 host đếm cả các chat chỉ nằm trong cơ sở dữ liệu của Orca, nên cao hơn số file thật; dung lượng thì vẫn đúng.
- Mỗi phiên chỉ đọc lại khi agent bắt đầu hoặc xong một lượt, menu thì đọc lại nếu số cũ quá 1 phút. App giữ số đã đọc trong khóa `orca:sessionSizes`, gửi cả cho trang của host để hiện dung lượng của computer khác (`mobile/src/session-sizes/`). Computer mất kết nối thì hiện số cuối, mờ đi.
- Không biết thì để trống, không ghi 0 MB. Không có dung lượng: terminal thường, file, phòng nhóm, phiên trên server mà computer nối tới, và thư mục workspace (tính được thì phải quét cả ổ đĩa).
- Code dùng chung cho màn hình mới: `useSizeText` cho dòng, `SizeCaption` cho đầu menu.

### Model, mức suy luận và số token của mỗi lượt

- **Đầu câu trả lời**: model và mức suy luận, ví dụ "Opus 5.6 · medium". **Cuối câu trả lời**, lượt nào cũng có: "Worked for 17s · Opus 5.6 · medium · 3.2k new · 2.4k out", thêm "subagents … new" nếu có agent phụ, và luôn có "context 176k / 1M (18%)". Phần context màu vàng khi từ 200k, hoặc từ 80% cửa sổ. Chạm để xem token mới, ghi vào cache, đọc lại từ cache, trả ra, số lượt gọi, agent phụ.
- **Dưới câu hỏi**: "~99 tokens". Đây luôn là ước tính theo số chữ, vì nhà cung cấp không báo riêng. Ảnh và file chỉ đếm số lượng.
- **Lượt không do Harry hỏi** (agent khác, lịch, việc nền, Orca) ghi rõ ở dòng cuối.
- **Session details**: tổng cả phiên, agent phụ tính riêng, nén ngữ cảnh và lượt gọi phụ (ước tính, có dấu "~"), ngữ cảnh đã dùng trên cửa sổ hiện tại.
- **Công tắc** "Show model and tokens in chat": trong Settings > Chat, trong bảng chi tiết của lượt và trong Session details. Mặc định bật (khóa `orca:nativeChatText`).
- **Nguồn số liệu**: host đọc transcript qua lệnh `aiVault.turnTokens` (`src/main/ai-vault/turn-tokens/`). Nhiều dòng cùng `message.id` là một lượt gọi. Lượt gọi thuộc về lượt chat bắt đầu gần nhất trước nó, nên app luôn gửi một dãy lượt liền nhau tới lượt mới nhất. Host đọc tiếp phần mới của file, không đọc lại từ đầu.
- **Kích thước cửa sổ** là số chính agent báo cho lượt đó, Orca lưu trong nhật ký chat (`contextUsage`); transcript không ghi số này. Không có báo cáo, hoặc vừa đổi model hay nén ngữ cảnh mà chưa đo lại, thì chỉ hiện phần đã dùng. Không đoán theo tên model.
- **Lịch sử có trước khi mở bằng Orca** không có giờ chạy, nên dòng cuối không có "Worked for"; mốc của lượt là giờ của câu hỏi (`turn-token-keys.ts`).
- Để trống khi không biết: host cũ, Pi, agent ACP, terminal. Desktop chưa có.
- Code điện thoại: `mobile/src/session/native-chat/tokens/`, `mobile/src/session/details/SessionTokenGroups.tsx`.

### Agent history: mở lại phiên đang chạy

- Bấm vào một phiên mà agent còn chạy trong terminal thì chuyển tới tab đó, kể cả ở workspace khác, thay vì tạo tab mới. Desktop cũng vậy khi bấm Resume.
- App hỏi host bằng lệnh `aiVault.runningPanes` (so ID phiên; chỉ tính agent mà host thấy còn sống). Tab chỉ còn dòng lệnh, host cũ hoặc không đọc được thì mở lại như trước. Hai lần bấm liền nhau trên điện thoại vào cùng một tab (`running-history-session.ts`).

### Menu session (ở Recent, màn hình computer và danh sách session)

- Mở Git Graph ở nhánh của session.
- **Copy session ID** (ID của agent, giống dòng ở đầu menu; chưa đọc được thì là ID của Orca).
- **Copy lệnh resume**, ví dụ `claude --resume <id>`.
- **Xóa lịch sử**: xóa file transcript thật của agent (ví dụ file `.jsonl` của Claude) qua lệnh `aiVault.deleteSession` của host. Phải xác nhận 2 lần. Có cả ở màn hình Agent history (nhấn giữ). Host desktop chuyển file vào Thùng rác thay vì xóa hẳn. Host phải có khả năng `aiVault.delete-session.phone.v1`; host cũ hơn từ chối mọi lệnh xóa từ điện thoại, nên app báo cần cập nhật Orca trước khi đóng gì.
- **Đóng session**: phải xác nhận 2 lần.
- Session do bot tạo có huy hiệu, tên bot và cảnh báo riêng trước khi xóa hoặc đóng.

### Thông tin session

- Session ID xem và copy được, dung lượng MB, giờ của lần nhắn (prompt) cuối.
- **Your prompts** (kiểu 9remote):
  - Có cả tin của bot và agent khác (lời giao việc, tin gửi tiếp), kèm nhãn tên người gửi; phần khung Orca chèn được bỏ đi. Không có thông báo tự động của Orca. Tin của Harry không có nhãn. Host cũ chỉ liệt kê tin của Harry.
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
  - Mỗi trang có 14 ô cố định. Bấm "+" ở ô nào thì phím vào đúng ô đó. Ô trống giữ nguyên chỗ sau khi lưu, xóa phím hay mở lại app.
  - Nhấn giữ rồi kéo phím tới ô bất kỳ, kể cả ô trống, hàng khác hoặc trang khác. Ô sẽ thả vào được tô xanh.
  - Thả lên một phím khác, hoặc chọn "Insert a key before/after this one", thì chỉ các phím từ đó tới ô trống gần nhất dịch đi, ưu tiên trong cùng hàng.
  - Cách lưu: `keyIds` có `null` ở ô trống (`terminal-key-pad.ts`). Cấu hình cũ vẫn đọc được. Bản cũ đọc cấu hình mới thì dồn phím lại, và nếu sửa phím ở đó sẽ lưu luôn bản đã dồn.
  - Thêm, xóa, sắp xếp lại trang; trang cố định ẩn được, có nút đặt lại.
- Sửa lỗi: DEL không xóa khi ở cuối dòng (nay gửi `ESC [3~`), mũi tên ^← to bằng ^→.

### Xem ảnh đính kèm

- Vuốt ngang chuyển ảnh, dừng ở ảnh đầu và ảnh cuối.
- Hiện số thứ tự "n / N", tự cập nhật khi xóa ảnh.
- Nút Xóa ảnh có xác nhận; xóa hết thì đóng màn hình xem.
- Trên Orca gốc, phần này do shell của app vẽ thêm. Ảnh trong tin nhắn đã gửi chỉ có ẩn nút Recent.

## Desktop (Orca Dev và Orca Stable)

- Biến `ORCA_DEV_WS_PORT` cho bản dev chưa đóng gói, để phục vụ điện thoại thẳng ở cổng 6799 (`main-process-runtime-launch.ts`).
- WM_CLASS riêng `orca-dev`, để thanh taskbar không gộp chung với bản gốc. Biểu tượng có chữ "D".
- Thanh bên gộp các project dùng chung một git repo (tùy chọn, mặc định bật, chỉ thay đổi cách hiển thị).
- Huy hiệu bot cho workspace do bot tạo (`WorktreeCardBotBadge.tsx`).
- Biểu tượng code mode ở thanh tab, đầu pane, thanh bên và hộp xem trước terminal.

## Ngoài code (máy hai-pc)

- `orca-dev`, `orca-dev --headless`, `orca-dev --stop`: mở Orca Dev có cửa sổ hoặc chạy ngầm (dịch vụ `orca-dev-host.service`, cổng 6799).
- `orca-stable`, `orca-stable --headless`, `orca-stable --stop`: Orca Stable, chạy từ `/media/EXT4_SSD/orca-stable` (nhánh `harry/stable`), hồ sơ `~/.config/orca`, cổng 6768.
- `orca-stable-update`: đưa code từ nhánh dev sang stable, build rồi khởi động lại stable. `--check` chỉ xem, `--rollback` quay lại bản trước.
- `orca-gui`, `orca-gui --headless`: mở Orca gốc (AppImage). Dùng chung hồ sơ và cổng 6768 với Orca Stable, nên không chạy được khi stable đang chạy.
- APK đã cài thành công được lưu ở `/media/EXT4_SSD/SharedDependencies/orca-apks/`, tên `Orca-<version>-build<versionCode>.apk`, giữ 3 bản mới nhất.
- Workspace mới đặt ở `/media/EXT4_SSD/orca-workspaces`.

## Commit chính (theo thứ tự)

`e09a1535cac`, `b174766d3ca`, `406d3f5f098`, `7d2db686b90`, `9d81808af14` (vòng Recent, Git Graph, code mode đầu tiên) · `55e749d4cbe` (thông tin session, Your prompts) · `2b26310bc34`, `a184f00f4c9` (hàng phím 2 tầng) · `6a13f7adeca` (code mode) · `6c0cf5ee425` (gộp repo, huy hiệu bot trên desktop) · `d9a5bf325b7` (NUM), `aa4c2a361a5` (nút trong Recent) · `4008da88189` (sửa Back, bản +8) · vòng +9 tới `89d9cf79b29` · `4064ae10311` (xem ảnh, bản +10) · `7e2eb900093` (gộp Orca 1.4.318 vào `harry/stable`), `41e7f55ab82` (đưa vào nhánh dev) · `4bd803c8306` (code mode ở Home Workspaces, mục This phone) · `aa2f40a72a0` (số bản 0.0.81+1) · `99f9ac64643` (menu ở tiêu đề, Recent không nhảy, bản +2).

## Đã nối lại khi gộp 1.4.318

- **Menu chuột phải của terminal:** Orca gốc nhập `TerminalContextMenuItems` vào `TerminalContextMenu.tsx`. Git Graph và Session details nằm trong file này.
- **Your prompts trên desktop:** thanh tin nhắn của Orca gốc không còn truyền scroll ref, nên hộp thoại nhận `scrollRef` riêng.
- **Giờ của prompt:** host gửi cả `timestamp` của Orca gốc lẫn `at` của mình.
- **`git.graphOperation`** dùng `defineGitUserActMethod` như các lệnh git khác của Orca gốc.

## Lưu ý khi gộp từ origin-author

- **Số bản app:** phần trước dấu "+" theo số của Orca gốc, "+N" bắt đầu lại từ 1 khi số gốc đổi. versionCode luôn tăng.
- Xem `harry/stable` đã gộp bản đó chưa trước khi tự gộp. Hai bản gộp riêng sẽ làm `orca-stable-update` không fast-forward được.
- Các vùng dễ xung đột:
  - `mobile/src/navigation`, `recent-screens.ts`, `mobile/src/terminal/...`, các file `en.json`;
  - phần shell Android (`MobileWebShell*.kt`);
  - thanh bên desktop (`WorktreeCard*`);
  - danh sách ở Home và màn hình computer (`host-workspace-list.tsx`, `MobileAgentListRows.tsx`, `workspace-options-sheet.tsx`);
  - `main-process-runtime-launch.ts`.
- Trang mobile-web có giới hạn 235 asset; bản gộp 1.4.318 đang dùng 232.
- Sau khi gộp:
  - Chạy lại typecheck (`NODE_OPTIONS=--max-old-space-size=8192`, mobile dùng `--compiler=bun`), test và kiểm tra bản dịch.
  - Build `build:electron-vite`, `build:mobile-web` và APK (tăng +N).
  - Thử lại các phần shell chèn vào trang trên Orca gốc.
