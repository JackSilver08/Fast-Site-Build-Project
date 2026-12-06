# Nghiên cứu Kiến trúc: Hệ thống Kéo Thả Giao Diện Web, Flow Tương Tác & Sinh Mã Nguồn HTML/CSS/JavaScript

> **Dự án:** AI Website Builder (`Fast Site Build Project`)  
> **Tuyên bố giá trị:** *Build Fast. Edit Freely. Own Your Code.*  
> **Ngày lập tài liệu:** 06/12/2026  
> **Mục tiêu tài liệu:** Phân tích toàn diện bài toán kỹ thuật để xây dựng trình kéo thả giao diện web có khả năng sinh mã nguồn HTML/CSS/JS sạch và cấu hình Flow tương tác cho nút/phần tử (ví dụ: *click nút "Trang chủ" trong Header → tự reload trang / chuyển trang*), đối chiếu với công nghệ sẵn có trong repository và đề xuất các cải tiến kiến trúc phù hợp nhất cho dự án.

---

## Mục lục

1. [Bài toán tổng quan & Những gì chúng ta sẽ xây dựng](#1-bài-toán-tổng-quan--những-gì-chúng-ta-sẽ-xây-dựng)
2. [Kiến trúc mục tiêu: 4 phân hệ cốt lõi](#2-kiến-trúc-mục-tiêu-4-phân-hệ-cốt-lõi)
   - [2.1. Canonical Document AST & Kéo thả lồng nhau](#21-canonical-document-ast--kéo-thả-lồng-nhau)
   - [2.2. Event–Action Flow Engine (Flow cho nút & phần tử)](#22-eventaction-flow-engine-flow-cho-nút--phần-tử)
   - [2.3. Trình biên dịch Mã nguồn (HTML / CSS / JS Codegen Compiler)](#23-trình-biên-dịch-mã-nguồn-html--css--js-codegen-compiler)
   - [2.4. Tích hợp AI Agent thao tác qua Structured Operations](#24-tích-hợp-ai-agent-thao-tác-qua-structured-operations)
3. [Kiểm kê & Đánh giá Công nghệ có sẵn trong Dự án](#3-kiểm-kê--đánh-giá-công-nghệ-có-sẵn-trong-dự-án)
   - [3.1. Bảng tổng hợp Tech Stack hiện tại](#31-bảng-tổng-hợp-tech-stack-hiện-tại)
   - [3.2. Những nền tảng đã xây tốt](#32-những-nền-tảng-đã-xây-tốt)
4. [Phân tích Khoảng trống (Gap Analysis) & Những điểm cần Cải tiến](#4-phân-tích-khoảng-trống-gap-analysis--những-điểm-cần-cải-tiến)
   - [4.1. Nâng cấp Editor: Từ Section phẳng sang Component + Slot lồng nhau](#41-nâng-cấp-editor-từ-section-phẳng-sang-component--slot-lồng-nhau)
   - [4.2. Bổ sung Flow Schema, Visual Flow Inspector & Preview Sandbox](#42-bổ-sung-flow-schema-visual-flow-inspector--preview-sandbox)
   - [4.3. Sửa lỗ hổng CSS khi Export & Nâng cấp Tailwind v4 Compiler](#43-sửa-lỗ-hổng-css-khi-export--nâng-cấp-tailwind-v4-compiler)
   - [4.4. Biên dịch Flow sang Vanilla JS sạch (Thay thế runtime placeholder)](#44-biên-dịch-flow-sang-vanilla-js-sạch-thay-thế-runtime-placeholder)
   - [4.5. Đa trang (Multi-page), Asset Collector & Live Code Preview](#45-đa-trang-multi-page-asset-collector--live-code-preview)
   - [4.6. Tối ưu hóa kiến trúc AI: Giữ 100% TypeScript hay tách Python LangGraph?](#46-tối-ưu-hóa-kiến-trúc-ai-giữ-100-typescript-hay-tách-python-langgraph)
5. [Lộ trình Triển khai Đề xuất (Theo từng Phase)](#5-lộ-trình-triển-khai-đề-xuất-theo-từng-phase)
6. [Checklist Nghiệm thu Kỹ thuật (Definition of Done)](#6-checklist-nghiệm-thu-kỹ-thuật-definition-of-done)

---

## 1. Bài toán tổng quan & Những gì chúng ta sẽ xây dựng

Một hệ thống thiết kế web kéo thả hiện đại không chỉ dừng ở việc sắp xếp khối giao diện tĩnh, mà phải giải quyết trọn vẹn 3 vòng lặp khép kín:

1. **Thiết kế trực quan (Visual Drag & Drop)**:
   - Người dùng kéo thả được cả ở cấp **Section lớn** (Header, Hero, Features, Pricing, Footer) lẫn **Phần tử con (Atomic Elements)** bên trong (Logo, NavLink, Button, Heading, Text, Image, Container, Columns).
   - Tùy chỉnh nội dung, màu sắc, khoảng cách, responsive theo 3 kích thước màn hình (`Desktop`, `Tablet`, `Mobile`).
2. **Thiết lập Hành vi & Flow tương tác (Interaction Flow Builder)**:
   - Mỗi nút bấm, thẻ hoặc thành phần tương tác có thể gắn **Trigger → Action Chain** trực quan mà không cần viết code tay.
   - Ví dụ thực tế:
     - Click nút **"Trang chủ"** trong Header → Nếu đang ở trang chủ thì **tự reload trang** (`window.location.reload()`) và cuộn về đầu trang; nếu đang ở trang con (`/about`) thì **chuyển về `index.html`**.
     - Click nút **"Liên hệ ngay"** → Cuộn mượt (`scrollIntoView`) tới `#contact` hoặc mở Popup Form.
     - Submit Form → Validate → Gọi API Webhook → Nếu thành công thì hiện Toast xanh & đóng Modal; nếu lỗi thì hiện thông báo lỗi.
3. **Sinh mã nguồn sạch & Độc lập (Clean HTML / CSS / JavaScript Codegen)**:
   - Xem trước code hoặc xuất ra gói `.zip` chứa website tĩnh hoàn chỉnh (`index.html`, `about.html`, `css/style.css`, `js/main.js`, `images/`, `fonts/`).
   - Giải nén mở trực tiếp bằng trình duyệt (`file://`) hoặc đẩy lên Vercel / Netlify / GitHub Pages / Nginx đều **chạy đúng giao diện, đúng responsive và đúng mọi Flow nút bấm** mà không phụ thuộc server của Builder.

### Nguyên tắc kiến trúc bất biến: Canonical JSON là "Nguồn sự thật duy nhất"

Tuyệt đối **không** lưu chuỗi HTML thô làm dữ liệu gốc của Editor, vì HTML thô rất khó đồng bộ Undo/Redo, khó kiểm soát xung đột khi AI và người dùng cùng sửa, và dễ vỡ cấu trúc khi đổi style responsive.

```mermaid
flowchart LR
    U["Người dùng (Visual Drag & Drop)"] --> API["Core API & Document Engine"]
    AI["AI Agent (Structured Ops)"] --> API
    API --> DB["Canonical JSON Document (PostgreSQL JSONB)"]
    DB --> ED["Editor Canvas (Edit Mode)"]
    DB --> PV["Interactive Preview Sandbox"]
    DB --> CG["Export Compiler (HTML + CSS + JS)"]
    CG --> ZIP["Static Website Bundle (.zip)"]
```

Mọi lớp — từ **Editor**, **AI Agent**, **Interactive Preview** đến **Export Worker** — đều đọc và ghi thông qua một **Component & Flow Schema** duy nhất.

---

## 2. Kiến trúc mục tiêu: 4 phân hệ cốt lõi

### 2.1. Canonical Document AST & Kéo thả lồng nhau

Để kéo thả được nút bấm vào Header, kéo thẻ vào lưới 3 cột, hay lồng Container trong Section, mô hình dữ liệu mỗi Node trong cây Document cần có 5 thành phần chuẩn:

```ts
export interface CanonicalElementNode {
  type: string; // Khớp với Component Registry: "HeaderNavbar", "Button", "Container"...
  props: {
    id: string; // Định danh ổn định (VD: "btn-home-header"), làm neo cho CSS & JS
    // Nội dung & cấu hình riêng của component
    [key: string]: unknown;
    // Các vùng thả con (Slots) chứa mảng CanonicalElementNode[] lồng nhau
    // Responsive style overrides theo breakpoint
    responsiveStyle?: {
      base: StyleProps;
      tablet?: Partial<StyleProps>;
      mobile?: Partial<StyleProps>;
    };
    // Danh sách Flow tương tác của phần tử này
    interactions?: InteractionFlow[];
  };
}
```

**So sánh chiến lược kéo thả (Component + Slot vs. Freeform CSS Canvas):**

| Khía cạnh | Puck (`SlotField` lồng nhau) | GrapesJS / Craft.js (Low-level DOM) |
| :--- | :--- | :--- |
| **Cách dựng UI** | Kết hợp Prebuilt Sections + Layout Containers (`Container`, `Grid`, `Header`) có `slot` thả các Atomic (`Button`, `Text`, `Image`) | Thao tác trực tiếp từng thẻ `div`, `span`, chỉnh CSS tự do từng thuộc tính Flexbox/Grid/Position |
| **Ưu thế với AI** | **Rất cao** — AI sinh JSON theo Zod schema chặt chẽ, hầu như không bao giờ vỡ layout | Dễ bị AI sinh CSS chồng chéo hoặc lệch responsive |
| **Độ sạch mã xuất** | Markup semantic, thống nhất design system | Dễ phình thẻ `div` lồng nhau sâu và CSS trùng lặp nếu không tối ưu |
| **Kết luận cho dự án** | **Phù hợp nhất** (đã có `@puckeditor/core` v0.24 hỗ trợ `type: "slot"` chuẩn) | Chỉ nên cân nhắc nếu định vị là tool chuyên cho Frontend Designer thuần túy (như Webflow) |

---

### 2.2. Event–Action Flow Engine (Flow cho nút & phần tử)

Thay vì cho phép chèn chuỗi JavaScript tự do vào props (gây rủi ro XSS và gãy code khi export), hệ thống cần mô hình hóa tương tác theo dạng **Declarative Event–Action Graph**.

#### A. Schema cho Event & Action Steps

```ts
export type FlowTrigger =
  | "click"
  | "double_click"
  | "mouse_enter"
  | "submit"
  | "page_load";

export type FlowCondition =
  | { kind: "always" }
  | { kind: "current_route_equals"; route: string }
  | { kind: "state_equals"; key: string; value: string | boolean | number };

export type ActionStep =
  | {
      id: string;
      type: "reload_page";
      params: { scrollToTop?: boolean };
    }
  | {
      id: string;
      type: "navigate";
      params: {
        targetType: "internal_page" | "external_url";
        route?: string; // VD: "/", "/about"
        url?: string;
        newTab?: boolean;
      };
    }
  | {
      id: string;
      type: "scroll_to";
      params: { targetElementId: string; behavior?: "smooth" | "auto" };
    }
  | {
      id: string;
      type: "toggle_element";
      params: { targetElementId: string; mode: "show" | "hide" | "toggle" };
    }
  | {
      id: string;
      type: "open_modal" | "close_modal";
      params: { modalId: string };
    }
  | {
      id: string;
      type: "switch_tab";
      params: { tabsElementId: string; tabIndex: number };
    }
  | {
      id: string;
      type: "show_toast";
      params: { message: string; variant: "info" | "success" | "error" };
    }
  | {
      id: string;
      type: "http_request";
      params: {
        url: string;
        method: "GET" | "POST";
        bodyFromForm?: boolean;
        onSuccess?: ActionStep[];
        onError?: ActionStep[];
      };
    };

export interface InteractionFlow {
  id: string;
  name?: string;
  trigger: FlowTrigger;
  condition?: FlowCondition;
  preventDefault?: boolean;
  steps: ActionStep[];
}
```

**Ví dụ cụ thể với nút "Trang chủ" trên Header:**
- Nếu người dùng cấu hình đơn giản: `trigger: "click"` → `steps: [{ type: "reload_page", params: { scrollToTop: true } }]`.
- Nếu người dùng cấu hình đa trang thông minh:
  - Flow 1: `condition: { kind: "current_route_equals", route: "/" }` → `reload_page`.
  - Flow 2: `condition: { kind: "always" }` → `navigate` về `internal_page: "/"`.

#### B. Tách bạch 3 Chế độ Thực thi (Bắt buộc để không phá hỏng Editor)

Một lỗi kinh điển khi làm Web Builder có Flow là gắn thẳng `onClick` vào component đang render trong Editor. Khi đó người dùng click vào nút "Trang chủ" để sửa chữ thì **cả trình Editor bị reload mất toàn bộ phiên làm việc**.

```mermaid
flowchart TD
    F["InteractionFlow JSON"] --> M{"Môi trường thực thi?"}
    M -->|"1. Edit Mode (isEditing = true)"| E["Vô hiệu hóa chạy Flow - Click chỉ chọn Element và hiện Badge"]
    M -->|"2. Interactive Preview Sandbox"| P["Flow Interpreter trong iframe - navigate đổi activePageId, reload làm mới iframe"]
    M -->|"3. Export Static Bundle"| X["Biên dịch Vanilla JS (js/main.js) - location.reload, href='./about.html', scrollIntoView"]
```

#### C. UI thiết kế Flow (2 tầng trải nghiệm)
- **Tầng 1 — Quick Preset (cho người không chuyên)**: Một dropdown ngay trong bảng Properties của Button/NavLink:
  - *Không hành động*
  - *Tải lại trang hiện tại (Reload)*
  - *Đi tới trang trong website (chọn từ danh sách `pages`)*
  - *Cuộn tới mục trên trang (chọn từ danh sách `id` / tên các Section)*
  - *Mở đường dẫn ngoài (URL)*
  - *Mở Popup / Modal*
- **Tầng 2 — Action Chain Builder (cho luồng nâng cao)**: Bấm `+ Thêm bước` để nối chuỗi hành động tuần tự hoặc nhánh `Thành công / Thất bại` (ví dụ: `Submit Form → Gọi Webhook → Hiện Toast → Đóng Modal`).

---

### 2.3. Trình biên dịch Mã nguồn (HTML / CSS / JS Codegen Compiler)

Khi xuất mã nguồn (hoặc xem Live Code trong Editor), Compiler thực hiện 3 bước biên dịch độc lập từ Canonical Document:

#### A. HTML Compiler (Đa trang & Đường dẫn tương đối)
- Render từng trang từ bảng `pages` trong dự án:
  - Trang `isHome = true` (`route: "/"`) → `index.html`.
  - Trang con (`route: "/about"`, `"/services/detail"`) → `about.html`, `services/detail.html`.
- **Rewrite Link nội bộ**: Mọi `href="/about"` hoặc `navigate` tới `/about` được tự động tính thành đường dẫn tương đối (`./about.html` hoặc `../index.html`), đảm bảo mở trực tiếp bằng `file://` trên máy cá nhân vẫn điều hướng được.
- **Asset Localizer**: Tải ảnh/font từ URL về thư mục `images/`, `fonts/` (đi qua kiểm tra chống SSRF) và đổi `src` thành `./images/hero-01.webp`.

#### B. CSS Compiler (Giải quyết trọn vẹn bài toán Tailwind + Theme + Responsive)
Khi render React sang HTML tĩnh (`renderToStaticMarkup`), HTML chỉ chứa tên class (như `bg-blue-600 px-6 py-3 sm:text-5xl`), chưa có file CSS định nghĩa các class đó. Compiler cần kết hợp 3 lớp vào `css/style.css`:
1. **CSS Custom Properties (Theme Tokens)**: Sinh `:root { --color-primary: ...; --font-sans: ...; --radius-base: ...; }` từ `project.themeJson`.
2. **Programmatic Tailwind CSS v4 Build**: Thu thập toàn bộ HTML của tất cả trang vừa render, trích xuất tập hợp utility class đang sử dụng và biên dịch trực tiếp trong Export Worker thành CSS tinh gọn (chỉ chứa những class thực sự xuất hiện, được minify).
3. **Per-Element Responsive Rules**: Với các thuộc tính style động mà user tự kéo chỉnh (padding, margin, màu hex tùy chọn theo Desktop/Tablet/Mobile), compiler sinh CSS theo `#element-id` và `@media (max-width: 1024px)`, `@media (max-width: 768px)` thay vì nhồi `style="..."` inline cứng nhắc.

#### C. JavaScript Compiler (So sánh 2 chiến lược & Đề xuất Hybrid)

| Tiêu chí | Phương án 1: Declarative Micro-Runtime (`data-flow` + JSON) | Phương án 2: Flow-to-Vanilla-JS Codegen |
| :--- | :--- | :--- |
| **Cách hoạt động** | Nhúng JSON cấu hình flow vào cuối trang + 1 engine event delegation chung | Duyệt cây node có `interactions` và sinh thẳng code JS `addEventListener` cho từng nút |
| **Độ dễ đọc cho Dev** | Thấp — dev mở `main.js` chỉ thấy engine đọc JSON | **Rất cao** — code tường minh như lập trình viên tự viết |
| **Tốc độ & Dung lượng** | Tốt khi trang có hàng trăm flow giống nhau | Siêu nhẹ khi trang có 5–20 flow, zero abstraction |
| **Đề xuất cho dự án** | Dùng **Flow Interpreter** cho **Interactive Preview** trong Builder | Dùng **Vanilla JS Codegen (Hybrid)** cho **Export ZIP** để giữ đúng cam kết *"Own Your Code"* |

**Ví dụ `js/main.js` được Compiler tự động sinh ra:**
```javascript
// Generated by AI Website Builder - Flow Compiler
document.addEventListener("DOMContentLoaded", function () {
  // [Header] Nút "Trang chủ" (#btn-header-home): Click -> Reload trang
  const btnHeaderHome = document.getElementById("btn-header-home");
  if (btnHeaderHome) {
    btnHeaderHome.addEventListener("click", function (event) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "instant" });
      window.location.reload();
    });
  }

  // [Header] Nút Menu Mobile (#btn-mobile-menu): Click -> Toggle Drawer
  const btnMobileMenu = document.getElementById("btn-mobile-menu");
  if (btnMobileMenu) {
    btnMobileMenu.addEventListener("click", function (event) {
      event.preventDefault();
      const drawer = document.getElementById("mobile-nav-drawer");
      if (drawer) drawer.classList.toggle("is-open");
    });
  }
});
```

---

### 2.4. Tích hợp AI Agent thao tác qua Structured Operations

Để AI tự tạo được trang có Header, Hero, Form và tự gán Flow cho nút bấm (ví dụ: AI tự gắn flow `reload_page` cho nút Trang chủ, `scroll_to('#contact')` cho nút CTA Hero):
- AI **không** trả về HTML/JS tự do.
- AI gọi các tool chuẩn hóa (`add_element`, `update_element`, `move_element`, `create_page`, `update_theme`) phát ra `OperationEnvelope` có `base_version` và `operation_id`.
- Mọi payload từ AI đều đi qua cùng Zod Schema của `@builder/registry` (bao gồm `InteractionFlowSchema`) và `applyDocumentOperation()` trong `@builder/document-engine` trước khi lưu DB và stream event lên UI.

---

## 3. Kiểm kê & Đánh giá Công nghệ có sẵn trong Dự án

Qua rà soát toàn bộ mã nguồn hiện có trong workspace, dự án đang sở hữu một nền tảng hạ tầng kỹ thuật rất bài bản theo mô hình Monorepo.

### 3.1. Bảng tổng hợp Tech Stack hiện tại

| Tầng hệ thống | Công nghệ & Phiên bản đã cài | Vị trí trong Repo | Mức độ hoàn thiện hiện tại |
| :--- | :--- | :--- | :--- |
| **Monorepo & Build** | `pnpm@9.15.4`, `turbo@^2.11.0`, `typescript@^5.7.3`, Node `>=22` | [package.json](../package.json) | Đầy đủ |
| **Web Framework** | `next@^16.0.0` (App Router + Turbopack), `react@^19.0.0`, `lucide-react@^1.0.0` | [apps/web/package.json](../apps/web/package.json) | Đầy đủ |
| **Visual Editor** | `@puckeditor/core@^0.24.0` (hỗ trợ `SlotField`, `CustomField`, `RichtextField`, `Render`) | [packages/registry/package.json](../packages/registry/package.json), [BuilderWorkspace.tsx](../apps/web/src/components/BuilderWorkspace.tsx) | Đã tích hợp cơ bản |
| **Styling Engine** | `tailwindcss@^4.0.0` (`4.3.5`), `@tailwindcss/postcss`, `@tailwindcss/node@4.3.5` | [apps/web/package.json](../apps/web/package.json) | Đã có cho App Web, **chưa nối vào Export Worker** |
| **AI & Chat SDK** | `ai@^7.0.101`, `@ai-sdk/google@^4.0.0`, `@ai-sdk/openai@^4.0.0`, `@assistant-ui/react@^0.15.38`, `zod@^3.24.2` | [packages/ai-core/package.json](../packages/ai-core/package.json), [route.ts](../apps/web/src/app/api/chat/route.ts) | Mới có API chat streaming planning, chưa nối UI & tool ops |
| **Database & ORM** | PostgreSQL 16 + `drizzle-orm@^0.45.4` + `postgres@^3.4.5` | [schema.ts](../packages/db/src/schema.ts) | Schema rất đầy đủ (`projects`, `documents`, `pages`, `document_versions`, `operations`, `build_runs`, `build_events`, `assets`, `export_jobs`) |
| **Operation Engine** | `@builder/document-engine` (Zod validation + Optimistic Concurrency + Idempotency) | [engine.ts](../packages/document-engine/src/engine.ts), [operations.ts](../packages/document-engine/src/operations.ts) | Chạy tốt cho mảng phẳng `content[]` |
| **Queue & Storage** | Redis 7 + `bullmq@^6.7.12` + MinIO/S3 (`@aws-sdk/client-s3`) + `archiver@^7.0.1` | [apps/worker/src/index.ts](../apps/worker/src/index.ts), [docker-compose.yml](../docker-compose.yml) | Queue & upload S3 hoạt động; render tĩnh còn sơ khai |
| **Security Guards** | Kiểm tra quyền sở hữu API, chống SSRF & Path Traversal ZIP | [ssrf.ts](../apps/worker/src/security/ssrf.ts), [operations/route.ts](../apps/web/src/app/api/v1/documents/%5BdocumentId%5D/operations/route.ts) | Đã có module bảo mật nền tảng |

### 3.2. Những nền tảng đã xây tốt
1. **Phân tách gói Monorepo rất sạch**: `@builder/registry` là cầu nối dùng chung giữa Web Editor (`apps/web`), AI (`packages/ai-core`), Engine (`packages/document-engine`) và Export Worker (`apps/worker`).
2. **Cơ chế chống ghi đè & lịch sử phiên bản**: Endpoint [operations/route.ts](../apps/web/src/app/api/v1/documents/%5BdocumentId%5D/operations/route.ts) đã làm chuẩn giao dịch PostgreSQL (`transaction`), kiểm tra `operationId` idempotency, kiểm tra `base_version` conflict (trả HTTP `409`) và lưu snapshot vào `document_versions`.
3. **Export Snapshot bất biến**: [exports/route.ts](../apps/web/src/app/api/v1/projects/%5BprojectId%5D/exports/route.ts) pin đúng `documentVersion` tại thời điểm bấm export trước khi đẩy job sang BullMQ.
4. **Autosave an toàn trên Editor**: [BuilderWorkspace.tsx](../apps/web/src/components/BuilderWorkspace.tsx) đã xử lý debounce, max-wait, flush bằng `keepalive` khi đóng tab/quay về trang chủ.

---

## 4. Phân tích Khoảng trống (Gap Analysis) & Những điểm cần Cải tiến

Dù hạ tầng khung đã tốt, khi đối chiếu với mục tiêu **kéo thả UI linh hoạt + tạo Flow cho nút + sinh HTML/CSS/JS hoàn chỉnh**, dự án hiện đang có **6 khoảng trống quan trọng** cần cải tiến:

### 4.1. Nâng cấp Editor: Từ Section phẳng sang Component + Slot lồng nhau

- **Hiện trạng**: [components.tsx](../packages/registry/src/components.tsx) chỉ có 5 block phẳng (`HeroSection`, `FeaturesSection`, `Heading`, `TextBlock`, `ContactForm`). Chưa có `HeaderNavbar`, `Footer`, `Button`, `NavLink`, `Container`, `Columns`, `Modal`, `Tabs`, `Accordion`. Đồng thời [engine.ts](../packages/document-engine/src/engine.ts) mới chỉ thao tác trên mảng phẳng `currentDocument.content`.
- **Cải tiến cần làm**:
  1. Tận dụng **`SlotField` (`type: "slot"`) có sẵn trong `@puckeditor/core@^0.24.0`** để thiết kế các khối bố cục (`HeaderNavbar`, `SectionContainer`, `ColumnsGrid`, `CardBox`, `ModalDialog`, `Footer`). Khi đó người dùng có thể kéo thả nút `Button` hoặc `NavLink` trực tiếp vào vùng `navItems` của Header hoặc kéo `Heading`/`Button` vào trong `ColumnsGrid`.
  2. Nâng cấp `packages/document-engine` với các hàm duyệt cây đệ quy (`findNodeById`, `updateNodeDeep`, `moveNodeDeep`, `deleteNodeDeep`) hỗ trợ `parent_id` + `slot_name` khi AI hoặc người dùng sửa một nút nằm lồng bên trong Header hay Container.
  3. Giới hạn độ sâu cây (VD: tối đa 6 cấp) và validate `allowedChildren` / `allow` để tránh kéo thả sai cấu trúc.

### 4.2. Bổ sung Flow Schema, Visual Flow Inspector & Preview Sandbox

- **Hiện trạng**:
  - `HeroSection` mới chỉ có `<a href={ctaHref}>` tĩnh; hoàn toàn chưa có schema `interactions` trong [types.ts](../packages/registry/src/types.ts).
  - [BuilderWorkspace.tsx](../apps/web/src/components/BuilderWorkspace.tsx) chỉ render `<Puck />` ở chế độ Edit, không có chế độ **Preview** để test thử nút bấm.
- **Cải tiến cần làm**:
  1. Tạo `InteractionFlowSchema` trong `@builder/registry` hỗ trợ tối thiểu 8 action thiết yếu cho website: `reload_page`, `navigate`, `scroll_to`, `toggle_element`, `open_modal`, `close_modal`, `switch_tab`, `show_toast`, `http_request`.
  2. Tạo **Puck Custom Field (`FlowEditorField`)**: hiển thị ngay ở thanh Properties bên phải khi user chọn bất kỳ `Button` / `NavLink` / `HeaderLogo` / `Card` nào, cho phép chọn nhanh Preset (*"Reload trang"*, *"Chuyển trang"*, *"Cuộn tới mục"*) hoặc thêm chuỗi nhiều bước.
  3. Truyền `puck.isEditing` (của `PuckContext`) vào component render: khi `isEditing === true`, click nút chỉ select block và hiển thị badge flow; khi chuyển sang tab **Xem trước (Preview)** trong `BuilderWorkspace` (render `<PuckRender>` trong iframe sandbox với `metadata={{ mode: "preview", onNavigatePage, onReloadPreview }}`), người dùng bấm nút **"Trang chủ"** sẽ thấy khung Preview tự reload thật hoặc chuyển trang mượt mà!

### 4.3. Sửa lỗ hổng CSS khi Export & Nâng cấp Tailwind v4 Compiler

- **Hiện trạng (Lỗi nghiêm trọng cần xử lý sớm)**: Trong [static-renderer.ts](../apps/worker/src/renderer/static-renderer.ts), hàm `renderStaticPageHtml()` dùng `renderToStaticMarkup` tạo HTML mang đầy class Tailwind (`bg-slate-950`, `px-6`, `py-20`, `grid`, `sm:grid-cols-2`...), **nhưng `buildDefaultCssBundle()` chỉ xuất 4 dòng CSS reset** (`*, body, img`). Kết quả là file ZIP xuất ra hiện tại bị **mất toàn bộ giao diện Tailwind CSS**.
- **Cải tiến cần làm**:
  1. Cài `@tailwindcss/node` (cùng phiên bản `4.3.5` đang dùng ở `apps/web`) vào `apps/worker` và dùng API `compile()` + `optimize()` ngay trong Worker:
     - Quét tất cả chuỗi HTML của các trang vừa render để trích xuất danh sách candidate class.
     - Truyền `@import "tailwindcss";` kèm `@theme { ... }` lấy từ `project.themeJson` vào `compile()`, gọi `compiler.build(candidates)` và `optimize(..., { minify: true })`.
     - Xuất ra `css/style.css` hoàn chỉnh, nhẹ, chứa 100% utility class thực dùng.
  2. Thêm **Responsive Style Compiler**: Chuyển thuộc tính `responsiveStyle` (khoảng cách, căn lề, màu nền tùy biến theo Desktop/Tablet/Mobile) của từng node thành CSS rule gắn vào `#${node.props.id}` kèm `@media` queries trong `css/style.css`.

### 4.4. Biên dịch Flow sang Vanilla JS sạch (Thay thế runtime placeholder)

- **Hiện trạng**: `buildDefaultJsRuntime()` trong [static-renderer.ts](../apps/worker/src/renderer/static-renderer.ts#L52-L64) mới chỉ gắn alert cho `form[data-has-endpoint="false"]`.
- **Cải tiến cần làm**:
  - Viết module `compileFlowsToVanillaJs(pagesData)` trong `apps/worker`:
    - Duyệt đệ quy toàn bộ cây Puck Data (cả `content` lẫn `slots`).
    - Gom các component có `interactions` và sinh code JS chuẩn DOM (`document.getElementById(...).addEventListener(...)`) cho từng trang hoặc theo `data-page-route`.
    - Chỉ nhúng các hàm runtime dùng chung (như `__showToast`, `__openModal`, `__initTabs`, `__initAccordion`) **nếu trang thực sự có sử dụng** loại action/component đó (tree-shaking ở mức compiler).
    - Tự động xử lý các flow điều kiện (VD: kiểm tra `window.location.pathname` để quyết định `reload()` nếu đang ở trang chủ hay `window.location.href = './index.html'` nếu đang ở trang khác).

### 4.5. Đa trang (Multi-page), Asset Collector & Live Code Preview

- **Hiện trạng**:
  - Bảng `pages` đã tồn tại trong [schema.ts](../packages/db/src/schema.ts#L80-L96) và có API lấy danh sách trang, nhưng Editor chưa có **Page Switcher / Page Manager**, Export Worker ([apps/worker/src/index.ts](../apps/worker/src/index.ts)) mới chỉ xuất 1 `documentId` thành 1 file `index.html`.
  - [apps/web](../apps/web) mới có endpoint tạo job export (`POST`), **chưa có endpoint `GET` lấy trạng thái job + signed download URL** và chưa có nút Export ZIP trên thanh header của `BuilderWorkspace`.
  - [ssrf.ts](../apps/worker/src/security/ssrf.ts) đã viết sẵn `isSafeExternalAssetUrl()`, nhưng chưa có bước `AssetCollector` thu thập ảnh trong document để đóng gói vào `images/` trong ZIP.
- **Cải tiến cần làm**:
  1. Thêm CRUD Page (`POST/PATCH/DELETE /api/v1/projects/[projectId]/pages`) và **Page Switcher** trên header Editor để tạo nhiều trang (`/`, `/about`, `/contact`), giúp Flow *"Chuyển trang"* hoạt động thật sự giữa các trang.
  2. Bổ sung **Code Preview Modal / Drawer** trong Editor: dùng chính bộ compiler (chạy lightweight trên server hoặc client) để user bấm nút **"Xem Code"** là thấy ngay HTML / CSS / JS đang được sinh ra theo thời gian thực khi họ vừa kéo thả hoặc gắn Flow cho nút.
  3. Hoàn thiện `AssetCollector` trong Export Worker + thêm `GET /api/v1/projects/[projectId]/exports/[exportJobId]` trả trạng thái job & signed S3/MinIO URL để tải ZIP ngay từ UI.

### 4.6. Tối ưu hóa kiến trúc AI: Giữ 100% TypeScript hay tách Python LangGraph?

- **Quan sát thực tế**: Tài liệu `.docx` ban đầu đề xuất tách thêm một service Python LangGraph riêng, nhưng codebase thực tế đã cài sẵn **Vercel AI SDK v7 (`ai@^7.0.101`) + `@ai-sdk/google` + `@ai-sdk/openai` + `@assistant-ui/react`** hoàn toàn bằng TypeScript trong `apps/web` và `packages/ai-core`.
- **Khuyến nghị cải tiến**: **Không nên tách thêm Python service ở giai đoạn hiện tại.** Giữ toàn bộ AI Orchestrator trên **TypeScript + Vercel AI SDK (`streamText` với multi-step `tools` + `Output.object` theo Zod)** mang lại 3 lợi ích lớn cho dự án này:
  1. Chia sẻ trực tiếp `propsSchema`, `InteractionFlowSchema` từ `@builder/registry` và `applyDocumentOperation` từ `@builder/document-engine` mà không phải nhân đôi schema sang Python/Pydantic.
  2. Giảm độ phức tạp vận hành Docker/Dev (chỉ cần `web` + `worker` + `postgres` + `redis` + `minio`).
  3. Dễ đồng bộ trực tiếp AI Tool Calls → `operations` DB → Redis Pub/Sub / SSE để đẩy **Swarm Cursor & Build Timeline** lên giao diện theo thời gian thực.

---

## 5. Lộ trình Triển khai Đề xuất (Theo từng Phase)

```mermaid
flowchart LR
    P1["Phase 1: Nested Slots & Registry (Header, Button, Container)"] --> P2["Phase 2: Flow Engine & Preview Sandbox"]
    P2 --> P3["Phase 3: Codegen Compiler (HTML, Tailwind v4 CSS, Vanilla JS)"]
    P3 --> P4["Phase 4: AI Builder & Swarm UX (Tool Calling, Timeline)"]
    P4 --> P5["Phase 5: Asset Collector, History & Security"]
```

| Phase | Mục tiêu chính | Hạng mục cụ thể | Kết quả kiểm chứng |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Kéo thả đa cấp & Hệ thống Layout | • Nâng `packages/registry` dùng `SlotField` (`type: "slot"`).<br>• Thêm `HeaderNavbar`, `NavLink`, `Button`, `Container`, `Columns`, `Footer`, `Image`.<br>• Nâng `document-engine` hỗ trợ tìm/sửa/di chuyển đệ quy trong slots.<br>• Thêm `ThemeTokens` & `ResponsiveModel` cho element. | Kéo được nút "Trang chủ" vào trong `HeaderNavbar`, kéo `Button`/`Heading` vào `Columns`, đổi màu/font toàn site. |
| **Phase 2** | Flow cho nút & Interactive Preview | • Định nghĩa `InteractionFlowSchema` (reload, navigate, scroll, modal, toggle, toast, http_request).<br>• Tạo `FlowEditorField` (Preset + Action Chain) trong Puck Properties.<br>• Thêm tab **Preview Sandbox** trong `BuilderWorkspace` tách biệt khỏi Edit Mode. | Trong Edit Mode bấm nút chỉ select; sang Preview bấm "Trang chủ" → iframe reload hoặc điều hướng trang; bấm CTA → cuộn mượt xuống `#contact`. |
| **Phase 3** | Compiler HTML / CSS / JS & Export thật | • Tích hợp `@tailwindcss/node` (`compile` + `optimize`) sinh `css/style.css`.<br>• Viết `FlowToJsCompiler` sinh `js/main.js` Vanilla JS tường minh.<br>• Hỗ trợ Multi-page export (`index.html`, `about.html`...) với relative link.<br>• Thêm `GET` export status + nút Tải ZIP & Live Code Preview. | Tải file ZIP giải nén mở `index.html` trực tiếp trên máy: giao diện Tailwind hiển thị đúng 100%, bấm nút "Trang chủ" reload thật, chuyển trang chạy đúng. |
| **Phase 4** | Kết nối AI Agent & Swarm Cursors | • Nối khung phải `BuilderWorkspace` với `@assistant-ui/react` + `ai` SDK tool calling.<br>• Cho phép AI sinh cả cấu trúc trang + Flow cho nút (`scroll_to`, `navigate`, `reload_page`).<br>• Phát `build_events` qua SSE để hiện Build Timeline & AI Cursor thật. | Chat yêu cầu *"Tạo landing page bán khóa học có nút Trang chủ reload và nút Đăng ký cuộn xuống form"* → AI tự dựng UI + gắn Flow chính xác. |
| **Phase 5** | Asset, Version History & Harden | • Hoàn thiện `AssetCollector` trong `apps/worker` (tải ảnh qua `ssrf.ts` vào `images/`).<br>• Thêm Modal xem & khôi phục `document_versions`.<br>• Bổ sung Interactive Components nâng cao: `Modal`, `Tabs`, `Accordion`, `Carousel`. | Export hoạt động ổn định offline (không phụ thuộc link ảnh tạm), khôi phục version cũ 1 click, vượt qua test bảo mật XSS/SSRF/ZIP path traversal. |

---

## 6. Checklist Nghiệm thu Kỹ thuật (Definition of Done)

Trước khi coi hệ thống hoàn chỉnh ở cấp độ sản phẩm, mọi bản build/export phải vượt qua các tiêu chí sau:

- [ ] **Không reload nhầm trong Editor**: Click vào nút có Flow `reload_page` hoặc `navigate` trong lúc chỉnh sửa (`isEditing = true`) tuyệt đối không làm tải lại hay điều hướng trang Editor.
- [ ] **Hoạt động ở chế độ mở file cục bộ (`file://`)**: Mở `index.html` trực tiếp từ thư mục giải nén vẫn nhận đầy đủ `css/style.css`, `js/main.js`, ảnh trong `images/` và chuyển trang qua lại bình thường.
- [ ] **CSS không bị thiếu class**: Mọi utility class Tailwind xuất hiện trong HTML của bất kỳ trang nào đều có mặt trong `css/style.css`, kể cả các class responsive (`sm:`, `md:`, `lg:`) và theme CSS variables.
- [ ] **JS sạch & An toàn**: File `js/main.js` chỉ chứa code xử lý cho các Flow và interactive widget thực sự tồn tại trên trang; không eval chuỗi tự do, không sinh script chứa secret/token nội bộ.
- [ ] **Xung đột Human vs. AI**: Nếu người dùng vừa chỉnh sửa thủ công khiến `version` tăng lên, mọi AI operation dùng `base_version` cũ phải nhận `409 Conflict` và rebase lại chứ không được âm thầm ghi đè công sức của người dùng.
- [ ] **Trải nghiệm Form minh bạch**: Form chưa cấu hình `endpointUrl` hoặc Flow `http_request` phải cảnh báo rõ trong Editor và README khi export, không giả lập gửi thành công sai sự thật.
