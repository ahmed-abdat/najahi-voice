import type {Lang, ResultRecord} from './najahi/types.ts';

// Short spoken lines. Keep every sentence short: callers hear it once, on a phone line.
export const lines = {
  // Speech first: the caller can just say their number. The keypad stays as the fallback.
  greeting:
    'مرحبا بك في نجاحي. قل رقم ترشحك، أو اكتبه ثم اضغط المربع. Pour le français, appuyez sur étoile.',
  languageSwitched: {
    ar: 'حسنا، سنكمل بالعربية. ما رقم ترشحك؟',
    fr: 'D\'accord, on continue en français. Quel est votre numéro de candidat ?',
  },
  sorry: {
    ar: 'عذرا، حدث خلل. أعد المحاولة، أو اكتب رقمك ثم اضغط المربع.',
    fr: 'Désolé, un problème est survenu. Réessayez, ou tapez votre numéro puis dièse.',
  },
  refusal: {
    ar: 'لا أستطيع المساعدة في هذا. أستطيع إخبارك بنتيجتك وخياراتك بعد الباكالوريا.',
    fr: 'Je ne peux pas aider pour cela. Je peux vous donner votre résultat et vos options après le bac.',
  },
} as const;

export const langCode = (lang: Lang) => (lang === 'ar' ? process.env.AR_LANG_CODE ?? 'ar-SA' : 'fr-FR');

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
