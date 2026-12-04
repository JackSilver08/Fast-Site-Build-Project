import type {
  DefaultComponentProps,
  Fields,
  PuckComponent,
} from "@puckeditor/core";
import { z } from "zod";
import type { RegistryComponentDefinition } from "./types";

interface TypedPuckConfig<TProps extends DefaultComponentProps> {
  label?: string;
  fields?: Fields<TProps>;
  defaultProps?: TProps;
  render: PuckComponent<TProps>;
}

function defineRegistryComponent<TProps extends DefaultComponentProps>(
  def: Omit<RegistryComponentDefinition<TProps>, "puckConfig"> & {
    puckConfig: TypedPuckConfig<TProps>;
  }
): RegistryComponentDefinition<TProps> {
  return def as unknown as RegistryComponentDefinition<TProps>;
}

const HeroPropsSchema = z.object({
  id: z.string().optional(),
  headline: z.string().min(1).max(160),
  subheadline: z.string().max(400),
  ctaText: z.string().min(1).max(60),
  ctaHref: z.string().min(1).max(200),
  alignment: z.enum(["left", "center"]).default("center"),
});

type HeroProps = z.infer<typeof HeroPropsSchema>;

const FeaturesPropsSchema = z.object({
  id: z.string().optional(),
  sectionTitle: z.string().min(1).max(120),
  items: z
    .array(
      z.object({
        title: z.string().min(1).max(80),
        description: z.string().min(1).max(240),
      })
    )
    .min(1)
    .max(6),
});

type FeaturesProps = z.infer<typeof FeaturesPropsSchema>;

const HeadingPropsSchema = z.object({
  id: z.string().optional(),
  text: z.string().min(1).max(160),
  level: z.enum(["h1", "h2", "h3"]).default("h2"),
});

type HeadingProps = z.infer<typeof HeadingPropsSchema>;

const TextBlockPropsSchema = z.object({
  id: z.string().optional(),
  content: z.string().min(1).max(2000),
});

type TextBlockProps = z.infer<typeof TextBlockPropsSchema>;

const ContactFormPropsSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1).max(120),
  submitLabel: z.string().min(1).max(60).default("Gửi liên hệ"),
  endpointUrl: z.string().max(300).optional(),
});

type ContactFormProps = z.infer<typeof ContactFormPropsSchema>;

export const heroComponent = defineRegistryComponent<HeroProps>({
  type: "HeroSection",
  label: "Hero Section",
  category: "sections",
  aiDescription:
    "Primary hero banner with headline, supporting copy, and primary CTA button.",
  exportKind: "static",
  propsSchema: HeroPropsSchema,
  puckConfig: {
    label: "Hero Section",
    fields: {
      headline: { type: "text", label: "Tiêu đề chính" },
      subheadline: { type: "textarea", label: "Mô tả ngắn" },
      ctaText: { type: "text", label: "Chữ nút CTA" },
      ctaHref: { type: "text", label: "Liên kết CTA" },
      alignment: {
        type: "select",
        label: "Căn lề",
        options: [
          { label: "Giữa", value: "center" },
          { label: "Trái", value: "left" },
        ],
      },
    },
    defaultProps: {
      headline: "Giải pháp chuyên nghiệp cho doanh nghiệp của bạn",
      subheadline:
        "Tạo website giới thiệu sản phẩm và dịch vụ nhanh chóng, dễ dàng cập nhật.",
      ctaText: "Liên hệ tư vấn",
      ctaHref: "#contact",
      alignment: "center",
    },
    render: ({ headline, subheadline, ctaText, ctaHref, alignment }) => (
      <section
        className={`px-6 py-20 bg-slate-950 text-white ${
          alignment === "center" ? "text-center" : "text-left"
        }`}
      >
        <div className="mx-auto max-w-4xl space-y-6">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            {headline}
          </h1>
          <p className="text-lg text-slate-300">{subheadline}</p>
          <div>
            <a
              href={ctaHref}
              className="inline-block rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-500"
            >
              {ctaText}
            </a>
          </div>
        </div>
      </section>
    ),
  },
});

