// src/App.jsx
import { Routes, Route, Navigate, useParams, useLocation } from "react-router-dom";
import { Suspense, lazy, useEffect } from "react";
import GlobalDatePicker from "./components/GlobalDatePicker";
import ScannedLinkOpener from "./components/ScannedLinkOpener";
import GlobalTopBar from "./components/TopTools";
import RouteTitle from "./components/RouteTitle";
import GlobalTimePicker from "./components/GlobalTimePicker";
import OutboxBar from "./components/OutboxBar";
// Registers the replay for reports saved without a connection, so a waiting
// report is sent from whichever page is open when the connection is back.
import "./utils/reportOutbox";
import "./pages/industry-kit/log/outboxReplay";
import API_BASE from "./config/api";
import { branchIdFromPath } from "./config/branches";
import { getSecuritySettings, isDeleteAllowedForBranch, refreshSecuritySettings } from "./pages/settings/SecurityControlsTab";
import { clearAppSession } from "./utils/authFetch";
import { isSubscriptionExpired, refreshSubscriptionCache } from "./utils/subscriptionLock";
import { hasSection, branchAllowed, can } from "./utils/perms";
import { isItemAllowed } from "./utils/sectionItems";
import { useInventoryOfficer } from "./pages/workforce/workforceAccess";
import { notify } from './utils/notify';

const SubscriptionExpired = lazy(() => import("./pages/SubscriptionExpired"));
// Free-trial companies: a bar on every screen that nothing is kept (renders nothing otherwise).
const TrialBanner = lazy(() => import("./pages/trial/TrialBanner"));
// A company admin's own subscription + invoices, and the renewal bar that points at it.
const MyBilling = lazy(() => import("./pages/billing/MyBilling"));
const BillingDueBanner = lazy(() => import("./pages/billing/BillingDueBanner"));
// Public: a promo code holder's own page (what the code brought + commission).
const InspectorWeek = lazy(() => import("./pages/public/InspectorWeek"));
const EmailCenter = lazy(() => import("./pages/email-center/EmailCenter"));

// Lazy imports
const Login = lazy(() => import("./pages/Login"));
const NamedDashboard = lazy(() => import("./pages/NamedDashboard"));
const SelectCompany = lazy(() => import("./pages/SelectCompany"));
const GenericIndustryApp = lazy(() => import("./pages/generic/GenericIndustryApp"));
const Inspection = lazy(() => import("./pages/Inspection"));
const InspectionHub = lazy(() => import("./pages/inspection/InspectionHub"));
const InspectionAnnualPlan = lazy(() => import("./pages/inspection/InspectionAnnualPlan"));
const InspectionRanking = lazy(() => import("./pages/inspection/InspectionRanking"));
const InspectionEvidencePublic = lazy(() => import("./pages/InspectionEvidencePublic"));
const DemoRequest = lazy(() => import("./pages/DemoRequest"));
const ReadinessCheck = lazy(() => import("./pages/readiness/ReadinessCheck"));
const Terms = lazy(() => import("./pages/legal/Terms"));
const PaymentResult = lazy(() => import("./pages/legal/PaymentResult"));

// 🔪 قسم الجزار — تسجيل أوزان القطع (كشك، الدخول بالرقم الوظيفي) + العرض
const ButcherHub = lazy(() => import("./pages/butcher/ButcherHub"));
const ButcherLog = lazy(() => import("./pages/butcher/ButcherLog"));
const ButcherView = lazy(() => import("./pages/butcher/ButcherView"));
const ButcherSupervisor = lazy(() => import("./pages/butcher/ButcherSupervisor"));
const ButcherMyWork = lazy(() => import("./pages/butcher/ButcherMyWork"));

// 📦 المخزون — كرت جامع للجزار والتصنيع
const InventoryHub = lazy(() => import("./pages/inventory/InventoryHub"));
const WorkforceHub = lazy(() => import("./pages/workforce/WorkforceHub"));
// 🧬 منظومة تتبع المنتج بالكود — Product Traceability
const ProductTracePage = lazy(() => import("./pages/traceability/ProductTracePage"));
const ColdRooms3D = lazy(() => import("./pages/coldrooms/ColdRooms3D"));
const RecipesPage = lazy(() => import("./pages/recipes/RecipesPage"));
// كتالوج المنتجات — نفس أداة الإعدادات، بمدخل تاني من المخزون
const ProductsCatalogPage = lazy(() => import("./pages/inventory/ProductsCatalogPage"));
const LabelPrintPage = lazy(() => import("./pages/labels/LabelPrintPage"));
const AlertsPage = lazy(() => import("./pages/alerts/AlertsPage"));

// 🏭 وحدة التصنيع — قائمة المواد (BOM)
const MrpHub = lazy(() => import("./pages/mrp/MrpHub"));
const MrpItems = lazy(() => import("./pages/mrp/MrpItems"));
const MrpBom = lazy(() => import("./pages/mrp/MrpBom"));
const MrpAudit = lazy(() => import("./pages/mrp/MrpAudit.jsx"));

const DailyMonitorDashboard = lazy(() =>
  import("./pages/monitor/DailyMonitorDashboard")
);
const QCSReport = lazy(() => import("./pages/monitor/branches/QCSReport"));
/* 📱 QCS cooler quick entry — the page behind the QR sticker on each unit */
const QcsCoolerQuick = lazy(() => import("./pages/monitor/branches/qcs/QcsCoolerQuick"));
const BranchTempQuick = lazy(() => import("./pages/monitor/branches/qcs/BranchTempQuick"));
const Pos19KitchenQuick = lazy(() => import("./pages/monitor/branches/pos19/Pos19KitchenQuick"));
const FTR1TastingPhone = lazy(() => import("./pages/monitor/branches/ftr1/FTR1TastingPhone"));
const FTR1TastingPublic = lazy(() => import("./pages/monitor/branches/ftr1/FTR1TastingPublic"));

// 🆕 Internal Audit – Reports Viewer
const InternalAuditReportsView = lazy(() =>
  import("./pages/monitor/InternalAuditReportsView")
);

const POS19Layout = lazy(() =>
  import("./pages/monitor/branches/pos19/POS19Layout")
);
const POS24Layout = lazy(() =>
  import("./pages/monitor/branches/pos24/POS24Layout")
);
const POS26Layout = lazy(() =>
  import("./pages/monitor/branches/pos26/POS26Layout")
);
const POS15Layout = lazy(() =>
  import("./pages/monitor/branches/pos15/POS15Layout")
);

// 🆕 POS 6 — إدخال (Production-style hub)
const POS6Hub = lazy(() =>
  import("./pages/monitor/branches/pos6/POS6Hub")
);

// 🆕 POS 6 — عرض التقارير (Viewer)
const POS6ReportsView = lazy(() =>
  import("./pages/monitor/branches/pos6/POS6ReportsView")
);

// 🆕 ✅ POS 10 — التبويبات (إدخال)
const POS10Layout = lazy(() =>
  import("./pages/monitor/branches/pos10/POS10Layout")
);

// 🆕 ✅ POS 10 — عرض التقارير (Viewer)
const POS10ReportsView = lazy(() =>
  import("./pages/monitor/branches/pos10/POS10ReportsView")
);

// 🆕 ✅ POS 11 — إدخال
const POS11Layout = lazy(() =>
  import("./pages/monitor/branches/pos11/POS11Layout")
);

// 🆕 ✅ POS 11 — عرض (Views Tabs)
const POS11ReportsViewLayout = lazy(() =>
  import("./pages/monitor/branches/pos11/POS11ReportsViewLayout")
);

// 🆕 ✅ POS 19 — Viewer Hub
const POS19DailyView = lazy(() =>
  import("./pages/monitor/branches/pos19/POS19DailyView")
);

// ✅ إدخال + عرض FTR1
const FTR1Report = lazy(() =>
  import("./pages/monitor/branches/ftr1/FTR1Report")
);
const FTR1ReportView = lazy(() =>
  import("./pages/monitor/branches/ftr1/FTR1ReportView")
);

// ✅ إدخال + عرض FTR2
const FTR2Report = lazy(() =>
  import("./pages/monitor/branches/ftr2/FTR2Report")
);
const FTR2ReportView = lazy(() =>
  import("./pages/monitor/branches/ftr2/FTR2ReportView")
);

const OHCHub = lazy(() => import("./pages/ohc/OHCHub"));
const OHCUploadPage = lazy(() => import("./pages/ohc/OHCUploadPage"));
const OHCViewPage = lazy(() => import("./pages/ohc/OHCViewPage"));
const ComplaintNumberBackfill = lazy(() => import("./pages/admin/ComplaintNumberBackfill"));
const AIAssistant    = lazy(() => import("./pages/AIAssistant"));

const QCSRawMaterialInspection = lazy(() =>
  import("./pages/monitor/branches/shipment_recc/QCSRawMaterialInspection")
);
const QCSRawMaterialView = lazy(() =>
  import("./pages/admin/QCSRawMaterialView")
);

// 🆕 ✅ تقرير عام موحّد (All Reports Summary)
const AllReportsView = lazy(() => import("./pages/admin/AllReportsView"));

const Returns = lazy(() => import("./pages/Returns"));
const ReturnView = lazy(() => import("./pages/ReturnView"));
const BrowseReturns = lazy(() => import("./pages/BrowseReturns"));
const ReturnsMenu = lazy(() => import("./ReturnsMenu"));
// 📨 Quality Complaints (branch + supplier) — hubs, list, form, view
const ComplaintsHub      = lazy(() => import("./pages/complaints/ComplaintsHub"));
const ComplaintsListPage = lazy(() => import("./pages/complaints/ComplaintsListPage"));
const ComplaintFormPage  = lazy(() => import("./pages/complaints/ComplaintFormPage"));
const ComplaintViewPage  = lazy(() => import("./pages/complaints/ComplaintViewPage"));

// ✅🆕 ENOC Returns (Input + Browse)
const ENOCReturnsInput = lazy(() => import("./pages/ENOC/ENOCReturnsInput"));
const ENOCReturnsBrowse = lazy(() => import("./pages/ENOC/ENOCReturnsBrowse"));

// ✅🆕 ENOC Returns (NEW Browse View Only - Red/Green)
const ENOCReturnsBrowseMenuView = lazy(() =>
  import("./pages/ENOC/ENOCReturnsBrowseMenuView")
);

// ✅🆕 Destroyed Materials / سجل إعدام المواد (Input + Browse)
const DestructionInput = lazy(() => import("./pages/Destruction/DestructionInput"));
const DestructionBrowse = lazy(() => import("./pages/Destruction/DestructionBrowse"));

// ✅🆕 Odoo monthly disposal log — import + reconciliation against our register
const DisposalLogImport = lazy(() => import("./pages/Destruction/DisposalLog/DisposalLogImport"));
const DisposalLogCompare = lazy(() => import("./pages/Destruction/DisposalLog/DisposalLogCompare"));

const KPIDashboard = lazy(() => import("./pages/KPIDashboard"));
const CalendarPage = lazy(() => import("./pages/calendar/CalendarPage"));

// ✅ تم الإبقاء فقط على الإدخال والتقارير
const FinishedProductEntry = lazy(() =>
  import("./pages/finished/FinishedProductEntry")
);
const FinishedProductReports = lazy(() =>
  import("./pages/finished/FinishedProductReports")
);
const FinishedProductHub = lazy(() =>
  import("./pages/finished/FinishedProductHub")
);

// 🆕 سيارات — Hub + sub-pages
const CarsHub               = lazy(() => import("./pages/car/CarsHub"));
const CarsLoadingPage       = lazy(() => import("./pages/car/pages/LoadingLogPage"));
const CarsCleaningPage      = lazy(() => import("./pages/car/pages/CleaningPage"));
const CarsLoadingReports    = lazy(() => import("./pages/car/pages/LoadingReportsPage"));
const CarsCleaningReports   = lazy(() => import("./pages/car/pages/CleaningReportsPage"));
const CarsFleetKPI          = lazy(() => import("./pages/car/pages/FleetKPI"));
const CarsDriverTrip        = lazy(() => import("./pages/car/pages/DriverTrip"));
const CarsDriverQr          = lazy(() => import("./pages/car/pages/DriverQrStickers"));

