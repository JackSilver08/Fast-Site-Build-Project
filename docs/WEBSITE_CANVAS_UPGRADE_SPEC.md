# WEBSITE CANVAS 2.0
## Đặc tả nâng cấp trình thiết kế website kéo thả

**Tài liệu dành cho:** Antigravity / AI Coding Agent  
**Mục tiêu:** Nâng cấp Website Canvas hiện tại thành một công cụ thiết kế website trực quan, linh hoạt và dễ sử dụng, lấy cảm hứng từ trải nghiệm Canva và khả năng tổ chức thiết kế của Figma.  
**Ngôn ngữ giao diện:** Tiếng Việt là chính; thuật ngữ tiếng Anh chỉ dùng khi thực sự cần thiết và nên có giải thích ngắn.

---

# 1. MỤC TIÊU SẢN PHẨM

Website Canvas hiện tại đã có những thành phần nền tảng:

- Thư viện thành phần ở thanh bên trái.
- Khu vực Canvas ở trung tâm để hiển thị trang web.
- Bảng chỉnh sửa thuộc tính ở bên phải.
- Một số thành phần có sẵn như Header, Footer, Container, Flexbox, nút bấm, văn bản, hình ảnh, biểu mẫu và các Section dựng sẵn.
- Chế độ xem Desktop, Tablet và Mobile.
- Các chức năng xem trước, xem mã nguồn và xuất ZIP.

Tuy nhiên, trải nghiệm hiện tại vẫn thiên về việc thêm các khối nội dung và chỉnh sửa thông số trong bảng thuộc tính. Người dùng chưa có cảm giác đang trực tiếp thiết kế và điều khiển các đối tượng trên một không gian sáng tạo.

**Mục tiêu của lần nâng cấp này là biến Website Canvas thành một Visual Website Design Tool thực thụ.** Người dùng cần có thể thao tác trực tiếp, tự do và dễ hiểu trên Canvas, thay vì phải liên tục tìm kiếm thông số trong các bảng cài đặt.

## Ba ưu tiên quan trọng nhất

### Ưu tiên 1: Thiết kế cơ động, trực quan và dễ sử dụng như Canva

Người dùng phải có thể kéo, thả, di chuyển, thay đổi kích thước, xoay, cắt ảnh, bo góc và sắp xếp đối tượng ngay trên Canvas. Các thao tác cơ bản phải trực quan, phản hồi nhanh và không yêu cầu người dùng hiểu HTML/CSS.

### Ưu tiên 2: Quản lý Layer và thành phần rõ ràng như Figma

Mỗi đối tượng phải được quản lý như một Layer độc lập. Người dùng cần biết đối tượng nào đang tồn tại, đối tượng nào nằm trên hoặc dưới đối tượng khác, đối tượng nào đang bị khóa hoặc ẩn. Việc chọn đối tượng trên Canvas và chọn Layer trong bảng quản lý phải đồng bộ hai chiều.

### Ưu tiên 3: Tên gọi và công năng thành phần dễ hiểu với người mới

Người dùng phải nhìn tên thành phần là hiểu nó dùng để làm gì. Thư viện cần được phân nhóm hợp lý, sử dụng tiếng Việt tự nhiên, có biểu tượng và mô tả ngắn. Không để người mới phải đoán ý nghĩa của các thuật ngữ kỹ thuật như FlexBox, Prebuilt Sections hay Interactive & Forms.

**Thứ tự ưu tiên triển khai:** 1 → 2 → 3. Các cải tiến về thẩm mỹ, responsive, hiệu năng và xuất mã cần được thực hiện để hỗ trợ ba mục tiêu này, không được thay thế chúng.

---

# 2. NGUYÊN TẮC THIẾT KẾ TRẢI NGHIỆM

## 2.1. Học hỏi Canva và Figma, nhưng phục vụ mục tiêu xây dựng website

- **Từ Canva:** thao tác kéo thả dễ hiểu, chỉnh sửa trực tiếp, thanh công cụ ngữ cảnh, thư viện thành phần trực quan và ít rào cản cho người mới.
- **Từ Figma:** quản lý Layer, chọn đối tượng chính xác, căn chỉnh, kiểm soát vị trí, kích thước và thuộc tính.
- **Đặc thù Website Canvas:** kết quả cuối cùng phải là website có cấu trúc và khả năng hiển thị responsive, không chỉ là một bức tranh có các đối tượng đặt tự do.

## 2.2. Hai kiểu bố cục cần được hỗ trợ

Không ép tất cả thành phần vào một cách định vị duy nhất.

**A. Bố cục tự do (Freeform)**

Dùng cho các tình huống cần sắp xếp trực quan và chồng lớp, ví dụ:

- Ảnh nằm phía sau tiêu đề.
- Nhãn hoặc biểu tượng nằm đè lên ảnh.
- Nút bấm được đặt tại một vị trí cụ thể trong khung thiết kế.
- Các hình khối trang trí chồng lên nhau.

