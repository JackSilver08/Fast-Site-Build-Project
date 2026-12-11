# AI Website Builder

> **Build Fast. Edit Freely. Own Your Code.**

Nền tảng tạo website bằng ngôn ngữ tự nhiên, chỉnh sửa trực quan bằng kéo thả trên Visual Editor (Puck), quan sát tiến trình AI build trực tiếp (Swarm Cursors & Timeline), và xuất toàn bộ mã nguồn tĩnh HTML/CSS/JS dạng ZIP.

## Kiến trúc Monorepo

- `apps/web`: Ứng dụng web Next.js 16 (App Router) — Chat AI (`assistant-ui` + Vercel AI SDK), Visual Workspace (`@puckeditor/core`), API routes & SSE stream.
- `apps/worker`: Node.js/TypeScript Export Worker (BullMQ) — render HTML tĩnh từ canonical document, thu thập asset an toàn, đóng gói ZIP và upload lên S3/MinIO.
- `packages/db`: Schema PostgreSQL (`JSONB`), Drizzle ORM, migrations và seed script.
- `packages/registry`: **Component Registry** dùng chung giữa Editor, AI và Export Worker.
- `packages/document-engine`: **Operation Engine** kiểm soát `base_version`, `operation_id` (idempotency), schema validation và xung đột Human vs. AI.
- `packages/ai-core`: Schema Website Plan, prompts, AI tool definitions và streaming structured operations.
- `docker/`: Cấu hình Dockerfiles và Nginx reverse proxy (tối ưu cho SSE).

## Khởi chạy môi trường Local

### Cách nhanh nhất (1 lệnh duy nhất trên Windows)
```powershell
.\run.bat
```
Hoặc trong PowerShell:
```powershell
.\run.ps1
```
Script sẽ tự tạo `.env` (nếu chưa có), kiểm tra `pnpm`/`node_modules`, tự khởi động Docker (`postgres`, `redis`, `minio`), đồng bộ database (`db:push` + `db:seed`), chạy `pnpm dev` và tự mở trình duyệt tại `http://localhost:3000`.

### Hoặc chạy thủ công từng bước
### 1. Kích hoạt `pnpm` (qua Corepack có sẵn với Node)
```powershell
corepack enable pnpm
pnpm install
```

### 2. Tạo file biến môi trường
```powershell
Copy-Item .env.example .env
```
Điền API key AI (`GOOGLE_GENERATIVE_AI_API_KEY` hoặc `OPENAI_API_KEY`) vào `.env`.

### 3. Khởi động hạ tầng Docker (PostgreSQL, Redis, MinIO)
```powershell
docker compose up -d postgres redis minio minio-init
```

### 4. Chạy migration & khởi tạo dữ liệu mẫu
```powershell
pnpm db:push
pnpm db:seed
```

### 5. Chạy ứng dụng (Development)
```powershell
pnpm dev
```

Truy cập:
- Web App: `http://localhost:3000`
- MinIO Console: `http://localhost:9001` (`minioadmin` / `minioadmin123`)

### Nâng cấp cơ sở dữ liệu cho thùng rác

Với cơ sở dữ liệu JetB đã có, chạy `packages/db/migrations/0001_project_trash.sql` một lần bằng công cụ PostgreSQL trước khi chạy mã mới. Cột `deleted_at` giữ dự án trong thùng rác đến khi người dùng xóa vĩnh viễn. Cơ sở dữ liệu mới có thể tiếp tục dùng `pnpm db:push`.

### Ảnh xem trước dự án

Trên cơ sở dữ liệu đã có, chạy thêm `packages/db/migrations/0002_project_thumbnails.sql`. Máy chạy web cần cài Chromium hoặc Chrome; đặt `CHROMIUM_PATH` nếu chương trình không ở đường dẫn thông dụng. Dockerfile web đã cài Chromium. Ảnh WebP được tạo khi thẻ dự án xuất hiện, lưu riêng theo quyền chủ sở hữu và cập nhật khi dữ liệu đã lưu thay đổi.
