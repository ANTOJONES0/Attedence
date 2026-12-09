import mysql from 'mysql2/promise';
import { hashPassword } from './auth.js';
import { config } from './config.js';

let pool = null;

function sanitizeIdentifier(name) {
  if (!/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error(`Invalid MySQL database identifier: ${name}`);
  }
  return name;
}

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: config.mysql.host,
      port: config.mysql.port,
      user: config.mysql.user,
      password: config.mysql.password,
      database: config.mysql.database,
      allowPublicKeyRetrieval: true,
      ...(config.mysql.ssl ? { ssl: { rejectUnauthorized: false } } : {}),
      waitForConnections: true,
      connectionLimit: 10,
      namedPlaceholders: false,
      dateStrings: ['sunday_date'],
    });
  }
  return pool;
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export async function checkConnection() {
  const dbName = sanitizeIdentifier(config.mysql.database);
  try {
    const conn = await mysql.createConnection({
      host: config.mysql.host,
      port: config.mysql.port,
      user: config.mysql.user,
      password: config.mysql.password,
      database: dbName,
      allowPublicKeyRetrieval: true,
      ...(config.mysql.ssl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
    try {
      await conn.query('SELECT 1');
      return { ok: true, databaseExists: true };
    } finally {
      await conn.end();
    }
  } catch (err) {
    if (err.code !== 'ER_BAD_DB_ERROR') throw err;
    const conn = await mysql.createConnection({
      host: config.mysql.host,
      port: config.mysql.port,
      user: config.mysql.user,
      password: config.mysql.password,
      allowPublicKeyRetrieval: true,
      ...(config.mysql.ssl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
    try {
      await conn.query('SELECT 1');
      return { ok: true, databaseExists: false };
    } finally {
      await conn.end();
    }
  }
}

async function ensureColumn(conn, table, column, alterSql) {
  const [cols] = await conn.query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [column]);
  if (cols.length === 0) {
    await conn.query(alterSql);
  }
}

export async function initDatabase({ seedSample = false } = {}) {
  const dbName = sanitizeIdentifier(config.mysql.database);
  const baseOpts = {
    host: config.mysql.host,
    port: config.mysql.port,
    user: config.mysql.user,
    password: config.mysql.password,
    allowPublicKeyRetrieval: true,
    ...(config.mysql.ssl ? { ssl: { rejectUnauthorized: false } } : {}),
    multipleStatements: true,
  };

  let bootstrapConn;
  try {
    bootstrapConn = await mysql.createConnection(baseOpts);
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
    );
    await bootstrapConn.query(`USE \`${dbName}\`;`);
  } catch (err) {
    if (bootstrapConn) {
      await bootstrapConn.end().catch(() => {});
    }
    if (err.code === 'ER_DBACCESS_DENIED_ERROR' || err.code === 'ER_ACCESS_DENIED_ERROR') {
      bootstrapConn = await mysql.createConnection({ ...baseOpts, database: dbName });
    } else {
      throw err;
    }
  }

  try {

    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS \`teachers\` (
        \`id\` INT NOT NULL AUTO_INCREMENT,
        \`username\` VARCHAR(60) NOT NULL,
        \`password_hash\` VARCHAR(255) NOT NULL,
        \`full_name\` VARCHAR(120) NOT NULL,
        \`role\` ENUM('teacher', 'admin') NOT NULL DEFAULT 'teacher',
        \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_teachers_username\` (\`username\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS \`classes\` (
        \`id\` INT NOT NULL AUTO_INCREMENT,
        \`name\` VARCHAR(100) NOT NULL,
        \`teacher_id\` INT NULL,
        \`teacher_name\` VARCHAR(120) NULL,
        \`age_range\` VARCHAR(50) NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_classes_name\` (\`name\`),
        KEY \`idx_classes_teacher\` (\`teacher_id\`),
        CONSTRAINT \`fk_classes_teacher\`
          FOREIGN KEY (\`teacher_id\`) REFERENCES \`teachers\` (\`id\`)
          ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS \`students\` (
        \`id\` INT NOT NULL AUTO_INCREMENT,
        \`class_id\` INT NOT NULL,
        \`teacher_id\` INT NULL,
        \`full_name\` VARCHAR(120) NOT NULL,
        \`age\` TINYINT UNSIGNED NULL,
        \`parent_name\` VARCHAR(120) NULL,
        \`parent_phone\` VARCHAR(40) NULL,
        \`notes\` TEXT NULL,
        \`is_active\` TINYINT(1) NOT NULL DEFAULT 1,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        KEY \`idx_students_class_active\` (\`class_id\`, \`is_active\`),
        KEY \`idx_students_teacher\` (\`teacher_id\`),
        CONSTRAINT \`fk_students_class\`
          FOREIGN KEY (\`class_id\`) REFERENCES \`classes\` (\`id\`)
          ON DELETE RESTRICT ON UPDATE CASCADE,
        CONSTRAINT \`fk_students_teacher\`
          FOREIGN KEY (\`teacher_id\`) REFERENCES \`teachers\` (\`id\`)
          ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS \`sunday_sessions\` (
        \`id\` INT NOT NULL AUTO_INCREMENT,
        \`class_id\` INT NOT NULL,
        \`sunday_date\` DATE NOT NULL,
        \`memory_verse_ref\` VARCHAR(120) NULL,
        \`memory_verse_text\` TEXT NULL,
        \`lesson_title\` VARCHAR(160) NULL,
        \`teacher_notes\` TEXT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_class_sunday\` (\`class_id\`, \`sunday_date\`),
        KEY \`idx_sessions_date\` (\`sunday_date\`),
        CONSTRAINT \`fk_sessions_class\`
          FOREIGN KEY (\`class_id\`) REFERENCES \`classes\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS \`sunday_records\` (
        \`id\` INT NOT NULL AUTO_INCREMENT,
        \`session_id\` INT NOT NULL,
        \`student_id\` INT NOT NULL,
        \`is_present\` TINYINT(1) NOT NULL DEFAULT 0,
        \`offering_amount\` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
        \`said_verse\` TINYINT(1) NOT NULL DEFAULT 0,
        \`notes\` VARCHAR(255) NULL,
        \`marked_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`uq_session_student\` (\`session_id\`, \`student_id\`),
        KEY \`idx_records_student\` (\`student_id\`),
        CONSTRAINT \`fk_records_session\`
          FOREIGN KEY (\`session_id\`) REFERENCES \`sunday_sessions\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT \`fk_records_student\`
          FOREIGN KEY (\`student_id\`) REFERENCES \`students\` (\`id\`)
          ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE OR REPLACE VIEW \`v_sunday_summary\` AS
      SELECT
        ss.id AS session_id,
        ss.sunday_date,
        c.id AS class_id,
        c.name AS class_name,
        ss.lesson_title,
        ss.memory_verse_ref,
        COUNT(sr.id) AS total_marked,
        COALESCE(SUM(CASE WHEN sr.is_present = 1 THEN 1 ELSE 0 END), 0) AS present_count,
        COALESCE(SUM(CASE WHEN sr.said_verse = 1 THEN 1 ELSE 0 END), 0) AS verses_count,
        COALESCE(SUM(sr.offering_amount), 0.00) AS total_offering
      FROM sunday_sessions ss
      JOIN classes c ON c.id = ss.class_id
      LEFT JOIN sunday_records sr ON sr.session_id = ss.id
      GROUP BY ss.id, ss.sunday_date, c.id, c.name, ss.lesson_title, ss.memory_verse_ref;
    `);

    // Idempotent upgrades for existing databases
    await ensureColumn(
      bootstrapConn,
      'classes',
      'teacher_id',
      'ALTER TABLE `classes` ADD COLUMN `teacher_id` INT NULL AFTER `name`, ADD KEY `idx_classes_teacher` (`teacher_id`), ADD CONSTRAINT `fk_classes_teacher` FOREIGN KEY (`teacher_id`) REFERENCES `teachers` (`id`) ON DELETE SET NULL ON UPDATE CASCADE'
    );
    await ensureColumn(
      bootstrapConn,
      'students',
      'teacher_id',
      'ALTER TABLE `students` ADD COLUMN `teacher_id` INT NULL AFTER `class_id`, ADD KEY `idx_students_teacher` (`teacher_id`), ADD CONSTRAINT `fk_students_teacher` FOREIGN KEY (`teacher_id`) REFERENCES `teachers` (`id`) ON DELETE SET NULL ON UPDATE CASCADE'
    );

    // Seed starter teachers if none exist
    const [teacherRows] = await bootstrapConn.query('SELECT id, username FROM teachers');
    let rachelId = null;
    let thomasId = null;

    if (teacherRows.length === 0) {
      const adminHash = hashPassword('admin123');
      const teacherHash = hashPassword('teacher123');

      await bootstrapConn.query(
        `INSERT INTO teachers (username, password_hash, full_name, role) VALUES
          ('admin', ?, 'Church Superintendent', 'admin'),
          ('rachel', ?, 'Sister Rachel', 'teacher'),
          ('thomas', ?, 'Brother Thomas', 'teacher')`,
        [adminHash, teacherHash, teacherHash]
      );
    }

    const [allTeachers] = await bootstrapConn.query('SELECT id, username FROM teachers');
    for (const t of allTeachers) {
      if (t.username === 'rachel') rachelId = t.id;
      if (t.username === 'thomas') thomasId = t.id;
    }

    const [classRows] = await bootstrapConn.query('SELECT id, name, teacher_id FROM classes ORDER BY id ASC');
    let primaryClassId = classRows[0]?.id || null;
    let juniorClassId = classRows[1]?.id || null;

    if (classRows.length === 0) {
      const [c1] = await bootstrapConn.query(
        'INSERT INTO classes (name, teacher_id, teacher_name, age_range) VALUES (?, ?, ?, ?)',
        ['Primary Class', rachelId, 'Sister Rachel', 'Ages 5-8']
      );
      const [c2] = await bootstrapConn.query(
        'INSERT INTO classes (name, teacher_id, teacher_name, age_range) VALUES (?, ?, ?, ?)',
        ['Junior Class', thomasId, 'Brother Thomas', 'Ages 9-12']
      );
      primaryClassId = c1.insertId;
      juniorClassId = c2.insertId;
    } else if (classRows[0] && classRows[0].teacher_id === null && rachelId) {
      await bootstrapConn.query(
        'UPDATE classes SET teacher_id = ?, teacher_name = COALESCE(teacher_name, ?) WHERE id = ?',
        [rachelId, 'Sister Rachel', classRows[0].id]
      );
    }

    if (seedSample) {
      const [existingStudents] = await bootstrapConn.query('SELECT id FROM students LIMIT 1');
      if (existingStudents.length === 0 && primaryClassId) {
        const targetSecondClass = juniorClassId || primaryClassId;
        const targetSecondTeacher = thomasId || rachelId;
        await bootstrapConn.query(
          `INSERT INTO students (class_id, teacher_id, full_name, age, parent_name, parent_phone) VALUES
            (?, ?, 'Hannah Grace', 7, 'Sarah Grace', '555-0101'),
            (?, ?, 'Miriam Patel', 6, 'Priya Patel', '555-0102'),
            (?, ?, 'Caleb Wright', 8, 'Joshua Wright', '555-0103'),
            (?, ?, 'Daniel Brooks', 10, 'Mark Brooks', '555-0104'),
            (?, ?, 'Samuel Chen', 11, 'David Chen', '555-0105'),
            (?, ?, 'Esther Morales', 9, 'Elena Morales', '555-0106')`,
          [
            primaryClassId,
            rachelId,
            primaryClassId,
            rachelId,
            primaryClassId,
            rachelId,
            targetSecondClass,
            targetSecondTeacher,
            targetSecondClass,
            targetSecondTeacher,
            targetSecondClass,
            targetSecondTeacher,
          ]
        );
      }
    } else if (rachelId) {
      // Backfill any unassigned existing students to Sister Rachel if upgrading an existing DB
      await bootstrapConn.query(
        'UPDATE students SET teacher_id = ? WHERE teacher_id IS NULL',
        [rachelId]
      );
    }
  } finally {
    await bootstrapConn.end();
  }
}