**B. Bố cục theo cấu trúc (Layout)**

Dùng cho các thành phần cần duy trì cấu trúc website và tự điều chỉnh theo kích thước màn hình, ví dụ:

- Section.
- Container.
- Flexbox (bố cục ngang/dọc).
- Grid (bố cục dạng lưới).
- Các nhóm nội dung và cột.

Người dùng cần hiểu mình đang chỉnh sửa một đối tượng tự do hay một thành phần thuộc bố cục có cấu trúc. Hạn chế việc kéo một thành phần ra khỏi bố cục một cách vô tình.

## 2.3. Nguyên tắc UX

- Ưu tiên thao tác trực tiếp trên Canvas.
- Các thuộc tính nâng cao vẫn có thể chỉnh trong bảng bên phải.
- Một chức năng chỉ nên có một vị trí điều khiển chính, tránh lặp trường chỉnh sửa.
- Mặc định phải dễ dùng; tùy chỉnh chuyên sâu chỉ xuất hiện khi cần.
- Có trạng thái rõ ràng khi rê chuột, chọn, kéo, khóa và ẩn đối tượng.
- Không hiển thị quá nhiều thông số cùng lúc.
- Các điều khiển phải hoạt động thật, không chỉ là giao diện minh họa.

---

# 3. ƯU TIÊN 1: NÂNG CẤP TRẢI NGHIỆM THIẾT KẾ TRỰC TIẾP TRÊN CANVAS

Đây là phần quan trọng nhất của toàn bộ dự án.

## 3.1. Chọn đối tượng

Khi người dùng nhấp vào một đối tượng trên Canvas:

- Hiển thị đường viền bao quanh đối tượng được chọn.
- Hiển thị các điểm điều chỉnh kích thước.
- Hiển thị thanh công cụ nhanh gần đối tượng hoặc tại vị trí thuận tiện.
- Làm nổi bật Layer tương ứng trong bảng quản lý lớp.
- Bảng thuộc tính bên phải chuyển sang thông tin của đối tượng đang chọn.

Cần phân biệt rõ giữa trạng thái rê chuột và trạng thái đã chọn. Không để thao tác chọn một đối tượng vô tình làm chọn cả Section hoặc trang cha.

## 3.2. Thay đổi kích thước bằng 8 điểm điều khiển

Mọi đối tượng có thể thay đổi kích thước cần hỗ trợ 8 điểm điều khiển:

1. Góc trên bên trái.
2. Cạnh trên ở giữa.
3. Góc trên bên phải.
4. Cạnh trái ở giữa.
5. Cạnh phải ở giữa.
6. Góc dưới bên trái.
7. Cạnh dưới ở giữa.
8. Góc dưới bên phải.

Hành vi mong muốn:

- Kéo điểm ở góc: thay đổi đồng thời chiều rộng và chiều cao.
- Kéo điểm ở cạnh trái/phải: chỉ thay đổi chiều rộng.
- Kéo điểm ở cạnh trên/dưới: chỉ thay đổi chiều cao.
- Hỗ trợ thay đổi tự do kích thước.
- Có tùy chọn khóa/mở tỷ lệ khung hình.
- Có giới hạn kích thước tối thiểu hợp lý để tránh đối tượng biến mất hoặc khó chọn.
- Có thể nhập chiều rộng và chiều cao chính xác trong bảng thuộc tính.

Các điểm điều khiển phải nằm đúng vị trí khi Canvas zoom in hoặc zoom out. Khoảng cách kéo chuột phải được quy đổi chính xác theo tỷ lệ zoom, không làm đối tượng nhảy vị trí hoặc thay đổi kích thước sai.

**Lưu ý:** Không tạo 8 điểm điều khiển chỉ để trang trí. Mỗi điểm phải có sự kiện tương tác thực sự và cập nhật dữ liệu của đối tượng.

## 3.3. Di chuyển và xoay đối tượng

- Kéo phần thân đối tượng để di chuyển.
- Có thể xoay đối tượng bằng tay nắm xoay hoặc nhập góc xoay trong bảng thuộc tính.
- Hiển thị tọa độ và kích thước khi cần thiết.
- Hỗ trợ căn vào cạnh, tâm và đường căn của các đối tượng khác.
- Có thể bật/tắt tính năng tự động bắt dính (Snap).
- Không để thao tác kéo đối tượng làm kích hoạt nhầm sự kiện nhấp vào nút hoặc liên kết bên trong đối tượng.

## 3.4. Chỉnh sửa hình ảnh

Ảnh phải được xem là một đối tượng có thể thao tác độc lập.

Chức năng cần có:

