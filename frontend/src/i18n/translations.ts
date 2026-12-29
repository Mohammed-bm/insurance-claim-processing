export type Lang = "en" | "ar";

// {name}, {n}, {mb}, {f}, {size}, {files} are filled in by t("key", { ... }).

const en = {
  // ---- shared ----
  brand: "Claims Desk",
  switchTo: "العربية",
  email: "Email",
  password: "Password",
  emailPh: "you@example.com",
  loading: "Loading…",

  // ---- statuses (keys are status_<value from the API>) ----
  status_completed: "Completed",
  status_processing: "Processing",
  status_pending: "Pending",
  status_failed: "Failed",
  status_partial: "Partially completed",

  // ---- login ----
  loginHero: "Claims read, checked and ready.",
  loginBlurb: "Upload a claim PDF and get identity, discharge and billing details back in one place.",
  chipIdentity: "Identity",
  chipDischarge: "Discharge",
  chipBill: "Itemized bill",
  loginTitle: "Log in",
  loginSub: "Welcome back. Pick up where you left off.",
  passwordPh: "Your password",
  signingIn: "Signing in…",
  loginBtn: "Log in",
  noAccount: "No account?",
  registerLink: "Register",

  // ---- register ----
  regHero: "Create your account.",
  regBlurb: "It takes under a minute. Your claims stay private to you.",
  chipPrivate: "Private",
  chipFast: "Fast",
  regTitle: "Create account",
  regSub: "Name is optional.",
  fullName: "Full name",
  optional: "(optional)",
  passwordMinPh: "Min 8 characters",
  passwordHint: "Use at least 8 characters.",
  creating: "Creating…",
  registerBtn: "Register",
  haveAccount: "Already registered?",
  loginLink: "Log in",

  // ---- dashboard ----
  dashWelcome: "Welcome,",
  dashSub: "Here is where your claims stand today.",
  statTotal: "Total claims",
  newClaimQ: "Have a new claim PDF?",
  uploadNew: "Upload a new claim",
  recent: "Recent claims",
  noClaims: "No claims yet.",
  viewAll: "View all claims",
  colClaim: "Claim",
  colStatus: "Status",
  colCreated: "Created",

  // ---- history ----
  histTitle: "Claim history",
  histSub: "Every claim you have uploaded.",
  uploadOne: "Upload one",

  // ---- navigation ----
  navDashboard: "Dashboard",
  navUpload: "Upload",
  navHistory: "History",
  logout: "Logout",

  // ---- upload ----
  upTitle: "Upload claim PDFs",
  upSub: "Add one or more PDFs. We will extract the details for you.",
  claimId: "Claim ID",
  claimIdOpt: "(optional)",
  claimIdPh: "e.g. CLAIM123",
  claimIdHint: "One is generated if you leave it empty.",
  dropTitle: "Choose PDF files",
  dropSub: "or drop them here. Up to {n} files, {mb} MB each.",
  remove: "Remove",
  filesOne: "1 file",
  filesTwo: "2 files",
  filesFew: "{n} files",
  filesMany: "{n} files",
  totalSize: "{files}, {size} total",
  uploadBtn: "Upload and process",
  uploading: "Uploading…",
  errNotPdf: "{name} is not a PDF",
  errEmpty: "{name} is empty",
  errTooBig: "{name} is larger than {mb} MB",
  errMax: "At most {n} files",
  noClaim: "Don't have a claim?",
  genClaim: "Generate a random one",
  genSaved: "Downloaded {f}. Choose it above to upload.",
  genFail: "Could not create the file. Try again.",

  // ---- claim details ----
  claimDetailsTitle: "Claim details",
  extractedInfo: "AI extracted information",
  identityDetails: "Identity details",
  dischargeSummary: "Discharge summary",
  itemizedBill: "Itemized hospital bill",
  fullAssessment: "Full assessment result",

  // ---- claim details page ----
  claimDetails: "Claim details",
  claimsDesk: "Claims Desk",
  processingStatus: "Processing status",
  aiProcessing: "AI processing",
  aiInProgress: "AI claim assessment in progress",
  extractingDocuments: "Extracting and validating your claim documents…",
  takingLonger: "Sorry, it's taking longer than expected. We're still processing your claim.",
  processingCompleted: "AI processing completed. Your claim assessment is ready.",
  processingFailed: "Claim processing failed. Please check the uploaded documents or contact support.",
  uploadedDocuments: "Uploaded documents",
  documentsCount: "{n} documents",
  pagesCount: "{n} pages",
  viewPdf: "View PDF",
  couldNotLoad: "Could not load claim: {error}",
  assessmentDecision: "Assessment decision",
  calculatedTotal: "Calculated total",
  notAvailable: "Not available",
  documentVerification: "Document verification and AI assessment",
};

export type Key = keyof typeof en;

