export const DURATION = 52;

export const progress = (t: number, start: number, end: number) => {
  const x = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
};

export const mix = (a: number, b: number, p: number) => a + (b - a) * p;

export function constructionPhase(t: number) {
  if (t < 3.1) return "Khung web đang mở lên";
  if (t < 5.5) return "Hai công nhân bước vào công trình";
  if (t < 8.3) return "Quan sát và lên kế hoạch xây dựng";
  if (t < 17.5) return "Dựng thang và lắp Header";
  if (t < 22.5) return "Mang và lắp Sidebar trái";
  if (t < 30.1) return "Cần cẩu nâng Content";
  if (t < 36.5) return "Cần cẩu lắp Sidebar phải";
  if (t < 41.3) return "Mang và lắp dải dưới";
  if (t < 46.5) return "Hoàn thiện Footer";
  if (t < 51) return "Công nhân rời công trình";
  return "Công trình đã hoàn thành";
}
