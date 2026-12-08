# CANVAS ENGINE V2
## Kế hoạch tái xây dựng hệ thống thiết kế Website Builder

> **Product direction:** Build Fast. Edit Freely. Own Your Code.  
> **Mục tiêu:** Xây dựng lại trải nghiệm biên tập website theo tư duy của Canva/Figma, nhưng đầu ra vẫn là website thực tế, responsive và có thể xuất mã nguồn HTML/CSS/JavaScript.

---

## Trạng thái triển khai kiến trúc StudioCanvas Authority (08/12/2026)

> Cập nhật sau PR #2. Đây là lát cắt chuyển đổi đầu tiên, không đồng nghĩa toàn bộ Canva-like editor đã hoàn thành.

### Ranh giới authority mới

- Edit mode dùng `StudioCanvasWorkspace` do React host sở hữu. Không mount Puck Editor và không nhận pointer/selection từ iframe.
- `EditorStore` và `CanvasDocument` là nguồn trạng thái chuẩn cho node, selection, visibility, lock, operation history.
- DOM node được gắn `data-canvas-id` để pointer controller ánh xạ trực tiếp về Canvas node ID.
- Header, navigation, section và Footer giữ Flow layout nhưng vẫn được chọn bằng cùng một host-level selection path. Shape/image có frame dùng Freeform.
- Puck vẫn được giữ làm component registry/schema, PuckRender (host-side + preview), cùng boundary adapter cho legacy autosave/export.
- Adapter `legacyPageToCanvasDocument` giữ lại component props và quan hệ slot đã khai báo trong catalog; `canvasDocumentToLegacyPuck` trả dữ liệu về định dạng cũ khi gọi luồng persistence/preview/export hiện hữu.

### Đã triển khai trong lát cắt hiện tại

- Thay Edit surface Puck Editor bằng StudioCanvasWorkspace.
- EditorStore quản lý selection, operation, Undo/Redo và document của page đang mở.
- Host-level pointer selection qua `data-canvas-id`.
- Freeform drag cơ bản, thao tác rotate 15 độ, Layer Panel, Inspector, ẩn/hiện, khóa và xóa.
- Migration tests cho Header/Footer Flow, nested slots, Shape có frame Freeform và fallback ID ổn định.
- CI riêng chạy Canvas Engine typecheck/tests, Registry typecheck, migration tests và Web typecheck.

### Chưa hoàn thành, không được coi là đã nghiệm thu

- Bộ resize handles tám hướng, rotation handle liên tục, multi-selection transform đầy đủ.
- Snap Guides, marquee selection và viewport pan/zoom trong giao diện Studio mới.
- Artboard Desktop/Tablet/Mobile trong Edit mode.
- Component Library drag-in và thao tác thêm component/shape đa dạng.
- Inspector theo schema cho mọi component, rich text inline editing, group/ungroup, reorder drag từ Layer Panel.
- Kiểm chứng browser cho nested slots, FreeformFrame context, DOM ID mapping của PuckRender, dữ liệu đã lưu cũ, autosave, preview và ZIP export.
- Full production build và e2e interaction checks.

### Quy tắc rollout

1. Giữ thay đổi trên feature branch cho tới khi Web typecheck, build, unit tests và browser checks đạt.
2. Không xóa registry, renderer, Puck Preview hoặc legacy adapters trong giai đoạn này.
3. Không chạy song song hai authority. Mọi pointer/selection/document mutation trong Edit mode phải đi qua Canvas Engine.
4. Legacy conversion chỉ là compatibility boundary, không phải nguồn selection hoặc frame state.
5. Chỉ merge khi kiểm chứng việc mở trang cũ, chỉnh sửa, save/reload, preview và export không làm mất dữ liệu hoặc thay đổi layout ngoài ý muốn.

---

## 1. Tầm nhìn và nguyên tắc sản phẩm

Canvas V2 không nên chỉ là một công cụ kéo thả các block dựng sẵn. Người dùng cần có cảm giác đang thiết kế một trang web trên một artboard tự do, có thể thao tác trực tiếp với các thành phần, hình khối và lớp nội dung.

### 1.1. Trải nghiệm mục tiêu

- Tạo website nhanh bằng AI hoặc bắt đầu từ trang trắng/template.
- Chỉnh sửa trực tiếp trên Canvas bằng thao tác kéo, thả, chọn, resize, rotate và căn chỉnh.
- Tự do tạo bố cục bằng các hình khối cơ bản như hình chữ nhật, hình tròn, đường thẳng, ảnh, icon và text.
- Dùng các thành phần website có ngữ nghĩa như Header, Section, Heading, Paragraph, Button, Image, Card, Form và Footer.
- Quản lý tất cả đối tượng qua Layer Panel, có tên gọi dễ hiểu, phân cấp rõ ràng, hỗ trợ nhóm, ẩn/hiện và khóa.
- Có thể chuyển đổi nhanh giữa Desktop, Tablet và Mobile.
- Xem trước website và xuất ra mã nguồn tĩnh HTML/CSS/JavaScript cùng tài nguyên hình ảnh.
- AI thao tác trên chính tài liệu Canvas, không tạo ra một hệ thống chỉnh sửa riêng biệt bên ngoài editor.

### 1.2. Nguyên tắc thiết kế cốt lõi