// ✅✅✅ 🆕 موافقات السيارات (Input + View)
const CarApprovalsInput = lazy(() => import("./pages/car/pages/Approvals"));
const CarApprovalsView = lazy(() => import("./pages/car/pages/ApprovalsView"));

// 🆕 صيانة
const MaintenanceRequests = lazy(() =>
  import("./pages/maintenance/MaintenanceRequests")
);
const MaintenanceHome = lazy(() =>
  import("./pages/maintenance/MaintenanceHome")
);
const BrowseMaintenanceRequests = lazy(() =>
  import("./pages/maintenance/BrowseMaintenanceRequests")
);

// 🆕 🍖 Meat Daily
const MeatDailyInput = lazy(() => import("./pages/MeatDailyInput"));
const MeatDailyView = lazy(() => import("./pages/MeatDailyView"));
const BrowseMeatDaily = lazy(() => import("./pages/BrowseMeatDaily"));

/* 🆕 Production */
const ProductionHub = lazy(() =>
  import("./pages/monitor/branches/production/ProductionHub")
);
const PersonalHygienePRDInput = lazy(() =>
  import("./pages/monitor/branches/production/PersonalHygienePRDInput")
);
const CleaningChecklistPRDInput = lazy(() =>
  import("./pages/monitor/branches/production/CleaningChecklistPRDInput")
);
const PRDDefrostingRecordInput = lazy(() =>
  import("./pages/monitor/branches/production/PRDDefrostingRecordInput")
);

// 🆕 ✅ عرض تقارير الإنتاج
const PRDReportsView = lazy(() =>
  import("./pages/monitor/branches/production/PRDReportsView")
);

/* 🆕 مرتجعات الزبائن */
const CustomerReturns = lazy(() => import("./pages/CustomerReturns"));
const CustomerReturnView = lazy(() => import("./pages/CustomerReturnView"));
const BrowseCustomerReturns = lazy(() =>
  import("./pages/BrowseCustomerReturns")
);

// 🆕 ✅ عرض تقارير POS 15 (التبويبات)
const POS15ReportsView = lazy(() =>
  import("./pages/monitor/branches/pos15/POS15ReportsView")
);

// 🆕 ✅ عرض تقارير النظافة الشخصية POS 15
const POS15PersonalHygieneView = lazy(() =>
  import("./pages/monitor/branches/pos15/POS15PersonalHygieneView")
);

// 🆕 ✅ Fresh Chicken (عرض + إدخال)
const FreshChickenReportsView = lazy(() =>
  import("./pages/monitor/branches/qcs/FreshChickenReportsView")
);
const FreshChickenInter = lazy(() =>
  import("./pages/monitor/branches/qcs/FreshChickenInter")
);

/* 🆕 ✅ QCS — تبويبات عرض فقط (الجديدة) */
const QCSReportsView = lazy(() =>
  import("./pages/monitor/branches/qcs/QCSReportsView")
);

/* 🆕 🧾 Inventory Daily (Store) — إدخال + عرض */
const InventoryDailyInput = lazy(() =>
  import("./pages/store/InventoryDailyInput")
);
const InventoryDailyBrowse = lazy(() =>
  import("./pages/store/InventoryDailyBrowse")
);

// 🆕 🎓 Training Certificates – BFS / PIC / EFST
const TrainingCertHub = lazy(() =>
  import("./pages/BFSPICEFST/TrainingCertHub")
);
const TrainingCertificatesUpload = lazy(() =>
  import("./pages/BFSPICEFST/TrainingCertificatesUpload")
);
const TrainingCertificatesView = lazy(() =>
  import("./pages/BFSPICEFST/TrainingCertificatesView")
);

// 🆕 📘 ISO 22000 & HACCP Hub
const HaccpIsoMenu = lazy(() =>
  import("./pages/haccp-iso/HaccpIsoMenu")
);

// 🕵️ Audit Trail — admin-only viewer of all edits/deletes across the system
const AuditTrailView = lazy(() =>
  import("./pages/haccp-iso/AuditTrail/AuditTrailView")
);

// 📕 HACCP Manual — Master Reference Document
const FSMSManualView = lazy(() =>
  import("./pages/haccp-iso/FSMSManual/FSMSManualView")
);

// 📊 HACCP Linkage Dashboard
const HaccpDashboard = lazy(() =>
  import("./pages/haccp-iso/HaccpDashboard/HaccpDashboard")
);

// 📋 Management Review Meeting (MRM)
const MRMInput = lazy(() => import("./pages/haccp-iso/MRM/MRMInput"));
const MRMView  = lazy(() => import("./pages/haccp-iso/MRM/MRMView"));

// 🔍 Internal Audit
const InternalAuditInput = lazy(() => import("./pages/haccp-iso/InternalAudit/InternalAuditInput"));
const InternalAuditView  = lazy(() => import("./pages/haccp-iso/InternalAudit/InternalAuditView"));

// 🌡️ Calibration Log
const CalibrationInput = lazy(() => import("./pages/haccp-iso/Calibration/CalibrationInput"));
const CalibrationView  = lazy(() => import("./pages/haccp-iso/Calibration/CalibrationView"));

// 🌡 Internal Calibration Log (in-house ice-point/boiling/master-probe checks)
const InternalCalibrationInput = lazy(() => import("./pages/haccp-iso/InternalCalibration/InternalCalibrationInput"));
const InternalCalibrationView  = lazy(() => import("./pages/haccp-iso/InternalCalibration/InternalCalibrationView"));

// 📞 Customer Complaints (ISO 7.4 + 9.1.2)
const CustomerComplaintInput = lazy(() => import("./pages/haccp-iso/CustomerComplaints/CustomerComplaintInput"));
const CustomerComplaintView  = lazy(() => import("./pages/haccp-iso/CustomerComplaints/CustomerComplaintView"));

// 📢 FSMS Communication Matrix / Log (ISO 7.4)
const CommunicationLogInput = lazy(() => import("./pages/haccp-iso/CommunicationLog/CommunicationLogInput"));
const CommunicationLogView  = lazy(() => import("./pages/haccp-iso/CommunicationLog/CommunicationLogView"));

// 🎯 FSMS Objectives (ISO 6.2)
const ObjectivesInput = lazy(() => import("./pages/haccp-iso/Objectives/ObjectivesInput"));
const ObjectivesView  = lazy(() => import("./pages/haccp-iso/Objectives/ObjectivesView"));

// 📚 Document Master Register (ISO 7.5)
const DocumentRegisterInput = lazy(() => import("./pages/haccp-iso/DocumentRegister/DocumentRegisterInput"));
const DocumentRegisterView  = lazy(() => import("./pages/haccp-iso/DocumentRegister/DocumentRegisterView"));

const LegalRegisterInput = lazy(() => import("./pages/haccp-iso/LegalRegister/LegalRegisterInput"));
const LegalRegisterView  = lazy(() => import("./pages/haccp-iso/LegalRegister/LegalRegisterView"));
const ExternalDocumentsView = lazy(() => import("./pages/haccp-iso/ExternalDocuments/ExternalDocumentsView"));

// 📜 Food Safety Policy (ISO 5.2)
const FoodSafetyPolicyView = lazy(() => import("./pages/haccp-iso/FoodSafetyPolicy/FoodSafetyPolicyView"));
// 📜 Site Certificates (ISO 22000 / HACCP per certified site)
const SiteCertificates = lazy(() => import("./pages/haccp-iso/SiteCertificates"));
// 🕌 Halal Assurance (HAMS) — manual, team, meetings, halal records
const HalalAssuranceView = lazy(() => import("./pages/haccp-iso/HalalAssurance/HalalAssuranceView"));

// 🚨 Real Product Recall (ISO 8.9.5)
const RealRecallInput = lazy(() => import("./pages/haccp-iso/RealRecall/RealRecallInput"));
const RealRecallView  = lazy(() => import("./pages/haccp-iso/RealRecall/RealRecallView"));
const ProductWithdrawalInput = lazy(() => import("./pages/haccp-iso/ProductWithdrawal/ProductWithdrawalInput"));
const ProductWithdrawalView  = lazy(() => import("./pages/haccp-iso/ProductWithdrawal/ProductWithdrawalView"));

// 🌱 Continual Improvement Log (ISO 10.2)
const ContinualImprovementInput = lazy(() => import("./pages/haccp-iso/ContinualImprovement/ContinualImprovementInput"));
const ContinualImprovementView  = lazy(() => import("./pages/haccp-iso/ContinualImprovement/ContinualImprovementView"));

// 🪟 Glass & Brittle Plastic Register (Policy 2 + ISO 8.2 PRP)
const GlassRegisterInput = lazy(() => import("./pages/haccp-iso/GlassRegister/GlassRegisterInput"));
const GlassRegisterView  = lazy(() => import("./pages/haccp-iso/GlassRegister/GlassRegisterView"));

// 🚨 Emergency Preparedness (ISO 8.4) — module retired; drills are now recorded
// only in HSE F-16 Evacuation Drills (/hse/evacuation-drills). Old routes redirect.

// 💧 Potable Water & Ice Testing Log (ISO 8.2.4c)
const WaterTestingInput = lazy(() => import("./pages/haccp-iso/WaterTesting/WaterTestingInput"));
const WaterTestingView  = lazy(() => import("./pages/haccp-iso/WaterTesting/WaterTestingView"));

// 🎯 FSMS Risk Register (ISO 6.1 — closes SGS Stage 2 Major NC #2)
const RiskRegisterView = lazy(() => import("./pages/haccp-iso/RiskRegister/RiskRegisterView"));

// 🛡️ Food Defense Plan — TACCP / VACCP (ISO 8.5.1.5.2 + PAS 96 + FSMA 21 CFR 121)
const FoodDefenseView = lazy(() => import("./pages/haccp-iso/FoodDefense/FoodDefenseView"));

// 💡 FSMS Opportunity Register (ISO 6.1 — actions to address risks AND opportunities)
const OpportunityRegisterView = lazy(() => import("./pages/haccp-iso/OpportunityRegister/OpportunityRegisterView"));

// 🔄 FSMS Change Management Log (ISO 6.3 — Planning of Changes)
const ChangeManagementLogView = lazy(() => import("./pages/haccp-iso/ChangeManagementLog/ChangeManagementLogView"));

// 🆕 📦 Product Details Input
/* 🍽️ Kitchen (المطبخ) — sub-hub inside HACCP / ISO */
const KitchenHub = lazy(() => import("./pages/haccp-iso/Kitchen/KitchenHub"));
const MenuNutritionHub = lazy(() =>
  import("./pages/haccp-iso/Kitchen/MenuNutrition/MenuNutritionHub")
);
const MenuNutritionInput = lazy(() =>
  import("./pages/haccp-iso/Kitchen/MenuNutrition/MenuNutritionInput")
);
const MenuNutritionView = lazy(() =>
  import("./pages/haccp-iso/Kitchen/MenuNutrition/MenuNutritionView")
);
const KitchenHaccpManual = lazy(() =>
  import("./pages/haccp-iso/Kitchen/HaccpManual/KitchenHaccpManual")
);
const MenuBookletPublic = lazy(() =>
  import("./pages/haccp-iso/Kitchen/MenuNutrition/MenuBookletPublic")
);

const ProductDetailsHub = lazy(() =>
  import("./pages/haccp-iso/ProductDetailsHub")
);

const ProductDetailsInput = lazy(() =>
  import("./pages/haccp-iso/ProductDetailsInput")
);

// 🆕 📦 Product Details View (saved products)
const ProductDetailsView = lazy(() =>
  import("./pages/haccp-iso/ProductDetailsView")
);

// ✅ 🆕 Licenses & Contracts Input
const LicensesContractsInput = lazy(() =>
  import("./pages/haccp-iso/LicensesAndContracts/LicensesContractsInput")
);

