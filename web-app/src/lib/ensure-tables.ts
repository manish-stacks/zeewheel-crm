import { DB } from './db';

let ensured = false;

async function ensureColumn(table: string, column: string, definition: string): Promise<void> {
  try {
    const exists = await DB.val<number>(
      `SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [table, column]
    );
    if (!exists) {
      await DB.exec(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    }
  } catch (err) {
    console.error(`[ensureColumn ${table}.${column}]`, err);
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __gdTablesEnsured: boolean | undefined;
}

async function ensureIndex(table: string, indexName: string, columns: string): Promise<void> {
  try {
    const exists = await DB.val<number>(
      `SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
      [table, indexName]
    );
    if (!exists) {
      await DB.exec(`CREATE INDEX \`${indexName}\` ON \`${table}\` (${columns})`);
    }
  } catch {
    // ignore if table/column differs or index already exists
  }
}

export async function ensureExtendedTables(): Promise<void> {
  if (global.__gdTablesEnsured || ensured) return;
  try {
    await DB.exec(`
      CREATE TABLE IF NOT EXISTS attendance (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        work_date DATE NOT NULL,
        check_in TIME NULL,
        check_out TIME NULL,
        status ENUM('present','late','half_day','absent','wfh','leave','holiday') NOT NULL DEFAULT 'present',
        notes VARCHAR(255) NULL,
        marked_by INT UNSIGNED NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_att_user_date (user_id, work_date),
        KEY idx_att_date (work_date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await ensureColumn('attendance', 'work_mode', "VARCHAR(16) NOT NULL DEFAULT 'WFO'");
    await ensureColumn('attendance', 'hours_worked', 'DECIMAL(5,2) NULL');
    await ensureColumn('attendance', 'is_late', 'TINYINT(1) NOT NULL DEFAULT 0');
    await ensureColumn('attendance', 'lat', 'DECIMAL(10,7) NULL');
    await ensureColumn('attendance', 'lng', 'DECIMAL(10,7) NULL');
    await ensureColumn('attendance', 'location_text', 'VARCHAR(255) NULL');
    await ensureColumn('attendance', 'device', 'VARCHAR(32) NULL');

    // Safely allow 'leave' and 'holiday' values in status enum
    try {
      await DB.exec(
        "ALTER TABLE `attendance` MODIFY COLUMN `status` ENUM('present','late','half_day','absent','wfh','leave','holiday') NOT NULL DEFAULT 'present'"
      );
    } catch {
      // ignore if already modified
    }

    await DB.exec(`
      CREATE TABLE IF NOT EXISTS leave_requests (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        leave_type VARCHAR(24) NOT NULL DEFAULT 'casual',
        from_date DATE NOT NULL,
        to_date DATE NOT NULL,
        days DECIMAL(4,1) NOT NULL DEFAULT 1,
        reason TEXT NULL,
        status ENUM('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
        approved_by INT UNSIGNED NULL,
        review_note VARCHAR(255) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_lr_user (user_id),
        KEY idx_lr_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Allow extended leave types (maternity, paternity, short, half_day, other, etc.)
    try {
      await DB.exec("ALTER TABLE `leave_requests` MODIFY COLUMN `leave_type` VARCHAR(24) NOT NULL DEFAULT 'casual'");
    } catch {
      // ignore
    }
    await ensureColumn('leave_requests', 'duration', "VARCHAR(20) NOT NULL DEFAULT 'SINGLE_DAY'");
    await ensureColumn('leave_requests', 'hourly_start', 'VARCHAR(10) NULL');
    await ensureColumn('leave_requests', 'hourly_end', 'VARCHAR(10) NULL');
    await ensureColumn('leave_requests', 'hourly_hours', 'DECIMAL(4,2) NULL');
    await ensureColumn('leave_requests', 'rejection_reason', 'VARCHAR(500) NULL');

    await DB.exec(`
      CREATE TABLE IF NOT EXISTS employee_salaries (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL UNIQUE,
        basic_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
        hra DECIMAL(12,2) NOT NULL DEFAULT 0,
        allowances DECIMAL(12,2) NOT NULL DEFAULT 0,
        pf_deduction DECIMAL(12,2) NOT NULL DEFAULT 0,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await ensureColumn('employee_salaries', 'monthly_ctc', 'DECIMAL(12,2) NOT NULL DEFAULT 0');

    await DB.exec(`
      CREATE TABLE IF NOT EXISTS payroll_runs (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        period VARCHAR(7) NOT NULL,
        working_days INT NOT NULL DEFAULT 26,
        present_days DECIMAL(5,1) NOT NULL DEFAULT 0,
        leave_days DECIMAL(5,1) NOT NULL DEFAULT 0,
        basic_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
        hra DECIMAL(12,2) NOT NULL DEFAULT 0,
        allowances DECIMAL(12,2) NOT NULL DEFAULT 0,
        commissions DECIMAL(12,2) NOT NULL DEFAULT 0,
        deductions DECIMAL(12,2) NOT NULL DEFAULT 0,
        net_salary DECIMAL(12,2) NOT NULL DEFAULT 0,
        status ENUM('draft','approved','paid') NOT NULL DEFAULT 'draft',
        paid_at DATETIME NULL,
        notes VARCHAR(500) NULL,
        created_by INT UNSIGNED NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_pay_user_period (user_id, period)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await ensureColumn('payroll_runs', 'conveyance', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'medical', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'special_allow', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'gross_salary', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'absent_days', 'DECIMAL(5,1) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'half_days', 'DECIMAL(5,1) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'late_count', 'INT NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'short_leave_count', 'INT NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'lop_days', 'DECIMAL(5,2) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'lop_amount', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'pf', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'esi', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'tds', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'profession_tax', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'other_earnings', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    await ensureColumn('payroll_runs', 'other_deduct', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    try {
      await DB.exec('ALTER TABLE `payroll_runs` MODIFY COLUMN `notes` VARCHAR(500) NULL');
    } catch {
      // ignore
    }

    await DB.exec(`
      CREATE TABLE IF NOT EXISTS hr_settings (
        key_name VARCHAR(100) PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await DB.exec(`
      CREATE TABLE IF NOT EXISTS chat_groups (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description VARCHAR(255) NULL,
        is_default TINYINT(1) NOT NULL DEFAULT 0,
        created_by INT UNSIGNED NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await ensureColumn('chat_groups', 'type', "VARCHAR(16) NOT NULL DEFAULT 'GROUP'");
    await ensureColumn('chat_groups', 'avatar', 'VARCHAR(255) NULL');
    await ensureColumn('chat_groups', 'updated_at', 'DATETIME NULL');

    await DB.exec(`
      CREATE TABLE IF NOT EXISTS chat_group_members (
        group_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED NOT NULL,
        joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (group_id, user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await ensureColumn('chat_group_members', 'role', "VARCHAR(16) NOT NULL DEFAULT 'MEMBER'");
    await ensureColumn('chat_group_members', 'last_read_at', 'DATETIME NULL');
    await ensureColumn('chat_group_members', 'typing_at', 'DATETIME NULL');

    await DB.exec(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        group_id INT UNSIGNED NOT NULL,
        sender_id INT UNSIGNED NOT NULL,
        body TEXT NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        KEY idx_cm_group (group_id, id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await ensureColumn('chat_messages', 'reply_to_id', 'INT UNSIGNED NULL');
    await ensureColumn('chat_messages', 'attachment_url', 'VARCHAR(500) NULL');
    await ensureColumn('chat_messages', 'attachment_type', 'VARCHAR(64) NULL');
    await ensureColumn('chat_messages', 'attachment_name', 'VARCHAR(255) NULL');
    await ensureColumn('chat_messages', 'is_edited', 'TINYINT(1) NOT NULL DEFAULT 0');
    await ensureColumn('chat_messages', 'edited_at', 'DATETIME NULL');
    await ensureColumn('chat_messages', 'is_pinned', 'TINYINT(1) NOT NULL DEFAULT 0');
    await ensureColumn('chat_messages', 'is_deleted', 'TINYINT(1) NOT NULL DEFAULT 0');
    await ensureColumn('chat_messages', 'forwarded_from_id', 'INT UNSIGNED NULL');
    await ensureColumn('chat_messages', 'mentions_json', 'TEXT NULL');

    await DB.exec(`
      CREATE TABLE IF NOT EXISTS chat_message_reactions (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        message_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED NOT NULL,
        emoji VARCHAR(16) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_cmr (message_id, user_id, emoji),
        KEY idx_cmr_msg (message_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await DB.exec(`
      CREATE TABLE IF NOT EXISTS chat_message_deletions (
        message_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (message_id, user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // Ensure default "All Team" chat group exists
    let defGroup = await DB.val<number>('SELECT id FROM chat_groups WHERE is_default = 1 LIMIT 1');
    if (!defGroup) {
      defGroup = await DB.insert('chat_groups', {
        name: 'All Team',
        description: 'Company-wide announcements & discussions',
        is_default: 1,
        type: 'GROUP',
        updated_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      });
    }
    const activeUsers = await DB.col<number>('SELECT id FROM users WHERE is_active = 1 AND deleted_at IS NULL');
    for (const uid of activeUsers) {
      await DB.exec('INSERT IGNORE INTO chat_group_members (group_id, user_id) VALUES (?, ?)', [defGroup, uid]);
    }

    // Optional employee profile photo, KYC documents & bank details
    await ensureColumn('employee_profiles', 'photo_url', 'VARCHAR(500) NULL');
    await ensureColumn('employee_profiles', 'aadhaar_url', 'VARCHAR(500) NULL');
    await ensureColumn('employee_profiles', 'pan_url', 'VARCHAR(500) NULL');
    await ensureColumn('employee_profiles', 'bank_account_holder', 'VARCHAR(150) NULL');
    await ensureColumn('employee_profiles', 'bank_name', 'VARCHAR(120) NULL');
    await ensureColumn('employee_profiles', 'bank_account_no', 'VARCHAR(60) NULL');
    await ensureColumn('employee_profiles', 'bank_ifsc', 'VARCHAR(30) NULL');
    await ensureColumn('employee_profiles', 'bank_upi', 'VARCHAR(100) NULL');

    // Optional call recording URL on calls table
    await ensureColumn('calls', 'recording_url', 'VARCHAR(500) NULL');

    // Allow admins to view/copy Master API Key multiple times
    await ensureColumn('api_keys', 'raw_key', 'VARCHAR(120) NULL');

    // Sticky Notes & Reminders
    await DB.exec(`
      CREATE TABLE IF NOT EXISTS sticky_notes (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        title VARCHAR(160) NOT NULL DEFAULT '',
        content TEXT NOT NULL,
        color VARCHAR(20) NOT NULL DEFAULT 'yellow',
        reminder_at DATETIME NULL,
        is_pinned TINYINT(1) NOT NULL DEFAULT 0,
        is_done TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
        KEY idx_sn_user (user_id, is_pinned, is_done)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    // High-impact production performance indexes
    await ensureIndex('leads', 'idx_leads_list_perf', 'deleted_at, merged_into, created_at');
    await ensureIndex('leads', 'idx_leads_assignee_status', 'assigned_to, status_id');
    await ensureIndex('leads', 'idx_leads_branch_created', 'branch_id, created_at');
    await ensureIndex('leads', 'idx_leads_source_created', 'source_id, created_at');
    await ensureIndex('inspections', 'idx_insp_inspector_status', 'inspector_id, status');
    await ensureIndex('inspections', 'idx_insp_lead_id', 'lead_id, id');
    await ensureIndex('calls', 'idx_calls_lead_id', 'lead_id, id');
    await ensureIndex('followups', 'idx_fu_status_due', 'status, due_at');
    await ensureIndex('notifications', 'idx_notif_user_read', 'user_id, is_read, id');
    await ensureIndex('user_sessions', 'idx_sess_hash', 'session_hash');

    ensured = true;
    global.__gdTablesEnsured = true;
  } catch (err) {
    console.error('[ensureExtendedTables]', err);
  }
}

export async function getHrSetting<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await DB.val<string>('SELECT value_json FROM hr_settings WHERE key_name = ?', [key]);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function setHrSetting(key: string, value: unknown): Promise<void> {
  await DB.exec(
    `INSERT INTO hr_settings (key_name, value_json) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE value_json = VALUES(value_json)`,
    [key, JSON.stringify(value)]
  );
}
