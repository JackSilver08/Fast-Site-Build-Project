import type { CanonicalBlock } from "./types";

export type LibraryGroupId =
  | "web"
  | "text"
  | "media"
  | "layout"
  | "sections"
  | "interactive";

export interface LibraryGroupMeta {
  id: LibraryGroupId;
  title: string;
  subtitle: string;
}

export interface LibraryItemMeta {
  type: string;
  label: string;
  group: LibraryGroupId;
  kind: "single" | "section";
  description: string;
  keywords: string;
}

export interface EditableTemplatePreset {
  id: string;
  name: string;
  description: string;
  badge: string;
  createBlocks: (idGen: (prefix: string) => string) => CanonicalBlock[];
}

export const LIBRARY_GROUPS: LibraryGroupMeta[] = [
  { id: "web", title: "Thành phần trang web", subtitle: "Khung chính của website" },
  { id: "text", title: "Văn bản", subtitle: "Tiêu đề, nội dung & nhãn" },
  { id: "media", title: "Hình ảnh và phương tiện", subtitle: "Ảnh, video, biểu tượng & hình khối" },
  { id: "layout", title: "Bố cục", subtitle: "Tự do, Flexbox, Chia cột & Lưới" },
  { id: "sections", title: "Mẫu phần trang", subtitle: "Cụm nội dung dựng sẵn" },
  { id: "interactive", title: "Thành phần tương tác", subtitle: "Nút, biểu mẫu, tab & popup" },
];

