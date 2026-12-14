export type SupportedLang = "en" | "tr" | "de" | "fr" | "es" | "hi";

export const SUPPORTED_LANGS: SupportedLang[] = ["en", "tr", "de", "fr", "es", "hi"];

export const LANGUAGE_OPTIONS: Array<{ code: SupportedLang; short: string; label: string; speechLocale: string }> = [
  { code: "en", short: "EN", label: "English", speechLocale: "en-US" },
  { code: "tr", short: "TR", label: "Türkçe", speechLocale: "tr-TR" },
  { code: "de", short: "DE", label: "Deutsch", speechLocale: "de-DE" },
  { code: "fr", short: "FR", label: "Français", speechLocale: "fr-FR" },
  { code: "es", short: "ES", label: "Español", speechLocale: "es-ES" },
  { code: "hi", short: "HI", label: "हिन्दी", speechLocale: "hi-IN" },
];

const LANG_STORAGE_KEY = "aisle:lang:v1";

export function normalizeLangCode(raw: string | null | undefined): SupportedLang {
  if (!raw) return "en";
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  if (SUPPORTED_LANGS.includes(base as SupportedLang)) {
    return base as SupportedLang;
  }
  return "en";
}

export function detectLanguage(): SupportedLang {
  if (typeof navigator === "undefined") return "en";
  const langs = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language];
  for (const l of langs) {
    const base = l?.trim().toLowerCase().split(/[-_]/)[0];
    if (base && SUPPORTED_LANGS.includes(base as SupportedLang)) {
      return base as SupportedLang;
    }
  }
  return "en";
}

export function loadLanguage(): SupportedLang {
  if (typeof window === "undefined" || !window.localStorage) return detectLanguage();
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && SUPPORTED_LANGS.includes(saved as SupportedLang)) {
      return saved as SupportedLang;
    }
  } catch {
    // Ignore storage errors
  }
  return detectLanguage();
}

export function saveLanguage(lang: SupportedLang): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

export function languageMeta(lang: SupportedLang) {
  return LANGUAGE_OPTIONS.find((o) => o.code === lang) ?? LANGUAGE_OPTIONS[0];
}

