import { manuscript } from "./atlas-manuscript.js";

export const arabicStrings = {
  wall: "جدار النصوص",
  arcs: "مخطط الأقواس",
  bundle: "حزم الروابط",
  ring: "الحلقة الشعاعية",
  matrix: "مصفوفة الفصول",
  shelf: "رفوف المجموعات",
  constellation: "كوكبة المقاطع",
  flow: "التدفق",
  reader: "الخريطة والقارئ",
  heat: "خريطة الكثافة",
  view: "طريقة العرض",
  preset: "الإعداد المسبق",
  search: "بحث",
  zoomOut: "تصغير",
  zoomIn: "تكبير",
  fit: "عرض الكل",
  read: "قراءة",
  close: "إلغاء التحديد",
  showMore: "عرض المزيد",
  sweep: "مسح تدريجي",
  links: "الروابط",
  previous: "المقاطع السابقة",
  next: "المقاطع التالية",
  sequentialReading: "القراءة المتتابعة",
  selectedPassage: "المقطع المحدد",
  weight: "وزن الرابط",
  loading: "جارٍ التحميل…",
  unavailable: "النص غير متاح",
  searching: (n, format) => "جارٍ البحث… " + format(n) + " حتى الآن",
  readMatches: (n, format) => "في النص المقروء حتى الآن: " + format(n),
  noMatches: "لا توجد نتائج",
  matches: (n, format) => "عدد النتائج " + format(n),
  linkedPassages: (n, format) => "المقاطع المرتبطة (" + format(n) + ")",
  announcement: (name, n, format) => name + "، عدد المقاطع المرتبطة " + format(n),
  canvas: (name, view) => name + " · " + view + ". استخدم الأسهم للتنقل ومفتاح الإدخال للتحديد ومفتاح الإفلات لإلغائه، وزرّي الجمع والطرح للتكبير والتصغير والصفر لعرض الكل.",
  emptySection: name => name + " (فارغ)",
  chapter: name => "الفصل " + name,
  linksFrom: (n, name, format) => format(n) + " من الروابط من " + name,
  linkCount: (n, format) => "عدد الروابط " + format(n),
  from: "من",
  to: "إلى",
  crossing: "بين الأقسام",
  otherDivisions: "أقسام أخرى",
  linksPerUnit: "الروابط لكل وحدة",
  selected: "المحدد",
  direct: "مباشر",
  twoHops: "عبر وسيط",
  directCount: (n, format) => "مباشرة " + format(n),
  twoHopsCount: (n, format) => "عبر وسيط " + format(n),
  distance: "المسافة بالأحرف",
  linksShown: (shown, total, format) => "الروابط المعروضة " + format(shown) + " من " + format(total),
  linksPerPassage: "الروابط لكل مقطع",
  linksPerCell: "الروابط لكل خلية",
};

const chapters = ["قطار التاسعة", "الدفاتر", "قاعة النقابة", "شارع بيل", "الذوبان", "عطلة نهاية الأسبوع الطويلة"];
const scenes = [
  ["قطار التاسعة", "المتجر المغلق", "مطبخ توماس"],
  ["ما تقوله الدفاتر", "دَين بالحبر الأخضر", "رسالة المحامي الثانية"],
  ["صعود الدرج الخلفي", "تسع مطابع وواحدة تعمل"],
  ["رواية المتدرب", "كتاب لا يُغلق", "انطفاء المصباح"],
  ["مياه الذوبان في القبو", "الزبون الأول"],
  ["خياطة الملازم", "من معه المفتاح الآخر؟", "صفحة بخط خالتها"],
];
const labels = ["إينيس كالواي", "توماس فيل", "الخالة بربتوا", "بريندل كروس", "شارع بيل", "المفتاح الثقيل"];
const layers = manuscript.layers.map((layer, i) => ({
  ...layer, label: labels[i],
  hits: layer.hits.map(hit => ({ ...hit, label: labels[i] })),
}));
const number = new Intl.NumberFormat("ar-EG").format;

export const arabicManuscript = {
  ...manuscript, title: "بريندل كروس", dir: "ltr", layers,
  sections: manuscript.sections.map((section, i) => ({
    ...section, title: chapters[i], shortTitle: "الفصل " + number(i + 1),
    group: "الجزء " + number(Math.floor(i / 2) + 1),
    units: section.units.map((unit, j) => ({
      ...unit, reference: scenes[i][j], label: number(j + 1),
      text: unit.id === "sc-1-2" ? undefined : unit.text, length: unit.text?.length,
    })),
  })),
  resolveText: () => ({ status: "هذا المقطع غير موجود في هذه الطبعة" }),
  links: manuscript.links.map(link => {
    const { label } = layers.find(layer => layer.id === link.layerId);
    return { ...link, predicate: label, label };
  }),
  presets: [{ id: "all", label: "كل الروابط" }, { id: "people", label: "الشخصيات", activeLayers: layers.slice(0, 3).map(layer => layer.id) }],
};