// ✅ 🆕 Licenses & Contracts View
const LicensesContractsView = lazy(() =>
  import("./pages/haccp-iso/LicensesAndContracts/LicensesContractsView")
);

// ✅ 🆕 Municipality Inspection (Input + View)
const MunicipalityInspectionInput = lazy(() =>
  import("./pages/haccp-iso/MunicipalityInspectionInput")
);
const MunicipalityInspectionView = lazy(() =>
  import("./pages/haccp-iso/MunicipalityInspectionView")
);

// ✅🆕 Supplier Approval / Evaluation (PDF Literal Form)
const SupplierApproval = lazy(() =>
  import("./pages/haccp-iso/SupplierApproval/SupplierApproval")
);

// ✅🆕 Supplier Evaluation Hub (PARENT PAGE)
const SupplierEvaluationHub = lazy(() =>
  import("./pages/haccp-iso/SupplierApproval/SupplierEvaluationHub")
);

// ✅🆕 Supplier Evaluation Create (Generate link)
const SupplierEvaluationCreate = lazy(() =>
  import("./pages/haccp-iso/SupplierApproval/SupplierEvaluationCreate")
);

// ✅🆕 Supplier Evaluation Results (SUBMITTED)
const SupplierEvaluationResults = lazy(() =>
  import("./pages/haccp-iso/SupplierApproval/SupplierEvaluationResults")
);

// ✅🆕 Supplier Sent Links Tracker (sent / submitted / pending)
const SupplierSentLinks = lazy(() =>
  import("./pages/haccp-iso/SupplierApproval/SupplierSentLinks")
);

// ✅🆕 Supplier Performance (Scorecard + Trend Analysis)
const SupplierPerformance = lazy(() =>
  import("./pages/haccp-iso/SupplierApproval/SupplierPerformance")
);

// ✅🆕 Public Supplier Page (token)
const SupplierEvaluationPublic = lazy(() =>
  import("./pages/haccp-iso/SupplierApproval/SupplierEvaluationPublic")
);
// Public: the supplier uploads the documents QA asked for (token link)
const SupplierDocsUpload = lazy(() =>
  import("./pages/haccp-iso/SupplierApproval/SupplierDocsUpload")
);

/* ✅🆕 التدريب الداخلي (جلسات تدريب + إنشاء + قائمة) */
const TrainingHome = lazy(() => import("./pages/training/TrainingHome"));
const TrainingSessionCreate = lazy(() =>
  import("./pages/training/TrainingSessionCreate")
);
const TrainingSessionsList = lazy(() =>
  import("./pages/training/TrainingSessionsList")
);
// ✅🆕 خطة التدريب السنوية (مصفوفة فروع × أشهر)
const TrainingAnnualPlan = lazy(() =>
  import("./pages/training/TrainingAnnualPlan")
);

// ✅🆕 صفحة المتدرّب (رابط/QR)
const TrainingQuizLink = lazy(() => import("./pages/training/TrainingQuizLink"));

// ✅🆕 Certificate Verification (public QR scan page)
const TrainingCertVerify = lazy(() => import("./pages/training/TrainingCertVerify"));
// 🍰 Confectionery's own copies (public quiz + certificate check)
const SweetsTrainingQuizLink = lazy(() => import("./companies/exaltis/training/TrainingQuizLink"));
const SweetsTrainingCertVerify = lazy(() => import("./companies/exaltis/training/TrainingCertVerify"));
// ✅🆕 Training Gap Analysis
const TrainingGapAnalysis = lazy(() => import("./pages/training/TrainingGapAnalysis"));
// 🛠️ Training Admin
const TrainingAdmin = lazy(() => import("./pages/training/TrainingAdmin"));

// ✅ 🆕 SOP & sSOP Page
const SopSsopPage = lazy(() =>
  import("./pages/haccp-iso/SOP/SopSsopPage")
);

// ⚙️ Settings (Backup / Restore)
const SettingsPage = lazy(() => import("./pages/settings/SettingsPage"));

// ⏰ Expiry Center — لوحة موحّدة لكل تواريخ الانتهاء
const ExpiryCenter = lazy(() => import("./pages/admin/ExpiryCenter"));

// 🔄 Mock Recall — تمرين السحب الوهمي (HACCP/ISO 22000)
const MockRecallInput    = lazy(() => import("./pages/haccp-iso/MockRecall/MockRecallInput"));
const MockRecallView     = lazy(() => import("./pages/haccp-iso/MockRecall/MockRecallView"));
const MockRecallSettings = lazy(() => import("./pages/haccp-iso/MockRecall/MockRecallSettings"));

// 🎯 CCP Monitoring — مراقبة نقاط التحكم الحرجة
const CCPInput    = lazy(() => import("./pages/haccp-iso/CCPMonitoring/CCPInput"));
const CCPView     = lazy(() => import("./pages/haccp-iso/CCPMonitoring/CCPView"));
const CCPSettings = lazy(() => import("./pages/haccp-iso/CCPMonitoring/CCPSettings"));

// 🦺 HSE — Health, Safety & Environment
const HSEHub                   = lazy(() => import("./pages/hse/HSEHub"));
const HSECompanyProfile        = lazy(() => import("./pages/hse/HSECompanyProfile"));
const HSEPolicies              = lazy(() => import("./pages/hse/HSEPolicies"));
const HSERiskRegister          = lazy(() => import("./pages/hse/HSERiskRegister"));
const HSESOPs                  = lazy(() => import("./pages/hse/HSESOPs"));
const HSEIncidentReport        = lazy(() => import("./pages/hse/HSEIncidentReport"));
const HSEWorkPermit            = lazy(() => import("./pages/hse/HSEWorkPermit"));
const HSEMonthlySafetyReport   = lazy(() => import("./pages/hse/HSEMonthlySafetyReport"));
const HSENCR                   = lazy(() => import("./pages/hse/HSENCR"));
const HSEFireEquipment         = lazy(() => import("./pages/hse/HSEFireEquipment"));
const HSEToolboxMeeting        = lazy(() => import("./pages/hse/HSEToolboxMeeting"));
const HSEEmergencyContacts     = lazy(() => import("./pages/hse/HSEEmergencyContacts"));
const HSEWelfare               = lazy(() => import("./pages/hse/HSEWelfare"));
const HSEForkliftInspection    = lazy(() => import("./pages/hse/HSEForkliftInspection"));
const HSECleaningLog           = lazy(() => import("./pages/hse/HSECleaningLog"));
const HSESwabsLog              = lazy(() => import("./pages/hse/HSESwabsLog"));
const HSEPestControl           = lazy(() => import("./pages/hse/HSEPestControl"));
const HSEEquipmentMaintenance  = lazy(() => import("./pages/hse/HSEEquipmentMaintenance"));
const HSEEvacuationDrills      = lazy(() => import("./pages/hse/HSEEvacuationDrills"));
const HSEPPELog                = lazy(() => import("./pages/hse/HSEPPELog"));
const HSEWasteLog              = lazy(() => import("./pages/hse/HSEWasteLog"));
const HSECAPATracker           = lazy(() => import("./pages/hse/HSECAPATracker"));
const HSELicenses              = lazy(() => import("./pages/hse/HSELicenses"));
const HSEKPIs                  = lazy(() => import("./pages/hse/HSEKPIs"));

/** حماية المسارات الخاصة */
/** Redirects /old-path/t/:token → /new-path/:token preserving the real token value */
function TokenRedirect({ to }) {
  const { token } = useParams();
  return <Navigate to={`${to}/${encodeURIComponent(token || "")}`} replace />;
}

const DEFAULT_SESSION_MAX_MS = 8 * 60 * 60 * 1000;
/* "Keep me signed in" on the login page: the session lasts as long as the
   server's token (utils/token.cjs DEFAULT_TTL_SECONDS = 7 days). */
const REMEMBER_SESSION_MAX_MS = 7 * 24 * 60 * 60 * 1000;

/* In-app subscription lock — see utils/subscriptionLock.js. Refreshed on
   boot for the signed-in account's own company; Login.jsx seeds it. */
function useSubscriptionFetch() {
  useEffect(() => { refreshSubscriptionCache(API_BASE); }, []);
}

/* Platform security controls come from the server; the local copy is a
   cache. Refreshed on navigation at most every 10 minutes (and right after
   sign-in, when the cache was wiped) — user-driven, never a timer, so an
   idle tab never keeps the database awake. */
const SECURITY_REFRESH_MS = 10 * 60 * 1000;
let lastSecurityRefresh = 0;
function useSecuritySettingsFetch() {
  const location = useLocation();
  useEffect(() => {
    let cached = null;
    try { cached = localStorage.getItem("appSecuritySettings"); } catch (err) { console.warn("App.jsx: ignored error", err); /* ignore */  }
    if (cached && Date.now() - lastSecurityRefresh < SECURITY_REFRESH_MS) return;
    lastSecurityRefresh = Date.now();
    refreshSecuritySettings();
  }, [location.pathname]);
}

function getSessionMaxMs(user) {
  if (user?.remember) return REMEMBER_SESSION_MAX_MS;
  try {
    const hours = Number(getSecuritySettings().sessionTimeoutHours);
    if (!Number.isFinite(hours) || hours <= 0) return DEFAULT_SESSION_MAX_MS;
    return Math.min(Math.max(hours, 1), 24) * 60 * 60 * 1000;
  } catch {
    return DEFAULT_SESSION_MAX_MS;
  }
}

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("currentUser") || "{}");
  } catch {
    return {};
  }
}

/* allowExpired: the page a lapsed company needs in order to pay (/my-billing)
   stays open to a session that is already signed in. */
/* The one top bar (GlobalTopBar): shown on every page of a signed-in account.
   Never on the sign-in page (/), on the public pages (demo request, inspector
   week, supplier and training links, certificate checks) or on the printed
   driver QR sheet. Mounted once here, so no page renders it. */
const NO_TOP_BAR_PATHS = [
  /^\/$/,
  /^\/demo(\/|$)/,
  /^\/inspector\//,
  /^\/inspection\/evidence\//,
  /^\/t\//,
  /^\/training\/(quiz\/[^/]+|verify)$/,
  /^\/sweets-training\/(quiz\/[^/]+|verify)$/,
  /^\/supplier-approval\//,
  /^\/supplier-evaluation\//,
  /^\/car\/driver-qr$/,
];
function TopBarGate() {
  const { pathname } = useLocation();
  if (NO_TOP_BAR_PATHS.some((re) => re.test(pathname))) return null;
  let signedIn = false;
  try {
    const raw = localStorage.getItem("currentUser");
    const user = raw ? JSON.parse(raw) : null;
    signedIn = !!user && Date.now() - (user.loginAt || 0) < getSessionMaxMs(user);
  } catch {
    signedIn = false;
  }
  return signedIn ? <GlobalTopBar /> : null;
}

function ProtectedRoute({ children, allowExpired = false }) {
  const { pathname } = useLocation();
  let isAuthed = false;
  let isSuperAdmin = false;
  let industry = "meat";
  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem("currentUser") : null;
    if (raw) {
      const user = JSON.parse(raw);
      const age  = Date.now() - (user?.loginAt || 0);
      if (user && age < getSessionMaxMs(user)) {
        isAuthed     = true;
        isSuperAdmin = user.isSuperAdmin || false;
        industry     = user.companyIndustry || "meat";
      } else {
        clearAppSession();
      }
    }
  } catch {
    isAuthed = false;
  }
  if (!isAuthed) {
    // A QR sticker scanned while signed out: come back to it after the sign-in.
    if (pathname.startsWith("/monitor/qcs/coolers/quick") || pathname.startsWith("/monitor/branch-temp/") || pathname.startsWith("/monitor/pos19-quick") || pathname.startsWith("/monitor/ftr1-tasting/") || pathname.startsWith("/monitor/ftr2-tasting/") || pathname.startsWith("/car/driver/")) {
      try { sessionStorage.setItem("afterLoginPath", pathname); } catch (err) { console.warn("App.jsx: ignored error", err); }
    }
    return <Navigate to="/" replace />;
  }
  if (isSubscriptionExpired() && !isSuperAdmin && !allowExpired) return <Navigate to="/subscription-expired" replace />;
  /* Company separation: an account of any company that is not on the meat
     system (sweets, restaurant, supermarket, warehouse, manufacturing…) lives
     ONLY inside /company-app. Every other protected route is the Al Mawashi
     system — typing its URL used to open it (with this company's empty data);
     now it bounces back to the account's own app. The server already scopes
     every row to the account's company; this closes the screens as well.
     The super-admin is exempt (it moves between companies on purpose). */
  if (!isSuperAdmin && industry !== "meat" && pathname !== "/company-app" && pathname !== "/my-billing") {
    return <Navigate to="/company-app" replace />;
  }
  return children;
}

