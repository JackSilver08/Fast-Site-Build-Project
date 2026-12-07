# PROMPT: TÁI CẤU TRÚC JETB STUDIO THÀNH WEBSITE CANVAS THEO TƯ DUY CANVA / FIGMA

## 1. Vai trò và mục tiêu

Bạn là Senior Frontend Engineer, Product Designer và chuyên gia xây dựng Visual Website Editor. Nhiệm vụ của bạn là phân tích và tái cấu trúc trình biên tập website hiện tại của **JetB Studio** theo định hướng **Canvas-first, Object-first**, lấy trải nghiệm thiết kế tự do của Canva và Figma làm cảm hứng.

Mục tiêu không phải là tạo thêm thật nhiều component mẫu. Mục tiêu là làm cho người dùng có thể tự thiết kế một landing page bằng cách thao tác trực tiếp trên canvas: thêm đối tượng, kéo thả, thay đổi kích thước, chỉnh màu sắc, quản lý layer và thiết lập hành vi cho các thành phần tương tác.

Hãy xem đây là một đợt **tái cấu trúc trải nghiệm và mô hình biên tập**, không phải yêu cầu viết lại toàn bộ ứng dụng một cách tùy tiện.

### Nguyên tắc thực hiện

1. Trước khi sửa code, hãy đọc và phân tích codebase hiện tại: framework, kiến trúc component, state management, mô hình dữ liệu trang, hệ thống canvas, cơ chế kéo thả, layer, preview và export ZIP.
2. Tận dụng tối đa những phần đang hoạt động tốt. Không tự ý thay framework, thư viện hoặc kiến trúc nếu chưa có lý do kỹ thuật rõ ràng.
3. Không tạo giao diện demo tĩnh hoặc chỉ chỉnh CSS để mô phỏng tính năng. Mọi thao tác được mô tả phải có hành vi thực tế và dữ liệu tương ứng.
4. Không phá vỡ các chức năng đang có như chuyển chế độ lưới/snap, thiết kế, xem trước, xem code, tải ZIP và AI nếu chúng vẫn phù hợp với kiến trúc mới.
5. Trước khi triển khai, hãy trình bày ngắn gọn hiện trạng, vấn đề trong codebase, hướng thay đổi và các rủi ro. Sau đó thực hiện theo từng phần, kiểm tra lại sau mỗi phần.
6. Nếu codebase hiện tại có giới hạn khiến một yêu cầu chưa thể triển khai an toàn, hãy nêu rõ giới hạn và đề xuất cách xử lý phù hợp. Không giả vờ rằng tính năng đã hoàn thành.

---

## 2. Bối cảnh và vấn đề của hệ thống hiện tại

JetB Studio hiện có giao diện editor với các khu vực chính:

- Thanh công cụ trên cùng: điều hướng trang, chọn trang, chuyển đổi chế độ lưới/snap, Thiết kế, Xem trước, Code, Tải ZIP và AI.
- Thanh công cụ bên trái gồm các nhóm như Thành phần, Văn bản, Thương hiệu, Ảnh và Lớp.
- Khu vực canvas ở giữa để hiển thị và chỉnh sửa trang web.
- Khi chọn một đối tượng trên canvas, hệ thống hiển thị khung chọn, các điểm điều chỉnh và thanh công cụ chỉnh sửa nhanh.

Hiện tại, thư viện thành phần đang thiên về mô hình lắp ghép khối có sẵn, ví dụ:

- Khung chứa nội dung / Container.
- Nhóm thành phần / Group.
- Tiêu đề chính hoặc phụ.
- Đoạn văn bản.
- Nhãn nội dung.
- Hình ảnh, video, biểu tượng và các thành phần định sẵn khác.

Mô hình này có một số nhược điểm:

1. Người dùng phải tìm và thêm nhiều loại khối có cấu trúc định sẵn thay vì tự tạo bố cục trực tiếp.
2. Thành phần dễ bị giới hạn bởi kích thước, chiều rộng, chiều cao hoặc quy tắc bố trí mặc định.
3. Một đối tượng như Header chưa có cảm giác là vùng thiết kế độc lập, toàn chiều ngang. Người dùng khó kéo giãn nó để phủ kín trang hoặc điều chỉnh hình dạng theo ý muốn.
4. Việc chỉnh sửa đôi khi phụ thuộc vào toolbar của từng component, làm trải nghiệm thiếu đồng nhất.
5. Người dùng khó hình dung một thành phần đại diện cho chức năng gì nếu tên gọi và cách phân loại quá kỹ thuật hoặc quá nhiều tầng.
6. Hệ thống có nguy cơ trở thành một thư viện block builder cứng nhắc thay vì một công cụ thiết kế trực quan.

**Vấn đề cần giải quyết:** chuyển từ tư duy “thêm component có sẵn vào trang” sang tư duy “thiết kế trang bằng các vùng cấu trúc và đối tượng có thể thao tác tự do”.

---

## 3. Định hướng sản phẩm mới