1. **Canvas là trung tâm:** Người dùng thao tác trên artboard, không bị buộc phải xây dựng website bằng một chuỗi form cấu hình.
2. **Object-first:** Mỗi phần tử là một node có ID ổn định, thuộc tính, trạng thái, quan hệ cha-con và layout riêng.
3. **Flow và Freeform cùng tồn tại:** Nội dung website thông thường dùng Flow Layout; các thành phần trang trí hoặc bố cục tự do dùng Freeform Layout.
4. **Một nguồn dữ liệu chuẩn:** Canvas Document là nguồn sự thật duy nhất cho Canvas, Layers, Preview, Persistence và Export.
5. **Một luồng thao tác:** Thao tác của người dùng, AI và các công cụ editor đều phải đi qua Canvas Operations.
6. **Không phá vỡ dữ liệu cũ:** Chuyển đổi từ editor hiện tại theo từng giai đoạn, có adapter và khả năng quay lại phiên bản cũ.
7. **Không khóa người dùng vào nền tảng:** Người dùng phải có thể xuất và sở hữu mã nguồn website.

---

## 2. Phạm vi tái xây dựng

### 2.1. Những phần cần xây mới hoặc tái cấu trúc

- Canvas Document Model V2.
- Canvas Operations và Validation.
- Editor Store và Interaction Controller.
- Geometry, Viewport và Transform Engine.
- Canvas Rendering Engine.
- Flow Layout Engine.
- Selection, Snapping và Alignment.
- Layer Panel và hệ thống quản lý đối tượng.
- Design Tools và Inspector.
- Responsive Editing.
- Adapter kết nối dữ liệu cũ.
- Tích hợp Preview, Persistence, AI và Export.

### 2.2. Những phần nên tận dụng lại

Không viết lại toàn bộ monorepo chỉ vì thay đổi editor. Các hệ thống sau nên được giữ lại nếu vẫn đáp ứng đúng trách nhiệm:

- Component Registry và định nghĩa schema của component.
- Các renderer hoặc component implementation đang có thể tái sử dụng.
- Document Engine và logic tạo HTML/CSS/JS, sau khi bổ sung adapter phù hợp.
- Export Worker và quy trình đóng gói ZIP.
- Hệ thống lưu trữ, API và backend hiện có.
- AI service/LangGraph hiện tại, nhưng thay đổi cách AI phát lệnh để dùng Canvas Operations.

### 2.3. Phần không nằm trong phạm vi giai đoạn nền tảng

- Chưa thay thế ngay toàn bộ editor production đang sử dụng Puck.
- Chưa tự động migrate toàn bộ dữ liệu cũ khi Canvas V2 chưa đạt parity.
- Chưa xây dựng một trình thiết kế đồ họa tổng quát thay thế Canva/Figma.
- Chưa đưa mọi loại CSS hoặc mọi hành vi DOM tùy ý vào Canvas V2.

---

## 3. Kiến trúc đích

Kiến trúc được chia theo trách nhiệm. Canvas Engine không phụ thuộc React và không biết về giao diện người dùng.

```text
apps/
  web/
    src/features/studio/
      StudioShell
      StudioToolbar
      StudioCanvas
      PageArtboard
      SelectionLayer
      TransformHandles
      SnapGuides
      LayerPanel
      InspectorPanel
      AssetPanel
      EditorStoreAdapter
      DocumentAdapter

  worker/
    export/
      StaticSiteExporter
      ZipPackager

packages/
  canvas-engine/
    model
    validation
    operations
    editor-store
    interaction-controller
    geometry
    viewport
    selection
    snapping
    history
    migration

  layout-engine/
    flow-layout
    measurement
    responsive-rules
    layout-validation

  registry/
    component-catalog
    component-schema
    component-renderers
    property-metadata

  document-engine/
    canvas-renderer-adapter
    preview-renderer
    html-generator
    css-generator
    asset-resolver
    export-adapter
```

> Tên package và folder ở trên là kiến trúc đề xuất. Có thể điều chỉnh theo cấu trúc repo thực tế, nhưng không được làm lẫn trách nhiệm giữa các engine.

### 3.1. Luồng dữ liệu chuẩn

```mermaid
flowchart TD
  User[User Interaction] --> Controller[Interaction Controller]
  AI[AI Agent] --> Ops[Canvas Operations]
  Toolbar[Toolbar / Inspector / Layers] --> Ops
  Controller --> Ops
  Ops --> Store[Editor Store]
  Store --> Doc[Canonical Canvas Document]
  Doc --> Renderer[Canvas Rendering Engine]
  Doc --> Layers[Layer Panel]
  Doc --> Preview[Preview Renderer]
  Doc --> Persistence[Persistence Adapter]
  Doc --> Export[Document Engine / Export Worker]
```

Mọi thay đổi trên tài liệu phải cập nhật đồng nhất các phần đang tiêu thụ document. Không để Layer Panel hoặc Preview tự giữ một bản dữ liệu độc lập.

---

## 4. Mô hình tài liệu và quy tắc Layout

### 4.1. Canvas Document

Canvas Document là cấu trúc dữ liệu độc lập với React và DOM. Tài liệu tối thiểu cần quản lý:

- `schemaVersion`: phiên bản schema để hỗ trợ migration.
- `id`, `title`: định danh và tên tài liệu.
- `page`: kích thước, background và cấu hình bố cục trang.
- `rootIds`: danh sách node ở cấp cao nhất theo thứ tự hiển thị.
- `nodes`: map node theo ID ổn định.
- Breakpoint/responsive settings khi phần responsive được triển khai.
- Metadata phục vụ persistence, versioning hoặc export nếu cần.

Mỗi node cần có:

- `id`, `type`, `name`.
- `props`: thuộc tính component.
- `parentId`, `childIds`.
- `layout`.
- `visible`, `locked`.
- Metadata mở rộng nếu cần, nhưng không lưu state giao diện tạm thời vào document.

### 4.2. Flow Layout

Dùng cho nội dung website có quan hệ bố cục thông thường:

- Header, Navigation, Section, Container.
- Heading, Paragraph, Button, Image.
- Card, Form, List, Grid và các nội dung tương tự.

Flow Layout phải hỗ trợ dần các đặc tính:

- Stack, Row và Grid.
- Gap, Padding.
- Align và Justify.
- Grow, Shrink, Basis.
- Wrap và giới hạn chiều rộng/chiều cao.
- Responsive overrides theo breakpoint.

**Quy tắc:** Phần tử Flow không được cưỡng ép hoạt động như đối tượng có tọa độ tuyệt đối. Khi resize, cần thay đổi ràng buộc hoặc thuộc tính layout thích hợp, không chỉ ghi đè `x/y/width/height`.

### 4.3. Freeform Layout

Dùng cho các đối tượng cần định vị tự do hoặc trang trí:

- Rectangle, Circle, Line và Shape.
- Badge, sticker, icon trang trí.
- Ảnh trang trí hoặc phần tử overlay.
- Các thành phần cần xoay, định vị hoặc xếp chồng tự do.

Freeform cần có frame:

- `x`, `y`.
- `width`, `height`.
- `rotation`.
- `zIndex` hoặc quy tắc thứ tự hiển thị tương đương.

### 4.4. Quan hệ giữa Flow và Freeform

- Một Section có thể là Flow Container.
- Section có thể chứa các phần tử Flow theo thứ tự nội dung.
- Một container có thể có lớp trang trí Freeform nếu kiến trúc hỗ trợ overlay.
- Không cho phép trộn layout tùy tiện nếu chưa định nghĩa rõ quy tắc chứa, tọa độ và render.
- Quy tắc chuyển đổi Flow ↔ Freeform phải rõ ràng, có xác nhận khi có nguy cơ thay đổi cấu trúc bố cục.

---

## 5. Roadmap triển khai theo giai đoạn

## Phase 0. Canvas Engine V2 Foundation

**Trạng thái: Đã merge vào `main`.**

Đã có:

- Package `@builder/canvas-engine` độc lập.
- Canvas Document Model V2.
- Flow và Freeform node layout model.
- Document validation.
- Immutable operations: insert, update, move, resize, rotate, set-layout, delete, duplicate.
- Bounded undo/redo history.
- Unit tests và GitHub Actions workflow riêng.
- EditorStore nền tảng quản lý document, selection, history và preview operations.
- InteractionController nền tảng cho thao tác kéo Freeform.
- Chuyển tọa độ màn hình sang tọa độ Canvas theo zoom và pan.

Các giới hạn còn lại:

- Chưa tích hợp vào editor production.
- Chưa có Canvas Rendering Engine.
- Chưa có transform handles, snapping hoặc multi-select marquee thực tế.
- Chưa có Flow Layout Engine đầy đủ.
- Chưa có Layer Panel V2.
- Chưa thay thế Puck.

**Merge record:** PR #1, merge commit `3c0c6fe1580f1d8c03c686b6f3b0697f8baf8dda`.

## Phase 1. Hoàn thiện Editor Runtime và Interaction Controller

**Mục tiêu:** Biến EditorStore và InteractionController thành runtime đủ tin cậy cho mọi thao tác trong editor.

### Công việc

- Chuẩn hóa Editor Snapshot và subscription lifecycle.
- Phân biệt committed document và transient preview state.
- Hỗ trợ transaction cho thao tác kéo dài nhiều frame.
- Mỗi lần drag/resize/rotate chỉ tạo một history entry khi commit.
- Undo/Redo phải hủy transient preview đúng cách.
- Selection đơn, multi-selection và primary selection.
- Dọn selection khi node bị xóa hoặc document thay đổi.
- Hỗ trợ thao tác theo batch, bảo đảm atomic: lỗi ở một operation thì không commit một phần.
- Chuẩn hóa trạng thái pointer: idle, pressed, dragging, resizing, rotating, panning, marquee.
- Hỗ trợ pointer cancel, escape và trường hợp mất focus.
- Không cho phép thao tác lên node bị khóa hoặc node cha bị khóa.
- Quy định rõ hành vi khi chọn node Flow và node Freeform.

### Kết quả cần có

- Runtime độc lập framework.
- Interaction state machine có thể unit test.
- Operation log/transaction rõ ràng.
- Không có history entry rác khi click hoặc drag không làm thay đổi dữ liệu.

### Tiêu chí nghiệm thu