- Thay ảnh.
- Kéo di chuyển ảnh.
- Thay đổi kích thước theo 8 điểm điều khiển.
- Khóa tỷ lệ ảnh.
- Cắt ảnh (Crop).
- Điều chỉnh vị trí ảnh trong khung.
- Chế độ hiển thị vừa khung (Fit) và phủ đầy khung (Fill).
- Điều chỉnh độ trong suốt.
- Xoay ảnh.
- Bo góc.
- Viền và đổ bóng.

Cần tách biệt kích thước khung ảnh với kích thước và vị trí nội dung ảnh bên trong. Thao tác Crop không được phá hủy ảnh gốc.

## 3.5. Bo góc độc lập 4 góc

Các đối tượng có hỗ trợ bo góc cần có:

- Góc trên trái.
- Góc trên phải.
- Góc dưới phải.
- Góc dưới trái.
- Nút liên kết/bỏ liên kết bốn góc.
- Ô nhập giá trị chính xác.
- Thanh kéo để điều chỉnh nhanh.

Khi liên kết, thay đổi một góc sẽ cập nhật cả bốn góc. Khi bỏ liên kết, mỗi góc được chỉnh riêng.

Giá trị phải được lưu vào dữ liệu thiết kế và xuất ra CSS đúng thứ tự, ví dụ:

```css
border-radius: 20px 4px 30px 10px;
```

Không tạo các nhóm điều khiển bo góc trùng lặp trong bảng thuộc tính.

## 3.6. Thanh công cụ nhanh trên Canvas

Khi chọn một đối tượng, hiển thị các hành động thường dùng tùy theo loại đối tượng:

- Nhân bản.
- Xóa.
- Khóa/mở khóa.
- Đưa lên trên.
- Đưa xuống dưới.
- Căn chỉnh.
- Xoay.
- Mở thuộc tính chi tiết.

Thanh công cụ phải gọn, không che khuất nội dung quan trọng và không xuất hiện khi chưa có đối tượng được chọn.

## 3.7. Zoom, di chuyển vùng nhìn và căn chỉnh

Canvas cần hỗ trợ:

- Phóng to/thu nhỏ.
- Vừa khung làm việc (Fit to screen).
- Di chuyển vùng nhìn (Pan).
- Hiển thị ranh giới trang thiết kế.
- Lưới tùy chọn.
- Thước đo nếu phù hợp.
- Đường căn thông minh khi kéo đối tượng.
- Gợi ý khoảng cách và căn giữa khi đối tượng gần thẳng hàng.

Các thao tác này phải mượt và không làm sai tọa độ đối tượng.

---

# 4. ƯU TIÊN 2: HỆ THỐNG QUẢN LÝ LAYER VÀ THÀNH PHẦN

## 4.1. Mỗi đối tượng là một Layer có danh tính riêng

Các đối tượng trực quan cần có Layer riêng, bao gồm:

- Hình ảnh.
- Văn bản.
- Nút bấm.
- Hình khối.
- Biểu tượng.
- Container.
- Section.
- Nhóm đối tượng.
- Các thành phần tương tác được hỗ trợ.

Mỗi Layer tối thiểu cần lưu:

- ID duy nhất, ổn định.
- Tên hiển thị.
- Loại đối tượng.
- ID của đối tượng cha nếu có.
- Thứ tự hiển thị.
- Trạng thái hiển thị.
- Trạng thái khóa.
- Vị trí và kích thước hoặc quy tắc bố cục tương ứng.

Không dùng chỉ số phần tử trong mảng làm danh tính Layer vì việc sắp xếp lại có thể khiến tham chiếu bị sai.

## 4.2. Cho phép các đối tượng chồng lên nhau

Người dùng cần có thể:

- Đặt chữ lên trên ảnh.
- Đặt ảnh phía sau chữ.
- Đặt hình khối dưới nút bấm.
- Chồng nhiều đối tượng trong một khu vực.
- Thay đổi thứ tự hiển thị mà không làm hỏng nội dung.

Cần xử lý đúng `z-index` và các stacking context của CSS. Không được nhầm thứ tự hiển thị với quan hệ cha-con trong cây cấu trúc.

## 4.3. Bảng quản lý Layer

Xây dựng bảng quản lý Layer rõ ràng, có thể đặt trong khu vực bên trái hoặc một tab riêng của thanh bên.

Mỗi dòng Layer cần có:

- Biểu tượng thể hiện loại đối tượng.
- Tên Layer.
- Nút hiện/ẩn.
- Nút khóa/mở khóa.
- Kéo thả để thay đổi thứ tự.
- Mở rộng/thu gọn nếu Layer có các đối tượng con.

Các thao tác cần hỗ trợ:

- Đưa lên trên cùng.
- Đưa xuống dưới cùng.
- Đưa lên một lớp.
- Đưa xuống một lớp.
- Nhóm các đối tượng (Group).
- Bỏ nhóm (Ungroup).
- Nhân bản.
- Xóa.
- Đổi tên Layer.