### 3.1. Chỉ có ba vùng cấu trúc cấp cao

Toàn bộ một landing page được tổ chức bằng đúng ba vùng cấu trúc chính:

1. **Header**: phần đầu trang, chứa nhận diện thương hiệu, điều hướng và các nút hành động.
2. **Body**: phần nội dung chính, là khu vực sáng tạo tự do và có thể mở rộng theo nội dung.
3. **Footer**: phần chân trang, chứa logo/nhận diện, liên kết nhanh, mạng xã hội và thông tin bổ sung.

Ba vùng này là bộ khung nền tảng của trang web. Không biến mỗi loại nội dung thành một loại Section hoặc Block cấp cao khác nhau.

Header, Body và Footer cần có thể:

- Chọn riêng từng vùng.
- Đổi tên hiển thị trong Layer Panel nếu cần, nhưng vẫn giữ loại cấu trúc gốc.
- Chỉnh nền, màu, kích thước, khoảng đệm và các thuộc tính bố cục.
- Ẩn/hiện trong bản preview khi cần.
- Khóa vùng để tránh vô tình chỉnh sửa.
- Chứa các đối tượng con như shape, text, image, button và icon.

Không cho phép xóa nhầm ba vùng nền tảng khỏi mô hình trang. Nếu cần, hỗ trợ ẩn hoặc thu gọn vùng theo quy tắc rõ ràng.

### 3.2. Các đối tượng thiết kế thay thế thư viện block cồng kềnh

Bên trong Header, Body và Footer, người dùng được thêm các đối tượng cơ bản:

**Shape / Hình dạng**

- Hình chữ nhật.
- Hình chữ nhật bo góc.
- Hình vuông.
- Hình tròn / Ellipse.
- Tam giác.
- Đường thẳng.
- Có thể mở rộng polygon hoặc shape tùy chỉnh ở giai đoạn sau nếu kiến trúc cho phép.

**Text / Văn bản**

- Tiêu đề.
- Đoạn văn bản.
- Văn bản ngắn / nhãn.
- Nội dung hỗ trợ Markdown.

**Media / Hình ảnh và phương tiện**

- Hình ảnh tải lên từ máy tính.
- Hỗ trợ thay ảnh, cắt ảnh, đổi tỷ lệ, căn chỉnh và chỉnh độ mờ.
- Có thể bổ sung video ở giai đoạn sau nếu tính năng hiện có đang hoạt động tốt.

**Interactive / Thành phần tương tác**

- Nút bấm.
- Liên kết điều hướng.
- Icon.
- Icon mạng xã hội.

Không cần duy trì hàng chục loại block có cấu trúc tương tự nhau. Hãy dùng một số loại đối tượng cơ bản, mỗi đối tượng có thuộc tính rõ ràng và có thể tùy biến.

---

## 4. Yêu cầu chi tiết cho từng vùng

### 4.1. HEADER

Header là vùng đầu trang, mặc định chiếm toàn bộ chiều rộng trang web.

#### Kích thước và bố cục

- Chiều rộng nền Header mặc định là `100%` theo chiều rộng trang.
- Không để nền Header bị giới hạn bởi kích thước cố định của một component con.
- Tách riêng **Header Background / nền Header** với **Header Content / nội dung Header**.
- Nội dung bên trong có thể có chiều rộng tối đa, căn trái, căn giữa, căn phải hoặc bố trí tự do.
- Cho phép điều chỉnh chiều cao, padding, khoảng cách giữa các phần tử và căn chỉnh theo trục ngang/dọc.
- Có thể kéo thay đổi chiều cao Header bằng các điểm điều khiển trực quan.
- Có tùy chọn chiều rộng nền: Full width, Contained hoặc Custom. Full width là mặc định.
- Khi người dùng chọn vùng Header, khung chọn phải thể hiện đúng phạm vi vùng Header; không nhầm lẫn với một đối tượng con bên trong.

#### Tùy chỉnh hình thức

- Màu nền đơn sắc.
- Gradient nếu hệ thống hiện tại hỗ trợ ổn định.
- Ảnh nền.
- Độ mờ của nền, tách biệt với độ mờ của nội dung con.
- Viền, độ dày viền, màu viền.
- Bo góc hoặc các kiểu hình dạng nền được hỗ trợ.
- Có thể thêm các shape trang trí phía sau nội dung Header.

Không để thay đổi opacity của nền làm chữ, logo và nút bên trong bị mờ theo ngoài ý muốn. Cần phân biệt opacity của background và opacity của object.

#### Nội dung Header

Người dùng có thể thêm và sắp xếp:

- Logo hoặc tên thương hiệu.
- Văn bản.
- Danh sách điều hướng.
- Nút hành động, ví dụ “Liên hệ”, “Mua ngay”, “Đăng ký”.
- Icon hoặc đối tượng trang trí.

#### Navigation của Header

Đây là một tính năng quan trọng và phải có nguồn dữ liệu thống nhất.