- Drag rồi cancel không làm thay đổi document.
- Drag rồi commit tạo đúng một history entry.
- Undo/Redo khôi phục đúng trạng thái.
- Batch lỗi không làm document thay đổi một phần.
- Selection không chứa node không tồn tại.

## Phase 2. Geometry, Viewport và Transform Engine

**Mục tiêu:** Có lớp toán học thống nhất cho mọi thao tác trên Canvas.

### Công việc

- Screen coordinates ↔ Canvas coordinates.
- Viewport state: zoom, panX, panY.
- Zoom theo con trỏ chuột.
- Pan bằng chuột giữa, Space + drag hoặc gesture phù hợp.
- Tính bounding box của node và multi-selection.
- Hit testing để xác định node nằm dưới con trỏ.
- Transform handles: 8 điểm resize và rotation handle.
- Resize có kiểm soát tỉ lệ khi giữ Shift hoặc theo thuộc tính khóa tỉ lệ.
- Snap to grid, snap to edge, center và sibling alignment.
- Guideline hiển thị khoảng cách và trục căn chỉnh.
- Z-order operations: bring forward, send backward, bring to front, send to back.
- Geometry rules cho rotated rectangle và selection bounds.

### Quy tắc quan trọng

- Geometry engine không phụ thuộc DOM hoặc React.
- Cùng một phép biến đổi phải cho kết quả giống nhau dù gọi từ pointer, keyboard, inspector hay AI.
- Flow node dùng layout constraints; Freeform node dùng frame geometry.

### Tiêu chí nghiệm thu

- Zoom/pan không làm lệch vị trí thao tác.
- Resize và rotate không tạo ra kích thước âm hoặc NaN.
- Multi-selection transform giữ đúng quan hệ vị trí giữa các node.
- Snap guides không làm thay đổi document cho tới khi thao tác được commit.

## Phase 3. Canvas Rendering Engine và Artboard

**Mục tiêu:** Render Canvas Document thành một trang có thể thao tác trực tiếp.

### Công việc

- StudioCanvas và PageArtboard.
- Render node thông qua Component Registry.
- Hỗ trợ Flow container và Freeform overlay.
- Render page background, kích thước artboard và vùng làm việc.
- Render selected state, hover state và locked state.
- Selection outline và transform overlay tách biệt khỏi component output.
- Không để outline/handle bị xuất hiện trong Preview hoặc HTML export.
- Virtualization hoặc tối ưu render khi tài liệu có nhiều node.
- Cập nhật render theo EditorStore snapshot.
- Empty state để người dùng bắt đầu từ trang trắng.

### Quy tắc render

- Renderer chỉ đọc Canvas Document và registry.
- Không sửa trực tiếp document trong quá trình render.
- UI state như hover, pointer position, active handle không ghi vào document.
- Preview mode và edit mode dùng cùng dữ liệu, nhưng có thể dùng renderer configuration khác nhau.

### Tiêu chí nghiệm thu

- Mỗi node trong document được render đúng một lần trong cây tương ứng.
- Thứ tự node và z-order thể hiện đúng.
- Ẩn node không render ra nội dung nhìn thấy.
- Locked node vẫn hiển thị nhưng không nhận thao tác chỉnh sửa.
- Canvas render và Preview không tạo hai cấu trúc dữ liệu khác nhau.

## Phase 4. Flow Layout Engine

**Mục tiêu:** Làm cho nội dung website tự bố cục đúng quy tắc web, thay vì buộc người dùng đặt tọa độ từng phần tử.

### Công việc

- Stack, Row và Grid.
- Gap, Padding, Align, Justify.
- Width/Height, min/max constraints.
- Grow, Shrink và Basis.
- Wrap và overflow behavior.
- Nested containers.
- Đo kích thước phần tử phục vụ bounding box, selection và hit testing.
- Layout invalidation khi node hoặc parent thay đổi.
- Responsive rules cho từng breakpoint.
- Phân biệt layout size và visual frame.

### Chiến lược kỹ thuật

- Không tự viết lại toàn bộ CSS layout algorithm nếu browser có thể đảm nhận render layout.
- Flow Layout Engine nên quản lý constraints, measurement metadata, editor hit regions và dữ liệu cần cho thao tác.
- Browser renderer vẫn là nơi xác nhận kết quả layout cuối cùng của website.

### Tiêu chí nghiệm thu

- Thêm/xóa/reorder child không làm hỏng cấu trúc Flow.
- Thay đổi gap/padding/align cập nhật đúng bố cục.
- Nested Flow layout ổn định.
- Layout hoạt động hợp lý khi đổi viewport.

## Phase 5. Layer Panel V2 và quản lý thành phần

**Mục tiêu:** Người dùng luôn hiểu trang web gồm những thành phần nào và có thể kiểm soát chúng nhanh chóng.

### Công việc

- Layer tree phản ánh đúng `rootIds`, `parentId` và `childIds`.
- Tên layer dễ hiểu, ưu tiên tên do người dùng đặt; có fallback theo loại component.
- Icon phân biệt Section, Text, Image, Button, Shape, Group và các loại node.
- Expand/collapse nhóm.
- Select từ layer và đồng bộ selection lên Canvas.
- Drag reorder trong cùng parent.
- Move node sang parent khác khi hợp lệ.
- Multi-select trong Layer Panel.
- Rename, duplicate, delete.
- Lock/unlock và show/hide.
- Group/ungroup nếu model hỗ trợ group node rõ ràng.
- Context menu và keyboard shortcuts.
- Tìm kiếm layer khi tài liệu lớn.

