# Frontend UI/UX — Đăng nhập / Đăng ký hai chủ đề (HoangLong)

Thư mục lưu trữ mã nguồn frontend, unit tests và đặc tả UI/UX cho màn hình xác thực (`/login`, `/register`) của **Jetb — AI Website Builder**, đồng bộ 100% với bản chạy thực tế trong `apps/web/`.

Hai chủ đề dùng chung khung đăng nhập/đăng ký và công trình 3D: **Đêm Bắc Cực** là mặc định, **Hoa anh đào** là nền sáng. Người dùng đổi chủ đề ở góc trên phải; lựa chọn được lưu trong cookie `jetb_auth_theme` và giữ khi chuyển giữa `/login` và `/register` hoặc tải lại trang. `/sakura-preview` vẫn là bản mô phỏng, không gửi yêu cầu xác thực.

## 1. Cấu trúc file trong `fontend-HoangLong/`

- `AuthScreen.tsx` + `FrostedIceFrame.tsx` + `winter-auth.css` — Giao diện tinh gọn `/login` và `/register` với **khung kính trong suốt và viền khối băng nứt 3D** (`FrostedIceFrame`), tích hợp **bộ chuyển tab trượt Đăng nhập / Đăng kí ngay trong khung** (đổi chế độ mượt tại chỗ qua `history.pushState`, trượt pill chỉ báo, co giãn mượt 2 trường Email / Nhập lại mật khẩu và rung nhẹ tuyết trên đầu card mà không tải lại cảnh 3D), đồng thời ẩn thanh footer và thanh điều khiển công trình.
- `OrbitFeatureBadges.tsx` — 3 thẻ tính năng (`AI Auto-Build`, `Kéo thả trực quan`, `Export ZIP HTML/CSS/JS`) xoay theo quỹ đạo elip 2.5D quanh công trình 3D (chữ luôn đứng thẳng, ẩn sau công trình ở cung trên `z-5`, nổi trước ở cung dưới `z-20`). Mỗi thẻ mang canvas mũ tuyết gắn liền (0 độ trễ, nghiêng nhẹ theo chiều gió ngược tốc độ di chuyển); rê chuột vào sẽ chậm lại để dễ nắm, kéo thả di chuyển tự do không xung đột với `OrbitControls`, kéo nhanh hoặc bấm vào sẽ hất rơi tuyết thật xuống `fgCanvas` qua sự kiện `winter:burst`, thả tay thẻ đàn hồi về quỹ đạo và truyền xung lực xoay mượt; hỗ trợ bàn phím (`Enter`/`Space`) và chuyển về bố cục tĩnh khi bật `prefers-reduced-motion` hoặc tắt hiệu ứng.
- `WinterSnowBackdrop.tsx` — Engine 3 lớp Canvas 2D thuần (0 thư viện ngoài):
  - **Mây cực quang phân nhánh ẩn/hiện ngẫu nhiên (`createAuroraCloud`, `advanceAuroraCloud`)**: dải cực quang phân 2 nhánh (xanh ngọc → lam → tím) với khe trời tối tự nhiên, vẽ ở độ phân giải `0.55×` + `blur(5px)` + `mix-blend-mode: screen`, tự hiện dần, trôi, mờ tan rồi tái sinh ở vị trí mới.
  - **Tuyết đọng bám cung tròn góc bo & Rụng/Đầy tương tác (`cornerArcOffsetY`, `createSnowLedgeState`, `shedSnowOnLedge`, `refillSnowLedge`, `relaxSnowLedge`)**: chân tuyết ôm sát đường cong `border-radius`, mép cong dốc ít đọng tuyết, giữ lâu rồi tự bồi chậm (~40–60s); lắng nghe `winter:shed` và `winter:burst` để sinh cục tuyết rơi (`ShedChunk`) có trọng lực trên `fgCanvas`.
  - **Trường chấm li ti đan xen bám chuột**: lưới chấm tròn mảnh dịu hài hòa với cực quang và sao đêm.
- `ConstructionScene.tsx` + `construction-scene.ts` + `construction-snow.ts` + `construction-timeline.ts` + `construction-scene.css` — Cảnh công trình 3D Three.js với tuyết gối mượt, thanh công cụ 1 hàng cố định không xê dịch (`Gọi thiên thạch`, `Tự lặp`, `Xây lại`), tương tác xoay/chạm làm rụng tuyết 3D rồi đầy lại.
- `SakuraPetalCanvas.tsx` + `public/images/jetb/login-sakura-backdrop.png` — Nền hoa anh đào với cánh rơi 3 lớp, lắc và xoay theo gió, phản ứng khi rê chuột và bung cánh khi bấm vùng nền; màu công trình, huy hiệu, form và nút được đổi cùng tông hồng tím. Hiệu ứng dừng khi bật giảm chuyển động hoặc ẩn tab.
- `construction-snow.test.mjs`, `construction-timeline.test.mjs` & `construction-meteor.test.mjs` — Unit test Node cho vật lý tuyết 3D, timeline công trình và hiệu ứng thiên thạch.

> Bản chạy trực tiếp trong ứng dụng Next.js nằm tại `apps/web/src/components/` (`AuthScreen.tsx`, `FrostedIceFrame.tsx`, `OrbitFeatureBadges.tsx`, `WinterSnowBackdrop.tsx`, `ConstructionScene.tsx`, `construction-scene.ts`, `construction-snow.ts`, `construction-timeline.ts`, `construction-scene.css`) và `apps/web/src/app/globals.css`.

## 2. Khả năng tiếp cận & Hiệu năng

- Tôn trọng `prefers-reduced-motion: reduce` (dừng mọi animation, giữ 1 dải dạ quang tĩnh dịu và lớp tuyết đọng yên bình).
- Tự tạm dừng Canvas 2D khi ẩn tab (`visibilitychange`) và tạm dừng Three.js khi cuộn ra ngoài màn hình (`IntersectionObserver`).
- Độ tương phản chữ chính `#F1F5F9`, phụ `#B4C7DF` và placeholder `#8FA8C6` trên kính tối mờ giữ độ rõ nét ngay cả khi dải mây cực quang sáng trôi ngang phía sau.
