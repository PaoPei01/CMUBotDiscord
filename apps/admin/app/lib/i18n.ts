export type AdminLang = "th" | "en";
export type AdminTheme = "light" | "dark";

export const LANG_COOKIE = "admin_lang";
export const THEME_COOKIE = "admin_theme";

export function normalizeLang(value: string | undefined | null): AdminLang {
  return value === "en" ? "en" : "th";
}

export function normalizeTheme(value: string | undefined | null): AdminTheme {
  return value === "dark" ? "dark" : "light";
}

export type AdminDictionary = {
  common: {
    allCategories: string;
    allStatuses: string;
    apply: string;
    back: string;
    cancel: string;
    close: string;
    edit: string;
    editFaq: string;
    filter: string;
    noSource: string;
    reset: string;
    save: string;
    search: string;
    status: string;
  };
  nav: {
    botChat: string;
    brand: string;
    calendar: string;
    drafts: string;
    faqs: string;
    freshness: string;
    groupCommunity: string;
    groupHome: string;
    groupKnowledge: string;
    groupSystem: string;
    import: string;
    insights: string;
    langToggleAria: string;
    logout: string;
    logs: string;
    missing: string;
    overview: string;
    partners: string;
    reviews: string;
    rolePanels: string;
    settings: string;
    themeToDark: string;
    themeToLight: string;
    tickets: string;
    verifications: string;
  };
  login: {
    invalidPassword: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    submit: string;
    subtitle: string;
    title: string;
  };
  dashboard: {
    activeFaqsDesc: string;
    activeFaqsLabel: string;
    approvedDekCmu: string;
    newFaq: string;
    openTicketsLabel: string;
    pendingVerificationsLabel: string;
    quickNavTitle: string;
    quickDrafts: string;
    quickFaqs: string;
    quickImport: string;
    quickLogs: string;
    quickMissing: string;
    quickSettings: string;
    quickTickets: string;
    quickVerifications: string;
    settingsBtn: string;
    subtitle: string;
    title: string;
    totalLogs: string;
    totalTickets: string;
    unansweredLabel: string;
  };
  faq: {
    colAction: string;
    colCategory: string;
    colQuestion: string;
    colSource: string;
    colStatus: string;
    colUpdated: string;
    empty: string;
    newFaq: string;
    searchLabel: string;
    searchPlaceholder: string;
    statusActive: string;
    statusInactive: string;
    subtitle: string;
    title: string;
  };
  verifications: {
    approve: string;
    bulkCheckbox: string;
    bulkDesc: string;
    bulkSubmit: string;
    bulkSuccessPrefix: string;
    bulkSuccessSuffix: string;
    bulkTitle: string;
    colActions: string;
    colFaculty: string;
    colMethod: string;
    colNickname: string;
    colNotes: string;
    colStatus: string;
    colType: string;
    colUserId: string;
    colVerifiedAt: string;
    colYear: string;
    empty: string;
    errorInvalid: string;
    noFaculty: string;
    noYear: string;
    reject: string;
    revoke: string;
    roleSyncFailed: string;
    roleSyncGranted: string;
    roleSyncRevoked: string;
    roleSyncSkipped: string;
    searchPlaceholder: string;
    statusUpdatedPrefix: string;
    subtitle: string;
    summaryDekCmu: string;
    summaryOutsider: string;
    summaryPending: string;
    summaryTitle: string;
    timelineColActor: string;
    timelineColDomain: string;
    timelineColEvent: string;
    timelineColTime: string;
    timelineEmpty: string;
    timelineMigrationNotice: string;
    timelineTitle: string;
    title: string;
  };
  tickets: {
    closedLabel: string;
    colCategory: string;
    colClaimedBy: string;
    colDates: string;
    colNumber: string;
    colOpener: string;
    colStatus: string;
    colSubject: string;
    colTranscript: string;
    downloadMd: string;
    empty: string;
    historyTitle: string;
    openLabel: string;
    subtitle: string;
    title: string;
    viewTranscript: string;
  };
  logs: {
    answeredChip: string;
    colConfidence: string;
    colCreated: string;
    colGuildId: string;
    colMatchedFaq: string;
    colMethod: string;
    colQuestion: string;
    colResponseMs: string;
    empty: string;
    notFoundChip: string;
    recentTitle: string;
    subtitle: string;
    title: string;
    totalChip: string;
  };
  drafts: {
    bulkApprove: string;
    bulkReject: string;
    colCategory: string;
    colConfidence: string;
    colQuestion: string;
    colSelect: string;
    colSource: string;
    colStatus: string;
    duplicateLabel: string;
    empty: string;
    importBtn: string;
    subtitle: string;
    title: string;
  };
  import: {
    aiDesc: string;
    aiTitle: string;
    csvDesc: string;
    csvTitle: string;
    subtitle: string;
    title: string;
  };
  settings: {
    allowedDomains: string;
    autoPromoteEnabled: string;
    autoPromoteMonth: string;
    bulkPromoteCheckbox: string;
    bulkPromoteSubmit: string;
    dekCmuRoleId: string;
    domainAddBtn: string;
    domainAddTitle: string;
    domainAllowFaculty: string;
    domainColActions: string;
    domainColDomain: string;
    domainColFaculty: string;
    domainColLabel: string;
    domainColRoleId: string;
    domainColStatus: string;
    domainDeleteBtn: string;
    domainDesc: string;
    domainEnabled: string;
    domainMigrationNotice: string;
    domainStandby: string;
    domainTitle: string;
    errorBanner: string;
    facultyCluster: string;
    facultyCode: string;
    facultyMappingHeader: string;
    facultyName: string;
    facultyTitle: string;
    guildConfigTitle: string;
    guildId: string;
    lastPromotedPrefix: string;
    notPromotedYet: string;
    outsiderAutoApprove: string;
    outsiderRoleId: string;
    pm25AlertThreshold: string;
    pm25ChannelId: string;
    saveGuildBtn: string;
    saveYearBtn: string;
    staffRoleId: string;
    subtitle: string;
    successDomainDeleted: string;
    successDomainSaved: string;
    successFacultySaved: string;
    successGuildSaved: string;
    successYearSaved: string;
    successYearsPromotedPrefix: string;
    successYearsPromotedSuffix: string;
    tempVoiceCategoryId: string;
    tempVoiceGeneralId: string;
    tempVoiceStudyId: string;
    ticketCategoryId: string;
    ticketLogChannelId: string;
    title: string;
    unverifiedRoleId: string;
    verifyChannelId: string;
    verifyLogChannelId: string;
    verifyReviewChannelId: string;
    yearDesc: string;
    yearTitle: string;
  };
  missing: {
    actionAddAlias: string;
    actionAddFaq: string;
    actionAddKeyword: string;
    actionReviewFaq: string;
    colConfidence: string;
    colCreated: string;
    colMatchedFaq: string;
    colMethod: string;
    colQuestion: string;
    colReason: string;
    colSuggestedAction: string;
    empty: string;
    reasonLowConfidence: string;
    reasonNegativeFeedback: string;
    reasonUnanswered: string;
    subtitle: string;
    title: string;
  };
  insights: {
    aggregateChip: string;
    colCount: string;
    colDownVotes: string;
    colFaq: string;
    colMatches: string;
    colQuestion: string;
    colActions: string;
    downVotedEmpty: string;
    downVotedSub: string;
    downVotedTitle: string;
    healthTitle: string;
    matchedEmpty: string;
    matchedSub: string;
    matchedTitle: string;
    metricAnswered: string;
    metricAvgResponse: string;
    metricDown: string;
    metricLowConfidence: string;
    metricNotFound: string;
    metricTotal: string;
    metricUp: string;
    rowsUnit: string;
    sincePrefix: string;
    subtitle: string;
    title: string;
    unansweredEmpty: string;
    unansweredSub: string;
    unansweredTitle: string;
  };
  freshness: {
    colActions: string;
    colCategory: string;
    colLastVerified: string;
    colPriority: string;
    colQuestion: string;
    colReason: string;
    colSource: string;
    colStatus: string;
    colValidFrom: string;
    colValidUntil: string;
    empty: string;
    flaggedChip: string;
    markReviewedBtn: string;
    queueSub: string;
    queueTitle: string;
    reasonExpired: string;
    reasonExpiringSoon: string;
    reasonStaleSource: string;
    subtitle: string;
    successReviewed: string;
    title: string;
  };
  reviews: {
    aliasLabel: string;
    colAction: string;
    colActions: string;
    colConfidence: string;
    colCreated: string;
    colDraft: string;
    colGuild: string;
    colMatchedFaq: string;
    colMessage: string;
    colMethod: string;
    colProdFaq: string;
    colQuestion: string;
    colReason: string;
    createDraftBtn: string;
    emptyQueue: string;
    historyTitle: string;
    importLogsTitle: string;
    keywordLabel: string;
    keywordPlaceholder: string;
    linkBtn: string;
    markReviewedBtn: string;
    openChip: string;
    queueSub: string;
    queueTitle: string;
    reasonFeedbackDown: string;
    reasonLowConfidence: string;
    reasonUnanswered: string;
    saveAliasBtn: string;
    saveKeywordBtn: string;
    selectFaq: string;
    subtitle: string;
    successAlias: string;
    successKeyword: string;
    successLinked: string;
    successReviewed: string;
    title: string;
  };
};