Mỗi mục điều hướng cần có:

- Tên hiển thị, ví dụ: Trang chủ, Về chúng tôi, Sản phẩm, Liên hệ.
- Loại đích đến: section trong trang, trang khác trong website hoặc URL bên ngoài.
- Địa chỉ đích đến / anchor / URL.
- Trạng thái hiển thị.
- Thứ tự hiển thị.
- Tùy chọn có đưa mục này vào Footer Quick Links hay không.

Cho phép người dùng:

- Thêm mục điều hướng mới.
- Đổi tên mục.
- Thay đổi URL hoặc điểm đến.
- Sắp xếp lại thứ tự.
- Ẩn hoặc xóa mục.
- Thêm nút CTA riêng trong Header.

Các liên kết phải thực sự hoạt động trong Preview và bản export. Không chỉ hiển thị như văn bản trang trí.

### 4.2. BODY

Body là vùng nội dung chính và cũng là khu vực canvas tự do lớn nhất.

#### Nguyên tắc

- Body có chiều rộng theo trang và chiều cao tự động mở rộng theo nội dung.
- Người dùng có thể thêm đối tượng tại vị trí mong muốn.
- Hình ảnh có thể kéo đến các vị trí khác nhau trong Body, thay đổi kích thước và thứ tự lớp.
- Văn bản, tiêu đề, nút và shape cũng có thể được di chuyển, căn chỉnh và định dạng.
- Không ép mọi đối tượng vào một bộ block/template cố định.
- Có thể kéo thả đối tượng từ thanh công cụ vào canvas hoặc thêm đối tượng từ nút “Thêm”.

#### Chỉnh sửa văn bản và Markdown

Cung cấp công cụ chỉnh sửa văn bản dễ hiểu, thân thiện với người dùng phổ thông:

- Chọn font, cỡ chữ, độ đậm, độ nghiêng và màu chữ.
- Căn trái, giữa, phải và căn đều nếu phù hợp.
- Điều chỉnh line-height, letter-spacing và khoảng cách đoạn.
- Hỗ trợ danh sách có thứ tự và không thứ tự.
- Hỗ trợ liên kết.
- Hỗ trợ Markdown cơ bản: heading, paragraph, bold, italic, link, list và các định dạng phổ biến.
- Có thể cung cấp hai chế độ: trình soạn thảo trực quan và Markdown source/preview.
- Khi người dùng nhập Markdown, nội dung Preview phải hiển thị đúng định dạng.
- Làm sạch nội dung đầu vào an toàn trước khi render; không thực thi HTML hoặc script tùy ý từ nội dung người dùng.

#### Chỉnh sửa hình ảnh

- Tải ảnh lên từ thiết bị.
- Thay thế ảnh mà không phải xóa và tạo lại đối tượng.
- Kéo thả vị trí.
- Resize bằng các điểm điều khiển.
- Giữ hoặc bỏ khóa tỷ lệ.
- Crop / điều chỉnh vùng hiển thị nếu kiến trúc hiện tại hỗ trợ.
- Chỉnh opacity.
- Chỉnh viền, bo góc, shadow nếu có.
- Cung cấp trường alt text cho khả năng truy cập.

#### Chỉnh sửa Shape

Mỗi shape cần hỗ trợ các thuộc tính phù hợp:

- Vị trí X/Y.
- Chiều rộng và chiều cao.
- Xoay.
- Màu nền / Fill.
- Màu viền / Stroke.
- Độ dày viền.
- Độ mờ / Opacity.
- Bo góc đối với hình chữ nhật.
- Thứ tự lớp.
- Nhân bản, khóa, ẩn và xóa.

Các đối tượng phải có thể di chuyển và thay đổi kích thước bằng thao tác trực tiếp trên canvas, đồng thời có thể nhập giá trị chính xác trong bảng thuộc tính.

#### Hiệu ứng và độ mờ

- Có thanh điều chỉnh opacity từ 0% đến 100% cho từng object.
- Hỗ trợ opacity riêng cho nền của vùng cấu trúc.
- Không áp dụng opacity lên toàn bộ nhóm nếu người dùng chỉ muốn làm mờ background.
- Tránh thêm hiệu ứng phức tạp không cần thiết vào MVP.

### 4.3. FOOTER

Footer là vùng chân trang, mặc định rộng toàn trang và có thể mở rộng chiều cao theo nội dung.

#### Nhận diện thương hiệu

- Cho phép tải hình ảnh logo lên trực tiếp.
- Hỗ trợ thay logo, điều chỉnh kích thước, tỷ lệ, vị trí và căn chỉnh.
- Có thể dùng chung asset/logo với Header nếu người dùng chọn đồng bộ.
- Không bắt buộc phải có logo; người dùng có thể chỉ dùng tên thương hiệu dạng chữ.

#### Quick Links / Liên kết nhanh tự động

Đây là yêu cầu bắt buộc và là một trong những điểm khác biệt của hệ thống mới.