### Nguyên tắc UX

- Tên layer phải mô tả công năng, không chỉ hiển thị tên kỹ thuật.
- Các thao tác thường dùng phải có vị trí nhất quán.
- Trạng thái khóa/ẩn phải trực quan.
- Không cho phép kéo node vào vị trí tạo vòng lặp hoặc vi phạm cấu trúc cây.

### Tiêu chí nghiệm thu

- Canvas selection và Layer selection luôn đồng bộ.
- Reorder trong Layers cập nhật đúng document và Canvas.
- Xóa parent xử lý subtree theo quy tắc đã định.
- Node locked không thể bị sửa/xóa do thao tác vô tình.

## Phase 6. Design Tools và Inspector

**Mục tiêu:** Tạo bộ công cụ thiết kế trực quan, đủ linh hoạt nhưng không làm giao diện quá tải.

### Công cụ Canvas

- Select/Move.
- Hand/Pan.
- Text.
- Image.
- Rectangle, Circle, Line và Shape.
- Frame/Section hoặc Container.
- Zoom controls.

### Inspector

- Nội dung và thuộc tính component.
- Typography: font, size, weight, line-height, letter spacing, alignment.
- Fill/background, border, radius, shadow, opacity.
- Spacing: margin/gap/padding theo layout model.
- Kích thước và constraints.
- Position/rotation cho Freeform.
- Responsive overrides.
- Accessibility metadata như alt text và semantic role khi phù hợp.

### Quy tắc UX

- Inspector thay đổi theo loại node được chọn.
- Chỉ hiển thị thuộc tính hợp lệ của layout hiện tại.
- Các thay đổi đều đi qua Canvas Operations.
- Các thao tác có thể undo/redo.

## Phase 7. Responsive Editing

**Mục tiêu:** Cho phép thiết kế và kiểm tra website trên nhiều kích thước màn hình mà không phá vỡ layout gốc.

### Công việc

- Preset Desktop, Tablet, Mobile.
- Custom viewport width.
- Breakpoint model thống nhất.
- Responsive overrides cho Flow properties.
- Quy tắc ẩn/hiện theo breakpoint.
- Điều chỉnh kích thước chữ, spacing, alignment và layout direction theo breakpoint.
- Preview theo viewport độc lập với canvas zoom.
- Cảnh báo overflow hoặc nội dung vượt khỏi viewport.

### Nguyên tắc dữ liệu

- Không tạo một bản document tách biệt cho từng thiết bị.
- Dùng một document với base style và responsive overrides.
- Chỉ lưu override khi giá trị khác base value.
- Quy định rõ cơ chế kế thừa từ Desktop xuống Tablet/Mobile.

### Tiêu chí nghiệm thu

- Chỉnh sửa Mobile không vô tình ghi đè Base/Desktop.
- Chuyển breakpoint không làm mất selection hoặc thay đổi cấu trúc cây.
- Preview ở cùng viewport cho kết quả tương ứng với Canvas.

## Phase 8. Document Adapter, Persistence và Puck Migration

**Mục tiêu:** Đưa Canvas V2 vào sản phẩm mà không làm mất tài liệu hoặc luồng làm việc cũ.

### Công việc

- Document Adapter giữa schema cũ và Canvas Document V2.
- Reader cho tài liệu Puck hiện tại.
- Migration có version và kiểm tra dữ liệu đầu vào.
- Mapping component type và props.
- Mapping hierarchy và thứ tự component.
- Ghi nhận các trường hợp chưa thể chuyển đổi tự động.
- Feature flag để bật Canvas V2 theo người dùng hoặc project.
- Giữ Legacy Editor làm fallback trong giai đoạn chuyển đổi.
- Autosave và trạng thái saving/saved/error.
- Optimistic update có cơ chế rollback.
- Versioning và recovery khi lưu lỗi.

### Chiến lược migration

1. Đọc được dữ liệu legacy trước khi thay đổi writer.
2. Tạo adapter một chiều legacy → Canvas V2.
3. So sánh kết quả preview của hai hệ thống.
4. Chạy thử trên bản copy hoặc project test.
5. Bật feature flag cho nhóm nội bộ.
6. Mở rộng dần sau khi đạt parity.
7. Chỉ ngừng Puck khi dữ liệu, tính năng và khả năng rollback đã được xác nhận.

### Tiêu chí nghiệm thu

- Tài liệu legacy không bị ghi đè trong quá trình thử nghiệm.
- Adapter báo rõ component hoặc property không hỗ trợ.
- Có thể mở lại project cũ bằng Legacy Editor trong giai đoạn chuyển đổi.
- Autosave không làm mất thay đổi hoặc sinh document không hợp lệ.

## Phase 9. Preview, HTML/CSS/JS Codegen và ZIP Export

**Mục tiêu:** Đảm bảo sản phẩm cuối cùng là một website thật, không chỉ là hình ảnh mô phỏng trên Canvas.

### Công việc