export const LIBRARY_ITEMS: LibraryItemMeta[] = [
  // A. Thành phần trang web
  {
    type: "HeaderNavbar",
    label: "Thanh đầu trang (Header)",
    group: "web",
    kind: "section",
    description: "Chứa logo thương hiệu và các nút menu ở đầu trang web.",
    keywords: "header thanh dau trang menu navbar logo",
  },
  {
    type: "Footer",
    label: "Chân trang (Footer)",
    group: "web",
    kind: "section",
    description: "Hiển thị thông tin bản quyền và liên kết ở cuối trang.",
    keywords: "footer chan trang ban quyen lien ket",
  },
  {
    type: "Container",
    label: "Khung chứa nội dung",
    group: "web",
    kind: "single",
    description: "Giữ các thành phần bên trong cùng một khu vực ngay ngắn.",
    keywords: "container khung chua noi dung section wrap",
  },
  {
    type: "GroupBlock",
    label: "Nhóm thành phần",
    group: "web",
    kind: "single",
    description: "Gom nhiều đối tượng thành một cụm để di chuyển cùng nhau.",
    keywords: "group nhom thanh phan cum doi tuong",
  },

  // B. Văn bản
  {
    type: "Heading",
    label: "Tiêu đề chính / phụ",
    group: "text",
    kind: "single",
    description: "Tạo dòng tiêu đề lớn nổi bật cho trang hoặc từng mục.",
    keywords: "heading tieu de h1 h2 h3 van ban chu",
  },
  {
    type: "TextBlock",
    label: "Đoạn văn bản",
    group: "text",
    kind: "single",
    description: "Viết mô tả chi tiết, giới thiệu hoặc nội dung bài viết.",
    keywords: "text block doan van ban mo ta chu",
  },
  {
    type: "Badge",
    label: "Nhãn nội dung",
    group: "text",
    kind: "single",
    description: "Nhãn nổi bật nhỏ gọn để gắn tag hoặc đặt đè lên ảnh.",
    keywords: "badge nhan noi dung tag chip nhan",
  },

  // C. Hình ảnh và phương tiện
  {
    type: "ImageBlock",
    label: "Hình ảnh",
    group: "media",
    kind: "single",
    description: "Hiển thị ảnh có thể kéo đổi kích thước, cắt khung và bo 4 góc.",
    keywords: "image hinh anh anh photo crop",
  },
  {
    type: "VideoBlock",
    label: "Video",
    group: "media",
    kind: "single",
    description: "Nhúng video YouTube, Vimeo hoặc file video trực tiếp vào trang.",
    keywords: "video youtube mp4 phim phuong tien",
  },
  {
    type: "IconBlock",
    label: "Biểu tượng",
    group: "media",
    kind: "single",
    description: "Chèn biểu tượng vector sắc nét tùy biến màu và kích thước.",
    keywords: "icon bieu tuong vector symbol",
  },
  {
    type: "ShapeBlock",
    label: "Hình khối",
    group: "media",
    kind: "single",
    description: "Khối trang trí chữ nhật, tròn hoặc nền sau nút bấm và chữ.",
    keywords: "shape hinh khoi trang tri hinh chu nhat tron",
  },
  {
    type: "Divider",
    label: "Đường kẻ phân cách",
    group: "media",
    kind: "single",
    description: "Kẻ đường ngang ngăn cách giữa hai phần nội dung.",
    keywords: "divider duong ke phan cach gach ngang",
  },
  {
    type: "Spacer",
    label: "Khoảng cách trống",
    group: "media",
    kind: "single",
    description: "Tạo khoảng trống thoáng đãng giữa các thành phần.",
    keywords: "spacer khoang cach trong khoang trang",
  },

  // D. Bố cục
  {
    type: "FreeformFrame",
    label: "Khung thiết kế tự do",
    group: "layout",
    kind: "single",
    description: "Kéo thả tự do X/Y, xoay, đổi kích thước 8 góc và chồng lớp.",
    keywords: "freeform khung thiet ke tu do canva figma chong lop",
  },
  {
    type: "FlexBox",
    label: "Bố cục ngang/dọc (Flexbox)",
    group: "layout",
    kind: "single",
    description: "Sắp xếp các thành phần theo hàng ngang hoặc cột dọc tự động.",
    keywords: "flexbox bo cuc ngang doc hang cot flex",
  },
  {
    type: "Columns",
    label: "Chia cột",
    group: "layout",
    kind: "single",
    description: "Chia khu vực thành 2 hoặc 3 cột cân đối (responsive).",
    keywords: "columns chia cot 2 cot 3 cot bo cuc",
  },
  {
    type: "GridLayout",
    label: "Bố cục dạng lưới",
    group: "layout",
    kind: "single",
    description: "Xếp thẻ sản phẩm, ảnh hoặc dịch vụ thành lưới đều 2–4 cột.",
    keywords: "grid bo cuc dang luoi gallery thu vien the",
  },

  // E. Mẫu phần trang
  {
    type: "HeroSection",
    label: "Phần giới thiệu nổi bật",
    group: "sections",
    kind: "section",
    description: "Tạo phần đầu trang gồm tiêu đề, mô tả và nút hành động.",
    keywords: "hero section phan gioi thieu noi bat banner dau trang",
  },
  {
    type: "FeaturesSection",
    label: "Phần giới thiệu tính năng",
    group: "sections",
    kind: "section",
    description: "Trình bày các điểm mạnh hoặc dịch vụ chính theo dạng lưới.",
    keywords: "features tinh nang dich vu uu diem",
  },
  {
    type: "PricingSection",
    label: "Phần bảng giá",
    group: "sections",
    kind: "section",
    description: "So sánh các gói sản phẩm, dịch vụ kèm nút đăng ký.",
    keywords: "pricing bang gia goi dich vu",
  },
  {
    type: "Testimonial",
    label: "Phần đánh giá khách hàng",
    group: "sections",
    kind: "section",
    description: "Hiển thị nhận xét, số sao và thông tin khách hàng.",
    keywords: "testimonial danh gia nhan xet khach hang review",
  },

  // F. Thành phần tương tác
  {
    type: "Button",
    label: "Nút bấm",
    group: "interactive",
    kind: "single",
    description: "Nút kêu gọi hành động có thể gắn Flow mở popup hoặc chuyển trang.",
    keywords: "button nut bam cta hanh dong click",
  },
  {
    type: "NavLink",
    label: "Nút điều hướng",
    group: "interactive",
    kind: "single",
    description: "Liên kết hoặc nút menu gắn trong Header và Footer.",
    keywords: "navlink dieu huong menu lien ket van ban lien ket",
  },
  {
    type: "ContactForm",
    label: "Biểu mẫu liên hệ",
    group: "interactive",
    kind: "section",
    description: "Thu thập thông tin khách hàng với các trường tùy biến linh hoạt.",
    keywords: "contact form bieu mau lien he dang ky",
  },
  {
    type: "ModalDialog",
    label: "Cửa sổ bật lên",
    group: "interactive",
    kind: "section",
    description: "Hộp thoại popup hiển thị khi người dùng nhấn nút kích hoạt.",
    keywords: "modal dialog cua so bat len popup",
  },
  {
    type: "TabsSection",
    label: "Tab chuyển nội dung",
    group: "interactive",
    kind: "section",
    description: "Chuyển đổi qua lại nhiều bảng nội dung trong cùng không gian.",
    keywords: "tabs tab chuyen noi dung",
  },
  {
    type: "AccordionSection",
    label: "Nội dung thu gọn/mở rộng",
    group: "interactive",
    kind: "section",
    description: "Danh sách câu hỏi thường gặp bấm để đóng/mở câu trả lời.",
    keywords: "accordion faq cau hoi thuong gap thu gon mo rong",
  },
];