Footer cần có một cột **Liên kết nhanh / Quick Links** được tạo từ danh sách Navigation của Header.

Quy tắc đồng bộ:

1. Header Navigation là nguồn dữ liệu chính duy nhất cho các liên kết điều hướng.
2. Khi thêm mục mới ở Header, Footer tự động cập nhật mục tương ứng theo thời gian thực.
3. Khi đổi tên hoặc URL ở Header, Footer cập nhật ngay.
4. Khi đổi thứ tự ở Header, Footer cập nhật thứ tự tương ứng.
5. Khi xóa mục ở Header, mục tương ứng trong Footer cũng biến mất, không để lại liên kết mồ côi.
6. Nếu một mục có tùy chọn tắt “Hiển thị trong Footer”, mục đó không xuất hiện trong Quick Links nhưng vẫn tồn tại ở Header.
7. Footer Quick Links không được tạo thành một danh sách dữ liệu độc lập phải nhập lại thủ công.

Ví dụ:

Header Navigation:

- Trang chủ
- Về chúng tôi
- Sản phẩm
- Liên hệ

Footer Quick Links tự động hiển thị:

- Trang chủ
- Về chúng tôi
- Sản phẩm
- Liên hệ

Các mục được render thành một cột liên kết rõ ràng, dễ đọc và có thể tùy chỉnh tiêu đề cột, kiểu chữ, khoảng cách, màu sắc và trạng thái hover. Không làm mất liên kết gốc khi chỉ đổi cách trình bày ở Footer.

#### Social Links / Mạng xã hội và cửa hàng

Người dùng có thể tự thêm các liên kết như:

- Facebook.
- Instagram.
- TikTok.
- YouTube.
- Zalo.
- Shopee.
- Lazada.
- Website khác hoặc URL tùy chỉnh.

Mỗi social link gồm:

- Nền tảng / loại icon.
- URL đích.
- Văn bản thay thế hoặc tên hiển thị.
- Trạng thái hiển thị.
- Thứ tự.

Yêu cầu thao tác:

- Chọn icon từ thư viện icon phù hợp.
- Thêm URL.
- Xem trước icon trên Footer.
- Kéo sắp xếp thứ tự.
- Chỉnh kích thước, màu, khoảng cách và kiểu hiển thị.
- Xóa hoặc ẩn liên kết.
- Cho phép thêm liên kết tùy chỉnh nếu nền tảng không nằm trong danh sách có sẵn.

Mỗi icon phải là một liên kết có thể nhấp và mở đúng URL trong Preview/export. Kiểm tra URL hợp lệ và xử lý liên kết ngoài an toàn.

#### Các thành phần bổ sung của Footer

Có thể có:

- Mô tả ngắn về thương hiệu.
- Địa chỉ, email, số điện thoại.
- Dòng bản quyền.
- Các nút hoặc liên kết phụ.

Đây vẫn là các object có thể chỉnh sửa, không tạo thêm một hệ thống block phức tạp.

---

## 5. Trải nghiệm Canvas và thao tác trực quan

Đây là phần quan trọng nhất của sản phẩm. Canvas phải đem lại cảm giác người dùng đang trực tiếp thiết kế, không phải đang điền cấu hình cho một bộ component.

### 5.1. Kéo, thả và resize

- Click để chọn một object.
- Kéo để di chuyển object.
- Có các điểm điều khiển ở góc và cạnh để resize.
- Kéo cạnh trái/phải của vùng Header phải có khả năng điều chỉnh theo chế độ Custom width; chế độ Full width luôn phủ chiều ngang trang.
- Kéo cạnh trên/dưới để điều chỉnh chiều cao vùng khi phù hợp.
- Giữ tỷ lệ khi resize ảnh nếu người dùng đang bật khóa tỷ lệ.
- Có chỉ báo kích thước và tọa độ trong lúc kéo.
- Không để toolbar che khuất nội dung quan trọng hoặc làm người dùng khó thao tác.

### 5.2. Snap, grid và alignment

Giữ lại và hoàn thiện các chức năng:

- Bật/tắt Grid.
- Bật/tắt Snap.
- Đường căn chỉnh thông minh khi object thẳng hàng với mép, tâm hoặc object khác.
- Hiển thị khoảng cách giữa các object khi di chuyển nếu có thể.
- Căn trái, giữa, phải, trên, giữa dọc và dưới.
- Phân bố khoảng cách đều giữa nhiều object.
- Các tính năng này phải hữu ích, không ép object vào vị trí ngoài ý muốn.

### 5.3. Quản lý Layer

Layer Panel phải là thành phần trọng tâm, không chỉ là danh sách kỹ thuật.