const ar: Record<Key, string> = {
  // ---- shared ----
  brand: "مكتب المطالبات",
  switchTo: "English",
  email: "البريد الإلكتروني",
  password: "كلمة المرور",
  emailPh: "you@example.com",
  loading: "جارٍ التحميل…",

  // ---- statuses ----
  status_completed: "مكتملة",
  status_processing: "قيد المعالجة",
  status_pending: "قيد الانتظار",
  status_failed: "فشلت",
  status_partial: "جزئية",

  // ---- navigation ----
  navDashboard: "لوحة التحكم",
  navUpload: "رفع مطالبة",
  navHistory: "سجل المطالبات",
  logout: "تسجيل الخروج",

  // ---- login ----
  loginHero: "المطالبات تُقرأ وتُراجع وتصبح جاهزة.",
  loginBlurb: "ارفع ملف PDF للمطالبة واحصل على بيانات الهوية والخروج والفاتورة في مكان واحد.",
  chipIdentity: "الهوية",
  chipDischarge: "الخروج",
  chipBill: "الفاتورة المفصلة",
  loginTitle: "تسجيل الدخول",
  loginSub: "أهلاً بعودتك. أكمل من حيث توقفت.",
  passwordPh: "كلمة المرور",
  signingIn: "جارٍ تسجيل الدخول…",
  loginBtn: "تسجيل الدخول",
  noAccount: "ليس لديك حساب؟",
  registerLink: "إنشاء حساب",

  // ---- register ----
  regHero: "أنشئ حسابك.",
  regBlurb: "يستغرق أقل من دقيقة، وتبقى مطالباتك خاصة بك.",
  chipPrivate: "خاص",
  chipFast: "سريع",
  regTitle: "إنشاء حساب",
  regSub: "الاسم اختياري.",
  fullName: "الاسم الكامل",
  optional: "(اختياري)",
  passwordMinPh: "8 أحرف على الأقل",
  passwordHint: "استخدم 8 أحرف على الأقل.",
  creating: "جارٍ الإنشاء…",
  registerBtn: "إنشاء حساب",
  haveAccount: "لديك حساب؟",
  loginLink: "تسجيل الدخول",

  // ---- dashboard ----
  dashWelcome: "مرحبًا",
  dashSub: "هذه حالة مطالباتك اليوم",
  statTotal: "إجمالي المطالبات",
  newClaimQ: "لديك ملف مطالبة جديد؟",
  uploadNew: "رفع مطالبة جديدة",
  recent: "أحدث المطالبات",
  noClaims: "لا توجد مطالبات بعد.",
  viewAll: "عرض كل المطالبات",
  colClaim: "المطالبة",
  colStatus: "الحالة",
  colCreated: "تاريخ الإنشاء",

  // ---- history ----
  histTitle: "سجل المطالبات",
  histSub: "كل المطالبات التي رفعتها.",
  uploadOne: "ارفع مطالبة",

  // ---- upload ----
  upTitle: "رفع ملفات المطالبة (PDF)",
  upSub: "أضف ملف PDF واحدًا أو أكثر وسنستخرج التفاصيل لك.",
  claimId: "رقم المطالبة",
  claimIdOpt: "(اختياري)",
  claimIdPh: "مثل CLAIM123",
  claimIdHint: "يُنشأ رقم تلقائيًا إذا تركته فارغًا.",
  dropTitle: "اختر ملفات PDF",
  dropSub: "أو أسقطها هنا. حتى {n} ملفًا، {mb} ميجابايت لكل ملف.",
  remove: "إزالة",
  filesOne: "ملف واحد",
  filesTwo: "ملفان",
  filesFew: "{n} ملفات",
  filesMany: "{n} ملفًا",
  totalSize: "{files}، الإجمالي {size}",
  uploadBtn: "رفع ومعالجة",
  uploading: "جارٍ الرفع…",
  errNotPdf: "{name} ليس ملف PDF",
  errEmpty: "{name} فارغ",
  errTooBig: "{name} أكبر من {mb} ميجابايت",
  errMax: "الحد الأقصى {n} ملفًا",
  noClaim: "ليس لديك مطالبة؟",
  genClaim: "أنشئ مطالبة عشوائية",
  genSaved: "تم تنزيل {f}. اختره أعلاه لرفعه.",
  genFail: "تعذر إنشاء الملف. حاول مرة أخرى.",

  // ---- claim details ----
  claimDetailsTitle: "تفاصيل المطالبة",
  extractedInfo: "المعلومات المستخرجة بالذكاء الاصطناعي",
  identityDetails: "بيانات الهوية",
  dischargeSummary: "ملخص الخروج من المستشفى",
  itemizedBill: "فاتورة المستشفى المفصلة",
  fullAssessment: "نتيجة التقييم الكامل",

  // ---- claim details page ----
  claimDetails: "تفاصيل المطالبة",
  claimsDesk: "مكتب المطالبات",
  processingStatus: "حالة المعالجة",
  aiProcessing: "معالجة الذكاء الاصطناعي",
  aiInProgress: "تقييم المطالبة بالذكاء الاصطناعي قيد التنفيذ",
  extractingDocuments: "جارٍ استخراج مستندات المطالبة والتحقق منها…",
  takingLonger: "عذرًا، تستغرق العملية وقتًا أطول من المتوقع. لا تزال مطالبتك قيد المعالجة.",
  processingCompleted: "اكتملت معالجة الذكاء الاصطناعي. تقييم مطالبتك جاهز.",
  processingFailed: "فشلت معالجة المطالبة. يُرجى التحقق من المستندات المرفوعة أو التواصل مع الدعم.",
  uploadedDocuments: "المستندات المرفوعة",
  documentsCount: "{n} مستندات",
  pagesCount: "{n} صفحات",
  viewPdf: "عرض PDF",
  couldNotLoad: "تعذر تحميل المطالبة: {error}",
  assessmentDecision: "قرار التقييم",
  calculatedTotal: "الإجمالي المحسوب",
  notAvailable: "غير متاح",
  documentVerification: "التحقق من المستندات وتقييم الذكاء الاصطناعي",
};

export const translations: Record<Lang, Record<Key, string>> = { en, ar };