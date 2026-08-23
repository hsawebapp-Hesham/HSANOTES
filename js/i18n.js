/* ============================================================
   HSA Notes — i18n.js
   Bilingual (AR/EN) with instant switching and RTL/LTR mirroring.
   Dictionaries are embedded as JS objects so the app works fully
   offline (JSON files in assets/lang/ mirror the same content for
   server-side editing/usage). Dynamic pages re-render via listeners.
   ============================================================ */
(function () {
  'use strict';

  const AR = {
    app: {
      name: 'HSA Notes',
      version: '1.0.0'
    },
    common: {
      cancel: 'إلغاء',
      save: 'حفظ',
      saveChanges: 'حفظ التغييرات',
      confirm: 'تأكيد',
      delete: 'حذف',
      edit: 'تعديل',
      close: 'إغلاق',
      search: 'بحث',
      searchPlaceholder: 'ابحث...',
      copy: 'نسخ',
      copied: 'تم النسخ',
      show: 'إظهار',
      hide: 'إخفاء',
      loading: 'جارٍ التحميل...',
      saving: 'جارٍ الحفظ...',
      add: 'إضافة',
      open: 'فتح',
      all: 'الكل',
      none: 'بدون',
      yes: 'نعم',
      no: 'لا',
      required: 'هذا الحقل مطلوب',
      password: 'كلمة المرور',
      notes: 'ملاحظات',
      category: 'التصنيف',
      tags: 'الوسوم',
      optional: 'اختياري',
      actions: 'إجراءات',
      back: 'رجوع',
      archive: 'الأرشيف',
      restore: 'استعادة',
      permanentDelete: 'حذف نهائي',
      favorite: 'المفضلة',
      confirmDeleteTitle: 'تأكيد الحذف',
      confirmDeleteBody: 'هل أنت متأكد من الحذف؟ لا يمكن التراجع عن هذه الخطوة.',
      saved: 'تم الحفظ بنجاح',
      deleted: 'تم الحذف',
      archived: 'تم نقل العنصر إلى الأرشيف',
      restored: 'تمت استعادة العنصر',
      emptyList: 'لا توجد عناصر بعد',
      allFolders: 'كل المجلدات',
      copyUsername: 'نسخ اسم المستخدم',
      copyPassword: 'نسخ كلمة المرور'
    },
    auth: {
      setupTitle: 'إنشاء كلمة المرور الرئيسية',
      setupSubtitle: 'أنشئ كلمة مرور رئيسية قوية. تُستخدم هذه الكلمة لتشفير بياناتك محليًا على جهازك، ولا تُخزَّن أو تُرسل لأي جهة.',
      setupPassword: 'كلمة المرور الرئيسية',
      setupConfirm: 'تأكيد كلمة المرور الرئيسية',
      setupPasswordPlaceholder: 'أدخل كلمة مرور قوية',
      setupConfirmPlaceholder: 'أعد إدخال كلمة المرور نفسها',
      setupMismatch: 'كلمتا المرور غير متطابقتين',
      setupWeak: 'كلمة المرور ضعيفة، استخدم كلمة أطول وأكثر تنوعًا',
      setupBtn: 'إنشاء والبدء',
      loginTitle: 'مرحبًا بعودتك',
      loginSubtitle: 'أدخل كلمة المرور الرئيسية للوصول إلى خزنتك الآمنة',
      passwordPlaceholder: 'أدخل كلمة المرور الرئيسية',
      loginBtn: 'تسجيل الدخول',
      loginError: 'كلمة المرور غير صحيحة',
      attemptsRemaining: 'محاولات متبقية: {n}',
      locked: 'تم قفل التطبيق مؤقتًا لعدة محاولات خاطئة',
      lockSeconds: 'حاول مجددًا خلال {n} ثانية',
      showPassword: 'إظهار / إخفاء كلمة المرور',
      unlocking: 'جارٍ فك التشفير...',
      securityBadge: 'مشفّر بالكامل على جهازك (AES-256)',
      cryptoError: 'لا يدعم هذا المتصفح التشفير في هذا السياق. افتح التطبيق مباشرةً من ملف (file://) أو عبر HTTPS.',
      storageError: 'تعذر الوصول إلى مساحة التخزين في هذا المتصفح. جرّب فتح التطبيق في نافذة عادية (غير التصفح الخاص) أو من ملف محلي.',
      setupError: 'حدث خطأ غير متوقع أثناء إنشاء الخزنة. أعد المحاولة.',
      restoreHint: 'هل لديك نسخة احتياطية سابقة على Google Drive؟',
      restoreBtn: 'استعادة بياناتي من Google Drive',
      restoreDesc: 'أدخل كلمة المرور الرئيسية التي استخدمتها سابقًا. سيتصل التطبيق بحساب Google الخاص بك، ويحمّل نسختك المشفّرة من Drive ويستعيدها على هذا الجهاز.',
      restorePassword: 'كلمة المرور الرئيسية السابقة',
      restoreGo: 'الاتصال والاسترجاع',
      restoring: 'جارٍ الاتصال والاسترجاع...',
      restoreDone: 'تم استرجاع بياناتك بنجاح',
      restoreWrongPassword: 'كلمة المرور غير صحيحة أو النسخة مشفّرة بكلمة مرور مختلفة',
      restoreNoBackup: 'لا توجد نسخة احتياطية على Drive لهذا الحساب'
    },
    nav: {
      dashboard: 'لوحة التحكم',
      apiKeys: 'مفاتيح API',
      credentials: 'بيانات الدخول',
      generator: 'مولّد كلمات المرور',
      notes: 'الملاحظات',
      sync: 'المزامنة',
      settings: 'الإعدادات',
      about: 'حول التطبيق',
      logout: 'تسجيل الخروج',
      lock: 'قفل'
    },
    dash: {
      title: 'لوحة التحكم',
      subtitle: 'نظرة سريعة على خزنتك الآمنة',
      statApiKeys: 'مفاتيح API',
      statCredentials: 'بيانات الدخول',
      statNotes: 'الملاحظات',
      statLastSync: 'آخر مزامنة',
      never: 'لم تُزامن بعد',
      quickActions: 'إجراءات سريعة',
      quickAddKey: 'إضافة مفتاح جديد',
      quickGenerate: 'توليد كلمة مرور',
      quickNewNote: 'ملاحظة جديدة',
      securityTitle: 'فحص صحة كلمات المرور',
      securityOk: 'ممتاز! لا توجد كلمات مرور ضعيفة أو مكررة.',
      securityWeak: 'كلمات مرور ضعيفة',
      securityDuplicate: 'كلمات مرور مكررة',
      securityView: 'عرض التفاصيل',
      welcome: 'أهلًا بك'
    },
    api: {
      title: 'مفاتيح API',
      subtitle: 'أدر مفاتيح البرمجة الخاصة بك بأمان',
      add: 'إضافة مفتاح',
      edit: 'تعديل المفتاح',
      grid: 'عرض شبكي',
      list: 'عرض قائمة',
      allCategories: 'كل التصنيفات',
      allEnvs: 'كل البيئات',
      fieldTitle: 'اسم الخدمة',
      fieldTitlePlaceholder: 'مثال: OpenAI',
      fieldKey: 'المفتاح',
      fieldKeyPlaceholder: 'sk-...',
      fieldCategoryPlaceholder: 'الذكاء الاصطناعي، السحابة...',
      fieldEnv: 'البيئة',
      envProduction: 'Production',
      envDevelopment: 'Development',
      envTesting: 'Testing',
      fieldTagsPlaceholder: 'وسم1، وسم2',
      emptyTitle: 'لا توجد مفاتيح API بعد',
      emptyDesc: 'ابدأ بإضافة أول مفتاح API الخاص بك وسيُخزَّن مشفّرًا بالكامل.',
      emptyAction: 'إضافة أول مفتاح',
      archiveEmpty: 'الأرشيف فارغ',
      archiveEmptyDesc: 'العناصر المؤرشفة ستظهر هنا ويمكنك استعادتها في أي وقت.',
      revealKey: 'إظهار المفتاح',
      hiddenValue: '••••••••••••',
      confirmDeleteBody: 'سيتم حذف هذا المفتاح نهائيًا. هل أنت متأكد؟',
      saveDuplicate: 'مفتاح بهذا الاسم موجود مسبقًا'
    },
    cred: {
      title: 'بيانات الدخول',
      subtitle: 'احفظ بيانات تسجيل دخول مواقعك بأمان',
      add: 'إضافة بيانات دخول',
      edit: 'تعديل بيانات الدخول',
      fieldSite: 'اسم الموقع',
      fieldSitePlaceholder: 'مثال: GitHub',
      fieldUrl: 'رابط الموقع',
      fieldUrlPlaceholder: 'https://github.com',
      fieldUsername: 'اسم المستخدم / البريد',
      fieldUsernamePlaceholder: 'user@example.com',
      fieldPassword: 'كلمة المرور',
      fieldIcon: 'أيقونة الموقع',
      faviconAuto: 'جلب تلقائي',
      faviconUpload: 'رفع أيقونة',
      openSite: 'فتح الموقع',
      emptyTitle: 'لا توجد بيانات دخول محفوظة',
      emptyDesc: 'احفظ بيانات دخول مواقعك وسيتم تشفيرها قبل تخزينها.',
      emptyAction: 'إضافة أول بيانات دخول',
      archiveEmpty: 'أرشيف بيانات الدخول فارغ',
      archiveEmptyDesc: 'العناصر المؤرشفة ستظهر هنا ويمكنك استعادتها.',
      strengthTitle: 'قوة كلمة المرور',
      confirmDeleteBody: 'سيتم حذف بيانات الدخول نهائيًا. هل أنت متأكد؟',
      duplicateDetected: 'نفس اسم المستخدم محفوظ لهذا الموقع'
    },
    gen: {
      title: 'مولّد كلمات المرور',
      subtitle: 'أنشئ كلمات مرور قوية وعشوائية بشكل فوري',
      length: 'الطول',
      options: 'خيارات الأحرف',
      uppercase: 'أحرف كبيرة (A-Z)',
      lowercase: 'أحرف صغيرة (a-z)',
      numbers: 'أرقام (0-9)',
      symbols: 'رموز خاصة (!@#$%...)',
      ambiguous: 'استبعاد الأحرف المتشابهة (l, 1, I, O, 0)',
      customExclude: 'استبعاد أحرف مخصصة',
      customExcludePlaceholder: 'أحرف تريد استبعادها...',
      passphraseMode: 'وضع عبارة سهلة التذكر (Passphrase)',
      passphraseWords: 'عدد الكلمات',
      passphraseSep: 'الفاصل بين الكلمات',
      passphraseCapitalize: 'حرف أول كبير',
      passphraseNumber: 'إضافة رقم',
      generate: 'توليد',
      copy: 'نسخ كلمة المرور',
      useInNew: 'استخدام في بيانات دخول جديدة',
      strengthLabel: 'قوة كلمة المرور',
      strengthWeak: 'ضعيفة',
      strengthModerate: 'متوسطة',
      strengthStrong: 'قوية',
      strengthVeryStrong: 'قوية جدًا',
      history: 'آخر ما تم توليده في هذه الجلسة',
      historyEmpty: 'لم تُولَّد كلمات مرور بعد',
      emptyCharset: 'اختر نوعًا واحدًا من الأحرف على الأقل'
    },
    notes: {
      title: 'الملاحظات',
      subtitle: 'دوّن أفكارك وملاحظاتك بأمان',
      add: 'ملاحظة جديدة',
      edit: 'تعديل الملاحظة',
      editorBold: 'عريض',
      editorItalic: 'مائل',
      editorUnderline: 'تسطير',
      editorStrike: 'يتوسطه خط',
      editorH1: 'عنوان 1',
      editorH2: 'عنوان 2',
      editorH3: 'عنوان 3',
      editorUL: 'قائمة نقطية',
      editorOL: 'قائمة مرقمة',
      editorQuote: 'اقتباس',
      editorLink: 'إدراج رابط',
      editorClear: 'مسح التنسيق',
      editorTextColor: 'لون النص',
      fieldTitle: 'عنوان الملاحظة',
      fieldTitlePlaceholder: 'عنوان الملاحظة...',
      fieldContentPlaceholder: 'اكتب محتوى ملاحظتك هنا...',
      fieldFolder: 'المجلد',
      fieldFolderPlaceholder: 'عمل، شخصي...',
      fieldTagsPlaceholder: 'وسم1، وسم2',
      fieldColor: 'لون البطاقة',
      pin: 'تثبيت',
      unpin: 'إلغاء التثبيت',
      emptyTitle: 'لا توجد ملاحظات بعد',
      emptyDesc: 'أنشئ أول ملاحظة لك وسيتم تشفير محتواها بالكامل.',
      emptyAction: 'إنشاء أول ملاحظة',
      archiveEmpty: 'أرشيف الملاحظات فارغ',
      archiveEmptyDesc: 'الملاحظات المؤرشفة ستظهر هنا ويمكنك استعادتها.',
      countWords: '{n} كلمة',
      countChars: '{n} حرف',
      linkPrompt: 'أدخل رابط URL',
      confirmDeleteBody: 'سيتم حذف هذه الملاحظة نهائيًا. هل أنت متأكد؟',
      untitled: 'بدون عنوان'
    },
    sync: {
      title: 'المزامنة مع Google Drive',
      subtitle: 'احتفظ بنسخة مشفّرة من بياناتك في السحابة',
      clientIdLabel: 'Google OAuth Client ID',
      clientIdPlaceholder: 'xxxxxxxx.apps.googleusercontent.com',
      clientIdSave: 'حفظ',
      clientIdHelp: 'أنشئ Client ID من Google Cloud Console (نوع Web Application) وسجّل Callback URL في Redirect URIs.',
      notConfigured: 'لم يتم إدخال Client ID بعد',
      notConnected: 'غير متصل بحساب Google',
      oauthFailed: 'تعذّر إكمال تسجيل الدخول إلى Google — حاول مرة أخرى',
      connect: 'ربط بحساب Google',
      connected: 'الحساب متصل',
      syncNow: 'مزامنة الآن',
      syncing: 'جارٍ المزامنة...',
      lastSync: 'آخر مزامنة ناجحة',
      never: 'لم تتم أي مزامنة بعد',
      unlink: 'فصل الربط',
      unlinkConfirm: 'هل تريد فصل الربط مع Google Drive؟ لن تُحذف البيانات المحلية.',
      noteTitle: 'كيف تعمل المزامنة؟',
      note: 'يتم إنشاء ملف JSON واحد مشفّر داخل مجلد خاص بهذا التطبيق على Google Drive بنطاق drive.file فقط — أي أن التطبيق لا يصل إلا إلى ملفاته الخاصة. الملف مشفّر بنفس مفتاح كلمة المرور الرئيسية، ولا تستطيع Google قراءة محتواه.',
      redirectNote: 'ملاحظة: عند فتح التطبيق مباشرة من ملف (file://) حدد Callback URL من الإعدادات المتقدمة لتفعيل الربط بحساب Google.',
      conflictTitle: 'تضارب في البيانات',
      conflictDesc: 'توجد نسخة محلية ونسخة على Drive بتاريخ تعديل مختلف. أي نسخة تريد الاحتفاظ بها؟',
      conflictLocal: 'استخدام النسخة المحلية',
      conflictRemote: 'استخدام نسخة Drive',
      success: 'تمت المزامنة بنجاح',
      noInternet: 'لا يمكن الاتصال بـ Google، تحقق من اتصال الإنترنت',
      insufficientScope: 'Google طلبت موافقة جديدة — تم فتح نافذة الموافقة تلقائياً، اختر حسابك ووافق لتكتمل المزامنة',
      downloadCors: 'المتصفح لا يسمح بتنزيل ملف النسخة من Google Drive بسبب قيود الأمان. استخدم تطبيق سطح المكتب (النسخة المثبتة) — أو أضف رابط مُرحّل Drive من الإعدادات المتقدمة لتفعيله في المتصفح',
      downloadError: 'تعذّر تنزيل ملف النسخة من Drive — تأكد من رابط المُرحّل في الإعدادات المتقدمة وأنه يعمل',
      invalidFile: 'ملف النسخة الاحتياطية غير صالح أو مشفّر بمفتاح مختلف',
      uploadEmpty: 'أنشأ Drive الملف لكنه لم يخزّن المحتوى (حجمه صفر) — احذف الملف hsa-notes-backup.json من Drive ثم أعد المزامنة',
      driveFileName: 'hsa-notes-backup.json',
      driveFolderName: 'HSA Notes',
      advanced: 'إعدادات متقدمة',
      callbackUrlLabel: 'Callback URL',
      callbackUrlPlaceholder: 'https://example.com/hsa-callback.html',
      callbackUrlHelp: 'ارفع ملف hsa-callback.html على أي موقع https (مثل GitHub Pages) وسجّل عنوانه في Redirect URIs لتطبيق Google الخاص بك. يُستخدم عند فتح التطبيق مباشرة من ملف (file://).',
      clientSecretLabel: 'Client Secret',
      clientSecretPlaceholder: 'GOCSPX-...',
      clientSecretHelp: 'Google يطلبه لعميل Web Application حتى مع PKCE. انسخه من صفحة العميل في Google Cloud Console وألصقه هنا — يُخزَّن محليًا على جهازك فقط ولا يُضمَّن في التطبيق.',
      clientSecretMissing: 'تعذّر الاتصال — إعدادات عميل Google غير مكتملة',
      relayUrlLabel: 'رابط مُرحّل تنزيل Drive',
      relayUrlPlaceholder: 'https://your-worker.workers.dev',
      relayUrlHelp: 'لنسخة المتصفح فقط. الرابط الافتراضي مُضمّن ويعمل تلقائياً — عدّله هنا فقط إن نشرت مُرحّلاً خاصاً بك، أو اكتب "off" لتعطيله.',
      relayNote: 'ملاحظة: نسخة المتصفح لا تستطيع تنزيل النسخة الاحتياطية من Drive إلا بعد إضافة رابط مُرحّل Drive من الإعدادات المتقدمة (الملف المرفق cloudflare-worker.js أو _worker.js) — أو استخدم تطبيق سطح المكتب.',
      noClientId: 'تعذّر الاتصال — إعدادات عميل Google غير مكتملة',
      noCallbackUrl: 'تعذّر الاتصال — إعدادات عميل Google غير مكتملة',
      restore: 'استرجاع من Drive',
      restoreConfirm: 'سيتم استبدال البيانات المحلية بنسخة Drive الحالية. متابعة؟',
      restoreNoBackup: 'لا توجد نسخة احتياطية على Drive لهذا الحساب',
      uploaded: 'تم رفع نسخة مشفّرة إلى Drive',
      restored: 'تم استرجاع البيانات من Drive'
    },
    settings: {
      title: 'الإعدادات',
      languageTitle: 'اللغة',
      languageDesc: 'اختر لغة الواجهة — يتغير الاتجاه تلقائيًا (RTL/LTR)',
      themeTitle: 'المظهر',
      themeDesc: 'الوضع الفاتح أو الداكن',
      themeLight: 'فاتح',
      themeDark: 'داكن',
      autoLockTitle: 'القفل التلقائي',
      autoLockDesc: 'قفل التطبيق تلقائيًا بعد فترة من عدم النشاط',
      autoLockOff: 'بدون قفل تلقائي',
      minutes: 'دقيقة',
      securityTitle: 'الأمان',
      changePassword: 'تغيير كلمة المرور الرئيسية',
      currentPassword: 'كلمة المرور الحالية',
      newPassword: 'كلمة المرور الجديدة',
      confirmNewPassword: 'تأكيد كلمة المرور الجديدة',
      passwordChanged: 'تم تغيير كلمة المرور وإعادة تشفير جميع البيانات',
      wrongCurrentPassword: 'كلمة المرور الحالية غير صحيحة',
      backupTitle: 'النسخ الاحتياطي',
      backupDesc: 'صدّر نسخة مشفّرة من جميع بياناتك أو استورد نسخة سابقة',
      export: 'تصدير نسخة احتياطية',
      import: 'استيراد نسخة احتياطية',
      exported: 'تم تصدير النسخة الاحتياطية',
      imported: 'تم استيراد النسخة الاحتياطية بنجاح',
      importFailed: 'فشل الاستيراد: الملف غير صالح أو كلمة المرور غير صحيحة',
      dangerTitle: 'منطقة الخطر',
      deleteAll: 'حذف كل البيانات',
      deleteAllDesc: 'حذف كامل وغير قابل للتراجع لجميع البيانات المحلية',
      deleteConfirm: 'اكتب DELETE في الحقل أدناه للتأكيد',
      deleteConfirmPlaceholder: 'DELETE',
      deleteError: 'يرجى كتابة DELETE بالضبط لتأكيد الحذف',
      deleteDone: 'تم حذف جميع البيانات',
      securityNote: 'ملاحظة أمنية: جميع بياناتك الحساسة تُشفَّر من جهة العميل (Client-side) قبل تخزينها محليًا. هذه الحماية قوية للاستخدام الشخصي، لكنها ليست بديلاً عن نظام إدارة كلمات مرور مؤسسي معتمد عند التعامل مع بيانات شديدة الحساسية.'
    },
    about: {
      title: 'حول التطبيق',
      tagline: 'خزنة رقمية شخصية آمنة لمفاتيح API، بيانات الدخول، كلمات المرور والملاحظات',
      developer: 'المطوّر',
      developerName: 'Eng. Hesham Soliman Aid',
      phone: '01008361225',
      email: 'hsasinai@gmail.com',
      call: 'اتصال',
      mail: 'بريد إلكتروني',
      featuresTitle: 'المزايا',
      features: 'تشفير كامل (AES-256) • تشغيل بدون إنترنت • ثنائي اللغة (عربي/إنجليزي) • جاهز للتحويل لتطبيقات سطح المكتب والموبايل',
      copyright: '© 2026 HSA Notes — جميع الحقوق محفوظة'
    },
    toast: {
      copied: 'تم النسخ إلى الحافظة',
      saved: 'تم الحفظ بنجاح',
      deleted: 'تم الحذف',
      locked: 'تم قفل التطبيق',
      loggedOut: 'تم تسجيل الخروج'
    }
};

  const EN = {
  app: {
    name: 'HSA Notes',
    version: '1.0.0'
  },
  common: {
    cancel: 'Cancel',
    save: 'Save',
    saveChanges: 'Save changes',
    confirm: 'Confirm',
    delete: 'Delete',
    edit: 'Edit',
    close: 'Close',
    search: 'Search',
    searchPlaceholder: 'Search...',
    copy: 'Copy',
    copied: 'Copied',
    show: 'Show',
    hide: 'Hide',
    loading: 'Loading...',
    saving: 'Saving...',
    add: 'Add',
    open: 'Open',
    all: 'All',
    none: 'None',
    yes: 'Yes',
    no: 'No',
    required: 'This field is required',
    password: 'Password',
    notes: 'Notes',
    category: 'Category',
    tags: 'Tags',
    optional: 'Optional',
    actions: 'Actions',
    back: 'Back',
    archive: 'Archive',
    restore: 'Restore',
    permanentDelete: 'Delete permanently',
    favorite: 'Favorites',
    confirmDeleteTitle: 'Confirm deletion',
    confirmDeleteBody: 'Are you sure you want to delete this? This action cannot be undone.',
    saved: 'Saved successfully',
    deleted: 'Deleted',
    archived: 'Moved to archive',
    restored: 'Item restored',
    emptyList: 'No items yet',
    allFolders: 'All folders',
    copyUsername: 'Copy username',
    copyPassword: 'Copy password'
  },
  auth: {
    setupTitle: 'Create a Master Password',
    setupSubtitle: 'Create a strong master password. It is used to encrypt your data locally on this device, and is never stored or sent anywhere.',
    setupPassword: 'Master password',
    setupConfirm: 'Confirm master password',
    setupPasswordPlaceholder: 'Enter a strong password',
    setupConfirmPlaceholder: 'Re-enter the same password',
    setupMismatch: 'Passwords do not match',
    setupWeak: 'Password is too weak, use something longer and more varied',
    setupBtn: 'Create & start',
    loginTitle: 'Welcome back',
    loginSubtitle: 'Enter your master password to open your secure vault',
    passwordPlaceholder: 'Enter your master password',
    loginBtn: 'Unlock',
    loginError: 'Incorrect master password',
    attemptsRemaining: 'Attempts remaining: {n}',
    locked: 'Locked temporarily after too many failed attempts',
    lockSeconds: 'Try again in {n} seconds',
    showPassword: 'Show / hide password',
    unlocking: 'Decrypting...',
    securityBadge: 'Fully encrypted on your device (AES-256)',
    cryptoError: 'This browser does not support cryptography in this context. Open the app directly from the file (file://) or over HTTPS.',
    storageError: 'Storage is not available in this browser. Try opening the app in a normal (non-private) window or from a local file.',
    setupError: 'An unexpected error occurred while creating your vault. Please try again.',
    restoreHint: 'Do you already have a backup on Google Drive?',
    restoreBtn: 'Restore my data from Google Drive',
    restoreDesc: 'Enter the master password you used before. The app will connect to your Google account, download your encrypted backup from Drive and restore it on this device.',
    restorePassword: 'Previous master password',
    restoreGo: 'Connect & restore',
    restoring: 'Connecting & restoring...',
    restoreDone: 'Your data was restored successfully',
    restoreWrongPassword: 'Wrong password, or the backup is encrypted with a different password',
    restoreNoBackup: 'No backup found on Drive for this account'
  },
  nav: {
    dashboard: 'Dashboard',
    apiKeys: 'API Keys',
    credentials: 'Credentials',
    generator: 'Password Generator',
    notes: 'Notes',
    sync: 'Sync',
    settings: 'Settings',
    about: 'About',
    logout: 'Sign out',
    lock: 'Lock'
  },
  dash: {
    title: 'Dashboard',
    subtitle: 'A quick overview of your secure vault',
    statApiKeys: 'API Keys',
    statCredentials: 'Credentials',
    statNotes: 'Notes',
    statLastSync: 'Last sync',
    never: 'Never synced',
    quickActions: 'Quick actions',
    quickAddKey: 'Add new key',
    quickGenerate: 'Generate password',
    quickNewNote: 'New note',
    securityTitle: 'Password health',
    securityOk: 'Great! No weak or duplicate passwords found.',
    securityWeak: 'Weak passwords',
    securityDuplicate: 'Duplicate passwords',
    securityView: 'View details',
    welcome: 'Welcome'
  },
  api: {
    title: 'API Keys',
    subtitle: 'Manage your API keys securely',
    add: 'Add key',
    edit: 'Edit key',
    grid: 'Grid view',
    list: 'List view',
    allCategories: 'All categories',
    allEnvs: 'All environments',
    fieldTitle: 'Service name',
    fieldTitlePlaceholder: 'e.g. OpenAI',
    fieldKey: 'Key',
    fieldKeyPlaceholder: 'sk-...',
    fieldCategoryPlaceholder: 'AI, Cloud...',
    fieldEnv: 'Environment',
    envProduction: 'Production',
    envDevelopment: 'Development',
    envTesting: 'Testing',
    fieldTagsPlaceholder: 'tag1, tag2',
    emptyTitle: 'No API keys yet',
    emptyDesc: 'Add your first API key — it will be fully encrypted before storage.',
    emptyAction: 'Add first key',
    archiveEmpty: 'Archive is empty',
    archiveEmptyDesc: 'Archived items will appear here and can be restored at any time.',
    revealKey: 'Reveal key',
    hiddenValue: '••••••••••••',
    confirmDeleteBody: 'This key will be permanently deleted. Are you sure?',
    saveDuplicate: 'A key with this name already exists'
  },
  cred: {
    title: 'Credentials',
    subtitle: 'Store your website login details safely',
    add: 'Add credential',
    edit: 'Edit credential',
    fieldSite: 'Site name',
    fieldSitePlaceholder: 'e.g. GitHub',
    fieldUrl: 'Site URL',
    fieldUrlPlaceholder: 'https://github.com',
    fieldUsername: 'Username / email',
    fieldUsernamePlaceholder: 'user@example.com',
    fieldPassword: 'Password',
    fieldIcon: 'Site icon',
    faviconAuto: 'Fetch automatically',
    faviconUpload: 'Upload icon',
    openSite: 'Open site',
    emptyTitle: 'No saved credentials',
    emptyDesc: 'Save your login details — they will be encrypted before storage.',
    emptyAction: 'Add first credential',
    archiveEmpty: 'Credentials archive is empty',
    archiveEmptyDesc: 'Archived items will appear here and can be restored.',
    strengthTitle: 'Password strength',
    confirmDeleteBody: 'This credential will be permanently deleted. Are you sure?',
    duplicateDetected: 'The same username already exists for this site'
  },
  gen: {
    title: 'Password Generator',
    subtitle: 'Create strong, random passwords instantly',
    length: 'Length',
    options: 'Character options',
    uppercase: 'Uppercase (A-Z)',
    lowercase: 'Lowercase (a-z)',
    numbers: 'Numbers (0-9)',
    symbols: 'Symbols (!@#$%...)',
    ambiguous: 'Exclude ambiguous chars (l, 1, I, O, 0)',
    customExclude: 'Exclude custom characters',
    customExcludePlaceholder: 'Characters to exclude...',
    passphraseMode: 'Passphrase mode (memorable phrase)',
    passphraseWords: 'Number of words',
    passphraseSep: 'Word separator',
    passphraseCapitalize: 'Capitalize first letter',
    passphraseNumber: 'Append a number',
    generate: 'Generate',
    copy: 'Copy password',
    useInNew: 'Use in new credential',
    strengthLabel: 'Password strength',
    strengthWeak: 'Weak',
    strengthModerate: 'Moderate',
    strengthStrong: 'Strong',
    strengthVeryStrong: 'Very strong',
    history: 'Generated this session',
    historyEmpty: 'No passwords generated yet',
    emptyCharset: 'Select at least one character type'
  },
  notes: {
    title: 'Notes',
    subtitle: 'Write down your thoughts and notes securely',
    add: 'New note',
    edit: 'Edit note',
    editorBold: 'Bold',
    editorItalic: 'Italic',
    editorUnderline: 'Underline',
    editorStrike: 'Strikethrough',
    editorH1: 'Heading 1',
    editorH2: 'Heading 2',
    editorH3: 'Heading 3',
    editorUL: 'Bullet list',
    editorOL: 'Numbered list',
    editorQuote: 'Quote',
    editorLink: 'Insert link',
    editorClear: 'Clear formatting',
    editorTextColor: 'Text color',
    fieldTitle: 'Note title',
    fieldTitlePlaceholder: 'Note title...',
    fieldContentPlaceholder: 'Write your note content here...',
    fieldFolder: 'Folder',
    fieldFolderPlaceholder: 'Work, Personal...',
    fieldTagsPlaceholder: 'tag1, tag2',
    fieldColor: 'Card color',
    pin: 'Pin',
    unpin: 'Unpin',
    emptyTitle: 'No notes yet',
    emptyDesc: 'Create your first note — its content will be fully encrypted.',
    emptyAction: 'Create first note',
    archiveEmpty: 'Notes archive is empty',
    archiveEmptyDesc: 'Archived notes will appear here and can be restored.',
    countWords: '{n} words',
    countChars: '{n} chars',
    linkPrompt: 'Enter a URL',
    confirmDeleteBody: 'This note will be permanently deleted. Are you sure?',
    untitled: 'Untitled'
  },
  sync: {
    title: 'Google Drive Sync',
    subtitle: 'Keep an encrypted copy of your data in the cloud',
    clientIdLabel: 'Google OAuth Client ID',
    clientIdPlaceholder: 'xxxxxxxx.apps.googleusercontent.com',
    clientIdSave: 'Save',
    clientIdHelp: 'Create a Client ID from Google Cloud Console (Web Application type) and register the Callback URL in its Redirect URIs.',
    notConfigured: 'Client ID not set yet',
    notConnected: 'Not connected to a Google account',
    oauthFailed: 'Could not complete Google sign-in — please try again',
    connect: 'Connect Google account',
    connected: 'Account connected',
    syncNow: 'Sync now',
    syncing: 'Syncing...',
    lastSync: 'Last successful sync',
    never: 'Never synced',
    unlink: 'Disconnect',
    unlinkConfirm: 'Disconnect from Google Drive? Local data will not be deleted.',
    noteTitle: 'How sync works',
    note: 'A single encrypted JSON file is created inside a dedicated app folder on Google Drive using the drive.file scope — the app can only access its own files. The file is encrypted with your master password key, and Google cannot read its content.',
    redirectNote: 'Note: when opening the app directly from file://, set the Callback URL in advanced settings to enable linking your Google account.',
    conflictTitle: 'Data conflict',
    conflictDesc: 'A local copy and a Drive copy exist with different modification times. Which one do you want to keep?',
    conflictLocal: 'Keep local copy',
    conflictRemote: 'Keep Drive copy',
    success: 'Sync completed successfully',
    noInternet: 'Cannot reach Google, check your internet connection',
    insufficientScope: 'Google asked for new consent — the consent window opened automatically. Pick your account and approve to finish the sync',
    downloadCors: 'The browser blocks downloading the backup file from Google Drive due to browser security. Use the desktop (installed) app — or add the Drive relay URL in advanced settings to enable it in the browser',
    downloadError: 'Could not download the backup file from Drive — check the relay URL in advanced settings and that it is working',
    invalidFile: 'Backup file is invalid or encrypted with a different key',
    uploadEmpty: 'Drive created the file but stored no content (0 bytes) — delete hsa-notes-backup.json from Drive and sync again',
    driveFileName: 'hsa-notes-backup.json',
    driveFolderName: 'HSA Notes',
    advanced: 'Advanced settings',
    callbackUrlLabel: 'Callback URL',
    callbackUrlPlaceholder: 'https://example.com/hsa-callback.html',
    callbackUrlHelp: 'Host the included hsa-callback.html file on any https site (e.g. GitHub Pages) and register its address as a Redirect URI in your Google OAuth client. Used when the app is opened directly from file://.',
    clientSecretLabel: 'Client Secret',
    clientSecretPlaceholder: 'GOCSPX-...',
    clientSecretHelp: 'Google requires this for Web Application clients even with PKCE. Copy it from your client page in Google Cloud Console and paste it here — it is stored locally on your device only and is never shipped with the app.',
    clientSecretMissing: 'Cannot connect — Google client settings are incomplete',
    relayUrlLabel: 'Drive download relay URL',
    relayUrlPlaceholder: 'https://your-worker.workers.dev',
    relayUrlHelp: 'Browser version only. A default relay is baked in and works out of the box — only change it here if you deploy your own worker, or type "off" to disable the relay.',
    relayNote: 'Note: the browser version cannot download the Drive backup until you add a Drive relay URL in advanced settings (the bundled cloudflare-worker.js or _worker.js) — or use the desktop app.',
    noClientId: 'Cannot connect — Google client settings are incomplete',
    noCallbackUrl: 'Cannot connect — Google client settings are incomplete',
    restore: 'Restore from Drive',
    restoreConfirm: 'Local data will be replaced by the current Drive copy. Continue?',
    restoreNoBackup: 'No backup found on Drive for this account',
    uploaded: 'Encrypted backup uploaded to Drive',
    restored: 'Data restored from Drive'
  },
  settings: {
    title: 'Settings',
    languageTitle: 'Language',
    languageDesc: 'Choose the interface language — direction switches automatically (RTL/LTR)',
    themeTitle: 'Appearance',
    themeDesc: 'Light or dark theme',
    themeLight: 'Light',
    themeDark: 'Dark',
    autoLockTitle: 'Auto-lock',
    autoLockDesc: 'Automatically lock the app after a period of inactivity',
    autoLockOff: 'No auto-lock',
    minutes: 'minutes',
    securityTitle: 'Security',
    changePassword: 'Change master password',
    currentPassword: 'Current password',
    newPassword: 'New password',
    confirmNewPassword: 'Confirm new password',
    passwordChanged: 'Password changed and all data re-encrypted',
    wrongCurrentPassword: 'Current password is incorrect',
    backupTitle: 'Backup',
    backupDesc: 'Export an encrypted copy of all your data or restore a previous one',
    export: 'Export backup',
    import: 'Import backup',
    exported: 'Backup exported',
    imported: 'Backup imported successfully',
    importFailed: 'Import failed: file is invalid or password is incorrect',
    dangerTitle: 'Danger zone',
    deleteAll: 'Delete all data',
    deleteAllDesc: 'Completely and irreversibly delete all local data',
    deleteConfirm: 'Type DELETE below to confirm',
    deleteConfirmPlaceholder: 'DELETE',
    deleteError: 'Please type DELETE exactly to confirm',
    deleteDone: 'All data has been deleted',
    securityNote: 'Security note: all your sensitive data is encrypted client-side before being stored locally. This protection is strong for personal use, but it is not a substitute for a certified enterprise password manager when handling highly sensitive data.'
  },
  about: {
    title: 'About',
    tagline: 'A personal secure digital vault for API keys, credentials, passwords and notes',
    developer: 'Developer',
    developerName: 'Eng. Hesham Soliman Aid',
    phone: '01008361225',
    email: 'hsasinai@gmail.com',
    call: 'Call',
    mail: 'Email',
    featuresTitle: 'Features',
    features: 'Full encryption (AES-256) • Works offline • Bilingual (AR/EN) • Ready for desktop & mobile conversion',
    copyright: '© 2026 HSA Notes — All Rights Reserved'
  },
  toast: {
    copied: 'Copied to clipboard',
    saved: 'Saved successfully',
    deleted: 'Deleted',
    locked: 'App locked',
    loggedOut: 'Signed out'
  }
};

  const DICTS = { ar: AR, en: EN };

  let current = 'ar';
  const listeners = [];

  function getValue(obj, path) {
    return path.split('.').reduce(function (acc, key) {
      return acc && typeof acc === 'object' ? acc[key] : undefined;
    }, obj);
  }

  const I18n = {};

  I18n.init = function (lang) {
    current = lang === 'en' ? 'en' : 'ar';
    document.documentElement.setAttribute('dir', current === 'ar' ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('lang', current);
    document.title = (current === 'ar' ? 'خزنة HSA Notes الآمنة' : 'HSA Notes — Secure Vault');
    const langLabel = document.getElementById('lang-label');
    if (langLabel) langLabel.textContent = current === 'ar' ? 'English' : 'العربية';
    const authLangLabel = document.getElementById('auth-lang-label');
    if (authLangLabel) authLangLabel.textContent = current === 'ar' ? 'English' : 'العربية';
    I18n.applyStatic();
  };

  I18n.current = function () { return current; };

  I18n.t = function (key, vars) {
    const val = getValue(DICTS[current], key);
    if (val === undefined) return key;
    if (vars) {
      return String(val).replace(/\{(\w+)\}/g, function (m, name) {
        return vars[name] !== undefined ? vars[name] : m;
      });
    }
    return val;
  };

  I18n.tLang = function (key, lang) {
    const val = getValue(DICTS[lang], key);
    return val === undefined ? key : val;
  };

  I18n.setLang = async function (lang) {
    current = lang === 'en' ? 'en' : 'ar';
    document.documentElement.setAttribute('dir', current === 'ar' ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('lang', current);
    document.title = (current === 'ar' ? 'خزنة HSA Notes الآمنة' : 'HSA Notes — Secure Vault');
    const langLabel = document.getElementById('lang-label');
    if (langLabel) langLabel.textContent = current === 'ar' ? 'English' : 'العربية';
    const authLangLabel = document.getElementById('auth-lang-label');
    if (authLangLabel) authLangLabel.textContent = current === 'ar' ? 'English' : 'العربية';
    /* Update the UI synchronously together with the dir flip so there is no
       window where the layout direction is new but the text is still in the
       old language (visible as a flicker/glitch when switching). */
    I18n.applyStatic();
    I18n.emit();
    try {
      const s = await HSA.Storage.getSettings();
      if (s.language !== current) {
        await HSA.Storage.saveSettings({ language: current });
      }
    } catch (e) { /* offline */ }
    try { localStorage.setItem('hsa_lang', current); } catch (e) { /* ignore */ }
  };

  /* Update all [data-i18n] / [data-i18n-ph] static nodes */
  I18n.applyStatic = function () {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const txt = I18n.t(el.getAttribute('data-i18n'));
      if (txt !== undefined) el.textContent = txt;
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      const txt = I18n.t(el.getAttribute('data-i18n-ph'));
      if (txt !== undefined) el.setAttribute('placeholder', txt);
    });
    document.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      const txt = I18n.t(el.getAttribute('data-i18n-title'));
      if (txt !== undefined) el.setAttribute('title', txt);
    });
  };

  I18n.onChange = function (cb) { listeners.push(cb); };
  I18n.emit = function () { listeners.forEach(function (cb) { try { cb(); } catch (e) { console.error(e); } }); };

  window.HSA = window.HSA || {};
  window.HSA.I18n = I18n;
})();
