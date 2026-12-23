// src/companies/exaltis/reportTypes.js
//
// Every report `type` slug the Confectionery (sweets) company writes — in one
// place, grouped the way the company-app shows them.
//
// Why it exists: settings/reportTypeCatalog.js is what the backup ZIP, Data
// Inventory, Bulk Export and Date Tree read. A slug missing there is invisible
// to all of them, and the sweets slugs were never added. The catalog now pulls
// its "Confectionery" card from this list, so a new sweets report is covered
// by adding ONE line here (daily logs are picked up from dailyLogSchemas.js on
// their own).
//
// Pure data — no React, no pages — so the catalog can import it freely.

import { DAILY_LOG_SCHEMAS } from "./reports/dailyLogSchemas";

/** [slug, label, group] per module; the module becomes a backup folder. */
export const SWEETS_REPORT_MODULES = [
  {
    id: "SWEETS_DAILY",
    label: "Daily Reports",
    emoji: "📋",
    types: [
      ["sweets-ph", "Personal Hygiene", "Hygiene & Cleaning"],
      ["sweets-clean", "Daily Cleanliness", "Hygiene & Cleaning"],
      ["sweets-coolers", "Cooler Temperatures", "Monitoring"],
      ...DAILY_LOG_SCHEMAS.map((s) => [s.type, s.label, "Monitoring"]),
      ["sweets_visitor_checklist", "Visitor Checklist", "People"],
      ["sweets_staff_sickness", "Sick Employee", "People"],
      ["sweets_non_conformance", "Non-Conformance", "Quality"],
      ["sweets_product_rejection", "Product Rejection", "Quality"],
      ["sweets_pest_control", "Pest Control", "Quality"],
    ],
  },
  {
    id: "SWEETS_HACCP",
    label: "HACCP",
    emoji: "🛡️",
    types: [
      ["sweets_haccp_allergen_matrix", "Allergen Matrix"],
      ["sweets_haccp_supplier_eval", "Supplier Evaluation"],
      ["sweets_haccp_sop", "SOP"],
      ["sweets_haccp_ccp_monitoring", "CCP Monitoring"],
      ["sweets_haccp_dm_inspection", "Dubai Municipality Inspection"],
      ["sweets_haccp_mock_recall", "Mock Recall"],
    ],
  },
  {
    id: "SWEETS_PEOPLE",
    label: "Inspection, Training & Certificates",
    emoji: "🎓",
    types: [
      ["sweets_internal_audit", "Internal Audit"],
      ["sweets_branch_inspection", "Branch Inspection Reports"],
      ["sweets_training_record", "Internal Training (legacy single records)"],
      ["sweets_training_session", "Training Sessions"],
      ["sweets_training_annual_plan", "Annual Training Plan"],
      ["sweets_training_questions", "Training Question Bank"],
      ["sweets_training_reference", "Training References"],
      ["sweets_training_config", "Training Modules Config"],
      ["sweets_training_settings", "Training Settings"],
      ["sweets_training_certificate", "Training Certificates"],
      ["sweets_ohc_certificate", "OHC Certificates"],
      ["sweets_product_catalog", "Products Catalogue"],
    ],
  },
  {
    id: "SWEETS_VEHICLES",
    label: "Vehicles",
    emoji: "🚚",
    types: [
      ["sweets_cars_loading_inspection", "Loading Inspection"],
      ["sweets_truck_daily_cleaning", "Truck Daily Cleaning"],
      ["sweets_cars_loading_lookup_vehicle_numbers", "Vehicle Numbers (lookup)"],
      ["sweets_cars_loading_lookup_driver_names", "Driver Names (lookup)"],
      ["sweets_truck_daily_cleaning_lookup_truck_numbers", "Truck Numbers (lookup)"],
    ],
  },
  {
    id: "SWEETS_OPERATIONS",
    label: "HSE, Maintenance, Returns & Stock",
    emoji: "🦺",
    types: [
      ["sweets_hse_log", "HSE Log"],
      ["sweets_hse_company_profile", "HSE Company Profile"],
      ["sweets_hse_policies", "HSE Policies"],
      ["sweets_hse_sops", "HSE SOPs"],
      ["sweets_hse_risk_register", "HSE Risk Register"],
      ["sweets_hse_capa", "HSE CAPA Tracker"],
      ["sweets_hse_incident", "HSE Incident Report"],
      ["sweets_hse_ncr", "HSE Non-Conformance (NCR)"],
      ["sweets_hse_work_permit", "HSE Work Permit"],
      ["sweets_hse_cleaning", "HSE Cleaning & Sanitation"],
      ["sweets_hse_swabs", "HSE Microbiological Swabs"],
      ["sweets_hse_pest_control", "HSE Pest Control"],
      ["sweets_hse_waste", "HSE Waste Disposal"],
      ["sweets_hse_welfare", "HSE Worker Welfare"],
      ["sweets_hse_fire_equipment", "HSE Fire Equipment"],
      ["sweets_hse_evacuation", "HSE Evacuation Drill"],
      ["sweets_hse_emergency_contacts", "HSE Emergency Contacts"],
      ["sweets_hse_forklift", "HSE Forklift Inspection"],
      ["sweets_hse_equipment_maintenance", "HSE Equipment Maintenance"],
      ["sweets_hse_ppe", "HSE PPE Issue Log"],
      ["sweets_hse_toolbox", "HSE Toolbox Meeting"],
      ["sweets_hse_licenses", "HSE Licences & Certificates"],
      ["sweets_hse_monthly", "HSE Monthly Safety Report"],
      ["sweets_maintenance_log", "Maintenance Work Orders"],
      ["sweets_product_returns", "Product Returns"],
      ["sweets_stock_count", "Stock Count"],
    ],
  },
  {
    id: "SWEETS_CONFIG",
    label: "Configuration",
    emoji: "⚙️",
    types: [
      ["sweets_coolers_config", "Storage Units (config)"],
      ["sweets_staff_directory", "Staff List (config)"],
    ],
  },
];

export const SWEETS_REPORT_TYPES = SWEETS_REPORT_MODULES.flatMap((m) => m.types.map(([t]) => t));