export const UI_DICT = {
  en: {
    navStore: "Store",
    navList: "List",
    navMeal: "Meal",
    navWeek: "This week",
    navHousehold: "Household",
    scanBarcode: "Scan a barcode",
    storeMode: "Store mode",
    photoLabel: "Photo label",
    lookupPlaceholder: "Type a barcode or name",
    lookUp: "Look up",
    howItWorks: "Scan or tap a product, ask a question, and the answer comes back as the screen you need.",
    askPlaceholder: "Ask anything about it",
    askBtn: "Ask",
    voiceListening: "Listening...",
    voiceStart: "Speak your question",
    voiceStop: "Stop listening",
    offlineBanner: "You are offline. Cached scans, demo answers, and label-photo OCR still work without internet.",
    statusOffline: "Offline, demo answers",
    statusLive: "Live model, {n} questions left this hour",
    statusResting: "Demo answers, live model resting",
    statusChecking: "Checking status...",
    backHome: "Back to home",
    mealTitle: "Meal mode",
    mealSubtitle: "Plan a meal, add missing ingredients to your list, tick them off in store, and cook step by step.",
    mealPlaceholder: "e.g. Saturday dinner for 4, Ada has a nut allergy, Can is vegan",
    mealPlanBtn: "Plan meal",
    mealDishNote: "Suggested recipe, check ingredients against your packs",
    mealAddMissing: "Add missing to list",
    mealHaveIt: "have it",
    mealStartCooking: "Start cooking",
    mealOpenStore: "Shop in store mode",
    cookStepOf: "Step {current} of {total}",
    cookBack: "Back",
    cookNext: "Next",
    cookDone: "Finish",
    cookExit: "Exit cook mode",
    cookStartTimer: "Start {label} timer",
    cookVoiceOff: "Voice: Off",
    cookVoiceOn: "Voice: Say \"Hey, next\"",
    cookWakeActive: "Screen awake",
    weekTitle: "This week",
    weekSubtitle: "Calculated locally from your scan history and shopping list — no model needed.",
    weekItemsScanned: "Items scanned",
    weekAvgSugar: "Avg sugar / 100 g",
    weekNova4Share: "NOVA 4 share",
    weekNutriDist: "Nutri-Score distribution",
    weekIdeasBtn: "Ideas",
    weekIdeasHint: "Ask the model for 3 factual swaps based on your scanned labels.",
    weekNoData: "Scan a few products or add items to your list to see your weekly basket breakdown.",
    translateBtn: "Translate",
    showOriginalBtn: "Hide translation",
    translatedLabel: "Translated ingredients",
    originalLabel: "Original label text",
    declaredIngredients: "Declared ingredients",
    footerNote: "Product photos by Open Food Facts contributors (CC BY-SA). Label facts, not medical advice.",
  },
  tr: {
    navStore: "Mağaza",
    navList: "Liste",
    navMeal: "Öğün",
    navWeek: "Bu hafta",
    navHousehold: "Ev halkı",
    scanBarcode: "Barkod tara",
    storeMode: "Mağaza modu",
    photoLabel: "Etiket çek",
    lookupPlaceholder: "Barkod veya ürün adı yazın",
    lookUp: "Ara",
    howItWorks: "Bir ürün tarayın, soruya dokunun; Aisle o soru için ekranı kursun.",
    askPlaceholder: "Ürün hakkında bir şey sorun",
    askBtn: "Sor",
    voiceListening: "Dinleniyor...",
    voiceStart: "Sesli soru sor",
    voiceStop: "Dinlemeyi durdur",
    offlineBanner: "Çevrimdışısınız. Önbelleğe alınmış taramalar, demo yanıtlar ve etiket OCR çalışmaya devam eder.",
    statusOffline: "Çevrimdışı, demo yanıtlar",
    statusLive: "Canlı model, bu saat {n} soru kaldı",
    statusResting: "Demo yanıtlar, canlı model dinleniyor",
    statusChecking: "Durum kontrol ediliyor...",
    backHome: "Ana ekrana dön",
    mealTitle: "Öğün modu",
    mealSubtitle: "Öğün planlayın, eksik malzemeleri listeye ekleyin, mağazada işaretleyin ve adım adım pişirin.",
    mealPlaceholder: "ör. 4 kişilik Cumartesi yemeği, Ada fındık alerjili, Can vegan",
    mealPlanBtn: "Öğün planla",
    mealDishNote: "Önerilen tarif, malzemeleri paket etiketlerinden kontrol edin",
    mealAddMissing: "Eksikleri listeye ekle",
    mealHaveIt: "mevcut",
    mealStartCooking: "Pişirmeye başla",
    mealOpenStore: "Mağaza modunda alışveriş",
    cookStepOf: "Adım {current} / {total}",
    cookBack: "Geri",
    cookNext: "İleri",
    cookDone: "Bitir",
    cookExit: "Pişirme modundan çık",
    cookStartTimer: "{label} zamanlayıcı başlat",
    cookVoiceOff: "Ses: Kapalı",
    cookVoiceOn: "Ses: \"Hey, next\" deyin",
    cookWakeActive: "Ekran açık",
    weekTitle: "Bu hafta",
    weekSubtitle: "Tarama geçmişinizden ve listenizden yerel olarak hesaplanır — model gerekmez.",
    weekItemsScanned: "Taranan ürün",
    weekAvgSugar: "Ort. şeker / 100 g",
    weekNova4Share: "NOVA 4 oranı",
    weekNutriDist: "Nutri-Score dağılımı",
    weekIdeasBtn: "Fikirler",
    weekIdeasHint: "Taranan etiketlere göre modelden 3 gerçekçi değişim önerisi isteyin.",
    weekNoData: "Haftalık sepet özetini görmek için birkaç ürün tarayın veya listenize ekleyin.",
    translateBtn: "Çevir",
    showOriginalBtn: "Çeviriyi gizle",
    translatedLabel: "Çevrilmiş içindekiler",
    originalLabel: "Orijinal etiket metni",
    declaredIngredients: "İçindekiler",
    footerNote: "Etiket bilgileri, tıbbi tavsiye değildir.",
  },
  de: {
    navStore: "Laden",
    navList: "Liste",
    navMeal: "Mahlzeit",
    navWeek: "Diese Woche",
    navHousehold: "Haushalt",
    scanBarcode: "Barcode scannen",
    storeMode: "Ladenmodus",
    photoLabel: "Etikett-Foto",
    lookupPlaceholder: "Barcode oder Produktname",
    lookUp: "Suchen",
    howItWorks: "Produkt scannen, Frage antippen — Aisle baut die passende Ansicht.",
    askPlaceholder: "Frage zum Produkt stellen",
    askBtn: "Fragen",
    voiceListening: "Hört zu...",
    voiceStart: "Frage einsprechen",
    voiceStop: "Aufnahme stoppen",
    offlineBanner: "Sie sind offline. Gespeicherte Scans, Demo-Antworten und Foto-OCR funktionieren weiter.",
    statusOffline: "Offline, Demo-Antworten",
    statusLive: "Live-Modell, noch {n} Fragen diese Stunde",
    statusResting: "Demo-Antworten, Live-Modell pausiert",
    statusChecking: "Status wird geprüft...",
    backHome: "Zurück",
    mealTitle: "Mahlzeiten-Modus",
    mealSubtitle: "Gerichte planen, fehlende Zutaten auf die Liste setzen, im Laden abhaken und Schritt für Schritt kochen.",
    mealPlaceholder: "z. B. Samstagsessen für 4, Ada hat Nussallergie, Can ist vegan",
    mealPlanBtn: "Plan erstellen",
    mealDishNote: "Rezeptvorschlag, Zutaten auf der Verpackung prüfen",
    mealAddMissing: "Fehlende auf Liste",
    mealHaveIt: "vorhanden",
    mealStartCooking: "Kochen starten",
    mealOpenStore: "Im Ladenmodus einkaufen",
    cookStepOf: "Schritt {current} von {total}",
    cookBack: "Zurück",
    cookNext: "Weiter",
    cookDone: "Fertig",
    cookExit: "Kochmodus beenden",
    cookStartTimer: "{label}-Timer starten",
    cookVoiceOff: "Sprache: Aus",
    cookVoiceOn: "Sprache: \"Hey, next\" sagen",
    cookWakeActive: "Display bleibt an",
    weekTitle: "Diese Woche",
    weekSubtitle: "Lokal aus Scan-Verlauf und Einkaufsliste berechnet — ohne Modellaufruf.",
    weekItemsScanned: "Gescannte Artikel",
    weekAvgSugar: "Ø Zucker / 100 g",
    weekNova4Share: "NOVA-4-Anteil",
    weekNutriDist: "Nutri-Score-Verteilung",
    weekIdeasBtn: "Ideen",
    weekIdeasHint: "3 sachliche Alternativen vom Modell für deine gescannten Produkte anfordern.",
    weekNoData: "Scanne ein paar Produkte oder füge Artikel zur Liste hinzu.",
    translateBtn: "Übersetzen",
    showOriginalBtn: "Übersetzung ausblenden",
    translatedLabel: "Übersetzte Zutaten",
    originalLabel: "Originaler Etikettentext",
    declaredIngredients: "Zutaten",
    footerNote: "Etikettenfakten, keine medizinische Beratung.",
  },
  fr: {
    navStore: "Magasin",
    navList: "Liste",
    navMeal: "Repas",
    navWeek: "Cette semaine",
    navHousehold: "Foyer",
    scanBarcode: "Scanner un code-barres",
    storeMode: "Mode magasin",
    photoLabel: "Photo étiquette",
    lookupPlaceholder: "Code-barres ou nom du produit",
    lookUp: "Chercher",
    howItWorks: "Scannez un produit, touchez une question : Aisle affiche l'écran adapté.",
    askPlaceholder: "Posez une question sur ce produit",
    askBtn: "Demander",
    voiceListening: "Écoute...",
    voiceStart: "Dicter la question",
    voiceStop: "Arrêter l'écoute",
    offlineBanner: "Vous êtes hors ligne. Les scans enregistrés, démos et l'OCR fonctionnent toujours.",
    statusOffline: "Hors ligne, réponses démo",
    statusLive: "Modèle actif, {n} questions restantes cette heure",
    statusResting: "Réponses démo, modèle en pause",
    statusChecking: "Vérification...",
    backHome: "Accueil",
    mealTitle: "Mode repas",
    mealSubtitle: "Planifiez un repas, ajoutez les ingrédients manquants, cochez en magasin et cuisinez étape par étape.",
    mealPlaceholder: "ex. Dîner de samedi pour 4, Ada allergique aux noix, Can est végan",
    mealPlanBtn: "Planifier",
    mealDishNote: "Recette suggérée, vérifiez les ingrédients sur vos emballages",
    mealAddMissing: "Ajouter les manquants",
    mealHaveIt: "déjà là",
    mealStartCooking: "Cuisiner",
    mealOpenStore: "Ouvrir le mode magasin",
    cookStepOf: "Étape {current} sur {total}",
    cookBack: "Précédent",
    cookNext: "Suivant",
    cookDone: "Terminer",
    cookExit: "Quitter la cuisine",
    cookStartTimer: "Minuteur {label}",
    cookVoiceOff: "Voix : Désactivée",
    cookVoiceOn: "Voix : Dites « Hey, next »",
    cookWakeActive: "Écran actif",
    weekTitle: "Cette semaine",
    weekSubtitle: "Calculé localement depuis votre historique et liste — sans appel au modèle.",
    weekItemsScanned: "Produits scannés",
    weekAvgSugar: "Sucre moyen / 100 g",
    weekNova4Share: "Part NOVA 4",
    weekNutriDist: "Répartition Nutri-Score",
    weekIdeasBtn: "Idées",
    weekIdeasHint: "Demander 3 alternatives factuelles au modèle selon vos étiquettes.",
    weekNoData: "Scannez quelques produits pour afficher le bilan de la semaine.",
    translateBtn: "Traduire",
    showOriginalBtn: "Masquer la traduction",
    translatedLabel: "Ingrédients traduits",
    originalLabel: "Texte original de l'étiquette",
    declaredIngredients: "Ingrédients déclarés",
    footerNote: "Données d'étiquette, pas un avis médical.",
  },
  es: {
    navStore: "Tienda",
    navList: "Lista",
    navMeal: "Comida",
    navWeek: "Esta semana",
    navHousehold: "Hogar",
    scanBarcode: "Escanear código",
    storeMode: "Modo tienda",
    photoLabel: "Foto etiqueta",
    lookupPlaceholder: "Código de barras o nombre",
    lookUp: "Buscar",
    howItWorks: "Escanea un producto, toca una pregunta y Aisle crea la pantalla adecuada.",
    askPlaceholder: "Pregunta lo que quieras",
    askBtn: "Preguntar",
    voiceListening: "Escuchando...",
    voiceStart: "Pregunta por voz",
    voiceStop: "Detener voz",
    offlineBanner: "Sin conexión. Escaneos guardados, respuestas demo y OCR siguen funcionando.",
    statusOffline: "Sin conexión, respuestas demo",
    statusLive: "Modelo activo, {n} preguntas restantes esta hora",
    statusResting: "Respuestas demo, modelo en pausa",
    statusChecking: "Comprobando...",
    backHome: "Volver al inicio",
    mealTitle: "Modo comida",
    mealSubtitle: "Planifica un menú, añade lo que falta a la lista, márcalo en tienda y cocina paso a paso.",
    mealPlaceholder: "ej. Cena del sábado para 4, Ada tiene alergia a frutos secos, Can es vegano",
    mealPlanBtn: "Planificar",
    mealDishNote: "Receta sugerida, revisa los ingredientes en cada envase",
    mealAddMissing: "Añadir faltantes",
    mealHaveIt: "lo tienes",
    mealStartCooking: "Empezar a cocinar",
    mealOpenStore: "Ir al modo tienda",
    cookStepOf: "Paso {current} de {total}",
    cookBack: "Atrás",
    cookNext: "Siguiente",
    cookDone: "Terminar",
    cookExit: "Salir de cocina",
    cookStartTimer: "Temporizador {label}",
    cookVoiceOff: "Voz: Desactivada",
    cookVoiceOn: "Voz: Di \"Hey, next\"",
    cookWakeActive: "Pantalla activa",
    weekTitle: "Esta semana",
    weekSubtitle: "Calculado localmente con tu historial y lista — sin usar el modelo.",
    weekItemsScanned: "Productos escaneados",
    weekAvgSugar: "Azúcar prom. / 100 g",
    weekNova4Share: "Cuota NOVA 4",
    weekNutriDist: "Distribución Nutri-Score",
    weekIdeasBtn: "Ideas",
    weekIdeasHint: "Pedir al modelo 3 cambios factuales según tus etiquetas.",
    weekNoData: "Escanea algunos productos para ver tu informe semanal.",
    translateBtn: "Traducir",
    showOriginalBtn: "Ocultar traducción",
    translatedLabel: "Ingredientes traducidos",
    originalLabel: "Texto original de la etiqueta",
    declaredIngredients: "Ingredientes declarados",
    footerNote: "Datos de etiqueta, no es consejo médico.",
  },
  hi: {
    navStore: "स्टोर",
    navList: "सूची",
    navMeal: "भोजन",
    navWeek: "इस सप्ताह",
    navHousehold: "परिवार",
    scanBarcode: "बारकोड स्कैन करें",
    storeMode: "स्टोर मोड",
    photoLabel: "लेबल फोटो",
    lookupPlaceholder: "बारकोड या उत्पाद नाम लिखें",
    lookUp: "खोजें",
    howItWorks: "उत्पाद स्कैन करें, सवाल चुनें, और Aisle सही स्क्रीन दिखाएगा।",
    askPlaceholder: "इसके बारे में कुछ भी पूछें",
    askBtn: "पूछें",
    voiceListening: "सुन रहे हैं...",
    voiceStart: "बोलकर पूछें",
    voiceStop: "सुनना बंद करें",
    offlineBanner: "आप ऑफ़लाइन हैं। सहेजे गए स्कैन, डेमो उत्तर और लेबल OCR काम करते रहेंगे।",
    statusOffline: "ऑफ़लाइन, डेमो उत्तर",
    statusLive: "लाइव मॉडल, इस घंटे {n} प्रश्न शेष",
    statusResting: "डेमो उत्तर, लाइव मॉडल विश्राम पर",
    statusChecking: "जाँच हो रही है...",
    backHome: "होम पर वापस",
    mealTitle: "भोजन मोड",
    mealSubtitle: "भोजन की योजना बनाएं, कमी वाली सामग्री सूची में जोड़ें, स्टोर में टिक करें और पकाएं।",
    mealPlaceholder: "जैसे 4 लोगों का डिनर, Ada को नट एलर्जी, Can वीगन है",
    mealPlanBtn: "योजना बनाएं",
    mealDishNote: "सुझाई गई रेसिपी, अपने पैकेट के लेबल जरूर जांचें",
    mealAddMissing: "कमी सूची में जोड़ें",
    mealHaveIt: "मौजूद है",
    mealStartCooking: "पकाना शुरू करें",
    mealOpenStore: "स्टोर मोड खोलें",
    cookStepOf: "चरण {current} / {total}",
    cookBack: "पीछे",
    cookNext: "अगला",
    cookDone: "पूरा हुआ",
    cookExit: "कुक मोड बंद करें",
    cookStartTimer: "{label} टाइमर शुरू करें",
    cookVoiceOff: "आवाज़: बंद",
    cookVoiceOn: "आवाज़: \"Hey, next\" बोलें",
    cookWakeActive: "स्क्रीन चालू",
    weekTitle: "इस सप्ताह",
    weekSubtitle: "आपके स्कैन इतिहास और सूची से स्थानीय रूप से गणना — बिना मॉडल कॉल के।",
    weekItemsScanned: "स्कैन किए उत्पाद",
    weekAvgSugar: "औसत चीनी / 100 g",
    weekNova4Share: "NOVA 4 हिस्सा",
    weekNutriDist: "Nutri-Score वितरण",
    weekIdeasBtn: "सुझाव",
    weekIdeasHint: "स्कैन किए लेबल के आधार पर मॉडल से 3 विकल्प पूछें।",
    weekNoData: "साप्ताहिक रिपोर्ट देखने के लिए कुछ उत्पाद स्कैन करें।",
    translateBtn: "अनुवाद करें",
    showOriginalBtn: "अनुवाद छिपाएं",
    translatedLabel: "अनुवादित सामग्री",
    originalLabel: "मूल लेबल पाठ",
    declaredIngredients: "घोषित सामग्री",
    footerNote: "लेबल तथ्य, चिकित्सीय सलाह नहीं।",
  },
} as const;