- Hiển thị cây cấu trúc: Page → Header / Body / Footer → các object con.
- Tên lớp dễ hiểu, ví dụ: “Logo thương hiệu”, “Tiêu đề chính”, “Ảnh sản phẩm”, “Nút Liên hệ”, “Shape nền”.
- Không hiển thị tên component nội bộ khó hiểu cho người dùng phổ thông.
- Click một layer thì chọn đúng object trên canvas.
- Click một object trên canvas thì highlight đúng layer tương ứng.
- Kéo thả để đổi thứ tự lớp trong cùng vùng.
- Hỗ trợ đưa lên trước, đưa xuống sau, lên trên cùng và xuống dưới cùng.
- Ẩn/hiện layer.
- Khóa/mở khóa layer.
- Đổi tên layer.
- Nhân bản và xóa layer.
- Hỗ trợ group nhiều object và ungroup nếu kiến trúc hiện tại cho phép; group không được làm hỏng tọa độ hoặc quan hệ responsive của các object con.

### 5.4. Thanh thuộc tính và toolbar ngữ cảnh

Khi chọn object, hiển thị bộ thuộc tính đúng với loại object đó.

Ví dụ:

- Shape: Fill, Stroke, kích thước, bo góc, xoay, opacity.
- Text: nội dung, font, cỡ chữ, màu, căn chỉnh, Markdown.
- Image: thay ảnh, crop, tỷ lệ, kích thước, opacity, alt text.
- Button: nhãn, màu, kiểu dáng, URL/action, kích thước.
- Header/Footer: nền, chiều cao, chiều rộng, padding, bố cục, hình dạng.

Không hiển thị mọi thuộc tính cùng lúc cho tất cả loại object. Toolbar phải ngắn gọn, đúng ngữ cảnh, dễ hiểu.

### 5.5. Thao tác cơ bản cần có

- Undo / Redo.
- Copy / Paste nếu cơ chế hiện tại hỗ trợ.
- Duplicate.
- Delete.
- Lock / Unlock.
- Hide / Show.
- Multi-select nếu khả thi.
- Zoom in / Zoom out / Fit canvas.
- Chuyển đổi góc nhìn Desktop / Tablet / Mobile.

Các thao tác phải cập nhật cùng một mô hình dữ liệu trung tâm, không để trạng thái canvas, layer và preview lệch nhau.

---

## 6. Responsive: linh hoạt trong Editor, đúng chuẩn khi xuất Website

Không được hy sinh responsive để đổi lấy cảm giác kéo thả tự do.

### 6.1. Ba chế độ xem

Giữ chế độ xem:

- Desktop.
- Tablet.
- Mobile.

Khi chuyển thiết bị, canvas cần hiển thị đúng kích thước khung xem tương ứng. Các object không được biến mất hoặc tràn khỏi vùng hiển thị một cách vô lý.

### 6.2. Quy tắc bố cục kết hợp

Không dùng absolute positioning cho tất cả nội dung một cách máy móc.

Sử dụng mô hình kết hợp:

- Object trang trí như shape, đường kẻ, ảnh nền có thể đặt tự do.
- Tiêu đề, đoạn văn và nội dung có thể hoạt động theo luồng bố cục để dễ co giãn.
- Button và nhóm điều hướng có các quy tắc căn chỉnh linh hoạt.
- Người dùng có thể chọn cách định vị phù hợp: Flow hoặc Free position khi cần.
- Có các constraint/anchor như Left, Right, Center, Top, Bottom, Stretch hoặc tương đương.
- Hỗ trợ chiều rộng Fixed, Fill và Hug/Fit content khi phù hợp.

### 6.3. Responsive override

Cho phép điều chỉnh một số thuộc tính riêng theo thiết bị:

- Kích thước chữ.
- Chiều rộng/chiều cao.
- Vị trí và căn chỉnh.
- Khoảng cách.
- Ẩn/hiện object.
- Cách sắp xếp các thành phần.

Nếu một object có chỉnh sửa riêng cho Mobile, không được làm thay đổi ngoài ý muốn bố cục Desktop.

### 6.4. Header trên Mobile

- Navigation dài có thể chuyển thành menu thu gọn/hamburger theo breakpoint.
- Các mục menu vẫn sử dụng cùng nguồn dữ liệu Navigation.
- Nút CTA có thể được giữ lại hoặc điều chỉnh theo không gian.
- Người dùng có thể tùy chỉnh cách hiển thị trên Mobile.

---

## 7. Kiến trúc dữ liệu và nguyên tắc đồng bộ

Hãy kiểm tra mô hình dữ liệu hiện tại trước. Không áp dụng máy móc một schema mới nếu codebase đã có cấu trúc tương đương. Tuy nhiên, kiến trúc cuối cùng phải thể hiện được các nguyên tắc dưới đây.

### 7.1. Một Page có ba vùng gốc

Mỗi trang có một cấu trúc khái niệm tương tự:

```ts
interface PageDocument {
  id: string;
  name: string;
  header: RegionDocument;
  body: RegionDocument;
  footer: RegionDocument;
  assets: AssetReference[];
  responsiveSettings?: ResponsiveSettings;
}
```

### 7.2. Vùng cấu trúc