## 4.4. Đồng bộ Layer và Canvas hai chiều

Đây là yêu cầu bắt buộc:

- Chọn Layer trong bảng quản lý → đối tượng tương ứng được chọn trên Canvas.
- Chọn đối tượng trên Canvas → Layer tương ứng được làm nổi bật trong bảng quản lý.
- Đổi thứ tự Layer → thứ tự hiển thị trên Canvas thay đổi ngay.
- Ẩn Layer → đối tượng biến mất khỏi Canvas.
- Hiện Layer → đối tượng xuất hiện trở lại.
- Khóa Layer → không thể vô tình chọn, kéo hoặc sửa đối tượng đó.
- Mở khóa Layer → có thể chỉnh sửa bình thường.

Việc ẩn hoặc khóa Layer không được xóa dữ liệu hay làm mất cấu hình của đối tượng.

## 4.5. Quản lý thành phần trong trang

Người dùng cần có cách nhìn tổng quan về các thành phần đang tồn tại trong trang hiện tại. Tên Layer nên dễ hiểu và có thể đổi tên.

Ví dụ cây thành phần:

```text
Trang chủ
├── Header
│   ├── Logo
│   ├── Menu điều hướng
│   └── Nút liên hệ
├── Hero Section
│   ├── Ảnh nền
│   ├── Tiêu đề chính
│   ├── Mô tả ngắn
│   └── Nút bắt đầu
└── Footer
    ├── Logo
    └── Thông tin liên hệ
```

Cần phân biệt rõ:

- **Cây cấu trúc:** thể hiện quan hệ cha-con của thành phần.
- **Thứ tự Layer:** thể hiện đối tượng nào được hiển thị phía trước hoặc phía sau.

Hai khái niệm này có liên quan nhưng không phải một.

---

# 5. ƯU TIÊN 3: ĐƠN GIẢN HÓA THƯ VIỆN THÀNH PHẦN VÀ TÊN GỌI

## 5.1. Vấn đề hiện tại

Thư viện hiện tại có các nhóm như:

- Navigation (Header / Footer).
- Layout (Slots lồng nhau).
- Prebuilt Sections.
- Basic Elements.
- Interactive & Forms.

Các cách gọi này chưa thân thiện với người mới, đặc biệt là người không có kiến thức frontend. Một số thuật ngữ tiếng Anh cũng chưa nói rõ công năng.

## 5.2. Cấu trúc thư viện đề xuất

Sắp xếp lại thư viện theo các nhóm sau:

### A. Thành phần trang web

- Thanh đầu trang (Header).
- Thanh điều hướng.
- Chân trang (Footer).
- Khung chứa nội dung.
- Nhóm thành phần.

### B. Văn bản

- Tiêu đề chính.
- Tiêu đề phụ.
- Đoạn văn bản.
- Văn bản liên kết.
- Nhãn nội dung.

### C. Hình ảnh và phương tiện

- Hình ảnh.
- Video.
- Biểu tượng.
- Hình khối.
- Đường kẻ.
- Khoảng cách trống.

### D. Bố cục

- Bố cục ngang.
- Bố cục dọc.
- Chia cột.
- Bố cục dạng lưới.
- Khung căn chỉnh nội dung.

### E. Mẫu phần trang

- Phần giới thiệu nổi bật.
- Phần giới thiệu tính năng.
- Phần bảng giá.
- Phần đánh giá khách hàng.
- Phần thư viện hình ảnh.
- Phần câu hỏi thường gặp.
- Phần liên hệ.

### F. Thành phần tương tác

- Nút bấm.
- Biểu mẫu liên hệ.
- Cửa sổ bật lên.
- Tab chuyển nội dung.
- Nội dung thu gọn/mở rộng.
- Nút điều hướng.

### G. Mẫu thiết kế

Các mẫu dựng sẵn có thể được thêm vào trang để người dùng chỉnh sửa nhanh, ví dụ:

- Hero cho website doanh nghiệp.
- Hero cho cửa hàng trực tuyến.
- Khối giới thiệu sản phẩm.
- Khối giới thiệu đội ngũ.
- Khối lời kêu gọi hành động.

## 5.3. Quy tắc đặt tên

- Ưu tiên tiếng Việt dễ hiểu.
- Tên phải nói lên công dụng, không chỉ mô tả cấu trúc kỹ thuật.
- Có thể thêm thuật ngữ chuyên ngành trong ngoặc đơn khi hữu ích.
- Không dịch máy móc gây khó hiểu.
- Sử dụng nhất quán trong toàn bộ ứng dụng.

Ví dụ:

