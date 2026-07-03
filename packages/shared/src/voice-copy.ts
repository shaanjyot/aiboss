import type { StructuredTransaction } from "./types";
import type { SupportedLanguage } from "./languages";

type VoiceCopyKey =
  | "welcome"
  | "workingOnIt"
  | "processComplete"
  | "confirmOnce"
  | "recorded"
  | "sessionEndedNoConfirm"
  | "conversationEnded";

const COPY: Record<VoiceCopyKey, Partial<Record<SupportedLanguage, string>> & { en: string }> = {
  welcome: {
    en: "Namaste. I'm AI BOSS — tell me about a purchase, sale, or expense, and I'll help you record it.",
    hi: "नमस्ते। मैं AI BOSS हूँ — खरीद, बिक्री या खर्च बताइए, मैं रिकॉर्ड करने में मदद करूँगा।",
    ta: "வணக்கம். நான் AI BOSS — வாங்குதல், விற்பனை அல்லது செலவைச் சொல்லுங்கள், பதிவு செய்ய உதவுகிறேன்.",
    te: "నమస్తే. నేను AI BOSS — కొనుగోలు, అమ్మకం లేదా ఖర్చు చెప్పండి, నేను రికార్డ్ చేయడంలో సహాయం చేస్తాను.",
    bn: "নমস্কার। আমি AI BOSS — কেনাকাটা, বিক্রি বা খরচ বলুন, আমি রেকর্ড করতে সাহায্য করব।",
    mr: "नमस्कार. मी AI BOSS आहे — खरेदी, विक्री किंवा खर्च सांगा, मी नोंद करण्यात मदत करेन.",
    gu: "નમસ્તે. હું AI BOSS છું — ખરીદી, વેચાણ કે ખર્ચ કહો, હું રેકોર્ડ કરવામાં મદદ કરીશ.",
    kn: "ನಮಸ್ಕಾರ. ನಾನು AI BOSS — ಖರೀದಿ, ಮಾರಾಟ ಅಥವಾ ಖರ್ಚು ಹೇಳಿ, ನಾನು ದಾಖಲಿಸಲು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ.",
    ml: "നമസ്കാരം. ഞാൻ AI BOSS — വാങ്ങൽ, വിൽപ്പൻ അല്ലെങ്കിൽ ചെലവ് പറയൂ, റെക്കോർഡ് ചെയ്യാൻ സഹായിക്കാം.",
    pa: "ਨਮਸਤੇ. ਮੈਂ AI BOSS ਹਾਂ — ਖਰੀਦ, ਵਿਕਰੀ ਜਾਂ ਖਰਚ ਦੱਸੋ, ਮੈਂ ਰਿਕਾਰਡ ਕਰਨ ਵਿੱਚ ਮਦਦ ਕਰਾਂਗਾ.",
    or: "Namaste. I'm AI BOSS — tell me about a purchase, sale, or expense, and I'll help you record it.",
    as: "নমস্কাৰ। মই AI BOSS — কিনা, বিক্ৰী বা খৰচ কওক, মই ৰেকৰ্ড কৰাত সহায় কৰিম।",
  },
  workingOnIt: {
    en: "Working on it…",
    hi: "काम चल रहा है…",
    ta: "செயல்படுகிறது…",
    te: "పని జరుగుతోంది…",
    bn: "কাজ চলছে…",
    mr: "काम सुरू आहे…",
    gu: "કામ ચાલી રહ્યું છે…",
    kn: "ಕೆಲಸ ನಡೆಯುತ್ತಿದೆ…",
    ml: "പ്രവർത്തിക്കുന്നു…",
    pa: "ਕੰਮ ਚੱਲ ਰਿਹਾ ਹੈ…",
    or: "କାମ ଚାଲିଛି…",
    as: "কাম চলি আছে…",
  },
  processComplete: {
    en: "Done.",
    hi: "हो गया।",
    ta: "முடிந்தது.",
    te: "పూర్తయింది.",
    bn: "হয়ে গেছে।",
    mr: "झाले.",
    gu: "થઈ ગયું.",
    kn: "ಆಯಿತು.",
    ml: "പൂർത്തിയായി.",
    pa: "ਹੋ ਗਿਆ.",
    or: "ହୋଇଗଲା.",
    as: "হ’ল।",
  },
  confirmOnce: {
    en: "Should I record this? Say yes to confirm, or I'll end this session.",
    hi: "क्या मैं यह दर्ज करूँ? हाँ बोलें पुष्टि के लिए, नहीं तो सत्र बंद हो जाएगा।",
    ta: "இதை பதிவு செய்யலாமா? ஆம் என்றால் உறுதி, இல்லையெனில் அமர்வு முடியும்.",
    te: "దీన్ని రికార్డ్ చేయాలా? అవును అంటే నిర్ధారించండి, లేకపోతే సెషన్ ముగుస్తుంది.",
    bn: "এটা রেকর্ড করব? হ্যাঁ বললে নিশ্চিত, না হলে সেশন শেষ হবে.",
    mr: "हे नोंदवू? हो म्हणाल तर निश्चित, नाहीतर सत्र संपेल.",
    gu: "આ રેકોર્ડ કરું? હા કહો તો ખાતરી, નહીં તો સત્ર બંધ થશે.",
    kn: "ಇದನ್ನು ದಾಖಲಿಸಲಾ? ಹೌದು ಎಂದರೆ ದೃಢೀಕರಣ, ಇಲ್ಲದಿದ್ದರೆ ಸೆಷನ್ ಮುಗಿಯುತ್ತದೆ.",
    ml: "ഇത് റെക്കോർഡ് ചെയ്യണോ? അതെ എന്നാൽ സ്ഥിരീകരിക്കും, അല്ലെങ്കിൽ സെഷൻ അവസാനിക്കും.",
    pa: "ਇਹ ਰਿਕਾਰਡ ਕਰਾਂ? ਹਾਂ ਕਹੋ ਤਾਂ ਪੁਸ਼ਟੀ, ਨਹੀਂ ਤਾਂ ਸੈਸ਼ਨ ਬੰਦ ਹੋ ਜਾਵੇਗਾ.",
    or: "ଏହା ରେକର୍ଡ କରିବି? ହଁ କହିଲେ ନିଶ୍ଚିତ, ନହେଲେ ସେସନ ଶେଷ.",
    as: "এই ৰেকৰ্ড কৰিমনে? হয় ক’লে নিশ্চিত, নহ’লে অধিবেশন শেষ হ’ব.",
  },
  recorded: {
    en: "Done. That's recorded.",
    hi: "हो गया। दर्ज कर दिया।",
    ta: "முடிந்தது. பதிவு செய்துவிட்டேன்.",
    te: "పూర్తయింది. రికార్డ్ చేశాను.",
    bn: "হয়ে গেছে। রেকর্ড করা হয়েছে।",
    mr: "झाले. नोंद झाली.",
    gu: "થઈ ગયું. રેકોર્ડ થઈ ગયું.",
    kn: "ಆಯಿತು. ದಾಖಲಿಸಲಾಗಿದೆ.",
    ml: "പൂർത്തിയായി. റെക്കോർഡ് ചെയ്തു.",
    pa: "ਹੋ ਗਿਆ. ਰਿਕਾਰਡ ਹੋ ਗਿਆ.",
    or: "ହୋଇଗଲା. ରେକର୍ଡ ହୋଇଗଲା.",
    as: "হ’ল। ৰেকৰ্ড কৰা হ’ল।",
  },
  sessionEndedNoConfirm: {
    en: "No confirmation received. Session ended — tap the mic when you're ready.",
    hi: "पुष्टि नहीं मिली। सत्र समाप्त — तैयार हों तो माइक दबाएँ।",
    ta: "உறுதி இல்லை. அமர்வு முடிந்தது — தயாரானால் மைக் அழுத்துங்கள்.",
    te: "నిర్ధారణ లేదు. సెషన్ ముగిసింది — సిద్ధంగా ఉంటే మైక్ నొక్కండి.",
    bn: "নিশ্চিতকরণ নেই। সেশন শেষ — প্রস্তুত হলে মাইক চাপুন.",
    mr: "पुष्टी मिळाली नाही. सत्र संपले — तयार असाल तर माइक दाबा.",
    gu: "પુષ્ટિ ન મળી. સત્ર પૂરું — તૈયાર હો તો માઇક દબાવો.",
    kn: "ದೃಢೀಕರಣ ಇಲ್ಲ. ಸೆಷನ್ ಮುಗಿದಿದೆ — ಸಿದ್ಧರಾದರೆ ಮೈಕ್ ಒತ್ತಿ.",
    ml: "സ്ഥിരീകരണം ഇല്ല. സെഷൻ അവസാനിച്ചു — തയ്യാറാകുമ്പോൾ മൈക്ക് അമർത്തുക.",
    pa: "ਪੁਸ਼ਟੀ ਨਹੀਂ ਮਿਲੀ। ਸੈਸ਼ਨ ਖਤਮ — ਤਿਆਰ ਹੋਵੋ ਤਾਂ ਮਾਈਕ ਦਬਾਓ.",
    or: "ନିଶ୍ଚିତକରଣ ନାହିଁ। ସେସନ ଶେଷ — ପ୍ରସ୍ତୁତ ହେଲେ ମାଇକ୍ ଦବାନ୍ତୁ.",
    as: "নিশ্চিতকৰণ নাই। অধিবেশন শেষ — সাজু হ’লে মাইক টিপক.",
  },
  conversationEnded: {
    en: "Conversation ended. Tap the mic when you're ready to continue.",
    hi: "बातचीत समाप्त। जारी रखने के लिए माइक दबाएँ।",
    ta: "உரையாடல் முடிந்தது. தொடர மைக் அழுத்துங்கள்.",
    te: "సంభాషణ ముగిసింది. కొనసాగించడానికి మైక్ నొక్కండి.",
    bn: "কথোপকথন শেষ। চালিয়ে যেতে মাইক চাপুন.",
    mr: "संवाद संपला. पुढे जाण्यासाठी माइक दाबा.",
    gu: "વાતચીત પૂરી. ચાલુ રાખવા માઇક દબાવો.",
    kn: "ಸಂಭಾಷಣೆ ಮುಗಿದಿದೆ. ಮುಂದುವರಿಸಲು ಮೈಕ್ ಒತ್ತಿ.",
    ml: "സംഭാഷണം അവസാനിച്ചു. തുടരാൻ മൈക്ക് അമർത്തുക.",
    pa: "ਗੱਲਬਾਤ ਖਤਮ। ਜਾਰੀ ਰੱਖਣ ਲਈ ਮਾਈਕ ਦਬਾਓ.",
    or: "କଥାବାର୍ତ୍ତା ଶେଷ। ଜାରି ରଖିବାକୁ ମାଇକ୍ ଦବାନ୍ତୁ.",
    as: "কথোপকথন শেষ। আগবাঢ়িবলৈ মাইক টিপক.",
  },
};

