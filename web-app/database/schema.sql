-- =====================================================================
-- GaadiDesk – Scrap Car Buying & Resale CRM / ERP
-- Schema for MySQL 8.0+ / MariaDB 10.6+   (utf8mb4, InnoDB, FK constraints)
-- =====================================================================
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
-- Organisation, users, RBAC
-- ---------------------------------------------------------------------
CREATE TABLE branches (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  type ENUM('branch','yard','both') NOT NULL DEFAULT 'branch',
  city VARCHAR(80) NULL,
  state VARCHAR(80) NULL,
  address VARCHAR(255) NULL,
  phone VARCHAR(20) NULL,
  manager_id INT UNSIGNED NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE roles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NULL,
  data_scope ENUM('own','team','branch','all') NOT NULL DEFAULT 'own',
  is_system TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE permissions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  module VARCHAR(40) NOT NULL,
  action VARCHAR(20) NOT NULL,
  label VARCHAR(120) NOT NULL,
  UNIQUE KEY uq_perm (module, action)
) ENGINE=InnoDB;

CREATE TABLE role_permissions (
  role_id INT UNSIGNED NOT NULL,
  permission_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  emp_code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  mobile VARCHAR(15) NULL,
  password_hash VARCHAR(255) NOT NULL,
  role_id INT UNSIGNED NOT NULL,
  branch_id INT UNSIGNED NULL,
  team_leader_id INT UNSIGNED NULL,
  data_scope ENUM('own','team','branch','all') NULL COMMENT 'NULL = inherit from role',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  theme ENUM('light','dark') NOT NULL DEFAULT 'light',
  last_login_at DATETIME NULL,
  password_changed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  KEY idx_users_role (role_id),
  KEY idx_users_branch (branch_id),
  KEY idx_users_tl (team_leader_id),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id),
  CONSTRAINT fk_users_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_users_tl FOREIGN KEY (team_leader_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

ALTER TABLE branches ADD CONSTRAINT fk_branch_manager FOREIGN KEY (manager_id) REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE user_permissions (
  user_id INT UNSIGNED NOT NULL,
  permission_id INT UNSIGNED NOT NULL,
  allow TINYINT(1) NOT NULL COMMENT '1 = grant, 0 = revoke (overrides role)',
  PRIMARY KEY (user_id, permission_id),
  CONSTRAINT fk_up_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_up_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE user_branches (
  user_id INT UNSIGNED NOT NULL,
  branch_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, branch_id),
  CONSTRAINT fk_ub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ub_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE employee_profiles (
  user_id INT UNSIGNED PRIMARY KEY,
  designation VARCHAR(80) NULL,
  department VARCHAR(80) NULL,
  joining_date DATE NULL,
  address VARCHAR(255) NULL,
  emergency_contact VARCHAR(60) NULL,
  photo_path VARCHAR(255) NULL,
  CONSTRAINT fk_ep_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE login_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  email VARCHAR(160) NOT NULL,
  ip VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  success TINYINT(1) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_lh_email_time (email, created_at),
  KEY idx_lh_ip_time (ip, created_at),
  KEY idx_lh_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE user_sessions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  session_hash CHAR(64) NOT NULL UNIQUE,
  ip VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  last_activity DATETIME NOT NULL,
  revoked TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_us_user (user_id),
  CONSTRAINT fk_us_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Masters
-- ---------------------------------------------------------------------
CREATE TABLE lead_sources (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE lead_statuses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(60) NOT NULL UNIQUE,
  slug VARCHAR(60) NOT NULL UNIQUE,
  color VARCHAR(20) NOT NULL DEFAULT 'slate',
  sort_order INT NOT NULL DEFAULT 0,
  stage ENUM('open','won','lost') NOT NULL DEFAULT 'open',
  is_system TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE fuel_types (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(40) NOT NULL UNIQUE, is_active TINYINT(1) NOT NULL DEFAULT 1) ENGINE=InnoDB;
CREATE TABLE transmissions (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(40) NOT NULL UNIQUE, is_active TINYINT(1) NOT NULL DEFAULT 1) ENGINE=InnoDB;
CREATE TABLE vehicle_categories (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(40) NOT NULL UNIQUE, is_active TINYINT(1) NOT NULL DEFAULT 1) ENGINE=InnoDB;
CREATE TABLE payment_methods (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(40) NOT NULL UNIQUE, is_active TINYINT(1) NOT NULL DEFAULT 1) ENGINE=InnoDB;
CREATE TABLE document_types (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  is_required TINYINT(1) NOT NULL DEFAULT 0,
  has_expiry TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;
CREATE TABLE expense_categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  vehicle_cost_type ENUM('repair','transport','documentation','fuel','pickup','commission','dealer_commission','other') NULL
    COMMENT 'When set and an expense is linked to a stock vehicle, it is allocated to that vehicle',
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE car_brands (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(60) NOT NULL UNIQUE,
  origin VARCHAR(40) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE car_models (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  brand_id INT UNSIGNED NOT NULL,
  name VARCHAR(80) NOT NULL,
  category_id INT UNSIGNED NULL,
  is_discontinued TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_model (brand_id, name),
  CONSTRAINT fk_model_brand FOREIGN KEY (brand_id) REFERENCES car_brands(id) ON DELETE CASCADE,
  CONSTRAINT fk_model_cat FOREIGN KEY (category_id) REFERENCES vehicle_categories(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE car_variants (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  model_id INT UNSIGNED NOT NULL,
  name VARCHAR(80) NOT NULL,
  fuel_type_id INT UNSIGNED NULL,
  transmission_id INT UNSIGNED NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_variant (model_id, name),
  CONSTRAINT fk_variant_model FOREIGN KEY (model_id) REFERENCES car_models(id) ON DELETE CASCADE,
  CONSTRAINT fk_variant_fuel FOREIGN KEY (fuel_type_id) REFERENCES fuel_types(id) ON DELETE SET NULL,
  CONSTRAINT fk_variant_trans FOREIGN KEY (transmission_id) REFERENCES transmissions(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE inspection_checklist (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  section ENUM('exterior','interior','mechanical') NOT NULL,
  item VARCHAR(80) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_check (section, item)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- CRM: customers, leads
-- ---------------------------------------------------------------------
CREATE TABLE customers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  mobile VARCHAR(15) NOT NULL,
  alt_mobile VARCHAR(15) NULL,
  whatsapp VARCHAR(15) NULL,
  email VARCHAR(160) NULL,
  customer_type ENUM('individual','dealer','corporate','fleet','other') NOT NULL DEFAULT 'individual',
  preferred_time VARCHAR(40) NULL,
  address VARCHAR(255) NULL,
  city VARCHAR(80) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_cust_mobile (mobile),
  KEY idx_cust_alt (alt_mobile),
  KEY idx_cust_name (name)
) ENGINE=InnoDB;

CREATE TABLE leads (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_code VARCHAR(20) NOT NULL UNIQUE,
  customer_id INT UNSIGNED NOT NULL,
  source_id INT UNSIGNED NULL,
  campaign VARCHAR(120) NULL,
  ad_set VARCHAR(120) NULL,
  ad_name VARCHAR(120) NULL,
  branch_id INT UNSIGNED NULL,
  assigned_to INT UNSIGNED NULL,
  team_leader_id INT UNSIGNED NULL,
  status_id INT UNSIGNED NOT NULL,
  priority ENUM('high','medium','low') NOT NULL DEFAULT 'medium',
  reg_no VARCHAR(15) NULL,
  brand_id INT UNSIGNED NULL,
  model_id INT UNSIGNED NULL,
  variant_id INT UNSIGNED NULL,
  mfg_year SMALLINT NULL,
  reg_year SMALLINT NULL,
  fuel_type_id INT UNSIGNED NULL,
  transmission_id INT UNSIGNED NULL,
  category_id INT UNSIGNED NULL,
  km_driven INT UNSIGNED NULL,
  vehicle_condition ENUM('running','not_running','accidental','scrap','good','average') NULL,
  insurance_status ENUM('active','expired','none','unknown') NULL,
  rc_available ENUM('yes','no','lost','duplicate') NULL,
  vehicle_location VARCHAR(255) NULL,
  area VARCHAR(80) NULL,
  expected_price DECIMAL(12,2) NULL,
  customer_remarks TEXT NULL,
  internal_notes TEXT NULL,
  custom_data JSON NULL,
  last_contact_at DATETIME NULL,
  next_followup_at DATETIME NULL,
  merged_into INT UNSIGNED NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  KEY idx_leads_status (status_id),
  KEY idx_leads_assigned (assigned_to),
  KEY idx_leads_branch (branch_id),
  KEY idx_leads_source (source_id),
  KEY idx_leads_created (created_at),
  KEY idx_leads_followup (next_followup_at),
  KEY idx_leads_reg (reg_no),
  KEY idx_leads_brand (brand_id),
  CONSTRAINT fk_leads_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_leads_source FOREIGN KEY (source_id) REFERENCES lead_sources(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_assigned FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_tl FOREIGN KEY (team_leader_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_status FOREIGN KEY (status_id) REFERENCES lead_statuses(id),
  CONSTRAINT fk_leads_brand FOREIGN KEY (brand_id) REFERENCES car_brands(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_model FOREIGN KEY (model_id) REFERENCES car_models(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_variant FOREIGN KEY (variant_id) REFERENCES car_variants(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_fuel FOREIGN KEY (fuel_type_id) REFERENCES fuel_types(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_trans FOREIGN KEY (transmission_id) REFERENCES transmissions(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_cat FOREIGN KEY (category_id) REFERENCES vehicle_categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_leads_merged FOREIGN KEY (merged_into) REFERENCES leads(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Append-only timeline. Rows are never updated or deleted by the app.
CREATE TABLE lead_activities (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL,
  type VARCHAR(30) NOT NULL COMMENT 'created, assigned, call, followup, status, comment, price, booking, inspection, purchase, document, payment, pickup, merge, edit',
  title VARCHAR(200) NOT NULL,
  details TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_la_lead (lead_id, created_at),
  CONSTRAINT fk_la_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  CONSTRAINT fk_la_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE lead_assignments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id INT UNSIGNED NOT NULL,
  from_user_id INT UNSIGNED NULL,
  to_user_id INT UNSIGNED NULL,
  assigned_by INT UNSIGNED NULL,
  method ENUM('manual','bulk','auto','transfer','import','api') NOT NULL DEFAULT 'manual',
  reason VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_las_lead (lead_id),
  CONSTRAINT fk_las_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  CONSTRAINT fk_las_from FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_las_to FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_las_by FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE followups (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL,
  due_at DATETIME NOT NULL,
  notes VARCHAR(500) NULL,
  status ENUM('pending','done','cancelled') NOT NULL DEFAULT 'pending',
  outcome VARCHAR(255) NULL,
  done_at DATETIME NULL,
  reminded_at DATETIME NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_fu_due (status, due_at),
  KEY idx_fu_user (user_id),
  KEY idx_fu_lead (lead_id),
  CONSTRAINT fk_fu_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  CONSTRAINT fk_fu_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE calls (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lead_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL,
  direction ENUM('outgoing','incoming') NOT NULL DEFAULT 'outgoing',
  outcome ENUM('connected','not_answered','busy','switched_off','wrong_number','call_back') NOT NULL,
  duration_sec INT UNSIGNED NULL,
  notes VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_calls_lead (lead_id),
  KEY idx_calls_user_time (user_id, created_at),
  CONSTRAINT fk_calls_lead FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  CONSTRAINT fk_calls_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Bookings & inspections
-- ---------------------------------------------------------------------
CREATE TABLE bookings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_code VARCHAR(20) NOT NULL UNIQUE,
  lead_id INT UNSIGNED NOT NULL,
  branch_id INT UNSIGNED NULL,
  inspection_date DATE NOT NULL,
  inspection_time TIME NOT NULL,
  duration_min SMALLINT UNSIGNED NOT NULL DEFAULT 60,
  address VARCHAR(255) NOT NULL,
  map_url VARCHAR(500) NULL,
  lat DECIMAL(10,7) NULL,
  lng DECIMAL(10,7) NULL,
  inspector_id INT UNSIGNED NULL,
  team VARCHAR(80) NULL,
  status ENUM('requested','confirmed','inspector_assigned','on_the_way','reached','started','completed','rescheduled','cancelled','no_show') NOT NULL DEFAULT 'requested',
  customer_availability VARCHAR(120) NULL,
  instructions VARCHAR(500) NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_bk_date (inspection_date, inspection_time),
  KEY idx_bk_inspector (inspector_id, inspection_date),
  KEY idx_bk_status (status),
  CONSTRAINT fk_bk_lead FOREIGN KEY (lead_id) REFERENCES leads(id),
  CONSTRAINT fk_bk_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_bk_inspector FOREIGN KEY (inspector_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE booking_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL,
  from_status VARCHAR(30) NULL,
  to_status VARCHAR(30) NULL,
  old_slot VARCHAR(40) NULL,
  new_slot VARCHAR(40) NULL,
  note VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_bh_booking (booking_id),
  CONSTRAINT fk_bh_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE inspections (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  inspection_code VARCHAR(20) NOT NULL UNIQUE,
  lead_id INT UNSIGNED NOT NULL,
  booking_id INT UNSIGNED NULL,
  inspector_id INT UNSIGNED NULL,
  reg_no VARCHAR(15) NULL,
  brand_id INT UNSIGNED NULL,
  model_id INT UNSIGNED NULL,
  mfg_year SMALLINT NULL,
  fuel_type_id INT UNSIGNED NULL,
  odometer INT UNSIGNED NULL,
  chassis_no VARCHAR(30) NULL,
  engine_no VARCHAR(30) NULL,
  vehicle_location VARCHAR(255) NULL,
  rc_original ENUM('yes','no','duplicate') NULL,
  insurance ENUM('active','expired','none') NULL,
  puc ENUM('valid','expired','none') NULL,
  hypothecation ENUM('none','active','cleared') NULL,
  owner_count TINYINT UNSIGNED NULL,
  seller_id_verified TINYINT(1) NOT NULL DEFAULT 0,
  pending_challans DECIMAL(10,2) NULL,
  other_documents VARCHAR(255) NULL,
  overall_rating ENUM('excellent','good','average','poor','scrap') NULL,
  damage_map JSON NULL COMMENT 'Array of damaged panel keys',
  estimated_price DECIMAL(12,2) NULL,
  remarks TEXT NULL,
  inspector_signature VARCHAR(255) NULL,
  customer_signature VARCHAR(255) NULL,
  lat DECIMAL(10,7) NULL,
  lng DECIMAL(10,7) NULL,
  status ENUM('draft','submitted','reviewed') NOT NULL DEFAULT 'draft',
  submitted_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_ins_lead (lead_id),
  KEY idx_ins_inspector (inspector_id),
  KEY idx_ins_status (status),
  CONSTRAINT fk_ins_lead FOREIGN KEY (lead_id) REFERENCES leads(id),
  CONSTRAINT fk_ins_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
  CONSTRAINT fk_ins_inspector FOREIGN KEY (inspector_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE inspection_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  inspection_id INT UNSIGNED NOT NULL,
  checklist_id INT UNSIGNED NULL,
  section VARCHAR(20) NOT NULL,
  item VARCHAR(80) NOT NULL,
  rating ENUM('good','average','poor','damaged','na') NOT NULL DEFAULT 'na',
  remarks VARCHAR(255) NULL,
  UNIQUE KEY uq_ii (inspection_id, section, item),
  CONSTRAINT fk_ii_ins FOREIGN KEY (inspection_id) REFERENCES inspections(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Generic file store (inspection photos/videos, pickup photos, documents, payment proofs, invoices, listing photos)
CREATE TABLE attachments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  entity_type VARCHAR(30) NOT NULL COMMENT 'inspection, pickup, document, purchase_payment, sale_payment, expense, inventory, listing, sale',
  entity_id INT UNSIGNED NOT NULL,
  category VARCHAR(40) NULL COMMENT 'front, rear, left, right, interior, dashboard, odometer, engine, chassis, rc, damage, additional, video ...',
  phase ENUM('before','after') NULL,
  file_path VARCHAR(255) NOT NULL,
  original_name VARCHAR(200) NULL,
  mime VARCHAR(80) NOT NULL,
  size_bytes INT UNSIGNED NOT NULL DEFAULT 0,
  remarks VARCHAR(255) NULL,
  uploaded_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_att_entity (entity_type, entity_id),
  CONSTRAINT fk_att_user FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE OR REPLACE VIEW inspection_photos AS
  SELECT id, entity_id AS inspection_id, category, phase, file_path, mime, remarks, uploaded_by, created_at
  FROM attachments WHERE entity_type = 'inspection';

-- ---------------------------------------------------------------------
-- Purchase, payments, pickup, documents
-- ---------------------------------------------------------------------
CREATE TABLE vehicle_master (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reg_no VARCHAR(15) NULL,
  brand_id INT UNSIGNED NULL,
  model_id INT UNSIGNED NULL,
  variant_id INT UNSIGNED NULL,
  mfg_year SMALLINT NULL,
  reg_year SMALLINT NULL,
  fuel_type_id INT UNSIGNED NULL,
  transmission_id INT UNSIGNED NULL,
  category_id INT UNSIGNED NULL,
  chassis_no VARCHAR(30) NULL,
  engine_no VARCHAR(30) NULL,
  color VARCHAR(30) NULL,
  owner_count TINYINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_vm_reg (reg_no),
  CONSTRAINT fk_vm_brand FOREIGN KEY (brand_id) REFERENCES car_brands(id) ON DELETE SET NULL,
  CONSTRAINT fk_vm_model FOREIGN KEY (model_id) REFERENCES car_models(id) ON DELETE SET NULL,
  CONSTRAINT fk_vm_variant FOREIGN KEY (variant_id) REFERENCES car_variants(id) ON DELETE SET NULL,
  CONSTRAINT fk_vm_fuel FOREIGN KEY (fuel_type_id) REFERENCES fuel_types(id) ON DELETE SET NULL,
  CONSTRAINT fk_vm_trans FOREIGN KEY (transmission_id) REFERENCES transmissions(id) ON DELETE SET NULL,
  CONSTRAINT fk_vm_cat FOREIGN KEY (category_id) REFERENCES vehicle_categories(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE purchases (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  purchase_code VARCHAR(20) NOT NULL UNIQUE,
  lead_id INT UNSIGNED NOT NULL,
  booking_id INT UNSIGNED NULL,
  inspection_id INT UNSIGNED NULL,
  customer_id INT UNSIGNED NOT NULL,
  vehicle_id INT UNSIGNED NOT NULL,
  branch_id INT UNSIGNED NULL,
  inspector_id INT UNSIGNED NULL,
  purchase_manager_id INT UNSIGNED NULL,
  quoted_price DECIMAL(12,2) NOT NULL DEFAULT 0,
  negotiated_price DECIMAL(12,2) NOT NULL DEFAULT 0,
  approved_price DECIMAL(12,2) NULL,
  booking_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  purchase_date DATE NULL,
  pickup_date DATE NULL,
  pickup_location VARCHAR(255) NULL,
  status ENUM('draft','pending_approval','approved','rejected','booked','part_paid','paid','completed','cancelled') NOT NULL DEFAULT 'draft',
  is_locked TINYINT(1) NOT NULL DEFAULT 0,
  cancel_reason VARCHAR(255) NULL,
  notes TEXT NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_pur_status (status),
  KEY idx_pur_date (purchase_date),
  KEY idx_pur_branch (branch_id),
  KEY idx_pur_pm (purchase_manager_id),
  CONSTRAINT fk_pur_lead FOREIGN KEY (lead_id) REFERENCES leads(id),
  CONSTRAINT fk_pur_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
  CONSTRAINT fk_pur_ins FOREIGN KEY (inspection_id) REFERENCES inspections(id) ON DELETE SET NULL,
  CONSTRAINT fk_pur_cust FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_pur_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicle_master(id),
  CONSTRAINT fk_pur_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_pur_inspector FOREIGN KEY (inspector_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_pur_pm FOREIGN KEY (purchase_manager_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE purchase_price_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  purchase_id INT UNSIGNED NOT NULL,
  field VARCHAR(30) NOT NULL,
  old_value DECIMAL(12,2) NULL,
  new_value DECIMAL(12,2) NULL,
  reason VARCHAR(255) NULL,
  user_id INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_pph (purchase_id),
  CONSTRAINT fk_pph_pur FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE purchase_approvals (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  purchase_id INT UNSIGNED NOT NULL,
  requested_by INT UNSIGNED NULL,
  requested_price DECIMAL(12,2) NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  decided_by INT UNSIGNED NULL,
  approved_price DECIMAL(12,2) NULL,
  remarks VARCHAR(500) NULL,
  decided_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_pa_status (status),
  CONSTRAINT fk_pa_pur FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
  CONSTRAINT fk_pa_req FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_pa_dec FOREIGN KEY (decided_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE purchase_payments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  voucher_code VARCHAR(20) NOT NULL UNIQUE,
  purchase_id INT UNSIGNED NOT NULL,
  payment_type ENUM('booking','advance','balance','refund') NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  method VARCHAR(40) NOT NULL,
  txn_id VARCHAR(80) NULL,
  bank_ref VARCHAR(80) NULL,
  paid_on DATE NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  approved_by INT UNSIGNED NULL,
  approved_at DATETIME NULL,
  notes VARCHAR(255) NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_pp_pur (purchase_id),
  KEY idx_pp_status (status, paid_on),
  CONSTRAINT fk_pp_pur FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
  CONSTRAINT fk_pp_appr FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE pickups (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pickup_code VARCHAR(20) NOT NULL UNIQUE,
  purchase_id INT UNSIGNED NOT NULL,
  driver_name VARCHAR(80) NULL,
  driver_mobile VARCHAR(15) NULL,
  team VARCHAR(80) NULL,
  assigned_to INT UNSIGNED NULL,
  scheduled_date DATETIME NULL,
  actual_date DATETIME NULL,
  pickup_location VARCHAR(255) NULL,
  yard_branch_id INT UNSIGNED NULL,
  condition_notes VARCHAR(500) NULL,
  cost DECIMAL(12,2) NULL COMMENT 'Pickup/towing cost, allocated to the stock vehicle on delivery',
  status ENUM('pending','scheduled','assigned','on_the_way','collected','delivered','completed','failed') NOT NULL DEFAULT 'pending',
  lat DECIMAL(10,7) NULL,
  lng DECIMAL(10,7) NULL,
  remarks VARCHAR(500) NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_pk_status (status),
  CONSTRAINT fk_pk_pur FOREIGN KEY (purchase_id) REFERENCES purchases(id),
  CONSTRAINT fk_pk_yard FOREIGN KEY (yard_branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_pk_user FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE vehicle_documents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  purchase_id INT UNSIGNED NOT NULL,
  document_type_id INT UNSIGNED NOT NULL,
  status ENUM('pending','uploaded','verified','rejected','expired','not_applicable') NOT NULL DEFAULT 'pending',
  expiry_date DATE NULL,
  verified_by INT UNSIGNED NULL,
  verified_at DATETIME NULL,
  remarks VARCHAR(255) NULL,
  updated_by INT UNSIGNED NULL,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_vd (purchase_id, document_type_id),
  KEY idx_vd_status (status),
  CONSTRAINT fk_vd_pur FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
  CONSTRAINT fk_vd_type FOREIGN KEY (document_type_id) REFERENCES document_types(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Inventory
-- ---------------------------------------------------------------------
CREATE TABLE inventory (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  stock_code VARCHAR(20) NOT NULL UNIQUE,
  purchase_id INT UNSIGNED NOT NULL UNIQUE,
  vehicle_id INT UNSIGNED NOT NULL,
  branch_id INT UNSIGNED NULL,
  location VARCHAR(160) NULL,
  odometer INT UNSIGNED NULL,
  purchase_price DECIMAL(12,2) NOT NULL DEFAULT 0,
  status ENUM('purchased','pickup_pending','received','under_inspection','under_repair','ready','listed','reserved','sold','scrapped','on_hold') NOT NULL DEFAULT 'received',
  purchase_date DATE NULL,
  entry_date DATE NOT NULL,
  sold_date DATE NULL,
  notes VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_inv_status (status),
  KEY idx_inv_branch (branch_id),
  KEY idx_inv_entry (entry_date),
  CONSTRAINT fk_inv_pur FOREIGN KEY (purchase_id) REFERENCES purchases(id),
  CONSTRAINT fk_inv_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicle_master(id),
  CONSTRAINT fk_inv_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE vehicle_expenses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  inventory_id INT UNSIGNED NOT NULL,
  expense_type ENUM('repair','transport','documentation','fuel','pickup','commission','dealer_commission','other') NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  expense_date DATE NOT NULL,
  description VARCHAR(255) NULL,
  company_expense_id INT UNSIGNED NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ve_inv (inventory_id),
  CONSTRAINT fk_ve_inv FOREIGN KEY (inventory_id) REFERENCES inventory(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE inventory_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  inventory_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL,
  action VARCHAR(40) NOT NULL,
  details VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ih_inv (inventory_id),
  CONSTRAINT fk_ih_inv FOREIGN KEY (inventory_id) REFERENCES inventory(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE stock_transfers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  inventory_id INT UNSIGNED NOT NULL,
  from_branch_id INT UNSIGNED NULL,
  to_branch_id INT UNSIGNED NOT NULL,
  transfer_date DATE NOT NULL,
  notes VARCHAR(255) NULL,
  user_id INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_st_inv FOREIGN KEY (inventory_id) REFERENCES inventory(id) ON DELETE CASCADE,
  CONSTRAINT fk_st_to FOREIGN KEY (to_branch_id) REFERENCES branches(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Resale
-- ---------------------------------------------------------------------
CREATE TABLE resale_listings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  listing_code VARCHAR(20) NOT NULL UNIQUE,
  inventory_id INT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  selling_price DECIMAL(12,2) NOT NULL,
  min_price DECIMAL(12,2) NULL COMMENT 'Lowest negotiable price',
  vehicle_condition VARCHAR(80) NULL,
  description TEXT NULL,
  repair_summary TEXT NULL,
  status ENUM('draft','active','reserved','sold','withdrawn') NOT NULL DEFAULT 'active',
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_rl_status (status),
  CONSTRAINT fk_rl_inv FOREIGN KEY (inventory_id) REFERENCES inventory(id)
) ENGINE=InnoDB;

CREATE TABLE buyers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  mobile VARCHAR(15) NOT NULL,
  email VARCHAR(160) NULL,
  buyer_type ENUM('individual','dealer','scrap_dealer','corporate','other') NOT NULL DEFAULT 'individual',
  address VARCHAR(255) NULL,
  city VARCHAR(80) NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  KEY idx_buyer_mobile (mobile)
) ENGINE=InnoDB;

CREATE TABLE resale_leads (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enquiry_code VARCHAR(20) NOT NULL UNIQUE,
  buyer_id INT UNSIGNED NOT NULL,
  listing_id INT UNSIGNED NULL,
  branch_id INT UNSIGNED NULL,
  budget DECIMAL(12,2) NULL,
  source_id INT UNSIGNED NULL,
  assigned_to INT UNSIGNED NULL,
  status ENUM('new','contacted','interested','visit_scheduled','test_drive','negotiation','token_received','booked','payment_pending','payment_completed','delivery_pending','delivered','cancelled') NOT NULL DEFAULT 'new',
  offered_price DECIMAL(12,2) NULL,
  next_followup_at DATETIME NULL,
  visit_at DATETIME NULL,
  notes TEXT NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_rlead_status (status),
  KEY idx_rlead_assigned (assigned_to),
  CONSTRAINT fk_rlead_buyer FOREIGN KEY (buyer_id) REFERENCES buyers(id),
  CONSTRAINT fk_rlead_listing FOREIGN KEY (listing_id) REFERENCES resale_listings(id) ON DELETE SET NULL,
  CONSTRAINT fk_rlead_user FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_rlead_source FOREIGN KEY (source_id) REFERENCES lead_sources(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- A sale row begins life as a resale booking (status booked) and moves to delivered.
-- lock_inventory_id is set while the sale is not cancelled; the UNIQUE key makes it
-- impossible at the database level for one stock vehicle to have two live sales.
CREATE TABLE sales (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sale_code VARCHAR(20) NOT NULL UNIQUE,
  listing_id INT UNSIGNED NULL,
  inventory_id INT UNSIGNED NOT NULL,
  lock_inventory_id INT UNSIGNED NULL UNIQUE,
  buyer_id INT UNSIGNED NOT NULL,
  resale_lead_id INT UNSIGNED NULL,
  branch_id INT UNSIGNED NULL,
  sales_exec_id INT UNSIGNED NULL,
  final_price DECIMAL(12,2) NOT NULL,
  token_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  status ENUM('booked','payment_pending','paid','delivered','cancelled') NOT NULL DEFAULT 'booked',
  booking_date DATE NOT NULL,
  delivery_date DATE NULL,
  delivery_exec_id INT UNSIGNED NULL,
  buyer_signature VARCHAR(255) NULL,
  delivered_at DATETIME NULL,
  cancel_reason VARCHAR(255) NULL,
  notes TEXT NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_sale_status (status),
  KEY idx_sale_date (booking_date),
  KEY idx_sale_exec (sales_exec_id),
  CONSTRAINT fk_sale_inv FOREIGN KEY (inventory_id) REFERENCES inventory(id),
  CONSTRAINT fk_sale_listing FOREIGN KEY (listing_id) REFERENCES resale_listings(id) ON DELETE SET NULL,
  CONSTRAINT fk_sale_buyer FOREIGN KEY (buyer_id) REFERENCES buyers(id),
  CONSTRAINT fk_sale_rlead FOREIGN KEY (resale_lead_id) REFERENCES resale_leads(id) ON DELETE SET NULL,
  CONSTRAINT fk_sale_exec FOREIGN KEY (sales_exec_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE OR REPLACE VIEW resale_bookings AS
  SELECT id, sale_code, listing_id, inventory_id, buyer_id, final_price, token_amount, status, booking_date, delivery_date
  FROM sales WHERE status IN ('booked','payment_pending');

CREATE TABLE sale_payments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  receipt_code VARCHAR(20) NOT NULL UNIQUE,
  sale_id INT UNSIGNED NOT NULL,
  payment_type ENUM('token','advance','balance','refund') NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  method VARCHAR(40) NOT NULL,
  txn_id VARCHAR(80) NULL,
  bank_ref VARCHAR(80) NULL,
  paid_on DATE NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'approved',
  approved_by INT UNSIGNED NULL,
  notes VARCHAR(255) NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_sp_sale (sale_id),
  CONSTRAINT fk_sp_sale FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Accounts, commission, targets
-- ---------------------------------------------------------------------
CREATE TABLE company_expenses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  expense_code VARCHAR(20) NOT NULL UNIQUE,
  category_id INT UNSIGNED NOT NULL,
  branch_id INT UNSIGNED NULL,
  inventory_id INT UNSIGNED NULL,
  amount DECIMAL(12,2) NOT NULL,
  expense_date DATE NOT NULL,
  method VARCHAR(40) NULL,
  paid_by VARCHAR(80) NULL,
  description VARCHAR(500) NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  approved_by INT UNSIGNED NULL,
  approved_at DATETIME NULL,
  reject_reason VARCHAR(255) NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  KEY idx_ce_date (expense_date),
  KEY idx_ce_status (status),
  CONSTRAINT fk_ce_cat FOREIGN KEY (category_id) REFERENCES expense_categories(id),
  CONSTRAINT fk_ce_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL,
  CONSTRAINT fk_ce_inv FOREIGN KEY (inventory_id) REFERENCES inventory(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE commission_rules (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  rule_type ENUM('per_purchase','per_sale','profit_percent','target_bonus') NOT NULL,
  role_id INT UNSIGNED NULL,
  user_id INT UNSIGNED NULL,
  amount DECIMAL(12,2) NULL,
  percent DECIMAL(5,2) NULL,
  target_count INT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cr_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_cr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE commissions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  rule_id INT UNSIGNED NULL,
  source_type ENUM('purchase','sale','target','manual') NOT NULL,
  source_id INT UNSIGNED NULL,
  period CHAR(7) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  status ENUM('pending','approved','paid','cancelled') NOT NULL DEFAULT 'pending',
  notes VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_comm (user_id, rule_id, source_type, source_id),
  KEY idx_comm_period (period),
  CONSTRAINT fk_comm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_comm_rule FOREIGN KEY (rule_id) REFERENCES commission_rules(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE targets (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  branch_id INT UNSIGNED NULL,
  department VARCHAR(80) NULL,
  period CHAR(7) NOT NULL,
  metric ENUM('leads_contacted','inspections','purchases','purchase_value','sales','sales_value') NOT NULL,
  target_value DECIMAL(14,2) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_targets_period (period),
  CONSTRAINT fk_tg_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_tg_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Notifications, integrations, system
-- ---------------------------------------------------------------------
CREATE TABLE notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  event VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  body VARCHAR(500) NULL,
  link VARCHAR(255) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_notif_user (user_id, is_read, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE notification_templates (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  event VARCHAR(40) NOT NULL,
  channel ENUM('inapp','whatsapp','sms','email') NOT NULL,
  subject VARCHAR(200) NULL,
  body TEXT NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_nt (event, channel)
) ENGINE=InnoDB;

CREATE TABLE message_log (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  channel ENUM('whatsapp','sms','email') NOT NULL,
  recipient VARCHAR(160) NOT NULL,
  subject VARCHAR(200) NULL,
  body TEXT NOT NULL,
  status ENUM('queued','sent','failed','opened_link') NOT NULL DEFAULT 'queued',
  response VARCHAR(500) NULL,
  related_type VARCHAR(30) NULL,
  related_id INT UNSIGNED NULL,
  user_id INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ml_time (created_at)
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(40) NULL,
  entity_id INT UNSIGNED NULL,
  old_values JSON NULL,
  new_values JSON NULL,
  ip VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_audit_entity (entity_type, entity_id),
  KEY idx_audit_user (user_id, created_at),
  KEY idx_audit_time (created_at)
) ENGINE=InnoDB;

CREATE TABLE system_settings (
  setting_key VARCHAR(60) PRIMARY KEY,
  setting_value TEXT NULL,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE id_sequences (
  name VARCHAR(30) PRIMARY KEY,
  prefix VARCHAR(10) NOT NULL,
  next_val INT UNSIGNED NOT NULL DEFAULT 1,
  pad TINYINT UNSIGNED NOT NULL DEFAULT 5
) ENGINE=InnoDB;

CREATE TABLE api_keys (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  key_prefix CHAR(8) NOT NULL,
  key_hash CHAR(64) NOT NULL UNIQUE,
  source_id INT UNSIGNED NULL,
  branch_id INT UNSIGNED NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_used_at DATETIME NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ak_source FOREIGN KEY (source_id) REFERENCES lead_sources(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE webhook_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  api_key_id INT UNSIGNED NULL,
  endpoint VARCHAR(60) NOT NULL,
  payload MEDIUMTEXT NULL,
  result VARCHAR(255) NULL,
  http_code SMALLINT NOT NULL DEFAULT 200,
  ip VARCHAR(45) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_wl_time (created_at)
) ENGINE=InnoDB;

CREATE TABLE assignment_rules (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  rule_type ENUM('round_robin','source','branch','area','employee') NOT NULL,
  source_id INT UNSIGNED NULL,
  branch_id INT UNSIGNED NULL,
  area_keyword VARCHAR(80) NULL,
  user_ids VARCHAR(255) NOT NULL COMMENT 'Comma separated user ids in rotation',
  rr_pointer INT UNSIGNED NOT NULL DEFAULT 0,
  priority INT NOT NULL DEFAULT 10,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

SET FOREIGN_KEY_CHECKS = 1;