| Không nên dùng | Nên dùng |
|---|---|
| Prebuilt Sections | Mẫu phần trang |
| Basic Elements | Thành phần cơ bản |
| Interactive & Forms | Thành phần tương tác |
| FlexBox | Bố cục ngang/dọc (Flexbox) |
| Spacer | Khoảng cách trống |
| Divider | Đường kẻ phân cách |
| Container | Khung chứa nội dung |
| Tabs | Tab chuyển nội dung |
| Accordion | Nội dung thu gọn/mở rộng |

## 5.4. Giúp người dùng hiểu công năng ngay khi nhìn thấy

Mỗi thành phần nên có:

- Biểu tượng dễ nhận biết.
- Tên ngắn gọn.
- Mô tả một câu giải thích công dụng.
- Hình xem trước đối với mẫu phần trang.

Ví dụ:

**Bố cục ngang**  
`Sắp xếp các thành phần theo hàng ngang.`

**Khung chứa nội dung**  
`Giữ các thành phần bên trong cùng một khu vực.`

**Mẫu giới thiệu nổi bật**  
`Tạo phần đầu trang gồm tiêu đề, mô tả, hình ảnh và nút hành động.`

**Khoảng cách trống**  
`Tạo khoảng trống giữa các thành phần.`

Bổ sung ô tìm kiếm thành phần. Kết quả tìm kiếm cần dựa trên tên gọi và công dụng, không chỉ dựa trên tên kỹ thuật.

## 5.5. Phân biệt thành phần đơn và mẫu bố cục

Phải giúp người dùng nhận biết hai loại nội dung:

- **Thành phần đơn:** một đối tượng riêng lẻ như ảnh, tiêu đề, nút bấm, đường kẻ.
- **Mẫu phần trang:** một cụm gồm nhiều đối tượng được bố trí sẵn như Hero, bảng giá, giới thiệu tính năng.

Khi kéo một mẫu phần trang vào Canvas, người dùng nên có thể chỉnh sửa các đối tượng con bên trong, thay vì chỉ nhìn thấy một khối không thể can thiệp.

---

# 6. TINH GỌN BẢNG THUỘC TÍNH BÊN PHẢI

Bảng thuộc tính cần thay đổi theo đối tượng đang được chọn, tránh hiển thị toàn bộ thông số của mọi loại thành phần.

## 6.1. Nhóm thuộc tính thống nhất

Sử dụng các nhóm chính:

1. **Nội dung:** văn bản, hình ảnh, liên kết và nội dung bên trong.
2. **Kiểu dáng:** màu sắc, chữ, nền, viền, bo góc.
3. **Sắp xếp:** vị trí, kích thước, căn chỉnh và bố cục.
4. **Hiệu ứng:** đổ bóng, độ trong suốt, trạng thái tương tác.

Các nhóm có thể thu gọn/mở rộng. Những thuộc tính dùng thường xuyên nên được đưa lên đầu.

## 6.2. Thuộc tính theo loại đối tượng

**Khi chọn hình ảnh:**

- Thay ảnh.
- Cắt ảnh.
- Vừa khung/phủ đầy khung.
- Chiều rộng, chiều cao.
- Vị trí và xoay.
- Độ trong suốt.
- Bo góc.
- Viền và đổ bóng.

**Khi chọn văn bản:**

- Nội dung.
- Phông chữ.
- Cỡ chữ.
- Độ đậm.
- Màu chữ.
- Căn lề.
- Chiều cao dòng.
- Khoảng cách ký tự.
- Vị trí và kích thước.

**Khi chọn nút bấm:**

- Nội dung nút.
- Liên kết đích.
- Màu nền và màu chữ.
- Phông chữ.
- Viền và bo góc.
- Khoảng đệm bên trong.
- Trạng thái khi rê chuột.
- Hành động khi nhấp.

**Khi chọn Section:**

- Màu nền.
- Ảnh nền.
- Chiều rộng và chiều cao.
- Khoảng đệm và khoảng cách.
- Bố cục.
- Căn chỉnh.
- Responsive.

**Khi chọn trang:**

- Tiêu đề trang.
- Mô tả SEO.
- Nền trang.
- Phông chữ mặc định.
- Cài đặt toàn trang.

## 6.3. Quy tắc tránh trùng lặp

- Một thuộc tính chỉ xuất hiện một lần trong ngữ cảnh phù hợp.
- Không lặp trường liên kết CTA.
- Không lặp nhóm màu nền.
- Không lặp trường căn lề.
- Nếu một thuộc tính được chỉnh trong thanh công cụ nhanh và bảng bên phải, hai nơi phải đồng bộ cùng một giá trị.
- Không hiển thị các trường không có ý nghĩa với đối tượng đang chọn.

---

# 7. RESPONSIVE VÀ CẤU TRÚC WEBSITE

Website Canvas là công cụ tạo website, vì vậy thao tác tự do không được làm mất khả năng responsive.

Yêu cầu:

- Giữ các chế độ Desktop, Tablet và Mobile hiện có.
- Cho phép điều chỉnh bố cục và kiểu hiển thị theo từng kích thước màn hình.
- Hỗ trợ chiều rộng linh hoạt và kích thước phù hợp với breakpoint.
- Có thể ẩn/hiện thành phần theo breakpoint khi cần.
- Hỗ trợ điều chỉnh Flexbox và Grid.
- Có thể điều chỉnh cỡ chữ, khoảng cách và căn chỉnh riêng cho màn hình nhỏ.
- Hiển thị rõ breakpoint đang được chỉnh sửa.

Không được tự động chuyển tất cả đối tượng sang định vị tuyệt đối. Freeform chỉ dùng khi phù hợp; Section, Container, Flexbox và Grid cần duy trì cấu trúc responsive.

Khi người dùng thay đổi breakpoint, không được vô tình phá hỏng toàn bộ bố cục ở các breakpoint khác. Cần xác định rõ thuộc tính nào được kế thừa và thuộc tính nào được ghi đè riêng.

---

# 8. KIẾN TRÚC VÀ YÊU CẦU KỸ THUẬT

## 8.1. Khảo sát trước khi sửa

Trước khi code, hãy kiểm tra dự án hiện tại để xác định:

1. Công nghệ và cấu trúc ứng dụng.
2. Cơ chế render Canvas.
3. Schema dữ liệu của các thành phần.
4. Cách quản lý state và lưu dữ liệu.
5. Cơ chế drag-and-drop hiện tại.
6. Cách chọn đối tượng và cập nhật thuộc tính.
7. Cách lưu CSS và cấu hình responsive.
8. Quy trình xem trước và xuất HTML/CSS/JS/ZIP.
9. Các thư viện tương tác đã có.

Không phỏng đoán kiến trúc khi chưa đọc code.

## 8.2. Nguyên tắc kiến trúc

- Tiếp tục sử dụng kiến trúc hiện có nếu còn phù hợp.
- Không xây một editor engine thứ hai cạnh tranh với engine hiện tại.
- Dùng một mô hình dữ liệu thống nhất cho các đối tượng thiết kế.
- Mỗi đối tượng có ID ổn định.
- Tách dữ liệu tài liệu thiết kế khỏi trạng thái tương tác tạm thời.
- Canvas, Layer panel và Inspector phải đọc/ghi cùng một nguồn dữ liệu đáng tin cậy.
- Dùng component và utility có thể tái sử dụng.
- Không dùng nhiều nhóm state độc lập khiến thông tin giữa các khu vực bị lệch nhau.
- Giữ tương thích với dữ liệu dự án cũ khi có thể.

## 8.3. Xử lý tương tác và hiệu năng

- Xử lý đúng tọa độ con trỏ khi Canvas thay đổi zoom.
- Tách trạng thái kéo thả tạm thời khỏi trạng thái tài liệu đã xác nhận.
- Hạn chế render lại toàn bộ cây trang trong mỗi lần di chuyển con trỏ.
- Dùng cơ chế cập nhật hiệu quả như `requestAnimationFrame` khi phù hợp.
- Hỗ trợ pointer events ổn định.
- Ngăn thao tác kéo làm kích hoạt nhầm click.
- Bảo đảm thao tác kéo, resize và xoay không bị giật hoặc nhảy.
- Không làm mất nội dung khi chuyển tab hoặc breakpoint.

## 8.4. Xuất website

Các chỉnh sửa trên Canvas phải được thể hiện trong website được xuất ra:

- Kích thước.
- Vị trí.
- Thứ tự Layer.
- Bo góc độc lập.
- Cắt và căn ảnh.
- Typography.
- Màu sắc.
- Responsive.

Không để giao diện Canvas hiển thị đúng nhưng bản xuất HTML/CSS lại sai.

---

# 9. TIÊU CHUẨN GIAO DIỆN

Định hướng giao diện:

- Công cụ thiết kế SaaS hiện đại.
- Tối giản, rõ ràng và chuyên nghiệp.
- Nền khu vực làm việc trung tính.
- Thanh công cụ gọn và dễ tìm.
- Phân cấp thị giác rõ ràng.
- Khoảng cách và kích thước điều khiển nhất quán.
- Có trạng thái hover, active, selected, locked và disabled dễ nhận biết.
- Không nhồi quá nhiều thẻ/card vào một bảng.
- Không lạm dụng màu sắc trang trí.

Bố cục chức năng tổng thể:

- **Thanh trên cùng:** tên dự án, chọn trang, hoàn tác/làm lại, thiết kế, xem trước, xem mã nguồn, xuất ZIP.
- **Thanh bên trái:** thư viện thành phần, văn bản, hình ảnh, mẫu phần trang, Layer.
- **Khu vực trung tâm:** Canvas, zoom, breakpoint, thước đo/lưới và các công cụ căn chỉnh.
- **Thanh bên phải:** Inspector theo đối tượng đang chọn.
- **Thanh công cụ ngữ cảnh:** xuất hiện khi chọn đối tượng, cung cấp các thao tác nhanh.

