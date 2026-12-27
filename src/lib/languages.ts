export type LanguageEntry = {
  code: string
  badge: string
  name: string
  nativeName: string
  script: string
  fallbackLangs: readonly string[]
  sampleText: string
  previewPhrase: string
  studioAi?: boolean
}

export const LANGUAGES: readonly LanguageEntry[] = [
  {
    code: "en",
    badge: "EN",
    name: "English",
    nativeName: "English",
    script: "Latin",
    fallbackLangs: ["en"],
    studioAi: true,
    sampleText:
      "Welcome to VoiceDesk Studio. Switch between warm offline AI voices and local device speech anytime.",
    previewPhrase: "Welcome to VoiceDesk. This is a preview of my voice.",
  },
  {
    code: "hi",
    badge: "HI",
    name: "Hindi",
    nativeName: "हिन्दी",
    script: "Devanagari",
    fallbackLangs: ["hi"],
    sampleText:
      "नमस्ते! VoiceDesk में आपका स्वागत है। आप यहाँ किसी भी हिन्दी पाठ को आसानी से सुन सकते हैं।",
    previewPhrase: "नमस्ते। VoiceDesk में आपका स्वागत है।",
  },
  {
    code: "kok",
    badge: "KOK",
    name: "Konkani",
    nativeName: "कोंकणी",
    script: "Devanagari",
    fallbackLangs: ["kok", "mr", "hi"],
    sampleText:
      "देव बरे करू! VoiceDesk मदीं तुमचें येवकार आसा। हें कोंकणी भाशेचें नमुनो वाक्य आसा।",
    previewPhrase: "देव बरे करू। तुमचें येवकार आसा।",
  },
  {
    code: "bn",
    badge: "BN",
    name: "Bengali",
    nativeName: "বাংলা",
    script: "Bengali",
    fallbackLangs: ["bn"],
    sampleText:
      "নমস্কার! VoiceDesk-এ আপনাকে স্বাগতম। আপনি এখানে যেকোনো বাংলা লেখা সহজেই শুনতে পারেন।",
    previewPhrase: "নমস্কার। VoiceDesk-এ আপনাকে স্বাগতম।",
  },
  {
    code: "zh",
    badge: "ZH",
    name: "Chinese",
    nativeName: "中文",
    script: "Han",
    fallbackLangs: ["zh"],
    sampleText:
      "你好！欢迎使用 VoiceDesk。你可以直接在这里聆听中文文章、学习笔记和草稿。",
    previewPhrase: "你好，欢迎使用 VoiceDesk。",
  },
  {
    code: "ja",
    badge: "JA",
    name: "Japanese",
    nativeName: "日本語",
    script: "Kana",
    fallbackLangs: ["ja"],
    sampleText:
      "こんにちは！VoiceDeskへようこそ。日本語の文章やメモを自然に読み上げて確認できます。",
    previewPhrase: "こんにちは。VoiceDeskへようこそ。",
  },
  {
    code: "fr",
    badge: "FR",
    name: "French",
    nativeName: "Français",
    script: "Latin",
    fallbackLangs: ["fr"],
    sampleText:
      "Bonjour et bienvenue sur VoiceDesk ! Vous pouvez écouter vos textes et documents en français directement ici.",
    previewPhrase: "Bonjour et bienvenue sur VoiceDesk.",
  },
  {
    code: "es",
    badge: "ES",
    name: "Spanish",
    nativeName: "Español",
    script: "Latin",
    fallbackLangs: ["es"],
    sampleText:
      "¡Hola y bienvenido a VoiceDesk! Escucha tus borradores y documentos en español con claridad.",
    previewPhrase: "Hola y bienvenido a VoiceDesk.",
  },
  {
    code: "de",
    badge: "DE",
    name: "German",
    nativeName: "Deutsch",
    script: "Latin",
    fallbackLangs: ["de"],
    sampleText:
      "Hallo und willkommen bei VoiceDesk! Höre dir deine Texte und Notizen einfach auf Deutsch an.",
    previewPhrase: "Hallo und willkommen bei VoiceDesk.",
  },
  {
    code: "it",
    badge: "IT",
    name: "Italian",
    nativeName: "Italiano",
    script: "Latin",
    fallbackLangs: ["it"],
    sampleText:
      "Ciao e benvenuto su VoiceDesk! Ascolta i tuoi appunti e documenti in italiano con facilità.",
    previewPhrase: "Ciao e benvenuto su VoiceDesk.",
  },
  {
    code: "pt",
    badge: "PT",
    name: "Portuguese",
    nativeName: "Português",
    script: "Latin",
    fallbackLangs: ["pt"],
    sampleText:
      "Olá e bem-vindo ao VoiceDesk! Ouça seus textos e rascunhos em português diretamente no navegador.",
    previewPhrase: "Olá e bem-vindo ao VoiceDesk.",
  },
  {
    code: "kn",
    badge: "KN",
    name: "Kannada",
    nativeName: "ಕನ್ನಡ",
    script: "Kannada",
    fallbackLangs: ["kn"],
    sampleText:
      "ನಮಸ್ಕಾರ! VoiceDesk ಗೆ ಸ್ವಾಗತ. ನೀವು ಇಲ್ಲಿ ಕನ್ನಡ ಪಠ್ಯವನ್ನು ಸುಲಭವಾಗಿ ಕೇಳಬಹುದು.",
    previewPhrase: "ನಮಸ್ಕಾರ. VoiceDesk ಗೆ ಸ್ವಾಗತ.",
  },
  {
    code: "mr",
    badge: "MR",
    name: "Marathi",
    nativeName: "मराठी",
    script: "Devanagari",
    fallbackLangs: ["mr", "hi"],
    sampleText:
      "नमस्कार! VoiceDesk मध्ये तुमचे स्वागत आहे. येथे तुम्ही मराठी मजकूर सहज ऐकू शकता.",
    previewPhrase: "नमस्कार. VoiceDesk मध्ये तुमचे स्वागत आहे.",
  },
  {
    code: "ta",
    badge: "TA",
    name: "Tamil",
    nativeName: "தமிழ்",
    script: "Tamil",
    fallbackLangs: ["ta"],
    sampleText:
      "வணக்கம்! VoiceDesk-க்கு வரவேற்கிறோம். தமிழ் உரையை இங்கே எளிதாகக் கேட்கலாம்.",
    previewPhrase: "வணக்கம். VoiceDesk-க்கு வரவேற்கிறோம்.",
  },
  {
    code: "te",
    badge: "TE",
    name: "Telugu",
    nativeName: "తెలుగు",
    script: "Telugu",
    fallbackLangs: ["te"],
    sampleText:
      "నమస్కారం! VoiceDesk కి స్వాగతం. తెలుగు పాఠ్యాన్ని ఇక్కడ సులభంగా వినవచ్చు.",
    previewPhrase: "నమస్కారం. VoiceDesk కి స్వాగతం.",
  },
  {
    code: "ml",
    badge: "ML",
    name: "Malayalam",
    nativeName: "മലയാളം",
    script: "Malayalam",
    fallbackLangs: ["ml"],
    sampleText:
      "നമസ്കാരം! VoiceDesk-ലേക്ക് സ്വാഗതം. മലയാളം എഴുത്തുകൾ ഇവിടെ എളുപ്പത്തിൽ കേൾക്കാം.",
    previewPhrase: "നമസ്കാരം. VoiceDesk-ലേക്ക് സ്വാഗതം.",
  },
  {
    code: "gu",
    badge: "GU",
    name: "Gujarati",
    nativeName: "ગુજરાતી",
    script: "Gujarati",
    fallbackLangs: ["gu"],
    sampleText:
      "નમસ્તે! VoiceDesk માં આપનું સ્વાગત છે. તમે અહીં ગુજરાતી લખાણ સરળતાથી સાંભળી શકો છો.",
    previewPhrase: "નમસ્તે. VoiceDesk માં આપનું સ્વાગત છે.",
  },
  {
    code: "pa",
    badge: "PA",
    name: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    script: "Gurmukhi",
    fallbackLangs: ["pa"],
    sampleText:
      "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! VoiceDesk ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ। ਤੁਸੀਂ ਇੱਥੇ ਪੰਜਾਬੀ ਪਾਠ ਸੁਣ ਸਕਦੇ ਹੋ।",
    previewPhrase: "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ। VoiceDesk ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ।",
  },
  {
    code: "ko",
    badge: "KO",
    name: "Korean",
    nativeName: "한국어",
    script: "Hangul",
    fallbackLangs: ["ko"],
    sampleText:
      "안녕하세요! VoiceDesk에 오신 것을 환영합니다. 한국어 문장을 편하게 들어보세요.",
    previewPhrase: "안녕하세요. VoiceDesk에 오신 것을 환영합니다.",
  },
  {
    code: "ar",
    badge: "AR",
    name: "Arabic",
    nativeName: "العربية",
    script: "Arabic",
    fallbackLangs: ["ar"],
    sampleText:
      "مرحبًا بك في VoiceDesk! يمكنك الاستماع إلى النصوص العربية بسهولة هنا.",
    previewPhrase: "مرحبًا بك في VoiceDesk.",
  },
  {
    code: "ru",
    badge: "RU",
    name: "Russian",
    nativeName: "Русский",
    script: "Cyrillic",
    fallbackLangs: ["ru"],
    sampleText:
      "Добро пожаловать в VoiceDesk! Здесь можно удобно прослушать любой текст на русском языке.",
    previewPhrase: "Добро пожаловать в VoiceDesk.",
  },
  {
    code: "ur",
    badge: "UR",
    name: "Urdu",
    nativeName: "اردو",
    script: "Arabic",
    fallbackLangs: ["ur"],
    sampleText:
      "خوش آمدید! VoiceDesk میں آپ کسی بھی اردو تحریر کو آسانی سے سن سکتے ہیں۔",
    previewPhrase: "خوش آمدید۔ VoiceDesk میں آپ کا استقبال ہے۔",
  },
  {
    code: "ne",
    badge: "NE",
    name: "Nepali",
    nativeName: "नेपाली",
    script: "Devanagari",
    fallbackLangs: ["ne", "hi"],
    sampleText:
      "नमस्कार! VoiceDesk मा तपाईंलाई स्वागत छ। यहाँ नेपाली पाठ सजिलै सुन्न सक्नुहुन्छ।",
    previewPhrase: "नमस्कार। VoiceDesk मा स्वागत छ।",
  },
  {
    code: "id",
    badge: "ID",
    name: "Indonesian",
    nativeName: "Bahasa Indonesia",
    script: "Latin",
    fallbackLangs: ["id"],
    sampleText:
      "Selamat datang di VoiceDesk! Dengarkan catatan dan dokumen Anda dalam bahasa Indonesia dengan jelas.",
    previewPhrase: "Selamat datang di VoiceDesk.",
  },
  {
    code: "ms",
    badge: "MS",
    name: "Malay",
    nativeName: "Bahasa Melayu",
    script: "Latin",
    fallbackLangs: ["ms"],
    sampleText:
      "Selamat datang ke VoiceDesk! Anda boleh mendengar teks Bahasa Melayu dengan lancar di sini.",
    previewPhrase: "Selamat datang ke VoiceDesk.",
  },
  {
    code: "fil",
    badge: "FIL",
    name: "Filipino",
    nativeName: "Filipino",
    script: "Latin",
    fallbackLangs: ["fil", "tl"],
    sampleText:
      "Maligayang pagdating sa VoiceDesk! Pakinggan ang iyong mga dokumento sa wikang Filipino.",
    previewPhrase: "Maligayang pagdating sa VoiceDesk.",
  },
  {
    code: "th",
    badge: "TH",
    name: "Thai",
    nativeName: "ไทย",
    script: "Thai",
    fallbackLangs: ["th"],
    sampleText:
      "ยินดีต้อนรับสู่ VoiceDesk! คุณสามารถฟังข้อความภาษาไทยได้อย่างเป็นธรรมชาติที่นี่",
    previewPhrase: "ยินดีต้อนรับสู่ VoiceDesk",
  },
  {
    code: "vi",
    badge: "VI",
    name: "Vietnamese",
    nativeName: "Tiếng Việt",
    script: "Latin",
    fallbackLangs: ["vi"],
    sampleText:
      "Chào mừng bạn đến với VoiceDesk! Nghe tài liệu và ghi chú tiếng Việt rõ ràng ngay tại đây.",
    previewPhrase: "Chào mừng bạn đến với VoiceDesk.",
  },
  {
    code: "tr",
    badge: "TR",
    name: "Turkish",
    nativeName: "Türkçe",
    script: "Latin",
    fallbackLangs: ["tr"],
    sampleText:
      "VoiceDesk'e hoş geldiniz! Türkçe metinlerinizi ve notlarınızı burada kolayca dinleyebilirsiniz.",
    previewPhrase: "VoiceDesk'e hoş geldiniz.",
  },
  {
    code: "fa",
    badge: "FA",
    name: "Persian",
    nativeName: "فارسی",
    script: "Arabic",
    fallbackLangs: ["fa"],
    sampleText:
      "به VoiceDesk خوش آمدید! می‌توانید متن‌های فارسی را با صدای طبیعی در اینجا بشنوید.",
    previewPhrase: "به VoiceDesk خوش آمدید.",
  },
  {
    code: "nl",
    badge: "NL",
    name: "Dutch",
    nativeName: "Nederlands",
    script: "Latin",
    fallbackLangs: ["nl"],
    sampleText:
      "Welkom bij VoiceDesk! Luister hier eenvoudig naar uw Nederlandse teksten en aantekeningen.",
    previewPhrase: "Welkom bij VoiceDesk.",
  },
  {
    code: "pl",
    badge: "PL",
    name: "Polish",
    nativeName: "Polski",
    script: "Latin",
    fallbackLangs: ["pl"],
    sampleText:
      "Witamy w VoiceDesk! Możesz tutaj wygodnie słuchać swoich tekstów po polsku.",
    previewPhrase: "Witamy w VoiceDesk.",
  },
  {
    code: "uk",
    badge: "UK",
    name: "Ukrainian",
    nativeName: "Українська",
    script: "Cyrillic",
    fallbackLangs: ["uk"],
    sampleText:
      "Ласкаво просимо до VoiceDesk! Тут можна зручно прослухати будь-який текст українською мовою.",
    previewPhrase: "Ласкаво просимо до VoiceDesk.",
  },
  {
    code: "el",
    badge: "EL",
    name: "Greek",
    nativeName: "Ελληνικά",
    script: "Greek",
    fallbackLangs: ["el"],
    sampleText:
      "Καλώς ήρθατε στο VoiceDesk! Ακούστε τα ελληνικά σας κείμενα καθαρά και φυσικά.",
    previewPhrase: "Καλώς ήρθατε στο VoiceDesk.",
  },
  {
    code: "sv",
    badge: "SV",
    name: "Swedish",
    nativeName: "Svenska",
    script: "Latin",
    fallbackLangs: ["sv"],
    sampleText:
      "Välkommen till VoiceDesk! Lyssna på dina svenska texter och anteckningar direkt här.",
    previewPhrase: "Välkommen till VoiceDesk.",
  },
  {
    code: "sw",
    badge: "SW",
    name: "Swahili",
    nativeName: "Kiswahili",
    script: "Latin",
    fallbackLangs: ["sw"],
    sampleText:
      "Karibu VoiceDesk! Sikiliza maandishi na madokezo yako ya Kiswahili kwa urahisi hapa.",
    previewPhrase: "Karibu VoiceDesk.",
  },
  {
    code: "he",
    badge: "HE",
    name: "Hebrew",
    nativeName: "עברית",
    script: "Hebrew",
    fallbackLangs: ["he", "iw"],
    sampleText:
      "ברוכים הבאים ל-VoiceDesk! כאן תוכלו להאזין לטקסטים בעברית בקול טבעי וברור.",
    previewPhrase: "ברוכים הבאים ל-VoiceDesk.",
  },
  {
    code: "si",
    badge: "SI",
    name: "Sinhala",
    nativeName: "සිංහල",
    script: "Sinhala",
    fallbackLangs: ["si"],
    sampleText:
      "VoiceDesk වෙත සාදරයෙන් පිළිගනිමු! මෙහිදී සිංහල පෙළ පහසුවෙන් සවන් දිය හැක.",
    previewPhrase: "VoiceDesk වෙත සාදරයෙන් පිළිගනිමු.",
  },
  {
    code: "cs",
    badge: "CS",
    name: "Czech",
    nativeName: "Čeština",
    script: "Latin",
    fallbackLangs: ["cs"],
    sampleText:
      "Vítejte ve VoiceDesk! Poslouchejte své české texty a poznámky pohodlně přímo zde.",
    previewPhrase: "Vítejte ve VoiceDesk.",
  },
  {
    code: "ro",
    badge: "RO",
    name: "Romanian",
    nativeName: "Română",
    script: "Latin",
    fallbackLangs: ["ro"],
    sampleText:
      "Bun venit la VoiceDesk! Ascultă textele și notițele tale în limba română cu ușurință.",
    previewPhrase: "Bun venit la VoiceDesk.",
  },
  {
    code: "hu",
    badge: "HU",
    name: "Hungarian",
    nativeName: "Magyar",
    script: "Latin",
    fallbackLangs: ["hu"],
    sampleText:
      "Üdvözöljük a VoiceDeskben! Hallgassa meg magyar szövegeit és jegyzeteit egyszerűen itt.",
    previewPhrase: "Üdvözöljük a VoiceDeskben.",
  },
] as const

export function getLanguage(code: string | null): LanguageEntry | undefined {
  if (!code) return undefined
  return LANGUAGES.find((l) => l.code === code.toLowerCase())
}

export function fallbackCodesFor(code: string | null): string[] {
  if (!code) return []
  const entry = getLanguage(code)
  return entry ? [...entry.fallbackLangs] : [code.toLowerCase()]
}