const TH_DICT: AdminDictionary = {
  common: {
    allCategories: "ทุกหมวดหมู่",
    allStatuses: "ทุกสถานะ",
    apply: "นำไปใช้",
    back: "ย้อนกลับ",
    cancel: "ยกเลิก",
    close: "ปิด",
    edit: "แก้ไข",
    editFaq: "แก้ไข FAQ",
    filter: "กรองข้อมูล",
    noSource: "ไม่มีแหล่งอ้างอิง",
    reset: "รีเซ็ต",
    save: "บันทึก",
    search: "ค้นหา",
    status: "สถานะ"
  },
  nav: {
    botChat: "แชทในนามบอท",
    brand: "Hello CMU Admin",
    calendar: "ปฏิทิน มช.",
    drafts: "ฉบับร่าง (Drafts)",
    faqs: "คลังคำถาม (FAQs)",
    freshness: "ความสดใหม่ข้อมูล",
    groupCommunity: "ชุมชนและสมาชิก",
    groupHome: "หน้าหลัก",
    groupKnowledge: "ฐานความรู้",
    groupSystem: "ระบบและการวิเคราะห์",
    import: "นำเข้าข้อมูล",
    insights: "สถิติ Q&A",
    langToggleAria: "สลับภาษา",
    logout: "ออกจากระบบ",
    logs: "ประวัติคำถาม",
    missing: "คำถามที่ต้องทบทวน",
    overview: "ภาพรวมระบบ",
    partners: "พาร์ทเนอร์ & รีวิว",
    reviews: "คิวตรวจคำถาม",
    rolePanels: "แผงรับยศ",
    settings: "ตั้งค่าเซิร์ฟเวอร์",
    themeToDark: "เปลี่ยนเป็นโหมดมืด",
    themeToLight: "เปลี่ยนเป็นโหมดสว่าง",
    tickets: "ตั๋วช่วยเหลือ",
    verifications: "การยืนยันตัวตน"
  },
  login: {
    invalidPassword: "รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง",
    passwordLabel: "รหัสผ่านสำรองผู้ดูแลระบบ",
    passwordPlaceholder: "กรอกรหัสผ่านสำรอง",
    submit: "เข้าสู่ระบบ",
    subtitle: "เข้าสู่ระบบด้วยบัญชี Discord ทีมงาน หรือรหัสผ่านสำรองเพื่อจัดการ Hello CMU",
    title: "Hello CMU Admin"
  },
  dashboard: {
    activeFaqsDesc: "จัดการคลังคำถามและซิงก์ embeddings →",
    activeFaqsLabel: "FAQ ที่เปิดใช้งาน",
    approvedDekCmu: "อนุมัติ Dek CMU แล้ว",
    newFaq: "+ เพิ่ม FAQ ใหม่",
    openTicketsLabel: "ตั๋วที่เปิดอยู่",
    pendingVerificationsLabel: "รอยืนยันตัวตน (เคสพิเศษ)",
    quickNavTitle: "ทางลัดเมนูหลัก",
    quickDrafts: "ฉบับร่าง (Drafts)",
    quickFaqs: "คลัง FAQ",
    quickImport: "นำเข้า CSV / PDF",
    quickLogs: "ประวัติคำถาม",
    quickMissing: "คำถามที่ยังตอบไม่ได้",
    quickSettings: "ตั้งค่าเซิร์ฟเวอร์และชั้นปี",
    quickTickets: "ตั๋วช่วยเหลือ",
    quickVerifications: "การยืนยันตัวตน",
    settingsBtn: "ตั้งค่า",
    subtitle: "ภาพรวมคลัง FAQ ระบบยืนยันตัวตนอัตโนมัติ ตั๋วช่วยเหลือ และบันทึกคำถาม Q&A ล่าสุด",
    title: "แผงควบคุมผู้ดูแลระบบ",
    totalLogs: "ประวัติคำถามทั้งหมด",
    totalTickets: "ตั๋วทั้งหมด",
    unansweredLabel: "คำถามที่ยังตอบไม่ได้"
  },
  faq: {
    colAction: "จัดการ",
    colCategory: "หมวดหมู่",
    colQuestion: "คำถาม",
    colSource: "แหล่งอ้างอิง",
    colStatus: "สถานะ",
    colUpdated: "อัปเดตล่าสุด",
    empty: "ไม่พบรายการ FAQ ที่ตรงเงื่อนไข",
    newFaq: "+ เพิ่ม FAQ ใหม่",
    searchLabel: "ค้นหา FAQ",
    searchPlaceholder: "คำถามหรือคำตอบ...",
    statusActive: "เปิดใช้งาน",
    statusInactive: "ปิดใช้งาน",
    subtitle: "จัดการคลังข้อมูลคำถาม-คำตอบที่ผ่านการตรวจสอบแล้วสำหรับบอทช้างน้อย CMU",
    title: "คลังคำถาม FAQ"
  },
  verifications: {
    approve: "อนุมัติ",
    bulkCheckbox: "ฉันยืนยันที่จะเพิกถอนการยืนยันตัวตนทั้งหมดและถอดยศใน Discord",
    bulkDesc:
      "เพิกถอนรายการที่อนุมัติแล้วทั้งหมดในฐานข้อมูล พร้อมถอดยศ Dek CMU / Outsider / คณะ / ชั้นปี และคืนยศรอการยืนยันตัวตน เพื่อให้สมาชิกยืนยันตัวตนใหม่ทั้งหมด",
    bulkSubmit: "รีเซ็ตการยืนยันตัวตนทั้งหมด",
    bulkSuccessPrefix: "รีเซ็ตเสร็จสมบูรณ์: เพิกถอนแล้ว",
    bulkSuccessSuffix: "รายการ และคืนยศรอการยืนยันตัวตนเรียบร้อย",
    bulkTitle: "รีเซ็ตการยืนยันตัวตนทั้งหมด (Bulk Reset)",
    colActions: "จัดการ",
    colFaculty: "คณะ",
    colMethod: "วิธี",
    colNickname: "ชื่อเล่น",
    colNotes: "หมายเหตุ",
    colStatus: "สถานะ",
    colType: "ประเภท",
    colUserId: "บัญชี Discord",
    colVerifiedAt: "วันที่ยืนยัน",
    colYear: "ชั้นปี",
    empty: "ไม่พบข้อมูลการยืนยันตัวตนที่ตรงกับตัวกรอง",
    errorInvalid: "คำขอไม่ถูกต้อง",
    noFaculty: "ไม่ระบุคณะ",
    noYear: "ไม่ระบุชั้นปี",
    reject: "ปฏิเสธ",
    revoke: "เพิกถอน",
    roleSyncFailed: "คำเตือน: ซิงก์ยศ Discord ไม่สำเร็จ กรุณาตรวจสอบ Token และลำดับยศ",
    roleSyncGranted: "มอบยศใน Discord ให้อัตโนมัติแล้ว",
    roleSyncRevoked: "ถอดยศใน Discord และล้างแฮชอีเมลเพื่อให้ยืนยันใหม่ได้แล้ว",
    roleSyncSkipped: "หมายเหตุ: ข้ามการซิงก์ยศ Discord (ตรวจสอบ DISCORD_BOT_TOKEN บน Vercel)",
    searchPlaceholder: "ชื่อเล่น, ชื่อแอค Discord, ID หรือชื่อคณะ",
    statusUpdatedPrefix: "อัปเดตสถานะเป็น",
    subtitle: "ระบบ OTP @cmu.ac.th อัตโนมัติ, ยืนยันบุคคลภายนอกอัตโนมัติ และคิวอนุมัติเคสพิเศษ",
    summaryDekCmu: "Dek CMU",
    summaryOutsider: "บุคคลภายนอก",
    summaryPending: "เคสพิเศษรอตรวจ",
    summaryTitle: "สรุปผลการยืนยันตัวตน",
    timelineColActor: "ผู้ดำเนินการ",
    timelineColDomain: "โดเมน / ประเภท",
    timelineColEvent: "เหตุการณ์",
    timelineColTime: "เวลา",
    timelineEmpty: "ยังไม่มีประวัติเหตุการณ์การยืนยันตัวตน",
    timelineMigrationNotice:
      "หมายเหตุ: กรุณารันไฟล์ migration 20261226010000_add_verification_events_and_log_channel.sql ใน Supabase SQL Editor เพื่อเปิดบันทึกประวัติย้อนหลังและห้อง Log แยก",
    timelineTitle: "ประวัติการยืนยันตัวตน (Audit Timeline)",
    title: "การยืนยันตัวตนสมาชิก"
  },
  tickets: {
    closedLabel: "ปิดแล้ว",
    colCategory: "หมวดหมู่",
    colClaimedBy: "ผู้รับเรื่อง",
    colDates: "สร้าง / ปิดเมื่อ",
    colNumber: "เลขที่",
    colOpener: "ผู้เปิดตั๋ว",
    colStatus: "สถานะ",
    colSubject: "หัวข้อ",
    colTranscript: "บันทึกแชท",
    downloadMd: "ดาวน์โหลด .md",
    empty: "ยังไม่มีประวัติตั๋วช่วยเหลือ",
    historyTitle: "ประวัติตั๋ว (100 รายการล่าสุด)",
    openLabel: "เปิดอยู่",
    subtitle: "ติดตามตั๋วช่วยเหลือจาก Discord และอ่านไฟล์ Transcript หลังปิดตั๋ว",
    title: "ตั๋วช่วยเหลือและบันทึกแชท",
    viewTranscript: "ดูบันทึกแชท"
  },
  logs: {
    answeredChip: "ตอบได้",
    colConfidence: "ความมั่นใจ",
    colCreated: "เวลาที่ถาม",
    colGuildId: "Guild ID",
    colMatchedFaq: "FAQ ที่จับคู่",
    colMethod: "วิธีค้นหา",
    colQuestion: "คำถาม",
    colResponseMs: "เวลาตอบ (ms)",
    empty: "ยังไม่มีประวัติคำถาม",
    notFoundChip: "ไม่พบคำตอบ",
    recentTitle: "ประวัติคำถามล่าสุด",
    subtitle: "คำถามล่าสุดจากสมาชิกผ่านคำสั่ง /ask และ Natural Q&A",
    title: "ประวัติคำถาม (Logs)",
    totalChip: "ทั้งหมด"
  },
  drafts: {
    bulkApprove: "อนุมัติที่เลือก",
    bulkReject: "ปฏิเสธที่เลือก",
    colCategory: "หมวดหมู่",
    colConfidence: "ความมั่นใจ",
    colQuestion: "คำถาม",
    colSelect: "เลือก",
    colSource: "แหล่งข้อมูล",
    colStatus: "สถานะ",
    duplicateLabel: "ซ้ำ",
    empty: "ไม่มีรายการฉบับร่างในขณะนี้",
    importBtn: "นำเข้าข้อมูล",
    subtitle: "รายการ FAQ ที่สร้างโดย AI รอแอดมินตรวจสอบก่อนเผยแพร่จริง",
    title: "ฉบับร่าง FAQ (Drafts)"
  },
  import: {
    aiDesc: "อัปโหลดไฟล์หรือวาง URL เพื่อให้ AI สกัดเป็นฉบับร่าง FAQ สำหรับรอตรวจสอบ",
    aiTitle: "นำเข้าด้วย AI จากแหล่งข้อมูล",
    csvDesc: "อัปโหลดไฟล์ CSV ที่จัดเตรียมไว้เข้าสู่ฐานข้อมูล Supabase โดยตรง",
    csvTitle: "นำเข้า FAQ จากไฟล์ CSV",
    subtitle: "สร้างฉบับร่าง FAQ จากแหล่งข้อมูล หรืออัปโหลดไฟล์ CSV เข้าคลังคำถาม",
    title: "นำเข้าข้อมูล"
  },
  settings: {
    allowedDomains: "โดเมนอีเมลที่อนุญาต (คั่นด้วยจุลภาค)",
    autoPromoteEnabled: "เปิดใช้งานการเลื่อนชั้นปีอัตโนมัติรายปี (Cloudflare Worker Cron)",
    autoPromoteMonth: "เดือนที่เลื่อนชั้นปีอัตโนมัติ (1–12, ค่าเริ่มต้น 6 = มิถุนายน)",
    bulkPromoteCheckbox: "ฉันยืนยันที่จะเลื่อนชั้นปีให้นักศึกษา มช. ที่อนุมัติแล้วทุกคนขึ้น 1 ชั้นปีตอนนี้",
    bulkPromoteSubmit: "เลื่อนชั้นปีทันที (Manual Run)",
    dekCmuRoleId: "Dek CMU Role ID",
    domainAddBtn: "+ เพิ่มโดเมน",
    domainAddTitle: "เพิ่มโดเมนมหาวิทยาลัย / องค์กรพาร์ทเนอร์ใหม่",
    domainAllowFaculty: "เลือกคณะ/ชั้นปี มช.",
    domainColActions: "จัดการ",
    domainColDomain: "โดเมนอีเมล",
    domainColFaculty: "คณะ/ชั้นปี มช.",
    domainColLabel: "ชื่อเรียก / ยศ",
    domainColRoleId: "Discord Role ID",
    domainColStatus: "สถานะ",
    domainDeleteBtn: "ลบ",
    domainDesc:
      "กำหนดยศแยกตามโดเมนอีเมล (เช่น @cmu.ac.th → Dek CMU, @chula.ac.th → Dek CU) สามารถเพิ่มเตรียมไว้แบบ Standby แล้วค่อยเปิดใช้งานภายหลังได้ทุกเมื่อ",
    domainEnabled: "เปิดใช้งาน",
    domainMigrationNotice:
      "หมายเหตุ: กรุณารันไฟล์ migration 20261226000000_add_email_domain_rules.sql ใน Supabase SQL Editor ก่อนบันทึกการตั้งค่าโดเมนแบบกำหนดเอง",
    domainStandby: "Standby (ยังไม่เปิด)",
    domainTitle: "โดเมนอีเมลและมหาวิทยาลัยพาร์ทเนอร์",
    errorBanner: "บันทึกการตั้งค่าไม่สำเร็จ",
    facultyCluster: "กลุ่มสายวิชา",
    facultyCode: "รหัส",
    facultyMappingHeader: "Discord Role ID / Channel ID / เว็บไซต์ทางการ",
    facultyName: "ชื่อหน่วยงาน (TH / EN)",
    facultyTitle: "คณะ วิทยาลัย และสถาบัน มช. อย่างเป็นทางการ",
    guildConfigTitle: "ตั้งค่าการยืนยันตัวตนใน Discord",
    guildId: "Guild ID",
    lastPromotedPrefix: "เลื่อนชั้นปีล่าสุดในปีการศึกษา พ.ศ.",
    notPromotedYet: "ยังไม่เคยเลื่อนชั้นปีอัตโนมัติ",
    outsiderAutoApprove: "อนุมัติบุคคลภายนอกอัตโนมัติ (100% ไม่ต้องรอแอดมิน)",
    outsiderRoleId: "Outsider Role ID",
    pm25AlertThreshold: "เกณฑ์แจ้งเตือนค่าฝุ่น PM2.5 (µg/m³)",
    pm25ChannelId: "ห้องรายงานค่าฝุ่น PM2.5 รายวัน (#ค่าฝุ่นที่มช)",
    saveGuildBtn: "บันทึกการตั้งค่าเซิร์ฟเวอร์",
    saveYearBtn: "บันทึกการตั้งค่าชั้นปี",
    staffRoleId: "Staff Role ID (สำหรับเข้าถึงและแจ้งเตือนตั๋ว)",
    subtitle: "ตั้งค่า Role / Channel ID สำหรับระบบยืนยันตัวตนอัตโนมัติ และเชื่อมโยงทั้ง 29 คณะ/สถาบันของ มช.",
    successDomainDeleted: "ลบโดเมนอีเมลเรียบร้อยแล้ว",
    successDomainSaved: "บันทึกการตั้งค่าโดเมนอีเมลและยศพาร์ทเนอร์เรียบร้อยแล้ว",
    successFacultySaved: "อัปเดตการเชื่อมโยงคณะเรียบร้อยแล้ว",
    successGuildSaved: "บันทึกการตั้งค่าการยืนยันตัวตนเรียบร้อยแล้ว",
    successYearSaved: "บันทึกการตั้งค่ายศชั้นปีและการเลื่อนชั้นปีอัตโนมัติเรียบร้อยแล้ว",
    successYearsPromotedPrefix: "เลื่อนชั้นปีสำเร็จ: อัปเดตสมาชิกแล้ว",
    successYearsPromotedSuffix: "คน",
    tempVoiceCategoryId: "Temp Voice Category ID (VOICE CREATOR)",
    tempVoiceGeneralId: "Temp Voice ห้องคุยทั่วไป Channel ID",
    tempVoiceStudyId: "Temp Voice ห้องอ่านหนังสือ (Study) Channel ID",
    ticketCategoryId: "Ticket Category ID (ACTIVE TICKETS)",
    ticketLogChannelId: "ห้องประวัติตั๋ว Ticket Log Channel ID",
    title: "ตั้งค่าเซิร์ฟเวอร์และคณะ",
    unverifiedRoleId: "Unverified Role ID (รอการยืนยันตัวตน)",
    verifyChannelId: "ห้องยืนยันตัวตน (#✔-ยืนยันตัวตน)",
    verifyLogChannelId: "ห้องประวัติการยืนยันตัวตนอัตโนมัติ (Log Channel ID แยก)",
    verifyReviewChannelId: "ห้องตรวจเคสพิเศษ (#ตรวจสอบการยืนยันตัวตน)",
    yearDesc:
      "ผูก Discord Role ID สำหรับยศชั้นปี (ใช้กับ /year, หลังยืนยันตัวตน และ Cron รายปี) หลักสูตรทั่วไปเลื่อนถึงปี 4, สถาปัตย์ปี 5, แพทย์/ทันตะ/เภสัช/สัตวแพทย์ปี 6 ก่อนเปลี่ยนเป็นศิษย์เก่า",
    yearTitle: "ยศชั้นปีและการเลื่อนชั้นปีอัตโนมัติ"
  },
  missing: {
    actionAddAlias: "เพิ่มชื่อเรียกอื่น (Alias)",
    actionAddFaq: "เพิ่ม FAQ ใหม่",
    actionAddKeyword: "เพิ่มคีย์เวิร์ด",
    actionReviewFaq: "ทบทวน FAQ",
    colConfidence: "ความมั่นใจ",
    colCreated: "วันที่ถาม",
    colMatchedFaq: "FAQ ที่จับคู่",
    colMethod: "วิธีค้นหา",
    colQuestion: "คำถาม",
    colReason: "สาเหตุ",
    colSuggestedAction: "คำแนะนำ",
    empty: "ไม่มีรายการคำถามที่ต้องทบทวน",
    reasonLowConfidence: "ความมั่นใจต่ำ",
    reasonNegativeFeedback: "ได้รับโหวตไม่พอใจ",
    reasonUnanswered: "ยังไม่มีคำตอบ",
    subtitle: "ตรวจสอบคำถามที่ตอบไม่ได้ ความมั่นใจต่ำ และคำตอบที่ได้รับฟีดแบ็กเชิงลบ",
    title: "คำถามที่ต้องทบทวน"
  },
  insights: {
    aggregateChip: "ข้อมูลสรุปรวมเท่านั้น",
    colActions: "จัดการ",
    colCount: "จำนวนครั้ง",
    colDownVotes: "โหวตไม่ถูกใจ",
    colFaq: "FAQ",
    colMatches: "จำนวนจับคู่",
    colQuestion: "คำถาม",
    downVotedEmpty: "ไม่มี FAQ ที่ถูกโหวตไม่ถูกใจในช่วงนี้",
    downVotedSub: "นับจำนวนฟีดแบ็กเชิงลบที่ผูกกับแต่ละ FAQ",
    downVotedTitle: "FAQ ที่ถูกโหวตไม่ถูกใจมากที่สุด",
    healthTitle: "สรุปสุขภาพระบบ Q&A",
    matchedEmpty: "ยังไม่มีการจับคู่ FAQ ในช่วงนี้",
    matchedSub: "รายการ FAQ ที่บอทใช้ตอบบ่อยที่สุด",
    matchedTitle: "FAQ ที่ถูกใช้งานบ่อยที่สุด",
    metricAnswered: "ตอบได้",
    metricAvgResponse: "เวลาตอบเฉลี่ย",
    metricDown: "ฟีดแบ็ก 👎",
    metricLowConfidence: "ความมั่นใจต่ำ",
    metricNotFound: "ไม่พบคำตอบ",
    metricTotal: "คำถามทั้งหมด",
    metricUp: "ฟีดแบ็ก 👍",
    rowsUnit: "รายการ",
    sincePrefix: "ข้อมูลตั้งแต่",
    subtitle: "ภาพรวมประสิทธิภาพระบบ Q&A จากบันทึกคำถามและฟีดแบ็กย้อนหลัง 7 วัน",
    title: "สถิติ Q&A (Insights)",
    unansweredEmpty: "ไม่มีคำถามที่ตอบไม่ได้ในช่วงเวลานี้",
    unansweredSub: "จัดกลุ่มตามข้อความคำถามที่ปรับมาตรฐานแล้ว",
    unansweredTitle: "คำถามที่ตอบไม่ได้บ่อยที่สุด"
  },
  freshness: {
    colActions: "จัดการ",
    colCategory: "หมวดหมู่",
    colLastVerified: "ตรวจล่าสุด",
    colPriority: "ลำดับความสำคัญ",
    colQuestion: "คำถาม",
    colReason: "สาเหตุ",
    colSource: "แหล่งอ้างอิง",
    colStatus: "สถานะ",
    colValidFrom: "เริ่มใช้",
    colValidUntil: "หมดอายุ",
    empty: "ไม่มีรายการข้อมูลเก่าหรือใกล้หมดอายุ",
    flaggedChip: "แจ้งเตือน",
    markReviewedBtn: "ทำเครื่องหมายว่าตรวจแล้ว",
    queueSub: "เกณฑ์: เลยวันหมดอายุข้อมูล, ใกล้หมดอายุใน 30 วัน หรือแหล่งอ้างอิงเกิน 90 วัน",
    queueTitle: "คิวตรวจสอบความสดใหม่ข้อมูล",
    reasonExpired: "หมดอายุแล้ว",
    reasonExpiringSoon: "ใกล้หมดอายุ",
    reasonStaleSource: "ข้อมูลเริ่มเก่า",
    subtitle: "ค้นหา FAQ ที่หมดอายุหรือล้าสมัยก่อนที่นักศึกษาจะได้ข้อมูลเก่า",
    successReviewed: "อัปเดตวันที่ตรวจสอบแหล่งข้อมูลเรียบร้อยแล้ว",
    title: "ความสดใหม่ของข้อมูล"
  },
  reviews: {
    aliasLabel: "ชื่อเรียกอื่น (Alias)",
    colAction: "การดำเนินการ",
    colActions: "จัดการ",
    colConfidence: "ความมั่นใจ",
    colCreated: "วันที่",
    colDraft: "ฉบับร่าง",
    colGuild: "Guild",
    colMatchedFaq: "FAQ ที่จับคู่",
    colMessage: "ข้อความ",
    colMethod: "วิธีค้นหา",
    colProdFaq: "FAQ ที่เผยแพร่แล้ว",
    colQuestion: "คำถาม",
    colReason: "สาเหตุ",
    createDraftBtn: "สร้างฉบับร่าง",
    emptyQueue: "ไม่มีรายการที่รอตรวจสอบในขณะนี้",
    historyTitle: "ประวัติการตรวจฉบับร่าง",
    importLogsTitle: "ประวัติการนำเข้าข้อมูล",
    keywordLabel: "คีย์เวิร์ด",
    keywordPlaceholder: "คีย์เวิร์ดสั้น ๆ",
    linkBtn: "เชื่อมโยง",
    markReviewedBtn: "ตรวจแล้ว",
    openChip: "รอดำเนินการ",
    queueSub: "การดำเนินการทั้งหมดจะไม่เผยแพร่ FAQ ใหม่โดยตรงจนกว่าจะอนุมัติ",
    queueTitle: "คิวตรวจคำถาม",
    reasonFeedbackDown: "โหวตไม่พอใจ",
    reasonLowConfidence: "ความมั่นใจต่ำ",
    reasonUnanswered: "ยังไม่มีคำตอบ",
    saveAliasBtn: "บันทึก Alias",
    saveKeywordBtn: "บันทึกคีย์เวิร์ด",
    selectFaq: "เลือก FAQ",
    subtitle: "คัดกรองคำถามที่ยังไม่มีคำตอบ ความมั่นใจต่ำ และคำตอบที่ได้ฟีดแบ็กไม่ดี",
    successAlias: "บันทึก Alias แล้ว และทำเครื่องหมายตรวจแล้ว",
    successKeyword: "บันทึกคีย์เวิร์ดแล้ว และทำเครื่องหมายตรวจแล้ว",
    successLinked: "เชื่อมโยงคำถามกับ FAQ และทำเครื่องหมายตรวจแล้ว",
    successReviewed: "ทำเครื่องหมายรายการนี้ว่าตรวจแล้ว",
    title: "คิวตรวจคำถามแอดมิน"
  }
};