Đây là định hướng tổ chức chức năng. Hãy dựa trên cấu trúc hiện tại để điều chỉnh hợp lý, không làm thay đổi những khu vực đang hoạt động tốt nếu không cần thiết.

---

# 10. TIÊU CHÍ NGHIỆM THU

Không được xem nhiệm vụ hoàn thành chỉ vì giao diện mới trông đẹp hơn. Phải kiểm tra được các hành vi thực tế sau.

## Nhóm A: Thiết kế trực tiếp trên Canvas

- [ ] Thêm một hình ảnh vào Canvas và chọn được hình ảnh đó.
- [ ] Hình ảnh có đủ 8 điểm điều chỉnh kích thước.
- [ ] Kéo từng cạnh chỉ thay đổi đúng chiều tương ứng.
- [ ] Kéo góc thay đổi cả chiều rộng và chiều cao.
- [ ] Có thể khóa tỷ lệ khung hình.
- [ ] Có thể di chuyển và xoay đối tượng.
- [ ] Có thể cắt ảnh và thay đổi vị trí ảnh trong khung.
- [ ] Có thể bo riêng từng góc.
- [ ] Các thao tác vẫn chính xác khi thay đổi zoom.
- [ ] Có thể căn đối tượng bằng đường căn thông minh.

## Nhóm B: Layer và thành phần

- [ ] Thêm ảnh và văn bản, đặt văn bản nằm trên ảnh.
- [ ] Thay đổi thứ tự Layer làm thay đổi thứ tự hiển thị thực tế.
- [ ] Chọn Layer sẽ chọn đúng đối tượng trên Canvas.
- [ ] Chọn đối tượng trên Canvas sẽ làm nổi bật đúng Layer.
- [ ] Có thể đổi tên Layer.
- [ ] Có thể ẩn và hiện Layer.
- [ ] Có thể khóa và mở khóa Layer.
- [ ] Có thể kéo thả để sắp xếp Layer.
- [ ] Có thể Group và Ungroup.
- [ ] Không làm hỏng cấu trúc cha-con khi đổi thứ tự hiển thị.

## Nhóm C: Thư viện và ngôn ngữ giao diện

- [ ] Tên nhóm và tên thành phần được Việt hóa nhất quán.
- [ ] Người mới có thể hiểu công dụng thành phần từ tên và mô tả.
- [ ] Có biểu tượng phù hợp cho từng nhóm.
- [ ] Có mô tả ngắn hoặc hình xem trước khi cần thiết.
- [ ] Có thể tìm thành phần bằng tên hoặc công dụng.
- [ ] Phân biệt được thành phần đơn và mẫu phần trang.
- [ ] Có thể chỉnh sửa các thành phần con của mẫu phần trang.

## Nhóm D: Bảng thuộc tính

- [ ] Chọn ảnh, văn bản, nút bấm và Section sẽ hiển thị bộ thuộc tính tương ứng.
- [ ] Không còn các nhóm thuộc tính bị lặp.
- [ ] Chỉnh thông số trong Inspector cập nhật Canvas ngay.
- [ ] Chỉnh trực tiếp trên Canvas cập nhật Inspector ngay.
- [ ] Các nhóm thuộc tính có thể thu gọn/mở rộng.

## Nhóm E: Responsive và xuất bản

- [ ] Chuyển Desktop, Tablet, Mobile không làm mất dữ liệu.
- [ ] Có thể điều chỉnh bố cục phù hợp từng breakpoint.
- [ ] Kết quả xuất ra giữ đúng thứ tự Layer.
- [ ] Kết quả xuất ra giữ đúng bo góc, ảnh, kiểu chữ và kích thước.
- [ ] Website xuất ra hiển thị phù hợp trên các kích thước màn hình.

---

# 11. KẾ HOẠCH TRIỂN KHAI

Hãy triển khai theo thứ tự sau để tránh làm nhiều phần giao diện nhưng thiếu nền tảng tương tác.

## Giai đoạn 1: Khảo sát và lập bản đồ kiến trúc

- Đọc code và xác định các module liên quan.
- Tóm tắt cách Canvas, component, state và export đang hoạt động.
- Xác định phần nào có thể tái sử dụng.
- Lập danh sách thay đổi cần thiết.
- Không bắt đầu bằng việc viết lại toàn bộ ứng dụng.

## Giai đoạn 2: Hoàn thiện thao tác trực tiếp trên Canvas

- Chọn đối tượng.
- 8 điểm resize.
- Di chuyển và xoay.
- Khóa tỷ lệ.
- Cắt ảnh.
- Bo góc độc lập.
- Zoom và quy đổi tọa độ.
- Đường căn thông minh.