/* Section-scoped guard. ProtectedRoute alone only means "signed in", so every
   page behind it was reachable by typing its URL — /admin with its data tools,
   and the /monitor/* entry screens where a wrong account could file reports
   for a branch it was never assigned. Hiding a tile on a hub was never a
   guard. `section` is the same permission the hub tile is drawn from, and
   `branch` additionally pins a route to one branch, matching the per-branch
   filter the hubs already apply. Admins and full-access accounts pass both. */
/* Branch temperature QR pages: the branch comes from the URL, so the guard
   picks the matching branch grant (same rule as each branch's own sheet). */
/* Codes of qcs/BranchTempQuick BRANCH_TEMP — a code missing here bounces to the dashboard. */
const BRANCH_TEMP_IDS = { pos10: "POS 10", pos11: "POS 11", pos15: "POS 15", pos19: "POS 19", ftr1: "FTR 1" };
function BranchTempRoute() {
  const { branch } = useParams();
  const id = BRANCH_TEMP_IDS[String(branch || "").toLowerCase()];
  if (!id) return <Navigate to="/named-dashboard" replace />;
  return (
    <SectionRoute section="daily" branch={id}>
      <BranchSuspense><BranchTempQuick /></BranchSuspense>
    </SectionRoute>
  );
}

/* /recipes lived on the dashboard for a day — keep old links (and ?code=) working. */
function RecipesRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/haccp-iso/kitchen/recipes${search}`} replace />;
}

function SectionRoute({ section, branch, item, children }) {
  const allowed =
    hasSection(section) &&
    (!branch || branchAllowed(section, branch)) &&
    // `item` = بند واحد جوّا القسم (متل "settings.products"). بيخلّي المسار
    // يتبع نفس القائمة اللي بتتحكم بالكرت، فما بيصير كرت مخفي ورابط مفتوح.
    (!item || isItemAllowed(section, item));
  return (
    <ProtectedRoute>
      {allowed ? children : <Navigate to="/named-dashboard" replace />}
    </ProtectedRoute>
  );
}

/**
 * حارس صفحات المخزون.
 *
 * نفس فحص `SectionRoute`، زائد بوابة «مسؤول المخزون»: دور بالقوى العاملة
 * بيعطي صلاحيات كاملة داخل كرت المخزون وحده. ولأن الدور بيجي من سجل بيتحمّل
 * من الشبكة، منستنّى جوابه بدل ما نرفض — الرفض قبل الجواب بيقفل الباب بوجه
 * صاحب الصلاحية أول مرّة بيفتح فيها النظام على جهاز جديد.
 */
function InventoryRoute({ section, sections, item, children }) {
  const { officer, resolved } = useInventoryOfficer();
  // `sections` = a hub that opens if ANY of several cards is granted (the
  // inventory hub: butcher / mrp / workforce / labels).
  const list = sections || [section];
  const byPerm = list.some((s) => hasSection(s)) && (!item || isItemAllowed(section, item));

  if (officer || byPerm) return <ProtectedRoute>{children}</ProtectedRoute>;
  if (!resolved) return <ProtectedRoute><BranchLoader /></ProtectedRoute>;
  return <Navigate to="/named-dashboard" replace />;
}

/* /monitor serves both doors: entering reports ("daily") and viewing them
   ("admin"). Either section opens the hub; each card shows only the buttons
   that account may use. */
function AnySectionRoute({ sections, children }) {
  const allowed = sections.some((s) => hasSection(s));
  return (
    <ProtectedRoute>
      {allowed ? children : <Navigate to="/named-dashboard" replace />}
    </ProtectedRoute>
  );
}

/* `branch` = the branch a view page belongs to. Without it an account limited
   to one branch could open any other branch's reports by typing its URL —
   the /monitor cards hid the button, but the route itself let them in. */
function AdminRoute({ branch, children }) {
  return <SectionRoute section="admin" branch={branch}>{children}</SectionRoute>;
}

/* Training Admin rewrites the question banks, pass marks and certificate
   rules every session uses — viewing training is not enough to open it. */
function TrainingAdminRoute({ children }) {
  return (
    <ProtectedRoute>
      {can("internalTraining", "edit") ? children : <Navigate to="/training" replace />}
    </ProtectedRoute>
  );
}

// ⏳ مؤشر تحميل فوري لصفحات الفروع الثقيلة
// مع v7_startTransition يبقى React على الصفحة القديمة حتى يكتمل تحميل chunk الفرع،
// فيبدو أن الضغط على الفرع "علّق". حدود Suspense جديدة لكل مسار تُظهر اللودر فوراً.
function BranchLoader() {
  return (
    <div
      style={{
        minHeight: "60vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        fontFamily: "Cairo, system-ui, sans-serif",
        background: "linear-gradient(135deg,#f5f3ff,#eff6ff,#ecfdf5)",
      }}
    >
      <style>{`@keyframes branchSpin { to { transform: rotate(360deg); } }`}</style>
      <div
        style={{
          width: 48,
          height: 48,
          border: "4px solid rgba(139,92,246,0.25)",
          borderTopColor: "#8b5cf6",
          borderRadius: "50%",
          animation: "branchSpin .8s linear infinite",
        }}
      />
      <div style={{ fontWeight: 800, color: "#5b21b6" }}>
        جارٍ فتح صفحة الفرع… / Opening branch page…
      </div>
    </div>
  );
}

function BranchSuspense({ children }) {
  return <Suspense fallback={<BranchLoader />}>{children}</Suspense>;
}

// صفحة مؤقتة لأي فرع /monitor/:slug
function BranchMonitorPage() {
  const { slug } = useParams();

  const prettyName = (s) => {
    if (!s) return "";
    if (s.toLowerCase() === "qcs") return "QCS";
    const m = s.match(/^([a-zA-Z]+)(\d+)$/);
    if (m) return `${m[1].toUpperCase()} ${m[2]}`;
    return s.toUpperCase();
  };

  return (
    <div
      style={{
        padding: "2rem",
        direction: "rtl",
        fontFamily: "Cairo, sans-serif",
      }}
    >
      <h2>📝 صفحة تقارير الفرع / Branch Reports Page: {prettyName(slug)}</h2>
      <p>
        هذه صفحة مؤقتة. يمكنك لاحقًا استبدالها بنموذج الفرع الحقيقي. / This is a
        temporary page; you can later replace it with the real branch form.
      </p>
    </div>
  );
}

// 404
function NotFound() {
  return (
    <div style={{ padding: 24, direction: "rtl" }}>
      الصفحة غير موجودة / Page not found
    </div>
  );
}

function useSecurityGuard() {
  const location = useLocation();
  useEffect(() => {
    const sync = () => {
      try {
        // Route-aware: branch pages use their per-branch override; everywhere
        // else falls back to the master switch (branchId = null).
        const settings = getSecuritySettings();
        const user = getCurrentUser();
        const readOnlyActive = !!settings.readOnlyMode && !user.isAdmin && !user.isSuperAdmin;
        const branchId = branchIdFromPath(location.pathname);
        const allowed = isDeleteAllowedForBranch(branchId);
        document.body.classList.toggle("sec-delete-allowed", allowed);
        document.body.classList.toggle("sec-readonly-mode", readOnlyActive);
      } catch {
        document.body.classList.remove("sec-delete-allowed");
        document.body.classList.remove("sec-readonly-mode");
      }
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("app:security-settings-changed", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("app:security-settings-changed", sync);
    };
  }, [location.pathname]);

  useEffect(() => {
    const shouldBlock = () => {
      if (location.pathname === "/" || location.pathname === "/demo" || location.pathname === "/readiness" || location.pathname.startsWith("/settings")) return false;
      const settings = getSecuritySettings();
      const user = getCurrentUser();
      return !!settings.readOnlyMode && !user.isAdmin && !user.isSuperAdmin;
    };

    const blockSubmit = (event) => {
      if (!shouldBlock()) return;
      event.preventDefault();
      event.stopPropagation();
      notify("Read-only mode is active. Create/edit actions are disabled.");
    };

    const blockWriteClick = (event) => {
      if (!shouldBlock()) return;
      const el = event.target?.closest?.("[data-write-action], [data-delete-action]");
      if (!el) return;
      event.preventDefault();
      event.stopPropagation();
      notify("Read-only mode is active. Create/edit/delete actions are disabled.");
    };

    document.addEventListener("submit", blockSubmit, true);
    document.addEventListener("click", blockWriteClick, true);
    return () => {
      document.removeEventListener("submit", blockSubmit, true);
      document.removeEventListener("click", blockWriteClick, true);
    };
  }, [location.pathname]);

  useEffect(() => {
    let timer = null;
    const clear = () => { if (timer) window.clearTimeout(timer); timer = null; };
    const arm = () => {
      clear();
      const settings = getSecuritySettings();
      const minutes = Number(settings.lockScreenMinutes || 0);
      if (!minutes || minutes <= 0 || location.pathname === "/") return;
      timer = window.setTimeout(() => {
        clearAppSession();
        try { sessionStorage.setItem("session_expired_reason", "idle_lock"); } catch (err) { console.warn("App.jsx: ignored error", err); }
        window.location.href = "/";
      }, minutes * 60 * 1000);
    };
    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"];
    arm();
    events.forEach((eventName) => window.addEventListener(eventName, arm, { passive: true }));
    window.addEventListener("storage", arm);
    window.addEventListener("app:security-settings-changed", arm);
    return () => {
      clear();
      events.forEach((eventName) => window.removeEventListener(eventName, arm));
      window.removeEventListener("storage", arm);
      window.removeEventListener("app:security-settings-changed", arm);
    };
  }, [location.pathname]);
}

/* Settings → Employees keeps the edited company register on the server.
   Loaded once per signed-in session (dynamic import: the register module
   pulls the big OHC list, which must not land in the main bundle). */
let employeesLoaded = false;
function useCompanyEmployeesFetch() {
  const location = useLocation();
  useEffect(() => {
    const u = getCurrentUser();
    if (employeesLoaded || !(u.username || u.id)) return;
    employeesLoaded = true;
    import("./utils/companyEmployees")
      .then((m) => m.loadCompanyEmployees())
      .catch(() => { employeesLoaded = false; });
  }, [location.pathname]);
}

export default function App() {
  useSecurityGuard();
  useSubscriptionFetch();
  useSecuritySettingsFetch();
  useCompanyEmployeesFetch();
  return (
    <Suspense
      fallback={
        <div style={{ padding: 24, direction: "rtl" }}>
          جارٍ التحميل… / Loading…
        </div>
      }
    >
      <OutboxBar />
      <Suspense fallback={null}><TrialBanner /></Suspense>
      <Suspense fallback={null}><BillingDueBanner /></Suspense>
      <GlobalDatePicker />
      <ScannedLinkOpener />
      <GlobalTimePicker />
      {/* alerts · entry log · language · text size · day/night — one sticky bar on every signed-in page */}
      <TopBarGate />
      <RouteTitle />
      <Routes>
        {/* الجذر */}
        <Route path="/" element={<Login />} />
        <Route path="/subscription-expired" element={<SubscriptionExpired />} />
        {/* Public: "Request a demo" — no login */}
        <Route path="/demo" element={<DemoRequest />} />
        {/* Public: inspection-readiness check (lead magnet) — no login */}
        <Route path="/readiness" element={<ReadinessCheck />} />
        {/* Subscription terms — public; the card checkout links here */}
        <Route path="/terms" element={<Terms />} />
        {/* Public: where Mamo returns a customer who paid from a sent link */}
        <Route path="/payment-result" element={<PaymentResult />} />
        {/* Public: an outside inspector's QR — last 7 days of one report, read-only (server: routes/inspectorLinks.cjs) */}
        <Route path="/inspector/:token" element={<InspectorWeek />} />
        {/* 💳 A company admin's subscription, invoices and payment receipts */}
        <Route path="/my-billing" element={<ProtectedRoute allowExpired><MyBilling /></ProtectedRoute>} />
        {/* 🔍 Inspection module — the icon opens a hub, not the form directly */}
        <Route
          path="/inspection"
          element={
            <SectionRoute section="inspector">
              <InspectionHub />
            </SectionRoute>
          }
        />
        <Route
          path="/inspection/new"
          element={
            <SectionRoute section="inspector">
              <Inspection />
            </SectionRoute>
          }
        />
        <Route
          path="/inspection/annual-plan"
          element={
            <SectionRoute section="inspector">
              <InspectionAnnualPlan />
            </SectionRoute>
          }
        />
        {/* 🏆 Branch ranking — weighted scorecard; criteria saved per company (inspection_ranking_config) */}
        <Route
          path="/inspection/ranking"
          element={
            <SectionRoute section="inspector">
              <InspectionRanking />
            </SectionRoute>
          }
        />
        <Route path="/inspection/evidence/:token" element={<InspectionEvidencePublic />} />

        {/* 🔪 قسم الجزار */}
        <Route
          path="/butcher"
          element={
            <InventoryRoute section="butcher">
              <ButcherHub />
            </InventoryRoute>
          }
        />
        {/* صفحة الإدخال — بدون تسجيل دخول، الرقم الوظيفي هو التعريف (جهاز مشترك) */}
        <Route path="/butcher/log" element={<ButcherLog />} />
        <Route
          path="/butcher/view"
          element={
            <InventoryRoute section="butcher">
              <ButcherView />
            </InventoryRoute>
          }
        />
        <Route
          path="/butcher/my-work"
          element={
            <InventoryRoute section="butcher">
              <ButcherMyWork />
            </InventoryRoute>
          }
        />
        <Route
          path="/butcher/supervisor"
          element={
            <InventoryRoute section="butcher">
              <ButcherSupervisor />
            </InventoryRoute>
          }
        />

        {/* 🔔 التنبيهات — يكتشفها السيرفر (utils/alertEngine.cjs)؛ كل حساب يرى فروعه */}
        <Route
          path="/alerts"
          element={
            <ProtectedRoute>
              <AlertsPage />
            </ProtectedRoute>
          }
        />

        {/* 📦 المخزون — يجمع الجزار والتصنيع بكرت واحد */}
        <Route
          path="/inventory"
          element={
            <InventoryRoute sections={["butcher", "mrp", "workforce", "labels"]}>
              <InventoryHub />
            </InventoryRoute>
          }
        />

        {/* 🧬 تتبع المنتج — منظومة مستقلّة: كود واحد يعرض رحلة المنتج كاملة */}
        <Route
          path="/product-trace"
          element={
            <SectionRoute section="productTrace">
              <ProductTracePage />
            </SectionRoute>
          }
        />

        {/* 🧊 غرف التبريد 3D — 8 غرف مربوطة بسجل الحرارة والمعايرة */}
        <Route
          path="/cold-rooms"
          element={
            <SectionRoute section="coldRooms">
              <ColdRooms3D />
            </SectionRoute>
          }
        />

        {/* 🍲 العنوان القديم للوصفات — صارت جوّا المطبخ */}
        <Route path="/recipes" element={<RecipesRedirect />} />

        {/* 👥 القوى العاملة — الملاحم والجزارون والمشرفون (وحدة مستقلّة) */}
        <Route
          path="/workforce"
          element={
            <InventoryRoute section="workforce">
              <WorkforceHub />
            </InventoryRoute>
          }
        />
        {/* 📦 كتالوج المنتجات — نفس أداة الإعدادات ← أدوات البيانات، مدخل تاني من
            المخزون. الصلاحية = بند "settings.products" لحاله جوّا قسم الإعدادات،
            مش القسم كامل — فبتقدر تعطيه لموظف بلا ما تفتح له باقي الأدوات. */}
        <Route
          path="/inventory/products"
          element={
            <InventoryRoute section="settings" item="settings.products">
              <ProductsCatalogPage />
            </InventoryRoute>
          }
        />

        {/* 🏷️ ملصقات المنتجات — تاريخ الانتهاء من الصلاحية + كود GS1 (قسم مستقل) */}
        <Route
          path="/inventory/labels"
          element={
            <InventoryRoute section="labels">
              <LabelPrintPage />
            </InventoryRoute>
          }
        />

        {/* 🏭 وحدة التصنيع — BOM · أوامر التصنيع · التقارير */}
        <Route
          path="/mrp"
          element={
            <InventoryRoute section="mrp">
              <MrpHub />
            </InventoryRoute>
          }
        />
        <Route
          path="/mrp/items"
          element={
            <InventoryRoute section="mrp">
              <MrpItems />
            </InventoryRoute>
          }
        />
        <Route
          path="/mrp/bom"
          element={
            <InventoryRoute section="mrp">
              <MrpBom />
            </InventoryRoute>
          }
        />
        <Route
          path="/mrp/audit"
          element={
            <InventoryRoute section="mrp">
              <MrpAudit />
            </InventoryRoute>
          }
        />

        {/* The old "QMS Admin" shell was one tab of branch tiles opening the
            report views; those doors now sit on /monitor next to Enter. */}
        <Route path="/admin" element={<Navigate to="/monitor" replace />} />
        {/* ⏰ Expiry Center — مركز تواريخ الانتهاء */}
        <Route
          path="/admin/expiry-center"
          element={
            <AdminRoute>
              <ExpiryCenter />
            </AdminRoute>
          }
        />
        {/* 📨 Email Center — audit history + analytics.
            SectionRoute, not ProtectedRoute: this page lists what was mailed to
            whom, so "signed in" was never the right bar for it. */}
        <Route
          path="/email-center"
          element={
            <SectionRoute section="emailCenter">
              <EmailCenter />
            </SectionRoute>
          }
        />

        {/* ✅ التدريب الداخلي */}
        <Route
          path="/training"
          element={
            <SectionRoute section="internalTraining">
              <TrainingHome />
            </SectionRoute>
          }
        />
        <Route
          path="/training/create"
          element={
            <SectionRoute section="internalTraining">
              <TrainingSessionCreate />
            </SectionRoute>
          }
        />
        <Route
          path="/training/sessions"
          element={
            <SectionRoute section="internalTraining">
              <TrainingSessionsList />
            </SectionRoute>
          }
        />
        {/* ✅🆕 خطة التدريب السنوية */}
        <Route
          path="/training/annual-plan"
          element={
            <SectionRoute section="internalTraining">
              <TrainingAnnualPlan />
            </SectionRoute>
          }
        />

        {/* ✅🆕 رابط المتدرّب (بدون تسجيل دخول) — (SESSION + SLNO) */}
        <Route
          path="/training/quiz/:sessionId/:slNo"
          element={<TrainingQuizLink />}
        />

        {/* ✅🆕 رابط المتدرّب (بدون تسجيل دخول) — (TOKEN) */}
        <Route path="/t/:token" element={<TrainingQuizLink />} />

        {/* ✅🆕 Alias إضافي للتوكن (بدون تسجيل دخول) */}
        <Route path="/training/quiz/:token" element={<TrainingQuizLink />} />

        {/* ✅🆕 Certificate Verification (public — scanned from QR) */}
        <Route path="/training/verify" element={<TrainingCertVerify />} />

        {/* 🍰 Confectionery training — public trainee pages (no login). The
            rest of that company's training lives inside /company-app. */}
        <Route path="/sweets-training/quiz/:token" element={<SweetsTrainingQuizLink />} />
        <Route path="/sweets-training/verify" element={<SweetsTrainingCertVerify />} />

        {/* ✅🆕 Training Gap Analysis (protected) */}
        <Route
          path="/training/gap-analysis"
          element={
            <SectionRoute section="internalTraining">
              <TrainingGapAnalysis />
            </SectionRoute>
          }
        />

        {/* 🛠️ Training Admin */}
        <Route
          path="/training/admin"
          element={
            <TrainingAdminRoute>
              <TrainingAdmin />
            </TrainingAdminRoute>
          }
        />

        {/* monitor/* */}
        <Route path="/monitor">
          <Route
            index
            element={
              <AnySectionRoute sections={["daily", "admin"]}>
                <DailyMonitorDashboard />
              </AnySectionRoute>
            }
          />

          {/* 🆕 Internal Audit – Reports Viewer */}
          <Route
            path="internal-audit"
            element={
              <SectionRoute section="inspector">
                <InternalAuditReportsView />
              </SectionRoute>
            }
          />

          {/* 🆕 FTR1 إدخال */}
          <Route
            path="ftr1"
            element={
              <SectionRoute section="daily" branch="FTR 1">
                <FTR1Report />
              </SectionRoute>
            }
          />

          {/* 🆕 Production Hub + إدخالاته */}
          <Route
            path="production"
            element={
              <SectionRoute section="daily" branch="PRODUCTION">
                <ProductionHub />
              </SectionRoute>
            }
          />
          <Route
            path="production/personal-hygiene-prd/input"
            element={
              <SectionRoute section="daily" branch="PRODUCTION">
                <PersonalHygienePRDInput />
              </SectionRoute>
            }
          />
          <Route
            path="production/cleaning-checklist-prd/input"
            element={
              <SectionRoute section="daily" branch="PRODUCTION">
                <CleaningChecklistPRDInput />
              </SectionRoute>
            }
          />
          <Route
            path="production/prd-defrosting-record/input"
            element={
              <SectionRoute section="daily" branch="PRODUCTION">
                <PRDDefrostingRecordInput />
              </SectionRoute>
            }
          />

          {/* 📱 حرارة الفروع من الجوال (POS 10/11/15/19, FTR 1) — الفرع من الرابط */}
          {["branch-temp/:branch", "branch-temp/:branch/:unit"].map((path) => (
            <Route key={path} path={path} element={<BranchTempRoute />} />
          ))}

          {/* 📱 FTR 1 — كل متذوق يقيّم أصناف يوم التذوق من الجوال (QR على تقرير التذوق) */}
          <Route
            path="ftr1-tasting/:date"
            element={
              <SectionRoute section="daily" branch="FTR 1">
                <BranchSuspense><FTR1TastingPhone site="ftr1" /></BranchSuspense>
              </SectionRoute>
            }
          />
          {/* 📱 FTR 2 (الممزر) — نفس صفحة التذوق، تقارير FTR 2 */}
          <Route
            path="ftr2-tasting/:date"
            element={
              <SectionRoute section="daily" branch="FTR 2">
                <BranchSuspense><FTR1TastingPhone site="ftr2" /></BranchSuspense>
              </SectionRoute>
            }
          />

          {/* 📱 مطبخ الورقاء (POS 19) من الجوال — QR على وحدة الحفظ الساخن / الشواية / الفرن */}
          {["pos19-quick", "pos19-quick/:kind", "pos19-quick/:kind/:unit"].map((path) => (
            <Route
              key={path}
              path={path}
              element={
                <SectionRoute section="daily" branch="POS 19">
                  <BranchSuspense><Pos19KitchenQuick /></BranchSuspense>
                </SectionRoute>
              }
            />
          ))}

          {/* 📱 حرارة البرادات من الجوال (QR على كل وحدة) */}
          {["qcs/coolers/quick", "qcs/coolers/quick/:unit"].map((path) => (
            <Route
              key={path}
              path={path}
              element={
                <SectionRoute section="daily" branch="QCS">
                  <BranchSuspense><QcsCoolerQuick /></BranchSuspense>
                </SectionRoute>
              }
            />
          ))}

          {/* موجودة سابقًا */}
          <Route
            path="qcs"
            element={
              <SectionRoute section="daily" branch="QCS">
                <QCSReport />
              </SectionRoute>
            }
          />

          {/* ✅ POS — إدخال */}
          <Route
            path="pos19"
            element={
              <SectionRoute section="daily" branch="POS 19">
                <POS19Layout />
              </SectionRoute>
            }
          />
          <Route
            path="pos24"
            element={
              <SectionRoute section="daily" branch="POS 24">
                <POS24Layout />
              </SectionRoute>
            }
          />
          <Route
            path="pos26"
            element={
              <SectionRoute section="daily" branch="POS 26">
                <POS26Layout />
              </SectionRoute>
            }
          />
          <Route
            path="pos6"
            element={
              <SectionRoute section="daily" branch="POS 6">
                <POS6Hub />
              </SectionRoute>
            }
          />
          <Route
            path="pos15"
            element={
              <SectionRoute section="daily" branch="POS 15">
                <POS15Layout />
              </SectionRoute>
            }
          />
          <Route
            path="pos10"
            element={
              <SectionRoute section="daily" branch="POS 10">
                <POS10Layout />
              </SectionRoute>
            }
          />
          <Route
            path="pos11"
            element={
              <SectionRoute section="daily" branch="POS 11">
                <POS11Layout />
              </SectionRoute>
            }
          />

          {/* ✅ POS 10 — Viewer */}
          <Route
            path="pos10/reports"
            element={
              <SectionRoute section="daily" branch="POS 10">
                <POS10ReportsView />
              </SectionRoute>
            }
          />

          {/* 🆕 عرض تقارير النظافة الشخصية POS15 */}
          <Route
            path="pos15/personal-hygiene"
            element={
              <SectionRoute section="daily" branch="POS 15">
                <POS15PersonalHygieneView />
              </SectionRoute>
            }
          />

          {/* FTR2 إدخال */}
          <Route
            path="ftr2"
            element={
              <SectionRoute section="daily" branch="FTR 2">
                <FTR2Report />
              </SectionRoute>
            }
          />

          <Route
            path="qcs-raw-material-inspection"
            element={
              <SectionRoute section="daily" branch="QCS">
                <QCSRawMaterialInspection />
              </SectionRoute>
            }
          />

          {/* 🆕 Fresh Chicken: صفحة الإدخال */}
          <Route
            path="branches/qcs/fresh-chicken-inter"
            element={
              <SectionRoute section="daily" branch="QCS">
                <FreshChickenInter />
              </SectionRoute>
            }
          />

          {/* يُترك في النهاية */}
          <Route
            path=":slug"
            element={
              <SectionRoute section="daily">
                <BranchMonitorPage />
              </SectionRoute>
            }
          />
        </Route>

        {/* admin/* — كل صفحات الفروع ملفوفة بـ BranchSuspense ليظهر اللودر فوراً عند الضغط */}
        <Route
          path="/admin/ftr1"
          element={
            <AdminRoute branch="FTR 1">
              <BranchSuspense><FTR1ReportView /></BranchSuspense>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/ftr2"
          element={
            <AdminRoute branch="FTR 2">
              <BranchSuspense><FTR2ReportView /></BranchSuspense>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/production"
          element={
            <AdminRoute branch="PRODUCTION">
              <BranchSuspense><PRDReportsView /></BranchSuspense>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/pos15"
          element={
            <AdminRoute branch="POS 15">
              <BranchSuspense><POS15ReportsView /></BranchSuspense>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/pos6"
          element={
            <AdminRoute branch="POS 6">
              <BranchSuspense><POS6ReportsView /></BranchSuspense>
            </AdminRoute>
          }
        />

        {/* 🆕 POS 19 — صفحة العرض */}
        <Route
          path="/admin/pos19"
          element={
            <AdminRoute branch="POS 19">
              <BranchSuspense><POS19DailyView /></BranchSuspense>
            </AdminRoute>
          }
        />

        {/* 🆕 POS 11 — صفحة العرض (Views Tabs) */}
        <Route
          path="/admin/pos11"
          element={
            <AdminRoute branch="POS 11">
              <BranchSuspense><POS11ReportsViewLayout /></BranchSuspense>
            </AdminRoute>
          }
        />

        {/* 🆕 POS 10 — صفحة العرض (Viewer) */}
        <Route
          path="/admin/pos10"
          element={
            <AdminRoute branch="POS 10">
              <BranchSuspense><POS10ReportsView /></BranchSuspense>
            </AdminRoute>
          }
        />

        {/* 🆕 Fresh Chicken: صفحة العرض (Viewer) */}
        <Route
          path="/admin/monitor/branches/qcs/fresh-chicken-reports"
          element={
            <AdminRoute branch="QCS">
              <BranchSuspense><FreshChickenReportsView /></BranchSuspense>
            </AdminRoute>
          }
        />

        {/* 🆕 ✅ QCS — صفحة تبويبات العرض فقط */}
        <Route
          path="/admin/monitor/branches/qcs/reports"
          element={
            <AdminRoute branch="QCS">
              <BranchSuspense><QCSReportsView /></BranchSuspense>
            </AdminRoute>
          }
        />
        {/* 🆕 Aliases */}
        <Route
          path="/admin/monitor/branches/qcs"
          element={<Navigate to="/admin/monitor/branches/qcs/reports" replace />}
        />
        <Route
          path="/admin/monitor/qcs"
          element={
            <AdminRoute branch="QCS">
              <BranchSuspense><QCSReportsView /></BranchSuspense>
            </AdminRoute>
          }
        />
        <Route
          path="/admin/qcs"
          element={
            <AdminRoute branch="QCS">
              <BranchSuspense><QCSReportsView /></BranchSuspense>
            </AdminRoute>
          }
        />

        {/* 🩺 OHC Hub + sub-pages */}
        <Route path="/ohc">
          <Route
            index
            element={
              <SectionRoute section="ohc">
                <OHCHub />
              </SectionRoute>
            }
          />
          <Route
            path="upload"
            element={
              <SectionRoute section="ohc">
                <OHCUploadPage />
              </SectionRoute>
            }
          />
          <Route
            path="view"
            element={
              <SectionRoute section="ohc">
                <OHCViewPage />
              </SectionRoute>
            }
          />
        </Route>


        {/* 🔢 Admin: backfill missing customer-complaint numbers */}
        <Route
          path="/admin/complaint-numbers"
          element={
            <AdminRoute>
              <ComplaintNumberBackfill />
            </AdminRoute>
          }
        />

        {/* 🤖 AI Assistant — standalone (linked from main dashboard) */}
        <Route
          path="/ai-assistant"
          element={
            <ProtectedRoute>
              <AIAssistant />
            </ProtectedRoute>
          }
        />

        {/* admin/QCS raw material view */}
        <Route
          path="/qcs-raw-material-view"
          element={
            // was any logged-in account. qcsView = the dashboard card; daily /
            // admin = the QCS input form and the report views link here too.
            <AnySectionRoute sections={["qcsView", "daily", "admin"]}>
              <QCSRawMaterialView />
            </AnySectionRoute>
          }
        />

        {/* 🆕 ✅ All Reports Summary */}
        <Route
          path="/admin/all-reports-view"
          element={
            <AdminRoute branch="QCS">
              <AllReportsView />
            </AdminRoute>
          }
        />

        {/* returns/* */}
        <Route path="/returns">
          <Route
            index
            element={
              <SectionRoute section="returns">
                <Returns />
              </SectionRoute>
            }
          />
          <Route
            path="menu"
            element={
              <SectionRoute section="returns">
                <ReturnsMenu />
              </SectionRoute>
            }
          />
          <Route
            path="view"
            element={
              <SectionRoute section="returns">
                <ReturnView />
              </SectionRoute>
            }
          />
          <Route
            path="browse"
            element={
              <SectionRoute section="returns">
                <BrowseReturns />
              </SectionRoute>
            }
          />
          {/* 📨 Quality Complaints — full page tree, no modals */}
          <Route path="complaints">
            {/* /returns/complaints → default is the Browse hub */}
            <Route
              index
              element={<SectionRoute section="returns"><ComplaintsHub action="browse" /></SectionRoute>}
            />
            <Route
              path="browse"
              element={<SectionRoute section="returns"><ComplaintsHub action="browse" /></SectionRoute>}
            />
            <Route
              path="new"
              element={<SectionRoute section="returns"><ComplaintsHub action="new" /></SectionRoute>}
            />
            <Route
              path="list/:target"
              element={<SectionRoute section="returns"><ComplaintsListPage /></SectionRoute>}
            />
            <Route
              path="new/:target"
              element={<SectionRoute section="returns"><ComplaintFormPage mode="new" /></SectionRoute>}
            />
            <Route
              path="edit/:id"
              element={<SectionRoute section="returns"><ComplaintFormPage mode="edit" /></SectionRoute>}
            />
            <Route
              path="view/:id"
              element={<SectionRoute section="returns"><ComplaintViewPage /></SectionRoute>}
            />
          </Route>
        </Route>

        {/* ✅✅✅ ENOC Returns routes */}
        <Route path="/enoc-returns">
          <Route
            path="input"
            element={
              <SectionRoute section="returns">
                <ENOCReturnsInput />
              </SectionRoute>
            }
          />
          <Route
            path="browse"
            element={
              <SectionRoute section="returns">
                <ENOCReturnsBrowse />
              </SectionRoute>
            }
          />

          {/* ✅ NEW: Browse View Only (Red/Green) */}
          <Route
            path="browse-view"
            element={
              <SectionRoute section="returns">
                <ENOCReturnsBrowseMenuView />
              </SectionRoute>
            }
          />
        </Route>

        {/* ✅✅✅ Destroyed Materials routes / سجل إعدام المواد */}
        <Route path="/destruction">
          <Route
            path="input"
            element={
              <SectionRoute section="returns">
                <DestructionInput />
              </SectionRoute>
            }
          />
          <Route
            path="browse"
            element={
              <SectionRoute section="returns">
                <DestructionBrowse />
              </SectionRoute>
            }
          />
        </Route>

        {/* ✅✅✅ Odoo monthly disposal log / سجل الإعدام الشهري من أودو */}
        <Route path="/disposal-log">
          <Route
            path="import"
            element={
              <SectionRoute section="returns" item="disposalLog.import">
                <DisposalLogImport />
              </SectionRoute>
            }
          />
          {/* day × product reconciliation against our own registers.
              The old `browse` screen compared the file with the handful of
              written-up condemnations and was retired — this is the one
              comparison. */}
          <Route
            path="compare"
            element={
              <SectionRoute section="returns" item="disposalLog.compare">
                <DisposalLogCompare />
              </SectionRoute>
            }
          />
        </Route>

        {/* returns-customers/* */}
        <Route path="/returns-customers">
          <Route
            path="new"
            element={
              <SectionRoute section="returns">
                <CustomerReturns />
              </SectionRoute>
            }
          />
          <Route
            path="view"
            element={
              <SectionRoute section="returns">
                <CustomerReturnView />
              </SectionRoute>
            }
          />
          <Route
            path="browse"
            element={
              <SectionRoute section="returns">
                <BrowseCustomerReturns />
              </SectionRoute>
            }
          />
        </Route>

        {/* meat-daily/* */}
        <Route path="/meat-daily">
          <Route
            path="input"
            element={
              <SectionRoute section="returns">
                <MeatDailyInput />
              </SectionRoute>
            }
          />
          <Route
            path="view"
            element={
              <SectionRoute section="returns">
                <MeatDailyView />
              </SectionRoute>
            }
          />
          <Route
            path="browse"
            element={
              <SectionRoute section="returns">
                <BrowseMeatDaily />
              </SectionRoute>
            }
          />
        </Route>

        {/* inventory-daily/* */}
        <Route path="/inventory-daily">
          <Route
            path="input"
            element={
              <SectionRoute section="returns">
                <InventoryDailyInput />
              </SectionRoute>
            }
          />
          <Route
            path="browse"
            element={
              <SectionRoute section="returns">
                <InventoryDailyBrowse />
              </SectionRoute>
            }
          />
        </Route>

        {/* 🆕 📘 ISO 22000 & HACCP Hub */}
        <Route
          path="/haccp-iso"
          element={
            <SectionRoute section="iso">
              <HaccpIsoMenu />
            </SectionRoute>
          }
        />
        <Route path="/iso-haccp" element={<Navigate to="/haccp-iso" replace />} />

        {/* 🕌 Halal Assurance (HAMS) */}
        <Route
          path="/haccp-iso/halal-assurance"
          element={
            <SectionRoute section="iso" item="halal-assurance">
              <HalalAssuranceView />
            </SectionRoute>
          }
        />

        {/* 📜 Site Certificates — attach / replace per site (edit needs iso write) */}
        <Route
          path="/haccp-iso/site-certificates"
          element={
            <SectionRoute section="iso" item="site-certificates">
              <SiteCertificates />
            </SectionRoute>
          }
        />

        {/* 🕵️ Audit Trail (admin only — page guards itself too) */}
        <Route
          path="/haccp-iso/audit-trail"
          element={
            <SectionRoute section="iso">
              <AuditTrailView />
            </SectionRoute>
          }
        />

        {/* 📕 HACCP Manual (Master Document) */}
        <Route
          path="/haccp-iso/haccp-manual"
          element={
            <SectionRoute section="iso">
              <FSMSManualView />
            </SectionRoute>
          }
        />
        {/* Backward-compat redirect */}
        <Route
          path="/haccp-iso/fsms-manual"
          element={<Navigate to="/haccp-iso/haccp-manual" replace />}
        />

        {/* 📊 HACCP Linkage Dashboard */}
        <Route
          path="/haccp-iso/haccp-dashboard"
          element={
            <SectionRoute section="iso">
              <HaccpDashboard />
            </SectionRoute>
          }
        />

        {/* 📋 Management Review Meeting (MRM) */}
        <Route
          path="/haccp-iso/mrm"
          element={
            <SectionRoute section="iso">
              <MRMInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/mrm/view"
          element={
            <SectionRoute section="iso">
              <MRMView />
            </SectionRoute>
          }
        />

        {/* 🔍 Internal Audit */}
        <Route
          path="/haccp-iso/internal-audit"
          element={
            <SectionRoute section="iso">
              <InternalAuditInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/internal-audit/view"
          element={
            <SectionRoute section="iso">
              <InternalAuditView />
            </SectionRoute>
          }
        />

        {/* 🌡️ Calibration Log */}
        <Route
          path="/haccp-iso/calibration"
          element={
            <SectionRoute section="iso">
              <CalibrationInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/calibration/view"
          element={
            <SectionRoute section="iso">
              <CalibrationView />
            </SectionRoute>
          }
        />

        {/* 🌡 Internal Calibration Log (in-house verification, all branches) */}
        <Route
          path="/haccp-iso/internal-calibration"
          element={
            <SectionRoute section="iso">
              <InternalCalibrationInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/internal-calibration/view"
          element={
            <SectionRoute section="iso">
              <InternalCalibrationView />
            </SectionRoute>
          }
        />

        {/* 📞 Customer Complaints (ISO 7.4 + 9.1.2) */}
        <Route
          path="/haccp-iso/customer-complaints"
          element={
            <SectionRoute section="iso">
              <CustomerComplaintInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/customer-complaints/view"
          element={
            <SectionRoute section="iso">
              <CustomerComplaintView />
            </SectionRoute>
          }
        />

        {/* 📢 FSMS Communication Matrix / Log (ISO 7.4) */}
        <Route
          path="/haccp-iso/communication-log"
          element={
            <SectionRoute section="iso">
              <CommunicationLogInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/communication-log/view"
          element={
            <SectionRoute section="iso">
              <CommunicationLogView />
            </SectionRoute>
          }
        />

        {/* 🎯 FSMS Objectives (ISO 6.2) */}
        <Route
          path="/haccp-iso/objectives"
          element={
            <SectionRoute section="iso">
              <ObjectivesInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/objectives/view"
          element={
            <SectionRoute section="iso">
              <ObjectivesView />
            </SectionRoute>
          }
        />

        {/* 📚 Document Master Register (ISO 7.5) */}
        <Route
          path="/haccp-iso/document-register"
          element={
            <SectionRoute section="iso">
              <DocumentRegisterInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/document-register/view"
          element={
            <SectionRoute section="iso">
              <DocumentRegisterView />
            </SectionRoute>
          }
        />

        {/* 📜 Food Safety Policy (ISO 5.2) */}
        <Route
          path="/haccp-iso/legal-register"
          element={
            <SectionRoute section="iso">
              <LegalRegisterInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/legal-register/view"
          element={
            <SectionRoute section="iso">
              <LegalRegisterView />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/external-documents/view"
          element={
            <SectionRoute section="iso">
              <ExternalDocumentsView />
            </SectionRoute>
          }
        />

        <Route
          path="/haccp-iso/food-safety-policy"
          element={
            <SectionRoute section="iso">
              <FoodSafetyPolicyView />
            </SectionRoute>
          }
        />

        {/* 🚨 Real Product Recall (ISO 8.9.5) */}
        <Route
          path="/haccp-iso/real-recall"
          element={
            <SectionRoute section="iso">
              <RealRecallInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/real-recall/view"
          element={
            <SectionRoute section="iso">
              <RealRecallView />
            </SectionRoute>
          }
        />

        {/* 📦 Product Withdrawal (ISO 8.9.5 — withdrawal, not recall) */}
        <Route
          path="/haccp-iso/product-withdrawal"
          element={
            <SectionRoute section="iso">
              <ProductWithdrawalInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/product-withdrawal/view"
          element={
            <SectionRoute section="iso">
              <ProductWithdrawalView />
            </SectionRoute>
          }
        />

        {/* 🌱 Continual Improvement Log (ISO 10.2) */}
        <Route
          path="/haccp-iso/continual-improvement"
          element={
            <SectionRoute section="iso">
              <ContinualImprovementInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/continual-improvement/view"
          element={
            <SectionRoute section="iso">
              <ContinualImprovementView />
            </SectionRoute>
          }
        />

        {/* 🪟 Glass & Brittle Plastic Register (Policy 2 + ISO 8.2 PRP) */}
        <Route
          path="/haccp-iso/glass-register"
          element={
            <SectionRoute section="iso">
              <GlassRegisterInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/glass-register/view"
          element={
            <SectionRoute section="iso">
              <GlassRegisterView />
            </SectionRoute>
          }
        />

        {/* 🚨 Emergency Preparedness (ISO 8.4) — retired in favour of HSE F-16
            Evacuation Drills. Old links/bookmarks redirect there. */}
        <Route
          path="/haccp-iso/emergency-preparedness"
          element={<Navigate to="/hse/evacuation-drills" replace />}
        />
        <Route
          path="/haccp-iso/emergency-preparedness/view"
          element={<Navigate to="/hse/evacuation-drills" replace />}
        />

        {/* 💧 Potable Water & Ice Testing Log (ISO 8.2.4c) */}
        <Route
          path="/haccp-iso/water-testing"
          element={
            <SectionRoute section="iso">
              <WaterTestingInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/water-testing/view"
          element={
            <SectionRoute section="iso">
              <WaterTestingView />
            </SectionRoute>
          }
        />

        {/* 🎯 FSMS Risk Register (ISO 6.1 — closes SGS Stage 2 Major NC #2) */}
        <Route
          path="/haccp-iso/risk-register"
          element={
            <SectionRoute section="iso">
              <RiskRegisterView />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/risk-register/view"
          element={
            <SectionRoute section="iso">
              <RiskRegisterView />
            </SectionRoute>
          }
        />

        {/* 🛡️ Food Defense Plan — TACCP / VACCP (ISO 8.5.1.5.2) */}
        <Route
          path="/haccp-iso/food-defense"
          element={
            <SectionRoute section="iso">
              <FoodDefenseView />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/food-defense/view"
          element={
            <SectionRoute section="iso">
              <FoodDefenseView />
            </SectionRoute>
          }
        />

        {/* 💡 FSMS Opportunity Register (ISO 6.1 — companion to Risk Register) */}
        <Route
          path="/haccp-iso/opportunity-register"
          element={
            <SectionRoute section="iso">
              <OpportunityRegisterView />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/opportunity-register/view"
          element={
            <SectionRoute section="iso">
              <OpportunityRegisterView />
            </SectionRoute>
          }
        />

        {/* 🔄 FSMS Change Management Log (ISO 6.3 — Planning of Changes) */}
        <Route
          path="/haccp-iso/change-management"
          element={
            <SectionRoute section="iso">
              <ChangeManagementLogView />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/change-management/view"
          element={
            <SectionRoute section="iso">
              <ChangeManagementLogView />
            </SectionRoute>
          }
        />

        {/* 🍽️ Kitchen (المطبخ) */}
        <Route
          path="/haccp-iso/kitchen"
          element={
            <SectionRoute section="iso">
              <KitchenHub />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/kitchen/menu-nutrition"
          element={
            <SectionRoute section="iso">
              <MenuNutritionHub />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/kitchen/menu-nutrition/input"
          element={
            <SectionRoute section="iso">
              <MenuNutritionInput />
            </SectionRoute>
          }
        />
        {/* 🍲 وصفات المطبخ — مربوطة بكتالوج المنتجات + حاسبة الدفعة */}
        <Route
          path="/haccp-iso/kitchen/recipes"
          element={
            <SectionRoute section="iso" item="kitchen.recipes">
              <RecipesPage />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/kitchen/haccp-manual"
          element={
            <SectionRoute section="iso" item="kitchen.haccp-manual">
              <KitchenHaccpManual />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/kitchen/menu-nutrition/view"
          element={
            <SectionRoute section="iso">
              <MenuNutritionView />
            </SectionRoute>
          }
        />

        {/* 🆕 Product Details */}
        <Route
          path="/haccp-iso/product-details"
          element={
            <SectionRoute section="iso">
              <ProductDetailsHub />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/product-details/input"
          element={
            <SectionRoute section="iso">
              <ProductDetailsInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/product-details/view"
          element={
            <SectionRoute section="iso">
              <ProductDetailsView />
            </SectionRoute>
          }
        />

        {/* ✅ Licenses & Contracts */}
        <Route
          path="/haccp-iso/licenses-contracts"
          element={
            <SectionRoute section="iso">
              <LicensesContractsInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/licenses-contracts/view"
          element={
            <SectionRoute section="iso">
              <LicensesContractsView />
            </SectionRoute>
          }
        />

        {/* 🔄 Mock Recall — Traceability Drill */}
        <Route
          path="/haccp-iso/mock-recall"
          element={
            <SectionRoute section="iso">
              <MockRecallInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/mock-recall/view"
          element={
            <SectionRoute section="iso">
              <MockRecallView />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/mock-recall/settings"
          element={
            <SectionRoute section="iso">
              <MockRecallSettings />
            </SectionRoute>
          }
        />

        {/* 🎯 CCP Monitoring */}
        <Route
          path="/haccp-iso/ccp-monitoring"
          element={
            <SectionRoute section="iso">
              <CCPInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/ccp-monitoring/view"
          element={
            <SectionRoute section="iso">
              <CCPView />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/ccp-monitoring/settings"
          element={
            <SectionRoute section="iso">
              <CCPSettings />
            </SectionRoute>
          }
        />

        {/* ✅✅ Municipality Inspection */}
        <Route
          path="/haccp-iso/dm-inspection"
          element={
            <SectionRoute section="iso">
              <MunicipalityInspectionInput />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/dm-inspection/view"
          element={
            <SectionRoute section="iso">
              <MunicipalityInspectionView />
            </SectionRoute>
          }
        />
        <Route
          path="/haccp-iso/dm-inspection/input"
          element={<Navigate to="/haccp-iso/dm-inspection" replace />}
        />

        {/* ✅✅ Supplier Evaluation HUB (Parent) */}
        <Route
          path="/haccp-iso/supplier-evaluation"
          element={
            <SectionRoute section="iso">
              <SupplierEvaluationHub />
            </SectionRoute>
          }
        />

        {/* ✅ Supplier Evaluation: Create */}
        <Route
          path="/haccp-iso/supplier-evaluation/create"
          element={
            <SectionRoute section="iso">
              <SupplierEvaluationCreate />
            </SectionRoute>
          }
        />

        {/* ✅✅✅ Supplier Evaluation: RESULTS (SUBMITTED) */}
        <Route
          path="/haccp-iso/supplier-evaluation/results"
          element={
            <SectionRoute section="iso">
              <SupplierEvaluationResults />
            </SectionRoute>
          }
        />

        {/* ✅🆕 Supplier Evaluation: SENT LINKS TRACKER */}
        <Route
          path="/haccp-iso/supplier-evaluation/sent-links"
          element={
            <SectionRoute section="iso">
              <SupplierSentLinks />
            </SectionRoute>
          }
        />

        {/* ✅🆕 Supplier Evaluation: PERFORMANCE (Scorecard + Trends) */}
        <Route
          path="/haccp-iso/supplier-evaluation/performance"
          element={
            <SectionRoute section="iso">
              <SupplierPerformance />
            </SectionRoute>
          }
        />

        {/* 🍽️ PUBLIC menu nutrition booklet (QR target — NO login) */}
        <Route path="/menu-nutrition" element={<MenuBookletPublic />} />

        {/* 📱 PUBLIC food tasting answer page (QR on the tasting sheet — signed link, NO login; server: routes/tastingPublic.cjs) */}
        <Route path="/tasting/:site/:date/:k" element={<FTR1TastingPublic />} />

        {/* ✅✅✅ PUBLIC SUPPLIER LINK (NO login) */}
        <Route path="/supplier-approval/docs/:token" element={<SupplierDocsUpload />} />
        <Route
          path="/supplier-approval/t/:token"
          element={<SupplierEvaluationPublic />}
        />
        <Route
          path="/supplier-approval/:token"
          element={<SupplierEvaluationPublic />}
        />
        <Route
          path="/supplier-evaluation/t/:token"
          element={<TokenRedirect to="/supplier-approval/t" />}
        />
        <Route
          path="/supplier-evaluation/:token"
          element={<TokenRedirect to="/supplier-approval" />}
        />

        {/* ✅✅ Supplier Self-Assessment Form (PDF Literal Form) */}
        <Route
          path="/haccp-iso/supplier-approval"
          element={
            <SectionRoute section="iso">
              <SupplierApproval />
            </SectionRoute>
          }
        />

        {/* ✅ 🆕 SOP & sSOP */}
        <Route
          path="/haccp-iso/sop-ssop"
          element={
            <SectionRoute section="iso">
              <SopSsopPage />
            </SectionRoute>
          }
        />

        {/* Calendar card: what happened each day + appointments */}
        <Route path="/calendar" element={<SectionRoute section="calendar"><CalendarPage /></SectionRoute>} />

        {/* KPI */}
        <Route path="/kpi-login" element={<Navigate to="/kpi" replace />} />
        <Route
          path="/kpi"
          element={
            <SectionRoute section="kpi">
              <KPIDashboard />
            </SectionRoute>
          }
        />

        {/* finished/* */}
        <Route path="/finished">
          <Route
            path="entry"
            element={
              <SectionRoute section="finalProduct">
                <FinishedProductEntry />
              </SectionRoute>
            }
          />
          <Route
            path="reports"
            element={
              <SectionRoute section="finalProduct">
                <FinishedProductReports />
              </SectionRoute>
            }
          />
        </Route>

        {/* 🏷️ Final Product hub — two cards: entry + saved reports */}
        <Route
          path="/finished-product"
          element={
            <SectionRoute section="finalProduct">
              <FinishedProductHub />
            </SectionRoute>
          }
        />
        <Route
          path="/finished-product-reports"
          element={
            <SectionRoute section="finalProduct">
              <FinishedProductReports />
            </SectionRoute>
          }
        />
        <Route
          path="/finished-product-entry"
          element={
            <SectionRoute section="finalProduct">
              <FinishedProductEntry />
            </SectionRoute>
          }
        />

        {/* 🚚 Fleet Hub + sub-pages */}
        <Route path="/cars" element={<SectionRoute section="cars"><CarsHub /></SectionRoute>} />
        <Route path="/car/loading" element={<SectionRoute section="cars"><CarsLoadingPage /></SectionRoute>} />
        <Route path="/car/cleaning" element={<SectionRoute section="cars"><CarsCleaningPage /></SectionRoute>} />
        <Route path="/car/loading-reports" element={<SectionRoute section="cars"><CarsLoadingReports /></SectionRoute>} />
        <Route path="/car/cleaning-reports" element={<SectionRoute section="cars"><CarsCleaningReports /></SectionRoute>} />
        <Route path="/car/fleet-kpi" element={<SectionRoute section="cars"><CarsFleetKPI /></SectionRoute>} />
        {/* 📱 Driver: scan the truck QR → temperatures, destinations, returns */}
        <Route path="/car/driver" element={<SectionRoute section="cars"><CarsDriverTrip /></SectionRoute>} />
        <Route path="/car/driver/:vehicle" element={<SectionRoute section="cars"><CarsDriverTrip /></SectionRoute>} />
        <Route path="/car/driver-qr" element={<SectionRoute section="cars"><CarsDriverQr /></SectionRoute>} />

        {/* ✅✅✅ مسارات موافقات السيارات */}
        <Route
          path="/car/approvals"
          element={
            <SectionRoute section="cars">
              <CarApprovalsInput />
            </SectionRoute>
          }
        />
        <Route
          path="/car/approvals-view"
          element={
            <SectionRoute section="cars">
              <CarApprovalsView />
            </SectionRoute>
          }
        />

        {/* 🆕 مسار طلبات الصيانة */}
        <Route
          path="/maintenance-requests"
          element={
            <SectionRoute section="maintenance">
              <MaintenanceRequests />
            </SectionRoute>
          }
        />
        <Route
          path="/maintenance-browse"
          element={
            <SectionRoute section="maintenance">
              <BrowseMaintenanceRequests />
            </SectionRoute>
          }
        />
        <Route
          path="/maintenance-home"
          element={
            <SectionRoute section="maintenance">
              <MaintenanceHome />
            </SectionRoute>
          }
        />

        {/* 🆕 🎓 Training Certificates */}
        {/* Hub — landing page with Upload / View cards */}
        <Route
          path="/training-certificates"
          element={
            <SectionRoute section="training">
              <TrainingCertHub />
            </SectionRoute>
          }
        />
        {/* Upload new certificate */}
        <Route
          path="/training-certificates/upload"
          element={
            <SectionRoute section="training">
              <TrainingCertificatesUpload />
            </SectionRoute>
          }
        />
        {/* View / Browse certificates */}
        <Route
          path="/training-certificates/view"
          element={
            <SectionRoute section="training">
              <TrainingCertificatesView />
            </SectionRoute>
          }
        />

        {/* 🦺 HSE — Health, Safety & Environment */}
        <Route path="/hse" element={<SectionRoute section="hse"><HSEHub /></SectionRoute>} />
        <Route path="/hse/company-profile" element={<SectionRoute section="hse" item="company-profile"><HSECompanyProfile /></SectionRoute>} />
        <Route path="/hse/policies" element={<SectionRoute section="hse" item="policies"><HSEPolicies /></SectionRoute>} />
        <Route path="/hse/risk-register" element={<SectionRoute section="hse" item="risk-register"><HSERiskRegister /></SectionRoute>} />
        <Route path="/hse/sops" element={<SectionRoute section="hse" item="sops"><HSESOPs /></SectionRoute>} />
        <Route path="/hse/incident-report" element={<SectionRoute section="hse" item="incident-report"><HSEIncidentReport /></SectionRoute>} />
        <Route path="/hse/work-permit" element={<SectionRoute section="hse" item="work-permit"><HSEWorkPermit /></SectionRoute>} />
        <Route path="/hse/monthly-safety-report" element={<SectionRoute section="hse" item="monthly-safety"><HSEMonthlySafetyReport /></SectionRoute>} />
        <Route path="/hse/ncr" element={<SectionRoute section="hse" item="ncr"><HSENCR /></SectionRoute>} />
        <Route path="/hse/fire-equipment" element={<SectionRoute section="hse" item="fire-equipment"><HSEFireEquipment /></SectionRoute>} />
        <Route path="/hse/toolbox-meeting" element={<SectionRoute section="hse" item="toolbox-meeting"><HSEToolboxMeeting /></SectionRoute>} />
        <Route path="/hse/emergency-contacts" element={<SectionRoute section="hse" item="emergency-contacts"><HSEEmergencyContacts /></SectionRoute>} />
        <Route path="/hse/welfare" element={<SectionRoute section="hse" item="welfare"><HSEWelfare /></SectionRoute>} />
        <Route path="/hse/forklift-inspection" element={<SectionRoute section="hse" item="forklift-inspection"><HSEForkliftInspection /></SectionRoute>} />
        <Route path="/hse/cleaning-log" element={<SectionRoute section="hse" item="cleaning-log"><HSECleaningLog /></SectionRoute>} />
        <Route path="/hse/swabs-log" element={<SectionRoute section="hse" item="swabs-log"><HSESwabsLog /></SectionRoute>} />
        <Route path="/hse/pest-control" element={<SectionRoute section="hse" item="pest-control"><HSEPestControl /></SectionRoute>} />
        <Route path="/hse/equipment-maintenance" element={<SectionRoute section="hse" item="equipment-maintenance"><HSEEquipmentMaintenance /></SectionRoute>} />
        <Route path="/hse/evacuation-drills" element={<SectionRoute section="hse" item="evacuation-drills"><HSEEvacuationDrills /></SectionRoute>} />
        <Route path="/hse/ppe-log" element={<SectionRoute section="hse" item="ppe-log"><HSEPPELog /></SectionRoute>} />
        <Route path="/hse/waste-log" element={<SectionRoute section="hse" item="waste-log"><HSEWasteLog /></SectionRoute>} />
        <Route path="/hse/capa-tracker" element={<SectionRoute section="hse" item="capa-tracker"><HSECAPATracker /></SectionRoute>} />
        {/* التدريب صار موحّداً في /training — يبقى المسار القديم محوّلاً حتى لا تنكسر الروابط */}
        <Route path="/hse/training-matrix" element={<Navigate to="/training" replace />} />
        <Route path="/hse/licenses" element={<SectionRoute section="hse" item="licenses"><HSELicenses /></SectionRoute>} />
        <Route path="/hse/kpis" element={<SectionRoute section="hse" item="kpis"><HSEKPIs /></SectionRoute>} />

        {/* ⚙️ Settings */}
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          }
        />

        {/* 🔐 Named Account Dashboard */}
        <Route
          path="/named-dashboard"
          element={
            <ProtectedRoute>
              <NamedDashboard />
            </ProtectedRoute>
          }
        />

        {/* 🏢 Platform owner: pick which company to work inside */}
        <Route
          path="/select-company"
          element={
            <ProtectedRoute>
              <SelectCompany />
            </ProtectedRoute>
          }
        />

        {/* 🧩 نظام عام للشركات ذات النشاط غير 'meat' (حلويات...) — يُبنى من ملف
            قالب النشاط. لا يمسّ نظام المواشي إطلاقاً. */}
        <Route
          path="/company-app"
          element={
            <ProtectedRoute>
              <BranchSuspense>
                <GenericIndustryApp />
              </BranchSuspense>
            </ProtectedRoute>
          }
        />

        {/* 404 */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