```ts
interface RegionDocument {
  id: string;
  type: "header" | "body" | "footer";
  style: RegionStyle;
  layout: RegionLayout;
  children: DesignElement[];
  visible: boolean;
  locked?: boolean;
}
```

### 7.3. Object thiết kế

```ts
type DesignElementType =
  | "shape"
  | "text"
  | "image"
  | "button"
  | "icon"
  | "navigation";

interface DesignElement {
  id: string;
  type: DesignElementType;
  name: string;
  parentRegionId: string;
  position: ElementPosition;
  size: ElementSize;
  style: Record<string, unknown>;
  responsive?: ElementResponsiveSettings;
  visible?: boolean;
  locked?: boolean;
}
```

Đây là mô hình định hướng, không phải yêu cầu sao chép nguyên văn. Hãy điều chỉnh type và interface để phù hợp với ngôn ngữ, framework và quy ước của dự án.

### 7.4. Header Navigation là nguồn dữ liệu duy nhất

Có thể mô hình hóa như sau:

```ts
interface NavigationItem {
  id: string;
  label: string;
  targetType: "anchor" | "page" | "external";
  target: string;
  order: number;
  visibleInHeader: boolean;
  visibleInFooter: boolean;
}

interface HeaderNavigation {
  items: NavigationItem[];
}
```

Footer Quick Links phải được **derive từ Header Navigation**, không lưu thêm một bản danh sách trùng lặp.

Ví dụ logic khái niệm:

```ts
const footerQuickLinks = headerNavigation.items
  .filter((item) => item.visibleInFooter)
  .sort((a, b) => a.order - b.order);
```

Không được copy Navigation sang Footer tại thời điểm tạo trang rồi để hai danh sách độc lập. Cách làm đó sẽ gây lỗi đồng bộ khi người dùng chỉnh sửa về sau.

### 7.5. Social Links là dữ liệu riêng

```ts
interface SocialLink {
  id: string;
  platform: string;
  label: string;
  url: string;
  icon: string;
  order: number;
  visible: boolean;
}
```

Social Links không phụ thuộc vào Header Navigation vì đây là các liên kết mạng xã hội hoặc cửa hàng riêng.

### 7.6. Đồng bộ trạng thái

- Canvas, Layer Panel, Property Panel, Preview và Export phải dựa trên cùng Page Document.
- Khi đổi dữ liệu Header Navigation, Footer Quick Links phải cập nhật ngay.
- Undo/Redo cần khôi phục chính xác cả thay đổi Navigation và phần hiển thị ở Footer.
- Không lưu dữ liệu dẫn xuất nếu có thể tính toán từ nguồn chính.
- Tránh lưu trùng URL, label hoặc order ở nhiều nơi dẫn đến dữ liệu không nhất quán.

---

## 8. Giao diện Editor cần điều chỉnh

Giữ tinh thần giao diện hiện tại: thanh công cụ trên cùng, sidebar bên trái, canvas ở trung tâm và khu vực thuộc tính/layer. Tuy nhiên, tổ chức lại sidebar để nó phục vụ mô hình object-first.

### 8.1. Sidebar đề xuất

Có thể giữ các tab cấp cao hiện tại nếu đang hoạt động tốt:

- **Thêm**: Shape, Text, Image, Button, Icon, Navigation.
- **Văn bản**: công cụ và định dạng văn bản.
- **Thương hiệu**: màu sắc, logo và tài nguyên thương hiệu dùng chung.
- **Ảnh**: thư viện ảnh và upload.
- **Lớp**: cây Header / Body / Footer và các object.

Không tiếp tục trình bày một danh mục dài các block như Container, Group, Heading, Paragraph, Badge... nếu chúng chỉ khác nhau ở nội dung hoặc kiểu hiển thị.

### 8.2. Khu vực canvas

- Canvas cần thể hiện rõ ranh giới Header, Body và Footer trong chế độ thiết kế.
- Có thể dùng đường phân cách hoặc nhãn vùng khi hover/chọn.
- Khi không chọn object, không hiển thị quá nhiều đường viền gây rối.
- Khi chọn vùng cấu trúc, hiển thị bộ điều khiển vùng.
- Khi chọn object con, chỉ hiển thị khung chọn của object đó.
- Có thể kéo thả object vào đúng vùng và thể hiện trạng thái vùng nhận object.

### 8.3. Toolbar trên cùng

Giữ các chức năng có giá trị:

- Chọn trang.
- Thêm trang nếu tính năng hiện tại có.
- Grid / Snap.
- Thiết kế.
- Xem trước.
- Code.
- Tải ZIP.
- AI.
- Undo / Redo nếu phù hợp vị trí giao diện.

Không xóa các chức năng này chỉ vì đang tái cấu trúc sidebar hoặc canvas.

---

## 9. Preview và Export

Mô hình thiết kế mới phải tạo ra website thực tế, không chỉ là canvas để xem.

### 9.1. Preview