export type UiKey = keyof typeof UI_DICT.en;

export function t(
  lang: SupportedLang | string | undefined,
  key: UiKey,
  vars?: Record<string, string | number>,
): string {
  const code = normalizeLangCode(lang);
  const dict = UI_DICT[code] ?? UI_DICT.en;
  let str: string = (dict[key] as string | undefined) ?? UI_DICT.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

/**
 * Heuristic check for whether declared ingredients text appears to be in a different language
 * than the active UI language so the "Translate" toggle appears automatically.
 */
export function isForeignIngredientText(text: string, activeLang: SupportedLang): boolean {
  const clean = text.trim();
  if (clean.length < 12) return false;
  const lower = clean.toLowerCase();

  const hasNonLatinDevanagari = /[\u0900-\u097F]/.test(clean);
  const hasTurkishChars = /[çğıöşüÇĞİÖŞÜ]/.test(clean);
  const hasFrenchMarkers =
    /\b(pommes de terre|huiles?\s+v[ée]g[ée]tales?|farine de bl[ée]|amidon|sel|sucre|lait|beurre|noisettes?|oeufs?|émulsifiant|peut contenir)\b/i.test(
      lower,
    );
  const hasGermanMarkers =
    /\b(zutaten|zucker|weizenmehl|haseln[üu]sse|milchpulver|pflanzliche\s+[öo]le|salz|kann spuren)\b/i.test(lower);
  const hasSpanishMarkers =
    /\b(ingredientes|az[úu]car|aceite|leche|avellanas|harina de trigo|sal|puede contener)\b/i.test(lower);
  const hasTurkishMarkers =
    /\b(içindekiler|şeker|bitkisel\s+yağ|fındık|süt\s+tozu|buğday\s+unu|tuz|eser miktarda)\b/i.test(lower);
  const hasEnglishMarkers =
    /\b(sugar|palm oil|hazelnuts?|skimmed milk|wheat flour|salt|cocoa|emulsifier|ingredients|carbonated water)\b/i.test(
      lower,
    );

  if (activeLang === "en") {
    return hasFrenchMarkers || hasGermanMarkers || hasSpanishMarkers || hasTurkishMarkers || hasTurkishChars || hasNonLatinDevanagari;
  }
  if (activeLang === "fr") {
    return hasEnglishMarkers || hasGermanMarkers || hasSpanishMarkers || hasTurkishMarkers || hasNonLatinDevanagari;
  }
  if (activeLang === "de") {
    return hasEnglishMarkers || hasFrenchMarkers || hasSpanishMarkers || hasTurkishMarkers || hasNonLatinDevanagari;
  }
  if (activeLang === "es") {
    return hasEnglishMarkers || hasFrenchMarkers || hasGermanMarkers || hasTurkishMarkers || hasNonLatinDevanagari;
  }
  if (activeLang === "tr") {
    return (hasEnglishMarkers || hasFrenchMarkers || hasGermanMarkers || hasSpanishMarkers || hasNonLatinDevanagari) && !hasTurkishMarkers;
  }
  if (activeLang === "hi") {
    return !hasNonLatinDevanagari;
  }
  return false;
}

const PHRASE_TRANSLATIONS: Array<{
  en: string;
  tr: string;
  de: string;
  fr: string;
  es: string;
  hi: string;
  patterns: RegExp[];
}> = [
  {
    en: "dehydrated potatoes",
    tr: "kurutulmuş patates",
    de: "getrocknete Kartoffeln",
    fr: "pommes de terre déshydratées",
    es: "patatas deshidratadas",
    hi: "सूखे आलू",
    patterns: [/pommes de terre d[ée]shydrat[ée]es/gi, /dehydrated potatoes/gi],
  },
  {
    en: "vegetable oils",
    tr: "bitkisel yağlar",
    de: "pflanzliche Öle",
    fr: "huiles végétales",
    es: "aceites vegetales",
    hi: "वनस्पति तेल",
    patterns: [/huiles?\s+v[ée]g[ée]tales?/gi, /vegetable oils?/gi, /pflanzliche\s+[öo]le/gi],
  },
  {
    en: "sunflower",
    tr: "ayçiçeği",
    de: "Sonnenblume",
    fr: "tournesol",
    es: "girasol",
    hi: "सूरजमुखी",
    patterns: [/\btournesol\b/gi, /\bsunflower\b/gi],
  },
  {
    en: "corn",
    tr: "mısır",
    de: "Mais",
    fr: "maïs",
    es: "maíz",
    hi: "मक्का",
    patterns: [/\bma[ïi]s\b/gi, /\bcorn\b/gi],
  },
  {
    en: "wheat starch",
    tr: "buğday nişastası",
    de: "Weizenstärke",
    fr: "amidon de blé",
    es: "almidón de trigo",
    hi: "गेहूं का स्टार्च",
    patterns: [/amidon de bl[ée]/gi, /wheat starch/gi],
  },
  {
    en: "rice flour",
    tr: "pirinç unu",
    de: "Reismehl",
    fr: "farine de riz",
    es: "harina de arroz",
    hi: "चावल का आटा",
    patterns: [/farine de riz/gi, /rice flour/gi],
  },
  {
    en: "corn flour",
    tr: "mısır unu",
    de: "Maismehl",
    fr: "farine de maïs",
    es: "harina de maíz",
    hi: "मक्के का आटा",
    patterns: [/farine de ma[ïi]s/gi, /corn flour/gi],
  },
  {
    en: "wheat flour",
    tr: "buğday unu",
    de: "Weizenmehl",
    fr: "farine de blé",
    es: "harina de trigo",
    hi: "गेहूं का आटा",
    patterns: [/farine de bl[ée]/gi, /wheat flour/gi, /weizenmehl/gi],
  },
  {
    en: "emulsifier",
    tr: "emülgatör",
    de: "Emulgator",
    fr: "émulsifiant",
    es: "emulgente",
    hi: "इमल्सीफायर",
    patterns: [/[ée]mulsifiant/gi, /emulsifier/gi],
  },
  {
    en: "maltodextrin",
    tr: "maltodekstrin",
    de: "Maltodextrin",
    fr: "maltodextrine",
    es: "maltodextrina",
    hi: "माल्टोडेक्सट्रिन",
    patterns: [/maltodextrine?/gi],
  },
  {
    en: "skimmed milk powder",
    tr: "yağsız süt tozu",
    de: "Magermilchpulver",
    fr: "lait écrémé en poudre",
    es: "leche desnatada en polvo",
    hi: "स्किम्ड दूध पाउडर",
    patterns: [/skimmed milk powder/gi, /lait [ée]cr[ée]m[ée] en poudre/gi],
  },
  {
    en: "hazelnuts",
    tr: "fındık",
    de: "Haselnüsse",
    fr: "noisettes",
    es: "avellanas",
    hi: "हेज़लनट",
    patterns: [/\bhazelnuts?\b/gi, /\bnoisettes?\b/gi, /\bhaseln[üu]sse?\b/gi, /\bavellanas?\b/gi],
  },
  {
    en: "palm oil",
    tr: "palm yağı",
    de: "Palmöl",
    fr: "huile de palme",
    es: "aceite de palma",
    hi: "पाम ऑयल",
    patterns: [/palm oil/gi, /huile de palme/gi],
  },
  {
    en: "sugar",
    tr: "şeker",
    de: "Zucker",
    fr: "sucre",
    es: "azúcar",
    hi: "चीनी",
    patterns: [/\bsugar\b/gi, /\bsucre\b/gi, /\bzucker\b/gi, /\baz[úu]car\b/gi],
  },
  {
    en: "low-fat cocoa",
    tr: "az yağlı kakao",
    de: "fettarmer Kakao",
    fr: "cacao maigre",
    es: "cacao desgrasado",
    hi: "कम वसा वाला कोको",
    patterns: [/low-fat cocoa/gi, /cacao maigre/gi],
  },
  {
    en: "lecithins (soya)",
    tr: "lesitinler (soya)",
    de: "Lecithine (Soja)",
    fr: "lécithines (soja)",
    es: "lecitinas (soja)",
    hi: "लेसिथिन (सोया)",
    patterns: [/lecithins?\s*\(soya\)/gi, /l[ée]cithines?\s*\(soja\)/gi],
  },
  {
    en: "soya",
    tr: "soya",
    de: "Soja",
    fr: "soja",
    es: "soja",
    hi: "सोया",
    patterns: [/\bsoya?\b/gi, /\bsoja\b/gi],
  },
  {
    en: "milk",
    tr: "süt",
    de: "Milch",
    fr: "lait",
    es: "leche",
    hi: "दूध",
    patterns: [/\bmilk\b/gi, /\blait\b/gi, /\bmilch\b/gi, /\bleche\b/gi],
  },
  {
    en: "wheat",
    tr: "buğday",
    de: "Weizen",
    fr: "blé",
    es: "trigo",
    hi: "गेहूं",
    patterns: [/\bbl[ée]\b/gi, /\bwheat\b/gi, /\bweizen\b/gi, /\btrigo\b/gi],
  },
  {
    en: "salt",
    tr: "tuz",
    de: "Salz",
    fr: "sel",
    es: "sal",
    hi: "नमक",
    patterns: [/\bsel\b/gi, /\bsalt\b/gi, /\bsalz\b/gi],
  },
];

/**
 * Deterministic fallback ingredient translator for offline / recorded mode.
 */
export function translateIngredientsOffline(text: string, targetLang: SupportedLang): string {
  let out = text;
  for (const entry of PHRASE_TRANSLATIONS) {
    const replacement = entry[targetLang] ?? entry.en;
    for (const re of entry.patterns) {
      out = out.replace(re, replacement);
    }
  }
  return out;
}

const ALLERGEN_CROSS_TERMS: Array<{ pattern: RegExp; extras: Record<SupportedLang, string[]> }> = [
  {
    pattern: /\b(hazelnut|hazelnuts|noisette|noisettes|haselnuss|haselnüsse|avellana|avellanas|fındık|nut|nuts)\b/i,
    extras: {
      en: ["hazelnut", "hazelnuts", "nuts"],
      tr: ["fındık", "sert kabuklu"],
      de: ["Haselnuss", "Haselnüsse", "Schalenfrüchte"],
      fr: ["noisette", "noisettes"],
      es: ["avellana", "avellanas"],
      hi: ["हेज़लनट"],
    },
  },
  {
    pattern: /\b(milk|lait|milch|leche|süt|whey|lactose)\b/i,
    extras: {
      en: ["milk", "skimmed milk"],
      tr: ["süt", "yağsız süt"],
      de: ["Milch", "Magermilch"],
      fr: ["lait"],
      es: ["leche"],
      hi: ["दूध"],
    },
  },
  {
    pattern: /\b(wheat|blé|ble|weizen|trigo|buğday|gluten)\b/i,
    extras: {
      en: ["wheat", "wheat starch", "wheat flour", "gluten"],
      tr: ["buğday", "buğday nişastası", "buğday unu", "gluten"],
      de: ["Weizen", "Weizenstärke", "Weizenmehl", "Gluten"],
      fr: ["blé", "amidon de blé", "farine de blé", "gluten"],
      es: ["trigo", "almidón de trigo", "gluten"],
      hi: ["गेहूं", "ग्लूटेन"],
    },
  },
  {
    pattern: /\b(soy|soya|soja)\b/i,
    extras: {
      en: ["soy", "soya"],
      tr: ["soya"],
      de: ["Soja"],
      fr: ["soja"],
      es: ["soja"],
      hi: ["सोया"],
    },
  },
  {
    pattern: /\b(peanut|peanuts|arachide|erdnuss|cacahuete|yer fıstığı)\b/i,
    extras: {
      en: ["peanut", "peanuts"],
      tr: ["yer fıstığı"],
      de: ["Erdnuss", "Erdnüsse"],
      fr: ["arachide", "arachides"],
      es: ["cacahuete", "cacahuetes"],
      hi: ["मूंगफली"],
    },
  },
];

/**
 * Given original text and matched terms from the original text, computes highlight terms
 * for BOTH the original text and the translated text so allergen matches stay visible in both.
 */
export function expandHighlightTermsForTranslation(
  originalText: string,
  baseHighlights: string[],
  targetLang: SupportedLang,
): string[] {
  const set = new Set<string>(baseHighlights.map((h) => h.trim()).filter(Boolean));
  const combinedSource = `${originalText} ${baseHighlights.join(" ")}`;
  for (const row of ALLERGEN_CROSS_TERMS) {
    if (row.pattern.test(combinedSource)) {
      for (const extra of row.extras[targetLang] ?? []) {
        set.add(extra);
      }
      for (const enTerm of row.extras.en) {
        if (originalText.toLowerCase().includes(enTerm.toLowerCase())) {
          set.add(enTerm);
        }
      }
    }
  }
  return Array.from(set);
}