export const EDITABLE_TEMPLATES: EditableTemplatePreset[] = [
  {
    id: "tpl-corp-hero",
    name: "Hero website doanh nghiệp (Tự do)",
    description: "Khung tự do gồm ảnh, chữ nổi trên nền khối và nút hành động — kéo chỉnh mọi lớp.",
    badge: "Tự do",
    createBlocks: (idGen) => [
      {
        type: "FreeformFrame",
        props: {
          id: idGen("frame"),
          title: "Hero Doanh Nghiệp",
          minHeight: 460,
          keepFreeformOnMobile: false,
          visualStyle: { backgroundColor: "#0f172a" },
          items: [
            {
              type: "ShapeBlock",
              props: {
                id: idGen("shape"),
                shapeType: "circle",
                visualStyle: {
                  backgroundColor: "linear-gradient(135deg, #4f75ff, #7c3aed)",
                  opacity: 25,
                },
                frame: { x: 640, y: -40, w: 340, h: 340, rotate: 0 },
              },
            },
            {
              type: "Badge",
              props: {
                id: idGen("badge"),
                text: "GIẢI PHÁP DOANH NGHIỆP 2026",
                tone: "blue",
                frame: { x: 48, y: 64, w: 230, h: 32, rotate: 0 },
              },
            },
            {
              type: "Heading",
              props: {
                id: idGen("heading"),
                text: "Nâng tầm thương hiệu số với giao diện thiết kế riêng",
                level: "h1",
                visualStyle: { fontSize: 40, fontWeight: "800", textColor: "#ffffff", lineHeight: 1.15 },
                frame: { x: 48, y: 112, w: 540, h: 110, rotate: 0 },
              },
            },
            {
              type: "TextBlock",
              props: {
                id: idGen("text"),
                content: "Chỉnh sửa tự do mọi lớp chữ, hình ảnh và nút bấm ngay trên Canvas mà không cần viết code.",
                visualStyle: { fontSize: 16, textColor: "#cbd5e1" },
                frame: { x: 48, y: 232, w: 500, h: 68, rotate: 0 },
              },
            },
            {
              type: "Button",
              props: {
                id: idGen("btn"),
                label: "Nhận tư vấn ngay",
                variant: "primary",
                frame: { x: 48, y: 320, w: 200, h: 48, rotate: 0 },
                interactions: [],
              },
            },
            {
              type: "ImageBlock",
              props: {
                id: idGen("img"),
                src: "/images/builder-illustration.png",
                alt: "Minh họa doanh nghiệp",
                fit: "fill",
                cropZoom: 1,
                focusX: 50,
                focusY: 50,
                visualStyle: { radiusTL: 20, radiusTR: 20, radiusBR: 20, radiusBL: 20 },
                frame: { x: 620, y: 60, w: 360, h: 300, rotate: 0 },
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: "tpl-shop-hero",
    name: "Hero cửa hàng trực tuyến",
    description: "Bố cục 2 cột dễ chỉnh: sản phẩm nổi bật bên phải, ưu đãi và nút mua bên trái.",
    badge: "Mẫu",
    createBlocks: (idGen) => [
      {
        type: "Columns",
        props: {
          id: idGen("cols"),
          layoutRatio: "50-50",
          gap: "lg",
          visualStyle: { backgroundColor: "#f8fafc", paddingTop: 48, paddingBottom: 48 },
          col1: [
            {
              type: "Badge",
              props: { id: idGen("badge"), text: "ƯU ĐÃI MỚI • GIẢM 20%", tone: "rose" },
            },
            {
              type: "Heading",
              props: {
                id: idGen("heading"),
                text: "Bộ sưu tập thiết kế tối giản cho không gian sống",
                level: "h1",
                visualStyle: { fontSize: 36, fontWeight: "800" },
              },
            },
            {
              type: "TextBlock",
              props: {
                id: idGen("text"),
                content: "Giao hàng toàn quốc trong 24h. Đổi trả linh hoạt trong 30 ngày.",
              },
            },
            {
              type: "Button",
              props: {
                id: idGen("btn"),
                label: "Mua sắm ngay",
                variant: "primary",
                interactions: [],
              },
            },
          ],
          col2: [
            {
              type: "ImageBlock",
              props: {
                id: idGen("img"),
                src: "/images/builder-illustration.png",
                alt: "Sản phẩm nổi bật",
                fit: "fill",
              },
            },
          ],
          col3: [],
        },
      },
    ],
  },
  {
    id: "tpl-product-showcase",
    name: "Khối giới thiệu sản phẩm",
    description: "Hình ảnh sản phẩm kết hợp danh sách điểm nhấn chỉnh sửa trực tiếp.",
    badge: "Mẫu",
    createBlocks: (idGen) => [
      {
        type: "Columns",
        props: {
          id: idGen("cols"),
          layoutRatio: "33-67",
          gap: "lg",
          col1: [
            {
              type: "ImageBlock",
              props: {
                id: idGen("img"),
                src: "/images/builder-illustration.png",
                alt: "Chi tiết sản phẩm",
                fit: "fill",
              },
            },
          ],
          col2: [
            {
              type: "Heading",
              props: {
                id: idGen("heading"),
                text: "Thiết kế tinh gọn, hiệu năng vượt trội",
                level: "h2",
              },
            },
            {
              type: "TextBlock",
              props: {
                id: idGen("text"),
                content: "Mọi chi tiết bên trong khối này đều là thành phần độc lập, bạn có thể thay ảnh, sửa chữ hoặc thêm nút mới bất kỳ lúc nào.",
              },
            },
            {
              type: "Button",
              props: {
                id: idGen("btn"),
                label: "Tìm hiểu thêm",
                variant: "secondary",
                interactions: [],
              },
            },
          ],
          col3: [],
        },
      },
    ],
  },
  {
    id: "tpl-team-grid",
    name: "Khối giới thiệu đội ngũ & Đánh giá",
    description: "Lưới 3 cột trình bày thành viên hoặc phản hồi khách hàng thực tế.",
    badge: "Mẫu",
    createBlocks: (idGen) => [
      {
        type: "GridLayout",
        props: {
          id: idGen("grid"),
          columnsDesktop: "3",
          gap: 20,
          visualStyle: { paddingTop: 40, paddingBottom: 40 },
          items: [
            {
              type: "Testimonial",
              props: {
                id: idGen("t1"),
                quote: "Giao diện kéo thả mượt như Canva nhưng xuất ra code HTML/CSS rất sạch.",
                author: "Minh Anh",
                role: "Product Lead",
                rating: 5,
              },
            },
            {
              type: "Testimonial",
              props: {
                id: idGen("t2"),
                quote: "Khả năng xếp lớp và căn lề thông minh giúp team thiết kế landing page chỉ trong 15 phút.",
                author: "Hoàng Nam",
                role: "Founder Studio",
                rating: 5,
              },
            },
            {
              type: "Testimonial",
              props: {
                id: idGen("t3"),
                quote: "Bảng Layer rõ ràng giúp quản lý hàng chục chi tiết chồng lớp cực kỳ dễ dàng.",
                author: "Thu Hà",
                role: "UI Designer",
                rating: 5,
              },
            },
          ],
        },
      },
    ],
  },
  {
    id: "tpl-cta-banner",
    name: "Khối lời kêu gọi hành động (CTA)",
    description: "Khối kêu gọi đăng ký nổi bật đặt trước chân trang.",
    badge: "Mẫu",
    createBlocks: (idGen) => [
      {
        type: "Container",
        props: {
          id: idGen("cta-box"),
          maxWidth: "4xl",
          paddingY: "lg",
          backgroundTone: "dark",
          visualStyle: {
            backgroundColor: "#1e293b",
            radiusTL: 24,
            radiusTR: 24,
            radiusBR: 24,
            radiusBL: 24,
            marginTop: 24,
            marginBottom: 24,
          },
          content: [
            {
              type: "Heading",
              props: {
                id: idGen("cta-h"),
                text: "Sẵn sàng ra mắt website của bạn hôm nay?",
                level: "h2",
                visualStyle: { textAlign: "center", textColor: "#ffffff" },
              },
            },
            {
              type: "TextBlock",
              props: {
                id: idGen("cta-p"),
                content: "Bắt đầu thiết kế trực quan ngay bây giờ và tải trọn bộ mã nguồn sạch khi hoàn tất.",
                visualStyle: { textAlign: "center", textColor: "#cbd5e1" },
              },
            },
            {
              type: "Button",
              props: {
                id: idGen("cta-btn"),
                label: "Bắt đầu thiết kế ngay",
                variant: "primary",
                align: "center",
                interactions: [],
              },
            },
          ],
        },
      },
    ],
  },
];

export function normalizeVietnameseSearch(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}