- Preview dùng canonical document.
- Render HTML semantic theo component registry.
- Generate CSS cho Flow, Freeform và responsive rules.
- Resolve asset URL và copy tài nguyên cần thiết.
- Export `index.html`, CSS, JS và thư mục assets.
- Đóng gói ZIP qua Export Worker.
- Kiểm tra relative paths và asset integrity.
- Không đưa editor controls, selection outlines hoặc debug metadata vào output.
- Preview/export parity tests.

### Tiêu chí nghiệm thu

- Website sau export có giao diện tương đương Preview trong phạm vi component được hỗ trợ.
- Tài nguyên ảnh/font/icon không bị thiếu.
- File xuất có thể chạy độc lập theo yêu cầu sản phẩm.
- Responsive rules hoạt động trong browser thật.

## Phase 10. AI-Native Editing

**Mục tiêu:** AI trở thành một người cộng tác thiết kế, thao tác trực tiếp trên tài liệu hiện hành.

### Công việc

- AI đọc snapshot hoặc phần document cần thiết.
- AI trả về danh sách Canvas Operations có schema rõ ràng.
- Validate operations trước khi áp dụng.
- Preview thay đổi trước khi commit trong các tác vụ lớn hoặc phá hủy.
- Cho phép người dùng chấp nhận hoặc hủy.
- Dùng cùng operation log và history với thao tác thủ công.
- Hỗ trợ các ý định như:
  - Thêm section.
  - Đổi màu hoặc typography.
  - Tạo card/grid.
  - Căn chỉnh và phân bố các thành phần.
  - Sắp xếp layer.
  - Tối ưu bố cục mobile.
  - Thay nội dung text hoặc hình ảnh.
- Phân quyền thao tác và giới hạn phạm vi node AI được sửa.
- Thông báo phần nào không thể thực hiện thay vì âm thầm bỏ qua.

### Quy tắc bắt buộc

- AI không ghi trực tiếp vào database hoặc sửa React state của Canvas.
- AI không tạo schema thứ hai song song với Canvas Document.
- AI không được bypass validation, lock rules hoặc permission checks.
- Mỗi tác vụ AI phải có kết quả có thể undo.

### Tiêu chí nghiệm thu

- AI operation hợp lệ có thể preview, commit và undo.
- Operation sai schema bị từ chối an toàn.
- AI không sửa node locked hoặc ngoài phạm vi được phép.
- Preview, Layers và Export phản ánh cùng một document sau khi AI commit.

## Phase 11. Hardening, Performance và Release

**Mục tiêu:** Đưa Canvas V2 từ tính năng thử nghiệm thành editor có thể sử dụng ổn định.

### Công việc

- Performance test với document có nhiều node.
- Kiểm tra render và interaction latency.
- Giảm rerender không cần thiết.
- Bảo đảm history không tăng bộ nhớ vô hạn.
- Recovery khi document lỗi hoặc autosave thất bại.
- Keyboard accessibility và focus management.
- Error reporting và structured logging.
- E2E tests cho các luồng quan trọng.
- Cross-browser testing.
- Feature flag rollout và rollback plan.
- Migration audit và backup strategy.

### Luồng E2E tối thiểu

1. Tạo project mới.
2. Thêm Section và các phần tử Flow.
3. Thêm Shape Freeform và kéo/resize/rotate.
4. Chọn nhiều layer, group/reorder và lock/hide.
5. Chuyển Desktop → Tablet → Mobile.
6. Undo/Redo nhiều thao tác.
7. Refresh và mở lại document.
8. Preview website.
9. Export ZIP và mở website đã export.
10. Yêu cầu AI thay đổi một khu vực, preview, commit và undo.

---

## 6. Quy tắc kỹ thuật xuyên suốt

### 6.1. Single Source of Truth

Canvas Document là nguồn dữ liệu chuẩn. Không được tạo các state độc lập cho Canvas tree, Layer tree, Preview document và Export document.

### 6.2. Immutable Operations

- Mọi thay đổi document đi qua operation API.
- Operation phải validate đầu vào.
- Operation phải bảo đảm tree consistency.
- Operation thất bại không được để lại trạng thái sửa dở.
- Các operation có thể compose thành transaction.

### 6.3. History

- History chỉ lưu thay đổi đã commit.
- Preview không tạo history entry.
- Drag/resize/rotate liên tục được gom thành một transaction.
- Operation mới sau Undo phải xóa Redo future.
- History có giới hạn và chiến lược quản lý bộ nhớ.

### 6.4. ID và Tree Integrity

- Mỗi node có ID ổn định, không dùng index làm ID.
- Node chỉ có một parent.
- `parentId` phải khớp với danh sách child của parent.
- Không được tạo cycle hoặc orphan node.
- Reorder và move phải giữ tree integrity.

### 6.5. Flow và Freeform không được trộn ngữ nghĩa

- Flow xử lý quan hệ bố cục.
- Freeform xử lý frame và transform trực tiếp.
- Inspector hiển thị đúng công cụ theo layout mode.
- AI và operation API phải tuân thủ quy tắc này.

### 6.6. UI không chứa business logic document

React components chỉ nhận snapshot và phát action. Validation, operations, geometry và history phải nằm trong các package engine tương ứng.

### 6.7. Compatibility trước khi thay thế

