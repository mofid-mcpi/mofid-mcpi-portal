/* ==========================================================================
   SEED DATA FOR MOFID MCPI OKR & PRODUCT PORTAL
   Includes actual Objectives & Key Results imported from OKR-MCPI.xlsx
   plus initial team users, sprints, backlogs, documents, and standups.
   ========================================================================== */

window.MCPI_SEED = {
  config: {
    siteTitle: 'سامانه مدیریت OKR و محصول MCPI',
    siteSubtitle: 'بک‌آفیس کارگزاری مفید · پایش اهداف و اسپرینت‌ها',
    headerBadge: 'MCPI Backoffice',
    footerText: 'سامانه مدیریت OKR، اسپرینت و مستندات تیم بک‌آفیس MCPI — کارگزاری مفید',
    footerCopy: 'مالک محصول: M.Haeri · پشتیبانی: m.haeri@emofid.com',
    theme: 'light',
    font: 'dana',
    accentColor: '#087f80',
    fontSize: 14,
    radius: 16,
    density: 'comfortable',
    glassEffect: true,
    showLogo: true,
    stickyHeader: true,
    showCharts: true,
    showFooter: true,
    headerBg: '',
    // Google Sheet settings
    sheetId: '18lJq3J92_fOx9oVhNaOUSzlxxblbXeOB9hUVKobXJX8',
    defaultGid: '1584316438',
    sheetTabs: ['Q4 - 05', 'Q3 - 05', 'Q2 - 05', 'Q1 - 05', 'DIMA Q4'],
    // B=Grand Objective, D=Title, E=Description, F=Baseline, G=Target, H=Owner, I=InProgress, J=Done, K=NotDone, M=Note
    columnMap: 'B,D,E,F,G,H,I,J,K,M',
    appsScriptUrl: '',
    recoveryAdminEmail: 'haerymehdi@gmail.com',
    productOwnerEmail: 'm.haeri@emofid.com'
  },

  users: [
    {
      username: 'M.Haeri',
      displayName: 'مهدی حائری (مالک محصول)',
      ownerName: 'حائری',
      email: 'm.haeri@emofid.com',
      role: 'admin',
      password: 'Mofid1234',
      mustChangePassword: false,
      initials: 'MH'
    },
    {
      username: 'A.SadatMansouri',
      displayName: 'سادات منصوری',
      ownerName: 'سادات منصوری',
      email: 'A.SadatMansouri@emofid.com',
      role: 'member',
      password: 'Mofid1234',
      mustChangePassword: true,
      initials: 'SM'
    },
    {
      username: 'M.Balakhanian',
      displayName: 'بالاخانیان',
      ownerName: 'بالاخانیان',
      email: 'M.Balakhanian@emofid.com',
      role: 'member',
      password: 'Mofid1234',
      mustChangePassword: true,
      initials: 'MB'
    },
    {
      username: 'H.Abdollahinezhad',
      displayName: 'عبدالهی نژاد',
      ownerName: 'عبدالهی نژاد',
      email: 'H.Abdollahinezhad@emofid.com',
      role: 'member',
      password: 'Mofid1234',
      mustChangePassword: true,
      initials: 'HA'
    }
  ],

  years: ['1405', '1404'],
  quarters: [
    { id: 'Q4 - 05', year: '1405', quarter: 'Q4', label: 'فصل ۴ سال ۱۴۰۵ (Q4 - 05)' },
    { id: 'Q3 - 05', year: '1405', quarter: 'Q3', label: 'فصل ۳ سال ۱۴۰۵ (Q3 - 05)' },
    { id: 'Q2 - 05', year: '1405', quarter: 'Q2', label: 'فصل ۲ سال ۱۴۰۵ (Q2 - 05)' },
    { id: 'Q1 - 05', year: '1405', quarter: 'Q1', label: 'فصل ۱ سال ۱۴۰۵ (Q1 - 05)' }
  ],

  okrs: [
    {
      id: 'okr-kr-1-1',
      sheetTab: 'Q4 - 05',
      year: '1405',
      quarter: 'Q4',
      grandObjective: 'workflow',
      objectiveTitle: 'OBJ-1 / KR 1.1 — رفع مسدودی سهم بدون ورود دستی',
      description: 'رفع مسدودی سهم بدون ورود دستی\nIncrease the percentage of eligible share-unfreeze requests completed correctly without manual entry by an operator.',
      baseline: '0% under the current manual workflow. One operator records each request.',
      target: '100%',
      owner: 'سادات منصوری',
      visibleToAll: false,
      responsible: 'تیم MCPI',
      consultant: '',
      informed: '',
      status: 'in_progress',
      progress: 65,
      priority: 'critical',
      note: 'سرویس اعتبارسنجی اولیه آماده شده و در محیط Stage در حال تست است.',
      comments: [
        {
          id: 'c-1',
          author: 'سادات منصوری',
          authorUser: 'A.SadatMansouri',
          text: 'وب‌سرویس بررسی وضعیت مسدودی متصل شد و ۶۵٪ سناریوها بدون خطا پاس شد.',
          createdAt: '1405/09/14 - 11:20'
        }
      ],
      feedbacks: [
        {
          id: 'fb-1',
          author: 'M.Haeri',
          text: 'روند پیشرفت عالیه، لطفاً لاگ خطاهای استثنائی اپراتورها هم تا پایان اسپرینت پوشش داده بشه.',
          createdAt: '1405/09/15 - 10:05',
          replies: [
            {
              author: 'سادات منصوری',
              text: 'چشم، سناریوهای خطای تکراری به تست خودکار اضافه شد.',
              createdAt: '1405/09/15 - 14:30'
            }
          ]
        }
      ]
    },
    {
      id: 'okr-kr-1-2',
      sheetTab: 'Q4 - 05',
      year: '1405',
      quarter: 'Q4',
      grandObjective: 'workflow',
      objectiveTitle: 'OBJ-1 / KR 1.2 — ثبت‌نام بدون ورود دستی',
      description: 'ثبت‌نام بدون ورود دستی\nIncrease the percentage of eligible registration requests completed correctly without manual entry by an operator.',
      baseline: '0% under the current manual workflow. One operator records each request.',
      target: '100%',
      owner: 'سادات منصوری',
      visibleToAll: false,
      responsible: 'تیم MCPI',
      consultant: '',
      informed: '',
      status: 'done',
      progress: 100,
      priority: 'high',
      note: 'اتوماسیون ثبت‌نام مشتریان حقیقی با موفقیت روی پروداکشن مستقر شد.',
      comments: [],
      feedbacks: []
    },
    {
      id: 'okr-kr-1-3',
      sheetTab: 'Q4 - 05',
      year: '1405',
      quarter: 'Q4',
      grandObjective: 'workflow',
      objectiveTitle: 'OBJ-1 / KR 1.3 — تغییر کارگزار ناظر بدون دخالت اپراتور',
      description: 'تغییر کارگزار ناظر بدون دخالت اپراتور\nIncrease the percentage of eligible requests to change a customer’s supervising broker that are completed correctly without operator intervention.',
      baseline: 'Measure the current rate in weeks 1–2.',
      target: '100% (proposed)',
      owner: 'سادات منصوری',
      visibleToAll: false,
      responsible: 'تیم MCPI',
      consultant: '',
      informed: '',
      status: 'in_progress',
      progress: 45,
      priority: 'high',
      note: 'اندازه‌گیری خط مبنا انجام شد؛ در انتظار تایید قوانین صف استعلام.',
      comments: [],
      feedbacks: []
    },
    {
      id: 'okr-kr-1-4',
      sheetTab: 'Q4 - 05',
      year: '1405',
      quarter: 'Q4',
      grandObjective: 'workflow',
      objectiveTitle: 'OBJ-1 / KR 1.4 — آماده‌سازی روزانه فایل فریز سهام مشتری',
      description: 'آماده‌سازی روزانه فایل فریز سهام مشتری بدون دخالت اپراتور\nIncrease the percentage of daily customer share-freeze files generated and prepared correctly without manual preparation by an operator.',
      baseline: '0% under the current manual workflow. One operator prepares the file daily.',
      target: '100%',
      owner: 'سادات منصوری',
      visibleToAll: false,
      responsible: 'تیم MCPI',
      consultant: 'تیم سرویس پیشرفته',
      informed: 'تیم حساب مشتریان',
      status: 'in_progress',
      progress: 80,
      priority: 'medium',
      note: 'هماهنگی فرمت خروجی با تیم سرویس پیشرفته انجام شد.',
      comments: [],
      feedbacks: []
    },
    {
      id: 'okr-kr-2-1',
      sheetTab: 'Q4 - 05',
      year: '1405',
      quarter: 'Q4',
      grandObjective: 'performance',
      objectiveTitle: 'OBJ-2 / KR 2.1 — کاهش قطعی محسوس در هر انتشار سرویس‌ها',
      description: 'کاهش قطعی محسوس برای مشتری در هر انتشار\nReduce customer-visible downtime caused by production deployments, measured in minutes per deployment for each service.',
      baseline: 'Approximately two deployments per week. Downtime duration is unmeasured.',
      target: '0 minutes for every deployment in the final month (proposed)',
      owner: 'بالاخانیان',
      visibleToAll: false,
      responsible: 'تیم MCPI',
      consultant: '',
      informed: '',
      status: 'in_progress',
      progress: 70,
      priority: 'critical',
      note: 'استقرار Rolling Update و Health Check روی سرویس ثبت‌نام و پرداخت پیاده‌سازی شد.',
      comments: [
        {
          id: 'c-2',
          author: 'بالاخانیان',
          authorUser: 'M.Balakhanian',
          text: 'میانگین قطعی در ۲ انتشار اخیر به زیر ۱۵ ثانیه رسید؛ در حال بهینه‌سازی Graceful Shutdown هستیم.',
          createdAt: '1405/09/13 - 16:40'
        }
      ],
      feedbacks: []
    },
    {
      id: 'okr-kr-3-1',
      sheetTab: 'Q4 - 05',
      year: '1405',
      quarter: 'Q4',
      grandObjective: 'performance',
      objectiveTitle: 'OBJ-3 / KR 3.1 — کاهش زمان پاسخ P99 مسیر منتخب',
      description: 'کاهش زمان پاسخ P99 مسیر منتخب\nReduce P99 response time for the endpoint selected for optimization, using the same request mix and load for the baseline and final measurements.',
      baseline: 'میانگین p99 در حال حاضر 80ms',
      target: 'میانگین به 40ms برسونیم (≤40 ms average P99)',
      owner: 'بالاخانیان',
      visibleToAll: false,
      responsible: 'تیم MCPI',
      consultant: '',
      informed: '',
      status: 'done',
      progress: 100,
      priority: 'high',
      note: 'با بهینه‌سازی کش Redis و ایندکس کوئری‌ها، P99 به 36ms کاهش یافت.',
      comments: [],
      feedbacks: []
    },
    {
      id: 'okr-kr-3-2',
      sheetTab: 'Q4 - 05',
      year: '1405',
      quarter: 'Q4',
      grandObjective: 'performance',
      objectiveTitle: 'OBJ-3 / KR 3.2 — افزایش نرخ پایدار درخواست در ۱۰ مسیر پرکاربرد',
      description: 'افزایش نرخ پایدار درخواست در ۱۰ مسیر\nIncrease the sustained request rate that the 10 endpoints can handle collectively under a representative traffic mix.',
      baseline: 'Reported capacity of 200 requests/second',
      target: '≥500 requests/second sustained',
      owner: 'عبدالهی نژاد',
      visibleToAll: false,
      responsible: 'تیم MCPI',
      consultant: '',
      informed: '',
      status: 'in_progress',
      progress: 55,
      priority: 'high',
      note: 'تست بار تا 380 req/s پایدار است؛ گلوگاه Connection Pool در حال رفع است.',
      comments: [
        {
          id: 'c-3',
          author: 'عبدالهی نژاد',
          authorUser: 'H.Abdollahinezhad',
          text: 'گزارش تست بار k6 بارگذاری شد و کانفیگ جدید استخر اتصال آماده بررسی است.',
          createdAt: '1405/09/15 - 09:50'
        }
      ],
      feedbacks: []
    },
    {
      id: 'okr-kr-4-1',
      sheetTab: 'Q4 - 05',
      year: '1405',
      quarter: 'Q4',
      grandObjective: 'workflow',
      objectiveTitle: 'OBJ-4 / KR 4.1 — تکمیل خودکارسازی بروزرسانی وضعیت سجام مشتریان حقوقی',
      description: 'تکمیل خودکارسازی فرآیند بروزرسانی وضعیت سجام مشتریان حقوقی\nIncrease the percentage of corporate customer Sejam-status updates completed automatically without operator intervention.',
      baseline: '90% completed automatically under the current workflow',
      target: '100%',
      owner: 'عبدالهی نژاد',
      visibleToAll: false,
      responsible: 'تیم MCPI',
      consultant: '',
      informed: '',
      status: 'not_done',
      progress: 30,
      priority: 'medium',
      note: 'به دلیل تغییرات وب‌سرویس سمت سجام به اسپرینت بعدی موکول شد.',
      comments: [],
      feedbacks: []
    },
    {
      id: 'okr-unassigned-sample',
      sheetTab: 'Q4 - 05',
      year: '1405',
      quarter: 'Q4',
      grandObjective: 'monitoring',
      objectiveTitle: 'OBJ-5 / KR 5.1 — یکپارچه‌سازی آلارم‌های خطای صف درخواست‌های بک‌آفیس',
      description: 'راه‌اندازی داشبورد مانیتورینگ زنده خطاهای صف و ارسال هشدار لحظه‌ای قبل از اثرگذاری روی مشتریان.',
      baseline: 'بررسی دستی لاگ‌ها پس از گزارش پشتیبانی',
      target: 'تشخیص خودکار زیر ۲ دقیقه برای ۱۰۰٪ صف‌های حیاتی',
      owner: '',
      visibleToAll: false,
      responsible: 'تیم MCPI',
      consultant: '',
      informed: '',
      status: 'in_progress',
      progress: 10,
      priority: 'critical',
      note: 'نیازمند تعیین مسئول (Owner) یا انتشار برای کل تیم توسط مدیر.',
      comments: [],
      feedbacks: []
    }
  ],

  sprints: [
    {
      id: 'sp-1405-q4-1',
      name: 'اسپرینت ۱۴ — اتوماسیون و بهینه‌سازی Q4',
      quarterId: 'Q4 - 05',
      year: '1405',
      quarter: 'Q4',
      startDate: '1405/09/01',
      endDate: '1405/09/15',
      goal: 'تکمیل اتوماسیون رفع مسدودی سهم و کاهش قطعی انتشار سرویس‌ها',
      active: true
    },
    {
      id: 'sp-1405-q4-2',
      name: 'اسپرینت ۱۵ — افزایش ظرفیت و سجام حقوقی',
      quarterId: 'Q4 - 05',
      year: '1405',
      quarter: 'Q4',
      startDate: '1405/09/16',
      endDate: '1405/09/30',
      goal: 'دستیابی به ۵۰۰ درخواست بر ثانیه و نهایی‌سازی سجام مشتریان حقوقی',
      active: false
    }
  ],

  tasks: [
    {
      id: 'MCPI-101',
      title: 'پیاده‌سازی صف retry هوشمند برای رفع مسدودی سهم',
      description: 'مدیریت خطاهای موقت هسته معاملات با الگوریتم Exponential Backoff و ثبت لاگ دقیق.',
      sprintId: 'sp-1405-q4-1',
      okrId: 'okr-kr-1-1',
      year: '1405',
      quarter: 'Q4',
      owner: 'سادات منصوری',
      visibleToAll: false,
      status: 'in_progress',
      progress: 70,
      priority: 'critical',
      points: 5,
      note: 'تست واحد تکمیل شده؛ بررسی یکپارچگی باقی مانده است.',
      comments: [
        {
          id: 'tc-1',
          author: 'سادات منصوری',
          authorUser: 'A.SadatMansouri',
          text: 'تست روی ۲۰۰ درخواست شبیه‌سازی‌شده با موفقیت انجام شد.',
          createdAt: '1405/09/14 - 15:10'
        }
      ],
      feedbacks: [
        {
          id: 'tfb-1',
          author: 'M.Haeri',
          text: 'حتماً داشبورد تعداد Retry روزانه هم اضافه بشه.',
          createdAt: '1405/09/15 - 09:30',
          replies: []
        }
      ]
    },
    {
      id: 'MCPI-102',
      title: 'استقرار Zero-Downtime روی سرویس دریافت و پرداخت',
      description: 'تنظیم Readiness Probe و قطع تدریجی اتصالات فعال هنگام دیپلوی.',
      sprintId: 'sp-1405-q4-1',
      okrId: 'okr-kr-2-1',
      year: '1405',
      quarter: 'Q4',
      owner: 'بالاخانیان',
      visibleToAll: false,
      status: 'done',
      progress: 100,
      priority: 'high',
      points: 8,
      note: 'در ۲ انتشار اخیر بدون هیچ خطایی اجرا شد.',
      comments: [],
      feedbacks: []
    },
    {
      id: 'MCPI-103',
      title: 'پروفایلینگ کوئری‌ها و تنظیم Connection Pool برای ۵۰۰ req/s',
      description: 'شناسایی کوئری‌های کند در ۱۰ مسیر پرکاربرد و بهینه‌سازی کش لایه سرویس.',
      sprintId: 'sp-1405-q4-1',
      okrId: 'okr-kr-3-2',
      year: '1405',
      quarter: 'Q4',
      owner: 'عبدالهی نژاد',
      visibleToAll: false,
      status: 'in_progress',
      progress: 60,
      priority: 'high',
      points: 8,
      note: '۳ مسیر اصلی بهینه‌سازی شد؛ ۲ مسیر باقی مانده.',
      comments: [],
      feedbacks: []
    },
    {
      id: 'MCPI-104',
      title: 'مستندسازی قرارداد API جدید سجام مشتریان حقوقی',
      description: 'بررسی تغییرات نسخه جدید وب‌سرویس سجام و به‌روزرسانی مپینگ فیلدها.',
      sprintId: 'backlog',
      okrId: 'okr-kr-4-1',
      year: '1405',
      quarter: 'Q4',
      owner: 'عبدالهی نژاد',
      visibleToAll: false,
      status: 'not_done',
      progress: 25,
      priority: 'medium',
      points: 3,
      note: 'در صف بک‌لاگ برای اسپرینت ۱۵.',
      comments: [],
      feedbacks: []
    },
    {
      id: 'MCPI-105',
      title: 'طراحی چک‌لیست استاندارد انتشار سرویس‌های بک‌آفیس',
      description: 'تعریف استاندارد مشترک تیم قبل و بعد از استقرار هر سرویس در پروداکشن.',
      sprintId: 'backlog',
      okrId: 'okr-unassigned-sample',
      year: '1405',
      quarter: 'Q4',
      owner: '',
      visibleToAll: true,
      status: 'in_progress',
      progress: 20,
      priority: 'low',
      points: 2,
      note: 'برای کل تیم قابل مشاهده است.',
      comments: [],
      feedbacks: []
    }
  ],

  documents: [
    {
      id: 'doc-1',
      title: 'راهنمای استاندارد تعریف و امتیازدهی OKR در تیم MCPI',
      category: 'فرآیند محصول',
      content: '۱. هر هدف (Objective) باید به یکی از حوزه‌های کلان (workflow / performance / monitoring) متصل باشد.\n۲. خط مبنا (Baseline) و مقدار هدف (Target) حتماً به‌صورت عددی و قابل اندازه‌گیری ثبت شوند.\n۳. وضعیت کارها در پایان هر هفته (در حال انجام، انجام شده، وقت نشد) و درصد پیشرفت به‌روزرسانی گردد.',
      visibility: 'all',
      allowedUsers: [],
      author: 'M.Haeri',
      updatedAt: '1405/09/10'
    },
    {
      id: 'doc-2',
      title: 'معماری اتوماسیون رفع مسدودی و فریز سهام',
      category: 'فنی / Workflow',
      content: 'جزئیات تعامل سرویس MCPI با تیم سرویس پیشرفته و حساب مشتریان برای پردازش خودکار درخواست‌های رفع مسدودی و فایل فریز روزانه.',
      visibility: 'custom',
      allowedUsers: ['A.SadatMansouri'],
      author: 'M.Haeri',
      updatedAt: '1405/09/12'
    },
    {
      id: 'doc-3',
      title: 'استاندارد تست بار (k6) و هدف P99 زیر ۴۰ میلی‌ثانیه',
      category: 'کارایی و زیرساخت',
      content: 'سناریوی ترافیک ۱۰ سرویس پرکاربرد MCPI، معیارهای پذیرش ۵۰۰ درخواست بر ثانیه و نحوه ثبت نتایج در گزارش فصل.',
      visibility: 'custom',
      allowedUsers: ['M.Balakhanian', 'H.Abdollahinezhad'],
      author: 'M.Haeri',
      updatedAt: '1405/09/14'
    }
  ],

  standups: [
    {
      id: 'st-1',
      title: 'دیلی استندآپ تیم MCPI — مرور اسپرینت ۱۴',
      date: '1405/09/17',
      time: '10:00',
      link: 'https://meet.emofid.com/mcpi-daily',
      agenda: 'بررسی موانع رفع مسدودی سهم، وضعیت تست بار ۵۰۰ req/s و زمان‌بندی انتشار بعدی.',
      sendToAll: true,
      recipients: ['A.SadatMansouri', 'M.Balakhanian', 'H.Abdollahinezhad'],
      createdBy: 'M.Haeri',
      createdAt: '1405/09/16 - 12:00'
    }
  ],

  requests: [
    {
      id: 'req-1',
      type: 'chat',
      subject: 'درخواست گپ و گفت',
      fromUser: 'A.SadatMansouri',
      fromName: 'سادات منصوری',
      fromEmail: 'A.SadatMansouri@emofid.com',
      toEmail: 'm.haeri@emofid.com',
      preferredDate: '1405/09/18',
      preferredTime: '11:30',
      body: 'سلام مهندس، برای هماهنگی اولویت KR 1.3 و زمان‌بندی تعامل با تیم سرویس پیشرفته ممنون میشم ۱۵ دقیقه گپ بزنیم.',
      status: 'pending',
      adminReply: '',
      createdAt: '1405/09/15 - 13:45'
    }
  ]
};