const EN_DICT: AdminDictionary = {
  common: {
    allCategories: "All categories",
    allStatuses: "All statuses",
    apply: "Apply",
    back: "Back",
    cancel: "Cancel",
    close: "Close",
    edit: "Edit",
    editFaq: "Edit FAQ",
    filter: "Filter",
    noSource: "No source",
    reset: "Reset",
    save: "Save",
    search: "Search",
    status: "Status"
  },
  nav: {
    botChat: "Bot Chat",
    brand: "Hello CMU Admin",
    calendar: "Calendar",
    drafts: "Drafts",
    faqs: "FAQs",
    freshness: "Freshness",
    groupCommunity: "Community",
    groupHome: "Home",
    groupKnowledge: "Knowledge",
    groupSystem: "System",
    import: "Import",
    insights: "Insights",
    langToggleAria: "Toggle language",
    logout: "Logout",
    logs: "Logs",
    missing: "Missing",
    overview: "Overview",
    partners: "Partners & Reviews",
    reviews: "Reviews",
    rolePanels: "Role Panels",
    settings: "Settings",
    themeToDark: "Switch to dark mode",
    themeToLight: "Switch to light mode",
    tickets: "Tickets",
    verifications: "Verifications"
  },
  login: {
    invalidPassword: "Invalid admin password.",
    passwordLabel: "Backup Admin Password",
    passwordPlaceholder: "Enter backup password",
    submit: "Sign In",
    subtitle:
      "Sign in with your Staff Discord account or backup password to manage Hello CMU.",
    title: "Hello CMU Admin"
  },
  dashboard: {
    activeFaqsDesc: "Manage Q&A & sync embeddings →",
    activeFaqsLabel: "Active FAQs",
    approvedDekCmu: "Approved Dek CMU",
    newFaq: "+ New FAQ",
    openTicketsLabel: "Open Tickets",
    pendingVerificationsLabel: "Pending Verifications",
    quickNavTitle: "Quick Navigation",
    quickDrafts: "Drafts",
    quickFaqs: "FAQs",
    quickImport: "Import CSV/PDF",
    quickLogs: "Question Logs",
    quickMissing: "Missing Answers",
    quickSettings: "Guild & Year Settings",
    quickTickets: "Tickets",
    quickVerifications: "Verifications",
    settingsBtn: "Settings",
    subtitle:
      "Overview of verified FAQs, automated member verifications, support tickets, and Q&A logs.",
    title: "Hello CMU Admin Dashboard",
    totalLogs: "Total recent logs",
    totalTickets: "Total tickets",
    unansweredLabel: "Unanswered Questions"
  },
  faq: {
    colAction: "Action",
    colCategory: "Category",
    colQuestion: "Question",
    colSource: "Source",
    colStatus: "Status",
    colUpdated: "Updated",
    empty: "No FAQs found.",
    newFaq: "+ New FAQ",
    searchLabel: "Search FAQ",
    searchPlaceholder: "Question or answer",
    statusActive: "Active",
    statusInactive: "Inactive",
    subtitle: "Manage verified Q&A records served by the bot.",
    title: "FAQ list"
  },
  verifications: {
    approve: "Approve",
    bulkCheckbox:
      "I confirm I want to revoke all approved verifications and strip their verification roles in Discord.",
    bulkDesc:
      "Revokes all currently approved records in the database, removes Dek CMU / Outsider / Faculty / Year roles in Discord, adds the unverified role back, and clears email hashes + year levels so members can re-verify from scratch.",
    bulkSubmit: "Bulk Reset All Approved Verifications",
    bulkSuccessPrefix: "Bulk reset completed:",
    bulkSuccessSuffix: "approved verification(s) revoked and roles stripped for re-verification.",
    bulkTitle: "Bulk Reset Approved Verifications",
    colActions: "Actions",
    colFaculty: "Faculty",
    colMethod: "Method",
    colNickname: "Nickname",
    colNotes: "Notes",
    colStatus: "Status",
    colType: "Type",
    colUserId: "Discord Account",
    colVerifiedAt: "Verified At",
    colYear: "Year",
    empty: "No verification records match your filter.",
    errorInvalid: "Invalid verification action request",
    noFaculty: "No faculty",
    noYear: "No year",
    reject: "Reject",
    revoke: "Revoke",
    roleSyncFailed: "Warning: Discord role sync failed — please check bot token/role hierarchy.",
    roleSyncGranted: "Discord roles were granted automatically.",
    roleSyncRevoked: "Discord roles were revoked and email hash cleared for re-verification.",
    roleSyncSkipped: "Note: Discord role sync skipped (check DISCORD_BOT_TOKEN on Vercel).",
    searchPlaceholder: "Nickname, Discord username, ID, or faculty",
    statusUpdatedPrefix: "Verification status updated to",
    subtitle:
      "Automated @cmu.ac.th OTP, Outsider auto-verification, and manual special-case review queue.",
    summaryDekCmu: "Dek CMU",
    summaryOutsider: "Outsider",
    summaryPending: "Pending Special",
    summaryTitle: "Summary",
    timelineColActor: "Actor",
    timelineColDomain: "Domain / Type",
    timelineColEvent: "Event",
    timelineColTime: "Time",
    timelineEmpty: "No verification events recorded yet.",
    timelineMigrationNotice:
      "Note: Please run migration 20261226010000_add_verification_events_and_log_channel.sql in Supabase SQL Editor to enable the Audit Timeline and dedicated Log Channel.",
    timelineTitle: "Verification History (Audit Timeline)",
    title: "Verifications"
  },
  tickets: {
    closedLabel: "Closed",
    colCategory: "Category",
    colClaimedBy: "Claimed By",
    colDates: "Created / Closed",
    colNumber: "#",
    colOpener: "Opener",
    colStatus: "Status",
    colSubject: "Subject",
    colTranscript: "Transcript",
    downloadMd: "Download .md",
    empty: "No tickets recorded yet.",
    historyTitle: "Ticket History (Latest 100)",
    openLabel: "Open",
    subtitle:
      "Track active Discord support tickets and read saved transcripts after tickets are closed.",
    title: "Support Tickets & Transcripts",
    viewTranscript: "View Transcript"
  },
  logs: {
    answeredChip: "Answered",
    colConfidence: "Confidence",
    colCreated: "Created",
    colGuildId: "Guild ID",
    colMatchedFaq: "Matched FAQ",
    colMethod: "Method",
    colQuestion: "Question",
    colResponseMs: "Response (ms)",
    empty: "No question logs recorded yet.",
    notFoundChip: "Not found",
    recentTitle: "Recent Logs",
    subtitle: "Recent student questions asked via /ask and natural Q&A.",
    title: "Question Logs",
    totalChip: "Total"
  },
  drafts: {
    bulkApprove: "Bulk approve",
    bulkReject: "Bulk reject",
    colCategory: "Category",
    colConfidence: "Confidence",
    colQuestion: "Question",
    colSelect: "Select",
    colSource: "Source",
    colStatus: "Status",
    duplicateLabel: "duplicate",
    empty: "No draft FAQs found.",
    importBtn: "Import",
    subtitle: "AI-generated entries wait here until admin review.",
    title: "Draft FAQs"
  },
  import: {
    aiDesc: "Upload a source or provide a URL to generate draft FAQs for review.",
    aiTitle: "AI Source Import",
    csvDesc: "Upload prepared verified FAQ rows into Supabase.",
    csvTitle: "FAQ CSV Import",
    subtitle: "Create draft FAQs from sources or import prepared verified FAQ rows.",
    title: "Import"
  },
  settings: {
    allowedDomains: "Allowed Email Domains (comma-separated)",
    autoPromoteEnabled: "Enable annual auto-promotion (Cloudflare Worker cron)",
    autoPromoteMonth: "Auto-Promote Month (1–12, default 6 = June)",
    bulkPromoteCheckbox:
      "I confirm I want to promote all eligible approved Dek CMU students up one year level right now (e.g. Year 1 → Year 2).",
    bulkPromoteSubmit: "Promote Years Now (Manual Run)",
    dekCmuRoleId: "Dek CMU Role ID",
    domainAddBtn: "+ Add Domain",
    domainAddTitle: "Add Partner University / Organization Domain",
    domainAllowFaculty: "CMU Faculty/Year",
    domainColActions: "Actions",
    domainColDomain: "Email Domain",
    domainColFaculty: "CMU Faculty/Year",
    domainColLabel: "Role Label",
    domainColRoleId: "Discord Role ID",
    domainColStatus: "Status",
    domainDeleteBtn: "Delete",
    domainDesc:
      "Map specific email domains to custom Discord roles (e.g., @cmu.ac.th → Dek CMU, @chula.ac.th → Dek CU). Pre-configure future partners on Standby and enable anytime.",
    domainEnabled: "Enabled",
    domainMigrationNotice:
      "Note: Please run migration 20261226000000_add_email_domain_rules.sql in Supabase SQL Editor before saving custom domain rules.",
    domainStandby: "Standby",
    domainTitle: "Email Domains & Partner Universities",
    errorBanner: "Failed to save settings",
    facultyCluster: "Cluster",
    facultyCode: "Code",
    facultyMappingHeader: "Discord Role ID / Channel ID / Official Website",
    facultyName: "Name (TH / EN)",
    facultyTitle: "CMU Official Faculties, Colleges & Institutes",
    guildConfigTitle: "Discord Guild Verification Config",
    guildId: "Guild ID",
    lastPromotedPrefix: "Last promoted academic year: BE",
    notPromotedYet: "Not auto-promoted yet.",
    outsiderAutoApprove: "Auto-approve Outsiders (100% automated, no admin wait)",
    outsiderRoleId: "Outsider Role ID",
    pm25AlertThreshold: "PM2.5 Alert Threshold (µg/m³)",
    pm25ChannelId: "PM2.5 Daily Report Channel ID",
    saveGuildBtn: "Save Guild Settings",
    saveYearBtn: "Save Year-Level Settings",
    staffRoleId: "Staff Role ID (for Ticket access & ping)",
    subtitle:
      "Configure Discord Role/Channel IDs for automated verification and map all 29 official CMU academic units.",
    successDomainDeleted: "Email domain rule deleted.",
    successDomainSaved: "Email domain & partner role rule saved.",
    successFacultySaved: "Faculty Discord mapping updated.",
    successGuildSaved: "Guild verification settings saved.",
    successYearSaved: "Year-level role mapping & auto-promote settings saved.",
    successYearsPromotedPrefix: "Annual year promotion executed:",
    successYearsPromotedSuffix: "member(s) promoted.",
    tempVoiceCategoryId: "Temp Voice Category ID (VOICE CREATOR)",
    tempVoiceGeneralId: "Temp Voice General Creator Channel ID",
    tempVoiceStudyId: "Temp Voice Study Creator Channel ID",
    ticketCategoryId: "Ticket Category ID (ACTIVE TICKETS)",
    ticketLogChannelId: "Ticket Log Channel ID",
    title: "Guild & Faculty Settings",
    unverifiedRoleId: "Unverified Role ID",
    verifyChannelId: "Verify Channel ID",
    verifyLogChannelId: "Auto-Verification Log Channel ID (Separate)",
    verifyReviewChannelId: "Special Review Channel ID",
    yearDesc:
      "Map Discord Role IDs for student year levels (used by /year, post-verification selection, and the annual auto-promote cron). Standard majors auto-promote up to Year 4; ARCH up to Year 5; MED/DENT/RX/VET up to Year 6 before transitioning to Alumni.",
    yearTitle: "Year-Level Roles & Auto-Promote"
  },
  missing: {
    actionAddAlias: "Add alias",
    actionAddFaq: "Add FAQ",
    actionAddKeyword: "Add keyword",
    actionReviewFaq: "Review FAQ",
    colConfidence: "Confidence",
    colCreated: "Created",
    colMatchedFaq: "Matched FAQ",
    colMethod: "Method",
    colQuestion: "Question",
    colReason: "Reason",
    colSuggestedAction: "Suggested action",
    empty: "No review items found.",
    reasonLowConfidence: "Low confidence",
    reasonNegativeFeedback: "Negative feedback",
    reasonUnanswered: "Unanswered",
    subtitle: "Review unanswered questions, low-confidence matches, and negative feedback.",
    title: "Question review"
  },
  insights: {
    aggregateChip: "Aggregate only",
    colActions: "Actions",
    colCount: "Count",
    colDownVotes: "Down votes",
    colFaq: "FAQ",
    colMatches: "Matches",
    colQuestion: "Question",
    downVotedEmpty: "No down-voted FAQs in this window.",
    downVotedSub: "Feedback down counts tied back to matched FAQ records.",
    downVotedTitle: "Most down-voted FAQs",
    healthTitle: "Health summary",
    matchedEmpty: "No matched FAQs in this window.",
    matchedSub: "Frequently matched verified FAQ records.",
    matchedTitle: "Top matched FAQs",
    metricAnswered: "Answered",
    metricAvgResponse: "Avg response time",
    metricDown: "Feedback down",
    metricLowConfidence: "Low confidence",
    metricNotFound: "Not found",
    metricTotal: "Total questions",
    metricUp: "Feedback up",
    rowsUnit: "rows",
    sincePrefix: "Since",
    subtitle: "Daily health overview from aggregate question logs and feedback for the last 7 days.",
    title: "Q&A Insights",
    unansweredEmpty: "No unanswered questions in this window.",
    unansweredSub: "Grouped by normalized question text.",
    unansweredTitle: "Top unanswered questions"
  },
  freshness: {
    colActions: "Actions",
    colCategory: "Category",
    colLastVerified: "Last verified",
    colPriority: "Priority",
    colQuestion: "Question",
    colReason: "Reason",
    colSource: "Source",
    colStatus: "Status",
    colValidFrom: "Valid from",
    colValidUntil: "Valid until",
    empty: "No freshness issues found.",
    flaggedChip: "flagged",
    markReviewedBtn: "Mark source reviewed",
    queueSub: "Rules: expired valid_until, valid_until within 30 days, or source older than 90 days.",
    queueTitle: "Freshness queue",
    reasonExpired: "Expired",
    reasonExpiringSoon: "Expiring soon",
    reasonStaleSource: "Stale source",
    subtitle: "Find expired, expiring, and stale verified FAQ records before students see old data.",
    successReviewed: "Source review date updated.",
    title: "Source Freshness"
  },
  reviews: {
    aliasLabel: "Alias",
    colAction: "Action",
    colActions: "Actions",
    colConfidence: "Confidence",
    colCreated: "Created",
    colDraft: "Draft",
    colGuild: "Guild",
    colMatchedFaq: "Matched FAQ",
    colMessage: "Message",
    colMethod: "Method",
    colProdFaq: "Production FAQ",
    colQuestion: "Question",
    colReason: "Reason",
    createDraftBtn: "Create draft",
    emptyQueue: "No open review items.",
    historyTitle: "Draft review history",
    importLogsTitle: "Import logs",
    keywordLabel: "Keyword",
    keywordPlaceholder: "Short keyword",
    linkBtn: "Link",
    markReviewedBtn: "Mark reviewed",
    openChip: "open",
    queueSub: "Actions never publish new FAQ records directly.",
    queueTitle: "Question review queue",
    reasonFeedbackDown: "Feedback down",
    reasonLowConfidence: "Low confidence",
    reasonUnanswered: "Unanswered",
    saveAliasBtn: "Save alias",
    saveKeywordBtn: "Save keyword",
    selectFaq: "Select FAQ",
    subtitle: "Triage unanswered questions, low-confidence matches, and down-voted answers.",
    successAlias: "Alias saved or already existed; review item marked reviewed.",
    successKeyword: "Keyword saved or already existed; review item marked reviewed.",
    successLinked: "Question linked to FAQ and marked reviewed.",
    successReviewed: "Review item marked reviewed.",
    title: "Admin Review Queue"
  }
};

export function getDictionary(lang: AdminLang): AdminDictionary {
  return lang === "en" ? EN_DICT : TH_DICT;
}