- Preview hiển thị Header, Body và Footer đúng thứ tự.
- Không hiển thị khung chọn, đường grid, toolbar hay thành phần editor.
- Navigation trong Header hoạt động.
- Footer Quick Links hoạt động và dùng cùng target với Header.
- Social Icons mở đúng liên kết.
- Button chạy đúng action đã cấu hình.
- Markdown được render đúng.
- Hình ảnh được hiển thị đúng tỷ lệ và vị trí.
- Kiểm tra các breakpoint Desktop, Tablet, Mobile.

### 9.2. Export ZIP

Giữ chức năng tải ZIP hiện tại và đảm bảo bản export:

- Có HTML, CSS, JavaScript và thư mục assets phù hợp.
- Có đầy đủ ảnh/logo mà người dùng đã tải lên, không phụ thuộc đường dẫn tạm của môi trường editor.
- Có responsive CSS.
- Navigation và các liên kết có thể hoạt động sau khi tải về và chạy website.
- Không đưa mã editor, toolbar, layer panel hoặc state nội bộ của editor vào trang xuất bản.
- Có cấu trúc mã dễ đọc, dễ chỉnh sửa.
- Không dùng dữ liệu mock hoặc ảnh placeholder khi export nếu người dùng đã chọn tài nguyên thật.

Nếu đang có cơ chế export hoạt động tốt, hãy giữ lại và chuyển đổi đầu ra dựa trên Page Document mới thay vì viết lại không cần thiết.

---

## 10. Phạm vi MVP và thứ tự triển khai

Không triển khai dàn trải tất cả tính năng cùng lúc. Hãy chia thành các giai đoạn sau.

### Phase 1: Tái cấu trúc khung trang

- Xác định và tạo mô hình ba vùng Header, Body, Footer.
- Header và Footer full-width theo mặc định.
- Body tự mở rộng chiều cao.
- Tách nền vùng và nội dung bên trong.
- Chọn được từng vùng trên canvas.
- Bảo đảm trang cũ không bị mất dữ liệu ngoài kế hoạch migration đã thống nhất.

### Phase 2: Object-first Canvas

- Thêm Rectangle, Rounded Rectangle, Circle, Triangle và Line.
- Thêm Text, Image, Button, Icon.
- Kéo thả, resize, rotate, đổi màu và opacity.
- Có khung chọn và toolbar theo ngữ cảnh.
- Cập nhật Layer Panel tương ứng.

### Phase 3: Header Navigation và Footer đồng bộ

- Tạo, sửa, xóa và sắp xếp mục Navigation.
- Cấu hình URL hoặc anchor.
- Tự sinh Footer Quick Links từ Header Navigation.
- Đồng bộ tức thời mọi thay đổi.
- Thêm Social Links với icon và URL tùy chỉnh.

### Phase 4: Text, Image và trải nghiệm chỉnh sửa

- Markdown editor và Preview.
- Upload/thay ảnh.
- Crop, resize, opacity và alt text.
- Property Panel đồng nhất.
- Undo/Redo cho các thao tác quan trọng.

### Phase 5: Responsive, Preview và Export

- Desktop / Tablet / Mobile.
- Constraints và responsive overrides.
- Kiểm tra Preview.
- Kiểm tra export ZIP.
- Sửa các lỗi lệch giữa canvas, preview và export.

Nếu codebase hiện tại có phần nào đã hoàn thiện, không cần xây lại chỉ để bám theo thứ tự này. Hãy đánh giá và tái sử dụng hợp lý.

---

## 11. Tiêu chí nghiệm thu

Chỉ xem phần tái cấu trúc là đạt khi các điều kiện quan trọng sau được kiểm tra thực tế.

### Cấu trúc trang

- [ ] Mỗi trang có đúng ba vùng gốc Header, Body và Footer.
- [ ] Header mặc định có nền full-width, không bị giới hạn bởi object con.
- [ ] Body tự mở rộng theo nội dung.
- [ ] Footer nằm sau Body và có thể mở rộng theo nội dung.
- [ ] Có thể chọn và chỉnh sửa riêng từng vùng.

### Object và Canvas

- [ ] Thêm được các shape cơ bản.
- [ ] Thêm được text, image, button và icon.
- [ ] Kéo thả object trên canvas hoạt động.
- [ ] Resize bằng handle hoạt động đúng.
- [ ] Đổi màu, viền, bo góc, xoay và opacity hoạt động.
- [ ] Layer Panel phản ánh chính xác thứ tự và vị trí object.
- [ ] Có thể đổi tên, ẩn, khóa, nhân bản và xóa layer.
- [ ] Grid và Snap không gây cản trở thao tác tự do.

### Header và Navigation

- [ ] Header có nền, hình thức và chiều cao tùy chỉnh được.
- [ ] Có thể thêm logo/brand, văn bản, navigation và CTA.
- [ ] Có thể thêm, sửa, xóa, ẩn và sắp xếp mục Navigation.
- [ ] Navigation thực sự hoạt động trong Preview và Export.
- [ ] Header không còn tình trạng bị bó cứng chiều rộng như hiện tại.