- Giữ legacy reader trong giai đoạn chuyển đổi.
- Không sửa hàng loạt tài liệu cũ khi chưa có migration plan.
- Mỗi giai đoạn cần feature flag hoặc cơ chế rollback phù hợp.

---

## 7. Cấu trúc giao diện Studio mục tiêu

Gợi ý bố cục tổng thể:

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Topbar: Project | Undo/Redo | Device Preview | Zoom | Preview | Export│
├─────────────┬───────────────────────────────────────┬────────────────┤
│ Left Panel  │                                       │ Right Inspector│
│             │             Canvas Workspace          │                │
│ Tools       │       ┌───────────────────────┐       │ Properties     │
│ Layers      │       │                       │       │ Layout         │
│ Assets      │       │      Page Artboard    │       │ Style          │
│ Components  │       │                       │       │ Responsive     │
│             │       └───────────────────────┘       │                │
└─────────────┴───────────────────────────────────────┴────────────────┘
```

Các panel nên có thể thu gọn để ưu tiên không gian Canvas. Không nên hiển thị quá nhiều nhóm component hoặc block dựng sẵn cùng lúc.

### 7.1. Quy ước tên gọi

Ưu tiên tên dễ hiểu với người dùng phổ thông:

- Section thay vì Generic Container khi đó là một vùng nội dung trang.
- Text/Heading/Paragraph thay vì các tên kỹ thuật khó hiểu.
- Shape thay vì Freeform Node trong giao diện.
- Layer là thuật ngữ dùng cho danh sách đối tượng.
- Layout dùng cho cách sắp xếp các phần tử.
- Position dùng cho vị trí của đối tượng Freeform.

Tên kỹ thuật vẫn được giữ trong code và registry, nhưng không nên bắt người dùng hiểu cấu trúc nội bộ.

---

## 8. Chiến lược triển khai và quản lý Git

### 8.1. Quy tắc nhánh

- `main`: phiên bản ổn định, chỉ nhận code đã được kiểm tra.
- `feat/*`: mỗi giai đoạn hoặc nhóm tính năng lớn phát triển trên nhánh riêng.
- Dùng Pull Request để review, kiểm thử và merge.
- Không force-push hoặc rewrite lịch sử `main`.

### 8.2. Quy trình cho mỗi phase

1. Kiểm tra trạng thái `main` và các thay đổi gần nhất.
2. Viết phạm vi, acceptance criteria và test plan.
3. Tạo feature branch.
4. Triển khai từng module nhỏ.
5. Chạy typecheck, lint, unit tests và các test liên quan.
6. Kiểm tra lại file đã push và diff thực tế.
7. Tạo/cập nhật Pull Request.
8. Chỉ merge khi required checks đạt và không còn lỗi nghiêm trọng.
9. Xác minh `main` đã trỏ tới merge commit.
10. Cập nhật roadmap và trạng thái phase.

### 8.3. Quy tắc commit

Dùng Conventional Commits, ví dụ:

- `feat(canvas-engine): add geometry utilities`
- `feat(studio): render canvas artboard`
- `fix(canvas-engine): prevent invalid tree mutation`
- `test(canvas-engine): cover multi-selection transforms`
- `docs(canvas): update rebuild roadmap`

### 8.4. Không đánh đồng CI package với build toàn ứng dụng

- Package CI xanh chỉ xác nhận package được kiểm tra đã qua các bước trong workflow.
- Trước release cần chạy kiểm thử tích hợp với web app, document engine, backend và export worker.
- Không tuyên bố hệ thống hoàn tất chỉ vì unit tests của Canvas Engine đã thành công.

---

## 9. Testing Strategy

### Unit tests

- Model constructors và defaults.
- Validation: invalid ID, duplicate ID, orphan, cycle, parent-child mismatch.
- Operations: insert, update, move, resize, rotate, duplicate, delete.
- Lock/visibility behavior.
- History: undo, redo, limit, redo invalidation.
- Store: selection, batch atomicity, preview, commit, cancel.
- Interaction: coordinate transforms, pointer lifecycle, drag/resize/rotate.
- Geometry: bounds, rotation, hit testing, snapping.
- Layout: nested Flow, gap, padding, grid, responsive overrides.

### Integration tests

- Store → Canvas Renderer.
- Store → Layer Panel.
- Store → Preview.
- Store → Persistence.
- Document → HTML/CSS Codegen.
- Export Worker → ZIP.
- AI operations → Store → Preview/Export.

### E2E tests

Thực hiện các luồng người dùng ở Phase 11. Kiểm thử trên các viewport Desktop, Tablet và Mobile.

### Regression tests

- Mở lại tài liệu cũ.
- So sánh legacy render và V2 render.
- Kiểm tra dữ liệu sau migration.
- Kiểm tra export không mất ảnh, font hoặc đường dẫn.

---

## 10. Definition of Done cho toàn bộ dự án

Canvas V2 chỉ được xem là hoàn thành khi đáp ứng toàn bộ điều kiện sau:

- [ ] Người dùng có thể tạo và chỉnh sửa trang trên Artboard.
- [ ] Flow và Freeform hoạt động cùng nhau theo quy tắc rõ ràng.
- [ ] Chọn, multi-select, move, resize, rotate và snapping hoạt động ổn định.
- [ ] Layer Panel phản ánh chính xác document tree.
- [ ] Rename, reorder, group, lock, hide và delete hoạt động an toàn.
- [ ] Undo/Redo nhất quán cho thao tác thủ công và AI.
- [ ] Responsive editing hoạt động trên Desktop, Tablet và Mobile.
- [ ] Preview dùng cùng nguồn dữ liệu với Canvas.
- [ ] Autosave/persistence có recovery và không làm mất dữ liệu.
- [ ] Tài liệu legacy có adapter/migration và phương án fallback.
- [ ] AI chỉ chỉnh sửa thông qua Canvas Operations đã validate.
- [ ] Export ZIP tạo ra website HTML/CSS/JS hoạt động thực tế.
- [ ] E2E tests và regression tests đạt.
- [ ] Có feature rollout và rollback plan.
- [ ] Tài liệu kỹ thuật và hướng dẫn sử dụng được cập nhật.

---

## 11. Rủi ro chính và cách giảm thiểu

| Rủi ro | Hậu quả | Cách giảm thiểu |
|---|---|---|
| Thay Puck quá sớm | Mất tính năng hoặc tài liệu cũ không mở được | Dùng adapter, feature flag và giữ Legacy Editor |
| Flow và Freeform thiếu quy tắc | Layout khó dự đoán, thao tác xung đột | Định nghĩa layout contract và test riêng từng mode |
| Có nhiều nguồn dữ liệu | Canvas, Layers, Preview lệch nhau | Dùng một canonical document và operations chung |
| History lưu quá nhiều state | Tăng bộ nhớ, Undo chậm | Bounded history, transactions và tối ưu snapshot |
| AI ghi trực tiếp vào document | Dữ liệu lỗi, không undo được | AI chỉ trả về validated operations |
| Export lệch Preview | Người dùng không nhận được website đúng thiết kế | Preview/export parity tests |
| Responsive dùng tọa độ tuyệt đối | Website vỡ trên mobile | Flow constraints và breakpoint overrides |
| Canvas render quá nhiều node | Editor giật/lag | Tối ưu subscription, render boundaries và virtualization khi cần |

---

## 12. Trạng thái hiện tại và bước triển khai tiếp theo

### Trạng thái đã xác nhận

- [x] Canvas Engine V2 Foundation đã merge vào `main`.
- [x] Document Model, Validation và Operations cơ bản.
- [x] History nền tảng.
- [x] EditorStore nền tảng.
- [x] InteractionController kéo Freeform cơ bản.
- [x] Unit tests và workflow Canvas Engine đã chạy thành công trên commit merge.
- [ ] Canvas Rendering Engine.
- [ ] Geometry/Transform đầy đủ.
- [ ] Flow Layout Engine hoàn chỉnh.
- [ ] Layer Panel V2.
- [ ] Inspector và Design Tools.
- [ ] Responsive Editing.
- [ ] Puck Adapter và migration.
- [ ] Preview/Export integration.
- [ ] AI-native editing.
- [ ] E2E và release hardening.

### Thông tin merge hiện tại

- Repository: `JackSilver08/Fast-Site-Build-Project`
- PR: [#1 - Canvas Engine V2 foundation](https://github.com/JackSilver08/Fast-Site-Build-Project/pull/1)
- Merge commit: `3c0c6fe1580f1d8c03c686b6f3b0697f8baf8dda`
- Branch đích: `main`

### Bước tiếp theo được đề xuất

**Bắt đầu Phase 2: Geometry, Viewport và Transform Engine**, đồng thời hoàn thiện những phần còn thiếu của Interaction Controller nếu cần.

Lý do: trước khi xây giao diện Canvas Rendering và transform handles, hệ thống cần có phép toán tọa độ, bounding box, hit testing và transform thống nhất. Đây sẽ là nền tảng để các thao tác chuột thể hiện chính xác trên Artboard.

### Deliverables kế tiếp

1. `geometry.ts`: vector, rectangle, bounds, rotation và intersection utilities.
2. `viewport.ts`: zoom, pan, screen-to-canvas và canvas-to-screen.
3. `selection.ts`: selection bounds, multi-selection và hit testing.
4. `transform.ts`: move, resize, rotate và transform constraints.
5. `snapping.ts`: grid, edge, center và alignment guides.
6. Unit tests cho từng nhóm geometry/transform.

Sau khi các API này ổn định, chuyển sang Phase 3 để dựng Artboard và render tương tác trên giao diện Studio.

---

## 13. Quyết định kiến trúc cần giữ xuyên suốt

> **Không xây một Puck mới với tên gọi khác.** Mục tiêu là một Canvas Editor object-first, có layout engine đủ thông minh cho website và freeform đủ linh hoạt cho thiết kế.

> **Không biến mọi thứ thành block.** Block/component là một loại đối tượng trong Canvas, không phải giới hạn duy nhất của hệ thống. Shape, text, image, container và component website đều cần được quản lý thống nhất như node.

> **Không để AI và người dùng có hai cách chỉnh sửa khác nhau.** Cả hai cùng phát lệnh qua một operation system, cùng validation và cùng history.

> **Không merge một giai đoạn chỉ vì code đã được push.** Chỉ merge khi kiểm tra tương ứng đã đạt, diff được xác minh và khả năng tương thích đã được xem xét.