## Giai đoạn 3: Hoàn thiện hệ thống Layer

- Mô hình dữ liệu Layer.
- Bảng quản lý Layer.
- Đồng bộ Canvas và Layer panel.
- Ẩn, khóa, đổi tên và sắp xếp.
- Group/Ungroup.
- Quản lý thứ tự hiển thị.

## Giai đoạn 4: Tổ chức lại thư viện thành phần

- Việt hóa nhóm và tên thành phần.
- Chuẩn hóa cách đặt tên.
- Bổ sung mô tả và biểu tượng.
- Bổ sung tìm kiếm.
- Phân biệt thành phần đơn và mẫu phần trang.

## Giai đoạn 5: Tinh gọn Inspector và thanh công cụ

- Thuộc tính theo ngữ cảnh.
- Nhóm Nội dung, Kiểu dáng, Sắp xếp và Hiệu ứng.
- Loại bỏ trường trùng lặp.
- Bổ sung thanh công cụ nhanh.

## Giai đoạn 6: Responsive, hiệu năng và xuất website

- Kiểm tra và cải thiện breakpoint.
- Tối ưu thao tác tương tác.
- Kiểm tra bản xem trước.
- Kiểm tra HTML/CSS/JS/ZIP được xuất.

## Giai đoạn 7: Kiểm thử và báo cáo

- Thực hiện các tiêu chí nghiệm thu trong tài liệu.
- Chạy build và type check phù hợp với dự án.
- Sửa lỗi phát sinh.
- Báo cáo các phần đã hoàn thành và chưa hoàn thành.

---

# 12. QUY TẮC LÀM VIỆC CHO ANTIGRAVITY

1. **Không xây lại từ đầu.** Phải hiểu và tận dụng code hiện tại.
2. **Không chỉ sửa giao diện.** Mỗi nút và điều khiển được thêm phải có hành vi thực tế.
3. **Không làm giả tính năng.** Không dùng dữ liệu mẫu hoặc thao tác minh họa để tuyên bố chức năng đã hoàn thành.
4. **Không hy sinh khả năng responsive.** Freeform và bố cục theo cấu trúc phải phối hợp hợp lý.
5. **Không làm mất tính năng đang hoạt động.** Kiểm tra hồi quy trước khi kết thúc.
6. **Không thêm thư viện tùy tiện.** Kiểm tra thư viện hiện có và chỉ thêm dependency khi có lý do kỹ thuật rõ ràng.
7. **Không tuyên bố đã kiểm thử nếu chưa thực hiện.** Ghi đúng kết quả build, test và các giới hạn còn tồn tại.
8. **Ưu tiên ba mục tiêu chính.** Thiết kế cơ động như Canva, quản lý Layer rõ ràng và thư viện thành phần dễ hiểu.

Sau mỗi giai đoạn, hãy kiểm tra chức năng liên quan trước khi chuyển sang giai đoạn tiếp theo. Nếu phát hiện giới hạn kiến trúc, hãy giải thích nguyên nhân và đưa ra phương án phù hợp với code hiện tại thay vì âm thầm thay thế toàn bộ hệ thống.

---

# 13. KẾT QUẢ CUỐI CÙNG MONG MUỐN

Website Canvas cần đạt được trải nghiệm sau:

Một người mới mở trình chỉnh sửa có thể:

1. Nhìn vào thư viện và hiểu ngay đâu là hình ảnh, văn bản, nút bấm, bố cục hoặc mẫu phần trang.
2. Kéo một hình ảnh vào Canvas.
3. Kéo các góc hoặc cạnh để thay đổi kích thước theo ý muốn.
4. Bo riêng từng góc của hình ảnh.
5. Thêm văn bản và đặt văn bản đè lên hình ảnh.
6. Mở bảng Layer để xem, đổi tên, ẩn, khóa hoặc sắp xếp các đối tượng.
7. Chọn một đối tượng và chỉnh các thuộc tính cần thiết trong bảng bên phải.
8. Xem trước thiết kế trên Desktop, Tablet và Mobile.
9. Xuất website và nhận được kết quả tương ứng với thiết kế.

Một người đã quen với công cụ thiết kế có thể kiểm soát chính xác vị trí, kích thước, thứ tự hiển thị, căn chỉnh và bố cục responsive.

**Định hướng sản phẩm cuối cùng:** Xây dựng một Visual Website Design Engine kết hợp sự dễ sử dụng của Canva, khả năng quản lý thiết kế của Figma và cấu trúc responsive của một Website Builder chuyên nghiệp.

**Thước đo thành công quan trọng nhất:** Người dùng có thể thiết kế và sắp xếp website bằng thao tác trực quan, hiểu rõ từng thành phần đang làm gì và kiểm soát được toàn bộ các lớp đối tượng mà không phải viết code cho những thao tác thiết kế cơ bản.
