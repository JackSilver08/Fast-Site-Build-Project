# Công trình xây dựng website 3D

## Ý tưởng đã xác nhận

Màn đăng nhập/đăng ký và nền tuyết xuất hiện bình thường. Vùng minh họa có sẵn cần cẩu; khung trình duyệt mở dần lên rồi đứng thẳng, bên trong rỗng. Hai công nhân bước vào, suy nghĩ rồi lắp các phần của website trong cảnh 3D khoảng 52 giây. Sau khi hoàn thành, họ quay lại và rời công trường. Người xem có thể xoay/phóng to góc nhìn; nút **Xây lại** phát lại từ giây 0. Cảnh không có đường viền trang trí bao quanh.

## Kịch bản hiện có

| Thời gian | Hành động |
| --- | --- |
| 0–3,1 giây | Cần cẩu đã có sẵn; khung web mở dần lên từ mặt công trường. |
| 3,1–8,3 giây | Hai công nhân đi vào, quay về phía khung rỗng và dừng suy nghĩ. |
| 8,3–17,5 giây | Thang tựa vào khung; người trái quay lưng về phía người xem để leo. Cần cẩu lấy Header bên ngoài khung, nâng và đưa tới; người trái đỡ, ép vào khung và gõ cố định. |
| 16,8–22,5 giây | Người dưới đi ra ngoài lấy Sidebar trái, mang về và lắp. Người trên xuống đến khu vực giữa. |
| 23,5–36,5 giây | Cần cẩu di chuyển ra mép phải lấy Content rồi Sidebar phải, đưa vào web; công nhân đỡ, ép phẳng và gõ cố định. |
| 37,2–46,5 giây | Người dưới tiếp tục mang dải Sidebar ngang và Footer từ ngoài vào lắp. |
| 46,5–52 giây | Hai công nhân quay lại, đi ra hai phía; công trình giữ trạng thái hoàn chỉnh, dây cẩu và móc vẫn hiện. |

Mọi vật thể và nhãn được tạo bằng Three.js và CanvasTexture trong code, không dùng ảnh minh họa hay video. Đây là bản 3D tương tác thật với nhân vật hình khối. Chất lượng nhân vật và chi tiết vật liệu chưa đạt mức bóng bẩy như ảnh tham chiếu; có thể thay hình khối bằng mô hình GLB được rig sau này mà giữ nguyên kịch bản.

## Các file đã triển khai

- `fontend-HoangLong/ConstructionScene.tsx`: mô hình, thời gian, dựng hình, điều khiển camera, Reset.
- `fontend-HoangLong/construction-timeline.ts`: các mốc thời gian và tên giai đoạn; `construction-timeline.test.mjs` kiểm tra thứ tự cơ bản.
- `fontend-HoangLong/construction-scene.css`: khung cảnh và thanh trạng thái.
- `fontend-HoangLong/AuthScreen.tsx`: gọi cảnh trong cột phải màn hình xác thực.
- Bản chạy trong `apps/web/src/components/` được đồng bộ để hiển thị trên `/login` và `/register`.
- `apps/web/package.json` thêm `three` và `@types/three`.

## Prompt AI để tiếp tục nâng chất lượng

```text
Bạn là kỹ sư frontend và 3D artist của Jetb. Dựa trên cảnh hiện có ở fontend-HoangLong/ConstructionScene.tsx, nâng chất lượng hình ảnh và chuyển động để gần ảnh tham chiếu công trình xây dựng website, nhưng giữ đúng hành vi đã triển khai.

Bối cảnh: trang /login và /register giữ nguyên form, header, nền tuyết và các badge. Cột phải bắt đầu bằng cần cẩu dựng sẵn và khung trình duyệt thẳng đứng nhưng rỗng, không có đường viền trang trí quanh toàn cảnh. Không dùng video hoặc GIF. Có thể dùng mô hình GLB/GLTF 3D nếu có nguồn và giấy phép rõ ràng; các bộ phận cần là đối tượng riêng có thể điều khiển bằng code.

Kịch bản bắt buộc: cần cẩu đứng sẵn; khung web mở dần lên từ mặt đất và vẫn rỗng. Hai công nhân đi vào, nhìn khung, dừng suy nghĩ rồi quay lưng về phía người xem để làm việc. Người trái leo thang có độ nghiêng, chân đặt theo nhịp bậc và tay luân phiên bám; cần cẩu lấy Header ở ngoài khung rồi đưa đến, người trái đỡ, ép phẳng vào khung và gõ cố định. Người trái xuống hẳn khỏi thang và đi sang vị trí làm việc khác. Người dưới ra ngoài lấy Sidebar trái, dải Sidebar ngang và Footer, mang về lắp. Cần cẩu di chuyển ròng rọc ra mép phải lấy Content và Sidebar phải, đưa vào để công nhân căn, ép và gõ. Bố cục cuối đúng sơ đồ: Header trên cùng; Sidebar trái, Content, Sidebar phải ở giữa; dải Sidebar ngang và Footer ở dưới. Mặt trước các mảng bám sát mặt nền khung, chữ đủ rõ ở kích thước hiển thị. Dây cẩu luôn nối từ ròng rọc xuống móc, dây treo chỉ gắn vào mảng khi đang nâng. Sau Footer, hai người quay lại và đi ra khỏi cảnh. Mọi giai đoạn tự chạy một lần và giữ trạng thái hoàn chỉnh. Nút Reset đưa tất cả đối tượng về trạng thái đầu rồi phát lại. Người xem xoay và phóng to cảnh 3D trong khi kịch bản tiếp tục chạy.

Dùng một tiến trình thời gian chung để mọi vật thể đồng bộ; Reset không được để lại timer, clip hoặc mô hình cũ. Giữ cảnh gọn trong cột phải trên desktop và mobile; không để camera, canvas hay hiệu ứng tuyết che form. Tôn trọng prefers-reduced-motion, có thông báo trạng thái và phương án khi WebGL không khả dụng. Giữ hiệu năng tốt trên điện thoại, dừng cập nhật khi cảnh không nằm trong viewport. Không thay đổi nghiệp vụ xác thực.

Kiểm tra: cần cẩu có ngay từ đầu và khung web mở lên trước khi công nhân xuất hiện; hai người đi vào rồi ngừng suy nghĩ; hai người quay lưng khi làm; người trái xuống hết thang, đi khỏi thang và rời công trường; tay/chân đổi tư thế theo nhịp bậc; dây từ ròng rọc tới móc luôn thấy được; cần cẩu ra mép phải lấy hàng; từng mảng được ép vào cùng mặt khung và có nhịp gõ cố định; chữ đủ rõ; Reset; xoay/zoom; desktop/mobile; reduced motion; typecheck và build. Chụp các mốc đầu, giữa, cuối để đánh giá chất lượng và nêu rõ điểm chưa giống ảnh tham chiếu.
```