### Footer

- [ ] Tải logo lên Footer được.
- [ ] Footer Quick Links tự sinh từ Header Navigation.
- [ ] Thêm/sửa/xóa/đổi thứ tự Navigation cập nhật Footer tức thì.
- [ ] Có thể tắt hiển thị một mục ở Footer mà vẫn giữ nó ở Header.
- [ ] Có thể thêm icon Facebook, Instagram, TikTok, YouTube, Zalo, Shopee, Lazada hoặc liên kết tùy chỉnh.
- [ ] Social icon mở đúng URL.

### Responsive và xuất bản

- [ ] Chuyển Desktop / Tablet / Mobile không làm hỏng dữ liệu thiết kế.
- [ ] Nội dung không tràn hoặc biến mất bất hợp lý.
- [ ] Preview giống kết quả thiết kế.
- [ ] ZIP export chứa đủ HTML/CSS/JS/assets.
- [ ] Bản export không chứa UI nội bộ của editor.
- [ ] Navigation, CTA và Social Links vẫn hoạt động sau export.

### Tính ổn định

- [ ] Undo/Redo không làm sai thứ tự layer hoặc mất liên kết.
- [ ] Tải lại dự án không mất dữ liệu.
- [ ] Các trang cũ được xử lý theo phương án migration an toàn.
- [ ] Không phát sinh lỗi console nghiêm trọng trong các luồng chỉnh sửa chính.

---

## 12. Những điều tuyệt đối tránh

1. Không tiếp tục mở rộng thư viện với thật nhiều block định sẵn có chức năng gần giống nhau.
2. Không biến Header, Body và Footer thành ba component có kích thước cứng, không thể điều chỉnh.
3. Không giới hạn chiều rộng nền Header bởi chiều rộng nội dung bên trong.
4. Không biến mọi object thành absolute positioning nếu điều đó làm hỏng responsive.
5. Không tạo dữ liệu Footer Navigation độc lập với Header Navigation.
6. Không làm các nút, liên kết hoặc icon chỉ có hình thức mà không có hành vi.
7. Không làm Layer Panel chỉ để hiển thị tên object; thao tác trên layer phải đồng bộ với canvas.
8. Không chỉ làm giao diện trông giống Canva mà thiếu thao tác kéo thả, resize và quản lý object thực sự.
9. Không xóa Grid, Snap, Preview, Code, Export ZIP hoặc AI khi chưa đánh giá tác động.
10. Không rewrite toàn bộ codebase nếu có thể refactor từng phần an toàn hơn.

---

## 13. Cách làm việc và đầu ra mong muốn từ AI Coding Agent

Hãy thực hiện theo trình tự sau:

### Bước A: Audit codebase

- Xác định framework và cấu trúc thư mục.
- Tìm các component đang render sidebar, canvas, toolbar, layer panel và property panel.
- Xác định thư viện kéo thả/resize đang sử dụng.
- Tìm mô hình dữ liệu trang và cơ chế lưu trạng thái.
- Tìm luồng Preview và Export ZIP.
- Xác định vì sao Header hiện tại bị giới hạn chiều rộng hoặc không resize đúng.

### Bước B: Đề xuất kế hoạch kỹ thuật

Trình bày:

- Những phần có thể giữ lại.
- Những phần cần refactor.
- Mô hình dữ liệu đề xuất.
- Cách xử lý responsive.
- Cách đồng bộ Header Navigation với Footer Quick Links.
- Những rủi ro có thể ảnh hưởng đến dữ liệu dự án cũ.

Không triển khai một cuộc rewrite lớn trước khi xác định rõ các phần bị ảnh hưởng.

### Bước C: Triển khai theo từng giai đoạn

- Ưu tiên khung ba vùng và khả năng resize đúng.
- Sau đó triển khai object-first canvas.
- Tiếp theo làm Navigation/Quick Links và Social Links.
- Cuối cùng hoàn thiện responsive, Preview và Export.
- Mỗi giai đoạn phải chạy kiểm tra và sửa lỗi liên quan trước khi chuyển tiếp.

### Bước D: Báo cáo sau triển khai

Cung cấp báo cáo gồm:

1. Những thay đổi đã thực hiện.
2. Các file/component chính đã chỉnh sửa.
3. Cách mô hình dữ liệu mới hoạt động.
4. Các tính năng đã kiểm thử thành công.
5. Những phần chưa hoàn thành hoặc còn hạn chế.
6. Các bước người dùng có thể thử trực tiếp trong JetB Studio.

**Ưu tiên cao nhất:** đem lại cảm giác thiết kế trực quan, cơ động và dễ hiểu. Người dùng phải có thể nhìn vào canvas, chọn một đối tượng và ngay lập tức hiểu mình có thể làm gì với nó. JetB Studio cần trở thành một công cụ thiết kế website bằng object và layer, với Header / Body / Footer làm bộ khung nền tảng, thay vì một trình lắp ghép các block cố định.
