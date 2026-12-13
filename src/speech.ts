import type {Lang, ResultRecord} from './najahi/types.ts';

// Short spoken lines. Keep every sentence short: callers hear it once, on a phone line.
export const lines = {
  chooseLanguage: 'مرحبا بك في نجاحي. للعربية اضغط واحد. Bienvenue sur Najahi. Pour le français, appuyez sur deux.',
  askNumber: {
    ar: 'أدخل رقم الترشح بلوحة المفاتيح، ثم اضغط على علامة المربع.',
    fr: 'Tapez votre numéro de candidat sur le clavier, puis appuyez sur dièse.',
  },
  notFound: {
    ar: 'لم أجد هذا الرقم في نتائج هذه السنة. تأكد من الرقم وحاول مرة أخرى.',
    fr: "Je n'ai pas trouvé ce numéro dans les résultats de cette année. Vérifiez-le et réessayez.",
  },
  dataError: {
    ar: 'تعذر الوصول إلى النتائج الآن. حاول بعد قليل.',
    fr: 'Les résultats sont momentanément indisponibles. Réessayez dans un instant.',
  },
  followUp: {
    ar: 'يمكنك أن تسألني عن نتيجتك، أو اضغط النجمة لرقم آخر.',
    fr: "Vous pouvez me poser une question sur ce résultat, ou appuyer sur étoile pour un autre numéro.",
  },
  goodbye: {ar: 'بالتوفيق. مع السلامة.', fr: 'Bonne chance. Au revoir.'},
} as const;

const decisionText: Record<Lang, Record<string, string>> = {
  ar: {
    admis: 'ناجح، مبروك',
    ajourne: 'لم يحالفك الحظ هذه المرة',
    sessionnaire: 'مؤهل للدورة التكميلية',
    absent: 'غائب',
    elimine: 'ملغاة',
    'admis-conc': 'مقبول في الإعدادية',
    'cert-only': 'حاصل على الشهادة فقط',
    unknown: 'غير محدد',
  },
  fr: {
    admis: 'admis, félicitations',
    ajourne: 'ajourné',
    sessionnaire: 'admis à la session complémentaire',
    absent: 'absent',
    elimine: 'éliminé',
    'admis-conc': 'admis au collège',
    'cert-only': 'certificat seulement',
    unknown: 'non précisé',
  },
};

function average(m: number, lang: Lang): string {
  const [whole, frac = '00'] = m.toFixed(2).split('.');
  return lang === 'ar' ? `${whole} فاصلة ${frac} من 20` : `${whole} virgule ${frac} sur 20`;
}

/** The result as 2 or 3 short spoken sentences. */
export function speakResult(r: ResultRecord, lang: Lang): string {
  const name = lang === 'ar' ? r.a ?? r.f : r.f ?? r.a;
  const parts: string[] = [];
  const d = decisionText[lang][r.d] ?? decisionText[lang].unknown;
  if (lang === 'ar') {
    parts.push(`${name ?? 'المترشح'}: ${d}.`);
    if (r.m != null) parts.push(`معدلك ${average(r.m, lang)}.`);
    if (r.rw && r.tw) parts.push(`ترتيبك ${r.rw} من ${r.tw} في ولاية ${r.wa ?? r.wf}.`);
  } else {
    parts.push(`${name ?? 'Candidat'} : ${d}.`);
    if (r.m != null) parts.push(`Votre moyenne est de ${average(r.m, lang)}.`);
    if (r.rw && r.tw) parts.push(`Vous êtes ${r.rw}e sur ${r.tw} dans la wilaya ${r.wf ?? r.wa}.`);
  }
  return parts.join(' ');
}
