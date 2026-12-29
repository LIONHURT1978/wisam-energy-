import type { GovernorateInfo } from '../types/index.ts';

// Simplified Iraq outline polygon inside a 600x600 SVG viewBox derived from approximate national borders.
export const IRAQ_OUTLINE_PATH =
  'M 218 72 L 265 56 L 315 62 L 348 84 L 368 128 L 382 168 L 415 205 L 434 252 L 456 308 L 498 358 L 512 406 L 492 442 L 456 462 L 418 456 L 372 444 L 326 422 L 278 394 L 222 362 L 156 322 L 96 278 L 88 242 L 122 198 L 166 154 L 194 110 Z';

export const IRAQ_GOVERNORATES: GovernorateInfo[] = [
  {
    code: 'BG',
    nameAr: 'بغداد',
    nameEn: 'Baghdad',
    lat: 33.3152,
    lon: 44.3661,
    svgX: 308,
    svgY: 256,
    districts: [
      { nameAr: 'الكرخ', nameEn: 'Karkh', neighborhoods: ['المنصور', 'حي الجامعة', 'اليرموك', 'الدورة'] },
      { nameAr: 'الرصافة', nameEn: 'Rusafa', neighborhoods: ['الكرادة', 'الأعظمية', 'زيونة', 'بغداد الجديدة'] },
      { nameAr: 'مدينة الصدر', nameEn: 'Sadr City', neighborhoods: ['قطاع 15', 'قطاع 32', 'الحبيبية'] },
    ],
  },
  {
    code: 'BA',
    nameAr: 'البصرة',
    nameEn: 'Basra',
    lat: 30.5085,
    lon: 47.7804,
    svgX: 474,
    svgY: 422,
    districts: [
      { nameAr: 'مركز البصرة', nameEn: 'Basra Center', neighborhoods: ['العشار', 'الجزائر', 'البراضعية'] },
      { nameAr: 'الزبير', nameEn: 'Al-Zubair', neighborhoods: ['سفوان', 'أم قصر'] },
      { nameAr: 'أبو الخصيب', nameEn: 'Abu Al-Khaseeb', neighborhoods: ['حمدان', 'مهيجران'] },
    ],
  },
  {
    code: 'NI',
    nameAr: 'نينوى',
    nameEn: 'Nineveh',
    lat: 36.335,
    lon: 43.1189,
    svgX: 232,
    svgY: 118,
    districts: [
      { nameAr: 'الموصل', nameEn: 'Mosul', neighborhoods: ['المجموعة الثقافية', 'الزهور', 'الدواسة'] },
      { nameAr: 'تلعفر', nameEn: 'Tal Afar', neighborhoods: ['القلعة', 'السراي'] },
    ],
  },
  {
    code: 'ER',
    nameAr: 'أربيل',
    nameEn: 'Erbil',
    lat: 36.1911,
    lon: 44.0092,
    svgX: 298,
    svgY: 108,
    districts: [
      { nameAr: 'مركز أربيل', nameEn: 'Erbil Center', neighborhoods: ['عنكاوا', 'بختياري', 'إسكان'] },
      { nameAr: 'سوران', nameEn: 'Soran', neighborhoods: ['راوندوز', 'خليفان'] },
    ],
  },
  {
    code: 'SU',
    nameAr: 'السليمانية',
    nameEn: 'Sulaymaniyah',
    lat: 35.565,
    lon: 45.4377,
    svgX: 358,
    svgY: 138,
    districts: [
      { nameAr: 'مركز السليمانية', nameEn: 'Sulaymaniyah Center', neighborhoods: ['بختياري', 'سالم', 'رزكاري'] },
      { nameAr: 'كلار', nameEn: 'Kalar', neighborhoods: ['شروانة', 'كردة كوزينة'] },
    ],
  },
  {
    code: 'DH',
    nameAr: 'دهوك',
    nameEn: 'Duhok',
    lat: 36.8669,
    lon: 42.9885,
    svgX: 256,
    svgY: 72,
    districts: [
      { nameAr: 'مركز دهوك', nameEn: 'Duhok Center', neighborhoods: ['نوزاد', 'ماسيكي', 'زركا'] },
      { nameAr: 'زاخو', nameEn: 'Zakho', neighborhoods: ['العباسية', 'دلال'] },
    ],
  },
  {
    code: 'KI',
    nameAr: 'كركوك',
    nameEn: 'Kirkuk',
    lat: 35.4681,
    lon: 44.3922,
    svgX: 314,
    svgY: 158,
    districts: [
      { nameAr: 'مركز كركوك', nameEn: 'Kirkuk Center', neighborhoods: ['عرفة', 'القادسية', 'رحيم آوا'] },
      { nameAr: 'الحويجة', nameEn: 'Hawija', neighborhoods: ['الرشاد', 'العباسي'] },
    ],
  },
  {
    code: 'SD',
    nameAr: 'صلاح الدين',
    nameEn: 'Saladin',
    lat: 34.6114,
    lon: 43.6793,
    svgX: 274,
    svgY: 196,
    districts: [
      { nameAr: 'تكريت', nameEn: 'Tikrit', neighborhoods: ['القادسية', 'الديوم'] },
      { nameAr: 'سامراء', nameEn: 'Samarra', neighborhoods: ['الجبيرية', 'المعتصم'] },
    ],
  },
  {
    code: 'DI',
    nameAr: 'ديالى',
    nameEn: 'Diyala',
    lat: 33.748,
    lon: 44.6436,
    svgX: 354,
    svgY: 224,
    districts: [
      { nameAr: 'بعقوبة', nameEn: 'Baqubah', neighborhoods: ['التحرير', 'المفرق', 'بعقوبة الجديدة'] },
      { nameAr: 'خانقين', nameEn: 'Khanaqin', neighborhoods: ['جلولاء', 'السعدية'] },
    ],
  },
  {
    code: 'AN',
    nameAr: 'الأنبار',
    nameEn: 'Anbar',
    lat: 33.4206,
    lon: 43.2994,
    svgX: 192,
    svgY: 248,
    districts: [
      { nameAr: 'الرمادي', nameEn: 'Ramadi', neighborhoods: ['التأميم', 'الملعب', 'الورار'] },
      { nameAr: 'الفلوجة', nameEn: 'Fallujah', neighborhoods: ['الشرطة', 'الجولان', 'الأندلس'] },
    ],
  },
  {
    code: 'BB',
    nameAr: 'بابل',
    nameEn: 'Babylon',
    lat: 32.4722,
    lon: 44.4196,
    svgX: 314,
    svgY: 298,
    districts: [
      { nameAr: 'الحلة', nameEn: 'Hillah', neighborhoods: ['الاسكان', 'الجمعية', 'الطهمازية'] },
      { nameAr: 'المسيب', nameEn: 'Musayyib', neighborhoods: ['الإسكندرية', 'جرف النصر'] },
    ],
  },
  {
    code: 'KA',
    nameAr: 'كربلاء',
    nameEn: 'Karbala',
    lat: 32.616,
    lon: 44.0249,
    svgX: 278,
    svgY: 310,
    districts: [
      { nameAr: 'مركز كربلاء', nameEn: 'Karbala Center', neighborhoods: ['حي الحسين', 'الإصلاح', 'سيف سعد'] },
      { nameAr: 'الهندية', nameEn: 'Hindiya', neighborhoods: ['طويريج', 'الجدول الغربي'] },
    ],
  },
  {
    code: 'NA',
    nameAr: 'النجف',
    nameEn: 'Najaf',
    lat: 32.0259,
    lon: 44.3462,
    svgX: 296,
    svgY: 348,
    districts: [
      { nameAr: 'مركز النجف', nameEn: 'Najaf Center', neighborhoods: ['حي السلام', 'الغدير', 'السعد'] },
      { nameAr: 'الكوفة', nameEn: 'Kufa', neighborhoods: ['السهلة', 'البراكية'] },
    ],
  },
  {
    code: 'WA',
    nameAr: 'واسط',
    nameEn: 'Wasit',
    lat: 32.5128,
    lon: 45.8182,
    svgX: 382,
    svgY: 294,
    districts: [
      { nameAr: 'الكوت', nameEn: 'Kut', neighborhoods: ['الهورة', 'الزهراء', 'المشروع'] },
      { nameAr: 'النعمانية', nameEn: 'Numaniyah', neighborhoods: ['الأحرار', 'البتار'] },
    ],
  },
  {
    code: 'QA',
    nameAr: 'القادسية',
    nameEn: 'Al-Qadisiyyah',
    lat: 31.9929,
    lon: 44.9255,
    svgX: 334,
    svgY: 344,
    districts: [
      { nameAr: 'الديوانية', nameEn: 'Diwaniyah', neighborhoods: ['الجزائر', 'الفرات', 'العروبة'] },
      { nameAr: 'عفك', nameEn: 'Afak', neighborhoods: ['سومر', 'الدغارة'] },
    ],
  },
  {
    code: 'MU',
    nameAr: 'المثنى',
    nameEn: 'Al-Muthanna',
    lat: 31.3319,
    lon: 45.2944,
    svgX: 342,
    svgY: 392,
    districts: [
      { nameAr: 'السماوة', nameEn: 'Samawah', neighborhoods: ['الرميثة', 'الغربي', 'الزهراء'] },
    ],
  },
  {
    code: 'DQ',
    nameAr: 'ذي قار',
    nameEn: 'Dhi Qar',
    lat: 31.0579,
    lon: 46.2573,
    svgX: 406,
    svgY: 376,
    districts: [
      { nameAr: 'الناصرية', nameEn: 'Nasiriyah', neighborhoods: ['سومر', 'الإسكان الصناعي', 'المنصورية'] },
      { nameAr: 'الشطرة', nameEn: 'Shatra', neighborhoods: ['الدواية', 'الغراف'] },
    ],
  },
  {
    code: 'MI',
    nameAr: 'ميسان',
    nameEn: 'Maysan',
    lat: 31.8359,
    lon: 47.1449,
    svgX: 446,
    svgY: 344,
    districts: [
      { nameAr: 'العمارة', nameEn: 'Amarah', neighborhoods: ['القاهرة', 'الماجدية', 'العروبة'] },
      { nameAr: 'الميمونة', nameEn: 'Maimouna', neighborhoods: ['السلام', 'علي الغربي'] },
    ],
  },
];

export function findGovernorateByName(name: string): GovernorateInfo | undefined {
  const normalized = name.trim().toLowerCase();
  return IRAQ_GOVERNORATES.find(
    (g) => g.nameAr === name.trim() || g.nameEn.toLowerCase() === normalized || g.code.toLowerCase() === normalized
  );
}