function pickCopy(key: VoiceCopyKey, language: SupportedLanguage): string {
  const entry = COPY[key];
  return entry[language] ?? entry.en;
}

function formatAmount(data: Record<string, unknown>): string {
  const amount =
    (typeof data.totalAmount === "number" && data.totalAmount) ||
    (typeof data.amount === "number" && data.amount) ||
    (typeof data.total === "number" && data.total);
  if (typeof amount === "number" && amount > 0) {
    const abs = Math.abs(amount);
    if (abs >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
    if (abs >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
    return `₹${Math.round(amount)}`;
  }
  return "";
}

export function getWelcomeMessage(language: SupportedLanguage): string {
  return pickCopy("welcome", language);
}

export function getWorkingOnItMessage(language: SupportedLanguage): string {
  return pickCopy("workingOnIt", language);
}

export function getProcessCompleteMessage(language: SupportedLanguage): string {
  return pickCopy("processComplete", language);
}

export function getConversationEndedMessage(language: SupportedLanguage): string {
  return pickCopy("conversationEnded", language);
}

export function getSessionEndedNoConfirmMessage(language: SupportedLanguage): string {
  return pickCopy("sessionEndedNoConfirm", language);
}

export function buildConfirmationPrompt(
  language: SupportedLanguage,
  transaction: StructuredTransaction,
): string {
  const amount = formatAmount(transaction.data);
  const type = transaction.type;
  const base = pickCopy("confirmOnce", language);
  if (!amount) return base;
  if (language === "hi") {
    return `${amount} का ${type} — ${base}`;
  }
  return `${type} ${amount} — ${base}`;
}

export function buildRecordedReply(
  language: SupportedLanguage,
  transaction: StructuredTransaction,
): string {
  const amount = formatAmount(transaction.data);
  const base = pickCopy("recorded", language);
  if (!amount) return base;
  if (language === "hi") {
    return `${base} ${amount} का ${transaction.type}।`;
  }
  return `${base} ${transaction.type} ${amount}.`;
}

const APPROVAL_PATTERNS: Record<SupportedLanguage, RegExp[]> = {
  en: [/^(yes|yeah|yep|yup|ok|okay|sure|confirm|correct|go ahead|do it|record it)\b/i],
  hi: [/^(haan|ha|han|ji|theek|thik|sahi|confirm|yes|ok|okay|haan ji|ji haan)\b/i],
  ta: [/^(aam|ama|sari|confirm|yes|ok)\b/i],
  te: [/^(avunu|ok|confirm|yes|sare)\b/i],
  bn: [/^(haan|hyan|thik|confirm|yes|ok)\b/i],
  mr: [/^(ho|barobar|confirm|yes|ok)\b/i],
  gu: [/^(ha|barabar|confirm|yes|ok)\b/i],
  kn: [/^(howdu|haudu|confirm|yes|ok)\b/i],
  ml: [/^(athe|sheri|confirm|yes|ok)\b/i],
  pa: [/^(haan|ji|theek|confirm|yes|ok)\b/i],
  or: [/^(haan|thik|confirm|yes|ok)\b/i],
  as: [/^(hoi|thik|confirm|yes|ok)\b/i],
};

export function isApprovalMessage(message: string, language: SupportedLanguage): boolean {
  const trimmed = message.trim();
  if (!trimmed) return false;
  const patterns = APPROVAL_PATTERNS[language] ?? APPROVAL_PATTERNS.en;
  return patterns.some((pattern) => pattern.test(trimmed));
}

const REJECTION_PATTERNS: Record<SupportedLanguage, RegExp[]> = {
  en: [/^(no|nope|nah|cancel|wrong|skip|reject|don't|do not)\b/i],
  hi: [/^(nahi|na|galat|ruko|cancel|mat|reject)\b/i],
  ta: [/^(illa|cancel|reject|no)\b/i],
  te: [/^(ledu|cancel|reject|no|kadu)\b/i],
  bn: [/^(na|nai|cancel|reject|no)\b/i],
  mr: [/^(nahi|na|cancel|reject|chuk)\b/i],
  gu: [/^(na|nahi|cancel|reject|khotu)\b/i],
  kn: [/^(illa|beda|cancel|reject|no)\b/i],
  ml: [/^(alla|cancel|reject|no)\b/i],
  pa: [/^(nahi|na|cancel|reject|galat)\b/i],
  or: [/^(nahi|na|cancel|reject|no)\b/i],
  as: [/^(nai|na|cancel|reject|no)\b/i],
};

export function isRejectionMessage(message: string, language: SupportedLanguage): boolean {
  const trimmed = message.trim();
  if (!trimmed) return false;
  const patterns = REJECTION_PATTERNS[language] ?? REJECTION_PATTERNS.en;
  return patterns.some((pattern) => pattern.test(trimmed));
}

export function getApprovalLabels(language: SupportedLanguage): { approve: string; reject: string } {
  const labels: Record<SupportedLanguage, { approve: string; reject: string }> = {
    en: { approve: "Confirm", reject: "Reject" },
    hi: { approve: "पुष्टि करें", reject: "रद्द करें" },
    ta: { approve: "உறுதி", reject: "நிராகரி" },
    te: { approve: "నిర్ధారించు", reject: "తిరస్కరించు" },
    bn: { approve: "নিশ্চিত", reject: "বাতিল" },
    mr: { approve: "निश्चित", reject: "रद्द" },
    gu: { approve: "ખાતરી", reject: "રદ કરો" },
    kn: { approve: "ದೃಢೀಕರಿಸಿ", reject: "ತಿರಸ್ಕರಿಸಿ" },
    ml: { approve: "സ്ഥിരീകരിക്കുക", reject: "നിരസിക്കുക" },
    pa: { approve: "ਪੁਸ਼ਟੀ", reject: "ਰੱਦ ਕਰੋ" },
    or: { approve: "ନିଶ୍ଚିତ", reject: "ପ୍ରତ୍ୟାଖ୍ୟାନ" },
    as: { approve: "নিশ্চিত", reject: "প্ৰত্যাখ্যান" },
  };
  return labels[language] ?? labels.en;
}