export const featuresComponent = defineRegistryComponent<FeaturesProps>({
  type: "FeaturesSection",
  label: "Features Grid",
  category: "sections",
  aiDescription: "Grid of 2-6 service or value-proposition cards.",
  exportKind: "static",
  propsSchema: FeaturesPropsSchema,
  puckConfig: {
    label: "Features Grid",
    fields: {
      sectionTitle: { type: "text", label: "Tiêu đề mục" },
      items: {
        type: "array",
        label: "Danh sách tính năng",
        arrayFields: {
          title: { type: "text", label: "Tiêu đề thẻ" },
          description: { type: "textarea", label: "Mô tả" },
        },
      },
    },
    defaultProps: {
      sectionTitle: "Dịch vụ nổi bật",
      items: [
        {
          title: "Triển khai nhanh",
          description: "Quy trình tinh gọn giúp bạn lên website trong thời gian ngắn.",
        },
        {
          title: "Dễ dàng chỉnh sửa",
          description: "Cập nhật nội dung và hình ảnh trực quan không cần lập trình.",
        },
        {
          title: "Chủ động mã nguồn",
          description: "Xuất trọn bộ HTML/CSS/JS sạch sẽ để lưu trữ ở bất kỳ đâu.",
        },
      ],
    },
    render: ({ sectionTitle, items }) => (
      <section className="px-6 py-16 bg-white text-slate-900">
        <div className="mx-auto max-w-5xl space-y-10">
          <h2 className="text-center text-3xl font-bold">{sectionTitle}</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {(items ?? []).map((item, idx) => (
              <div
                key={`${item.title}-${idx}`}
                className="rounded-xl border border-slate-200 p-6 shadow-sm"
              >
                <h3 className="mb-2 text-lg font-semibold">{item.title}</h3>
                <p className="text-sm text-slate-600">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    ),
  },
});

export const headingComponent = defineRegistryComponent<HeadingProps>({
  type: "Heading",
  label: "Heading",
  category: "basic",
  aiDescription: "Standalone section or content heading (h1, h2, h3).",
  exportKind: "static",
  propsSchema: HeadingPropsSchema,
  puckConfig: {
    label: "Heading",
    fields: {
      text: { type: "text", label: "Nội dung tiêu đề" },
      level: {
        type: "select",
        label: "Cấp độ",
        options: [
          { label: "H1", value: "h1" },
          { label: "H2", value: "h2" },
          { label: "H3", value: "h3" },
        ],
      },
    },
    defaultProps: {
      text: "Tiêu đề mục mới",
      level: "h2",
    },
    render: ({ text, level }) => {
      const Tag = level ?? "h2";
      return (
        <div className="mx-auto max-w-4xl px-6 py-4">
          <Tag className="text-2xl font-bold text-slate-900">{text}</Tag>
        </div>
      );
    },
  },
});

export const textBlockComponent = defineRegistryComponent<TextBlockProps>({
  type: "TextBlock",
  label: "Text Block",
  category: "basic",
  aiDescription: "Paragraph body text block.",
  exportKind: "static",
  propsSchema: TextBlockPropsSchema,
  puckConfig: {
    label: "Text Block",
    fields: {
      content: { type: "textarea", label: "Nội dung đoạn văn" },
    },
    defaultProps: {
      content: "Nhập nội dung giới thiệu hoặc mô tả chi tiết tại đây.",
    },
    render: ({ content }) => (
      <div className="mx-auto max-w-4xl px-6 py-3">
        <p className="leading-relaxed text-slate-700">{content}</p>
      </div>
    ),
  },
});

export const contactFormComponent = defineRegistryComponent<ContactFormProps>({
  type: "ContactForm",
  label: "Contact Form",
  category: "interactive",
  aiDescription:
    "Lead capture contact form. Requires endpointUrl to submit in static exports.",
  exportKind: "backend-dependent",
  propsSchema: ContactFormPropsSchema,
  puckConfig: {
    label: "Contact Form",
    fields: {
      title: { type: "text", label: "Tiêu đề form" },
      submitLabel: { type: "text", label: "Nhãn nút gửi" },
      endpointUrl: {
        type: "text",
        label: "Form Endpoint URL (tùy chọn khi export)",
      },
    },
    defaultProps: {
      title: "Liên hệ với chúng tôi",
      submitLabel: "Gửi thông tin",
      endpointUrl: "",
    },
    render: ({ title, submitLabel, endpointUrl }) => {
      const hasEndpoint = Boolean(endpointUrl && endpointUrl.trim().length > 0);
      return (
        <section id="contact" className="bg-slate-50 px-6 py-16 text-slate-900">
          <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <h2 className="mb-4 text-2xl font-bold">{title}</h2>
            {!hasEndpoint && (
              <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Lưu ý: Form này chưa cấu hình endpoint nhận dữ liệu (chưa gửi dữ liệu khi xuất HTML tĩnh).
              </p>
            )}
            <form
              action={hasEndpoint ? endpointUrl : undefined}
              method={hasEndpoint ? "POST" : undefined}
              data-has-endpoint={hasEndpoint ? "true" : "false"}
              className="space-y-4"
            >
              <input
                type="text"
                name="name"
                placeholder="Họ và tên"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="email"
                name="email"
                placeholder="Email hoặc số điện thoại"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                name="message"
                rows={4}
                placeholder="Nhu cầu tư vấn..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
              >
                {submitLabel}
              </button>
            </form>
          </div>
        </section>
      );
    },
  },
});

export const REGISTRY_COMPONENTS = [
  heroComponent,
  featuresComponent,
  headingComponent,
  textBlockComponent,
  contactFormComponent,
] as const;
