# Kế hoạch nâng cấp UI trình chỉnh sửa website

Tài liệu này là backlog triển khai tiếp theo cho Canvas Editor, Preview và hệ thống Flow của JetB Studio.

## Mục tiêu

- Giữ bố cục giữa Canvas và Preview nhất quán.
- Mang lại trải nghiệm chỉnh sửa gần với Canva.
- Hỗ trợ responsive thực tế cho Desktop, Tablet và Mobile.
- Cho phép người dùng tạo Flow tới trang hoặc tới thành phần cụ thể.
- Đảm bảo mọi thay đổi được lưu, undo/redo và kiểm thử ổn định.

## P0 — Ổn định nền tảng

- [ ] Đồng bộ renderer giữa Canvas và Preview.
- [ ] Xử lý responsive riêng cho Desktop, Tablet và Mobile.
- [ ] Không để ảnh, text hoặc shape chồng lên Header trên Mobile.
- [ ] Đảm bảo Footer luôn nằm sau nội dung cuối cùng.
- [ ] Body chỉ tăng chiều cao khi người dùng bấm nút `+` trong Canvas.
- [ ] Bổ sung test E2E cho kéo thả, resize, Preview và reload dữ liệu.

## P1 — Flow điều hướng

- [ ] Cho nút Header/Footer chọn chuyển tới trang nội bộ.
- [ ] Tự động nạp danh sách thành phần trong trang hiện tại.
- [ ] Cho phép chọn thành phần để tạo Flow `scroll_to`.
- [ ] Hỗ trợ mở Modal, liên kết ngoài và Toast.
- [ ] Hỗ trợ Flow nhiều bước.
- [ ] Hiển thị trạng thái Flow trực tiếp trên nút trong Canvas.
- [ ] Cho phép đặt tên dễ nhận biết cho từng thành phần đích.
- [ ] Kiểm tra Flow sau khi đổi tên, nhân bản hoặc xóa thành phần.

## P1 — Canvas và thanh công cụ

- [ ] Làm toolbar nổi giống Canva khi chọn đối tượng.
- [ ] Chỉnh nhanh màu nền, màu chữ, cỡ chữ và căn lề.
- [ ] Chỉnh bo góc từng cạnh, viền, màu viền, bóng và opacity.
- [ ] Hoàn thiện resize bằng 8 điểm điều khiển.
- [ ] Hoàn thiện xoay bằng tay cầm xoay và phím tắt.
- [ ] Hỗ trợ copy, paste, duplicate và delete.
- [ ] Hỗ trợ snap theo lưới và căn chỉnh với đối tượng khác.
- [ ] Hiển thị kích thước, tọa độ và góc xoay theo thời gian thực.

## P1 — Quản lý lớp

- [ ] Hoàn thiện bảng Layers mở bằng `Alt + L`.
- [ ] Kéo thả để thay đổi thứ tự lớp.
- [ ] Lên trên cùng, xuống dưới cùng, lên một lớp và xuống một lớp.
- [ ] Phân nhóm Header, Body và Footer rõ ràng.
- [ ] Không cho phép kéo phần tử vào vùng không hợp lệ.
- [ ] Đồng bộ thứ tự lớp giữa Canvas, Preview và mã xuất bản.

## P1 — Văn bản và hình ảnh

- [ ] Hỗ trợ H1, H2, H3, P, Quote và List.
- [ ] Chỉnh font, cỡ chữ, độ đậm, màu, giãn dòng và căn lề.
- [ ] Chỉnh ảnh với Crop, Fit, Fill, bo góc và opacity.
- [ ] Thay ảnh và xóa ảnh mà không làm mất vị trí.
- [ ] Thư viện tài nguyên đã tải lên.
- [ ] Kéo thả ảnh từ máy tính vào Canvas.

## P1 — Header và Footer

- [ ] Chỉnh logo, tên thương hiệu và vị trí cụm Nav.
- [ ] Chỉnh màu riêng cho Header Desktop và Sidebar Mobile.
- [ ] Hamburger Mobile đóng/mở đúng trạng thái mặc định.
- [ ] Cho phép chỉnh chiều rộng Sidebar.
- [ ] Thêm các mẫu Header/Footer dựng sẵn.
- [ ] Hỗ trợ tùy chọn sticky Header.
- [ ] Kiểm tra màu chữ tương phản giữa Header Desktop và Sidebar Mobile.

## P2 — Trải nghiệm người dùng

- [ ] Hiển thị trạng thái autosave rõ ràng.
- [ ] Đảm bảo Undo/Redo hoạt động sau mọi thao tác.
- [ ] Thêm Toast cho thao tác thành công và lỗi.
- [ ] Thêm tooltip cho các icon.
- [ ] Hỗ trợ phím tắt:
  - `Ctrl/Cmd + Z`: Undo.
  - `Ctrl/Cmd + Shift + Z`: Redo.
  - `Delete`: Xóa.
  - `Ctrl/Cmd + D`: Nhân bản.
  - `Alt + L`: Mở Layers.
- [ ] Cho phép cuộn không hiển thị thanh scrollbar.
- [ ] Tối ưu UI khi panel hẹp hoặc màn hình nhỏ.
- [ ] Bổ sung trạng thái Empty, Loading và Error cho các panel.

## P2 — Chất lượng và phát hành

- [ ] Viết test E2E cho ba viewport Desktop/Tablet/Mobile.
- [ ] Kiểm tra accessibility cho button, input, modal và layer panel.
- [ ] Kiểm tra hiệu năng khi trang có nhiều thành phần.
- [ ] Kiểm tra autosave khi mất mạng và reconnect.
- [ ] Kiểm tra export ZIP sau khi thêm Flow và asset.
- [ ] Cập nhật tài liệu kiến trúc sau mỗi thay đổi lớn.
- [ ] Chạy typecheck, unit test, build và `git diff --check` trước mỗi lần phát hành.

## Thứ tự triển khai đề xuất

1. Ổn định responsive và đồng bộ Canvas/Preview.
2. Hoàn thiện Flow tới thành phần.
3. Hoàn thiện toolbar nổi và chỉnh thuộc tính nhanh.
4. Củng cố Layers, z-index và phím tắt.
5. Nâng cấp text/image editor.
6. Hoàn thiện Header/Footer responsive.
7. Viết bộ test E2E và kiểm tra accessibility.
8. Bổ sung template, hiệu ứng và tính năng nâng cao.

## Tiêu chí hoàn thành

- Không có hiện tượng nội dung tự tăng chiều cao khi cuộn Preview.
- Canvas và Preview giữ đúng vị trí tương đối của các thành phần.
- Flow tới trang và Flow tới thành phần hoạt động sau khi reload.
- Mobile không bị chồng ảnh lên Header hoặc Footer.
- Mọi thay đổi quan trọng đều có undo/redo và được lưu lại.
- Typecheck, unit test, build production và E2E đều đạt.
