import { hashPassword, verifyPassword } from './auth.js';
import { getPool } from './db.js';

export function validateDateString(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const err = new Error('Invalid date format. Expected YYYY-MM-DD.');
    err.status = 400;
    throw err;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    const err = new Error('Invalid calendar date.');
    err.status = 400;
    throw err;
  }
  return dateStr;
}

export function isSunday(dateStr) {
  validateDateString(dateStr);
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0;
}

export function normalizeOffering(value) {
  if (value === '' || value === null || value === undefined) return 0;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    const err = new Error('Offering amount must be a non-negative number.');
    err.status = 400;
    throw err;
  }
  return Math.round(num * 100) / 100;
}

function sanitizeTeacher(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    full_name: row.full_name,
    role: row.role,
    is_active: Boolean(row.is_active),
  };
}

export function createRepository(poolProvider = getPool) {
  const pool = () => poolProvider();

  return {
    async authenticateTeacher(username, password) {
      const cleanUser = String(username || '').trim().toLowerCase();
      if (!cleanUser || !password) {
        const err = new Error('Username and password are required.');
        err.status = 400;
        throw err;
      }
      const [rows] = await pool().query(
        'SELECT * FROM teachers WHERE LOWER(username) = ? LIMIT 1',
        [cleanUser]
      );
      const user = rows[0];
      if (!user || !user.is_active || !verifyPassword(password, user.password_hash)) {
        const err = new Error('Invalid username or password.');
        err.status = 401;
        throw err;
      }
      return sanitizeTeacher(user);
    },

    async getTeacherById(id) {
      const [rows] = await pool().query(
        'SELECT id, username, full_name, role, is_active FROM teachers WHERE id = ? LIMIT 1',
        [Number(id)]
      );
      return rows[0] ? sanitizeTeacher(rows[0]) : null;
    },

    async listTeachers() {
      const [rows] = await pool().query(
        `SELECT t.id, t.username, t.full_name, t.role, t.is_active, t.created_at,
                (SELECT COUNT(*) FROM students s WHERE s.teacher_id = t.id AND s.is_active = 1) AS student_count
         FROM teachers t
         ORDER BY t.role DESC, t.full_name ASC`
      );
      return rows.map((r) => ({
        ...sanitizeTeacher(r),
        student_count: Number(r.student_count || 0),
      }));
    },

    async createTeacher({ username, password, full_name, role = 'teacher' }) {
      const cleanUser = String(username || '').trim().toLowerCase();
      const cleanName = String(full_name || '').trim();
      if (!cleanUser || !/^[a-z0-9_.-]{3,40}$/.test(cleanUser)) {
        const err = new Error('Username must be 3-40 characters (letters, numbers, _, ., -).');
        err.status = 400;
        throw err;
      }
      if (!cleanName) {
        const err = new Error('Teacher full name is required.');
        err.status = 400;
        throw err;
      }
      const cleanRole = role === 'admin' ? 'admin' : 'teacher';
      const passwordHash = hashPassword(password);

      const [result] = await pool().query(
        'INSERT INTO teachers (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)',
        [cleanUser, passwordHash, cleanName, cleanRole]
      );
      return this.getTeacherById(result.insertId);
    },

    async updateTeacher(id, payload) {
      const teacherId = Number(id);
      const [rows] = await pool().query('SELECT * FROM teachers WHERE id = ?', [teacherId]);
      if (!rows.length) {
        const err = new Error('Teacher not found.');
        err.status = 404;
        throw err;
      }
      const current = rows[0];
      const fullName =
        payload.full_name !== undefined ? String(payload.full_name).trim() : current.full_name;
      if (!fullName) {
        const err = new Error('Full name cannot be empty.');
        err.status = 400;
        throw err;
      }
      const role =
        payload.role !== undefined ? (payload.role === 'admin' ? 'admin' : 'teacher') : current.role;
      const isActive =
        payload.is_active !== undefined ? (payload.is_active ? 1 : 0) : current.is_active;
      const passwordHash =
        payload.password && String(payload.password).length > 0
          ? hashPassword(payload.password)
          : current.password_hash;

      await pool().query(
        'UPDATE teachers SET full_name = ?, role = ?, is_active = ?, password_hash = ? WHERE id = ?',
        [fullName, role, isActive, passwordHash, teacherId]
      );
      return this.getTeacherById(teacherId);
    },

    async listClasses({ teacher = null } = {}) {
      const isAdmin = !teacher || teacher.role === 'admin';
      if (isAdmin) {
        const [rows] = await pool().query(
          `SELECT c.*,
                  t.full_name AS assigned_teacher_name,
                  (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id AND s.is_active = 1) AS active_student_count
           FROM classes c
           LEFT JOIN teachers t ON t.id = c.teacher_id
           ORDER BY c.id ASC`
        );
        return rows;
      }

      const [rows] = await pool().query(
        `SELECT c.*,
                t.full_name AS assigned_teacher_name,
                (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id AND s.teacher_id = ? AND s.is_active = 1) AS active_student_count
         FROM classes c
         LEFT JOIN teachers t ON t.id = c.teacher_id
         WHERE c.teacher_id = ?
            OR EXISTS (SELECT 1 FROM students s2 WHERE s2.class_id = c.id AND s2.teacher_id = ?)
         ORDER BY c.id ASC`,
        [teacher.id, teacher.id, teacher.id]
      );
      return rows;
    },

    async createClass({ name, teacher_id = null, teacher_name = null, age_range = null }, actor = null) {
      const cleanName = String(name || '').trim();
      if (!cleanName) {
        const err = new Error('Class name is required.');
        err.status = 400;
        throw err;
      }
      const effectiveTeacherId =
        actor && actor.role !== 'admin'
          ? actor.id
          : teacher_id
          ? Number(teacher_id)
          : null;
      const effectiveTeacherName =
        teacher_name?.trim() || (actor && actor.role !== 'admin' ? actor.full_name : null);

      if (effectiveTeacherId) {
        const [existingForTeacher] = await pool().query(
          'SELECT id, name FROM classes WHERE teacher_id = ? LIMIT 1',
          [effectiveTeacherId]
        );
        if (existingForTeacher.length > 0) {
          const err = new Error('Each teacher can only have one class.');
          err.status = 409;
          throw err;
        }
      }

      const [result] = await pool().query(
        'INSERT INTO classes (name, teacher_id, teacher_name, age_range) VALUES (?, ?, ?, ?)',
        [cleanName, effectiveTeacherId, effectiveTeacherName, age_range?.trim() || null]
      );
      const [rows] = await pool().query('SELECT * FROM classes WHERE id = ?', [result.insertId]);
      return rows[0];
    },

    async updateClass(id, { name, teacher_id, teacher_name, age_range }) {
      const cleanName = String(name || '').trim();
      if (!cleanName) {
        const err = new Error('Class name is required.');
        err.status = 400;
        throw err;
      }
      const nextTeacherId = teacher_id ? Number(teacher_id) : null;
      if (nextTeacherId) {
        const [existingForTeacher] = await pool().query(
          'SELECT id FROM classes WHERE teacher_id = ? AND id <> ? LIMIT 1',
          [nextTeacherId, Number(id)]
        );
        if (existingForTeacher.length > 0) {
          const err = new Error('Each teacher can only have one class.');
          err.status = 409;
          throw err;
        }
      }
      await pool().query(
        'UPDATE classes SET name = ?, teacher_id = ?, teacher_name = ?, age_range = ? WHERE id = ?',
        [
          cleanName,
          nextTeacherId,
          teacher_name?.trim() || null,
          age_range?.trim() || null,
          Number(id),
        ]
      );
      const [rows] = await pool().query('SELECT * FROM classes WHERE id = ?', [Number(id)]);
      if (!rows.length) {
        const err = new Error('Class not found.');
        err.status = 404;
        throw err;
      }
      return rows[0];
    },

    async listStudents({ classId = null, teacherId = null, includeInactive = false, actor = null } = {}) {
      const conditions = [];
      const params = [];

      if (classId) {
        conditions.push('s.class_id = ?');
        params.push(Number(classId));
      }
      if (actor && actor.role !== 'admin') {
        conditions.push('s.teacher_id = ?');
        params.push(actor.id);
      } else if (teacherId) {
        conditions.push('s.teacher_id = ?');
        params.push(Number(teacherId));
      }
      if (!includeInactive) {
        conditions.push('s.is_active = 1');
      }

      const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const [rows] = await pool().query(
        `SELECT s.*, c.name AS class_name, t.full_name AS assigned_teacher_name
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN teachers t ON t.id = s.teacher_id
         ${whereClause}
         ORDER BY s.is_active DESC, s.full_name ASC`,
        params
      );
      return rows;
    },

    async createStudent(
      { class_id, teacher_id = null, full_name, age = null, parent_name = null, parent_phone = null, notes = null },
      actor = null
    ) {
      const cleanName = String(full_name || '').trim();
      if (!cleanName) {
        const err = new Error('Student full name is required.');
        err.status = 400;
        throw err;
      }
      const classIdNum = Number(class_id);
      if (!Number.isInteger(classIdNum) || classIdNum <= 0) {
        const err = new Error('Valid class_id is required.');
        err.status = 400;
        throw err;
      }

      const parsedAge = age === '' || age === null || age === undefined ? null : Number(age);
      if (parsedAge !== null && (!Number.isInteger(parsedAge) || parsedAge < 1 || parsedAge > 120)) {
        const err = new Error('Age must be an integer between 1 and 120.');
        err.status = 400;
        throw err;
      }

      let assignedTeacherId = null;
      if (actor && actor.role !== 'admin') {
        assignedTeacherId = actor.id;
      } else if (teacher_id) {
        assignedTeacherId = Number(teacher_id);
      } else {
        const [clsRows] = await pool().query('SELECT teacher_id FROM classes WHERE id = ?', [classIdNum]);
        assignedTeacherId = clsRows[0]?.teacher_id || null;
      }

      const [result] = await pool().query(
        `INSERT INTO students (class_id, teacher_id, full_name, age, parent_name, parent_phone, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          classIdNum,
          assignedTeacherId,
          cleanName,
          parsedAge,
          parent_name?.trim() || null,
          parent_phone?.trim() || null,
          notes?.trim() || null,
        ]
      );
      const [rows] = await pool().query(
        `SELECT s.*, c.name AS class_name, t.full_name AS assigned_teacher_name
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN teachers t ON t.id = s.teacher_id
         WHERE s.id = ?`,
        [result.insertId]
      );
      return rows[0];
    },

    async updateStudent(id, payload, actor = null) {
      const studentId = Number(id);
      const [existingRows] = await pool().query('SELECT * FROM students WHERE id = ?', [studentId]);
      if (!existingRows.length) {
        const err = new Error('Student not found.');
        err.status = 404;
        throw err;
      }
      const current = existingRows[0];

      if (actor && actor.role !== 'admin' && current.teacher_id !== actor.id) {
        const err = new Error('You can only edit students assigned to you.');
        err.status = 403;
        throw err;
      }

      const fullName = payload.full_name !== undefined ? String(payload.full_name).trim() : current.full_name;
      if (!fullName) {
        const err = new Error('Student full name cannot be empty.');
        err.status = 400;
        throw err;
      }
      const classId = payload.class_id !== undefined ? Number(payload.class_id) : current.class_id;
      const teacherId =
        actor && actor.role !== 'admin'
          ? current.teacher_id
          : payload.teacher_id !== undefined
          ? payload.teacher_id
            ? Number(payload.teacher_id)
            : null
          : current.teacher_id;
      const age =
        payload.age !== undefined
          ? payload.age === '' || payload.age === null
            ? null
            : Number(payload.age)
          : current.age;
      const parentName =
        payload.parent_name !== undefined ? payload.parent_name?.trim() || null : current.parent_name;
      const parentPhone =
        payload.parent_phone !== undefined ? payload.parent_phone?.trim() || null : current.parent_phone;
      const notes = payload.notes !== undefined ? payload.notes?.trim() || null : current.notes;
      const isActive =
        payload.is_active !== undefined ? (payload.is_active ? 1 : 0) : current.is_active;

      await pool().query(
        `UPDATE students
         SET class_id = ?, teacher_id = ?, full_name = ?, age = ?, parent_name = ?, parent_phone = ?, notes = ?, is_active = ?
         WHERE id = ?`,
        [classId, teacherId, fullName, age, parentName, parentPhone, notes, isActive, studentId]
      );

      const [rows] = await pool().query(
        `SELECT s.*, c.name AS class_name, t.full_name AS assigned_teacher_name
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN teachers t ON t.id = s.teacher_id
         WHERE s.id = ?`,
        [studentId]
      );
      return rows[0];
    },

    async deleteStudent(id, actor = null) {
      const studentId = Number(id);
      if (actor && actor.role !== 'admin') {
        const [existingRows] = await pool().query('SELECT teacher_id FROM students WHERE id = ?', [studentId]);
        if (!existingRows.length) {
          const err = new Error('Student not found.');
          err.status = 404;
          throw err;
        }
        if (existingRows[0].teacher_id !== actor.id) {
          const err = new Error('You can only delete students assigned to you.');
          err.status = 403;
          throw err;
        }
      }
      const [result] = await pool().query('DELETE FROM students WHERE id = ?', [studentId]);
      if (result.affectedRows === 0) {
        const err = new Error('Student not found.');
        err.status = 404;
        throw err;
      }
      return { deleted: true, id: studentId };
    },

    async getSundaySheet({ classId, sundayDate, actor = null }) {
      const validDate = validateDateString(sundayDate);
      const classIdNum = Number(classId);
      if (!Number.isInteger(classIdNum) || classIdNum <= 0) {
        const err = new Error('Valid classId is required.');
        err.status = 400;
        throw err;
      }

      const [sessionRows] = await pool().query(
        'SELECT * FROM sunday_sessions WHERE class_id = ? AND sunday_date = ?',
        [classIdNum, validDate]
      );
      const session = sessionRows[0] || {
        id: null,
        class_id: classIdNum,
        sunday_date: validDate,
        memory_verse_ref: '',
        memory_verse_text: '',
        lesson_title: '',
        teacher_notes: '',
      };

      const isTeacherScoped = actor && actor.role !== 'admin';
      const queryParams = [session.id || 0, classIdNum];
      if (isTeacherScoped) queryParams.push(actor.id);

      const [rows] = await pool().query(
        `SELECT
           st.id AS student_id,
           st.full_name,
           st.age,
           st.parent_name,
           st.parent_phone,
           st.is_active,
           st.teacher_id,
           COALESCE(sr.is_present, 0) AS is_present,
           COALESCE(sr.offering_amount, 0.00) AS offering_amount,
           COALESCE(sr.said_verse, 0) AS said_verse,
           COALESCE(sr.notes, '') AS notes,
           sr.marked_at
         FROM students st
         LEFT JOIN sunday_records sr
           ON sr.student_id = st.id AND sr.session_id = ?
         WHERE st.class_id = ?
           ${isTeacherScoped ? 'AND st.teacher_id = ?' : ''}
           AND (st.is_active = 1 OR sr.id IS NOT NULL)
         ORDER BY st.full_name ASC`,
        queryParams
      );

      const records = rows.map((row) => ({
        student_id: row.student_id,
        full_name: row.full_name,
        age: row.age,
        parent_name: row.parent_name,
        parent_phone: row.parent_phone,
        is_active: Boolean(row.is_active),
        is_present: Boolean(row.is_present),
        offering_amount: Number(row.offering_amount || 0),
        said_verse: Boolean(row.said_verse),
        notes: row.notes || '',
        marked_at: row.marked_at || null,
      }));

      const summary = records.reduce(
        (acc, r) => {
          acc.totalStudents += 1;
          if (r.is_present) acc.presentCount += 1;
          else acc.absentCount += 1;
          if (r.said_verse) acc.versesCount += 1;
          acc.totalOffering = Math.round((acc.totalOffering + r.offering_amount) * 100) / 100;
          return acc;
        },
        { totalStudents: 0, presentCount: 0, absentCount: 0, versesCount: 0, totalOffering: 0 }
      );

      return {
        session,
        isSundayDate: isSunday(validDate),
        records,
        summary,
      };
    },

    async saveSundaySheet({ classId, sundayDate, sessionMeta = {}, records = [], actor = null }) {
      const validDate = validateDateString(sundayDate);
      const classIdNum = Number(classId);
      if (!Number.isInteger(classIdNum) || classIdNum <= 0) {
        const err = new Error('Valid classId is required.');
        err.status = 400;
        throw err;
      }

      let allowedStudentIds = null;
      if (actor && actor.role !== 'admin') {
        const [ownedRows] = await pool().query(
          'SELECT id FROM students WHERE class_id = ? AND teacher_id = ?',
          [classIdNum, actor.id]
        );
        allowedStudentIds = new Set(ownedRows.map((r) => r.id));
      }

      const conn = await pool().getConnection();
      try {
        await conn.beginTransaction();

        await conn.query(
          `INSERT INTO sunday_sessions
             (class_id, sunday_date, memory_verse_ref, memory_verse_text, lesson_title, teacher_notes)
           VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             memory_verse_ref = VALUES(memory_verse_ref),
             memory_verse_text = VALUES(memory_verse_text),
             lesson_title = VALUES(lesson_title),
             teacher_notes = VALUES(teacher_notes)`,
          [
            classIdNum,
            validDate,
            sessionMeta.memory_verse_ref?.trim() || null,
            sessionMeta.memory_verse_text?.trim() || null,
            sessionMeta.lesson_title?.trim() || null,
            sessionMeta.teacher_notes?.trim() || null,
          ]
        );

        const [sessionRows] = await conn.query(
          'SELECT id FROM sunday_sessions WHERE class_id = ? AND sunday_date = ?',
          [classIdNum, validDate]
        );
        const sessionId = sessionRows[0].id;

        for (const rec of records) {
          const studentId = Number(rec.student_id);
          if (!Number.isInteger(studentId) || studentId <= 0) continue;
          if (allowedStudentIds && !allowedStudentIds.has(studentId)) {
            const err = new Error('Cannot save records for students not assigned to you.');
            err.status = 403;
            throw err;
          }
          const isPresent = rec.is_present ? 1 : 0;
          const saidVerse = rec.said_verse ? 1 : 0;
          const offeringAmount = normalizeOffering(rec.offering_amount);
          const notes = rec.notes ? String(rec.notes).trim().slice(0, 255) : null;

          await conn.query(
            `INSERT INTO sunday_records
               (session_id, student_id, is_present, offering_amount, said_verse, notes)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               is_present = VALUES(is_present),
               offering_amount = VALUES(offering_amount),
               said_verse = VALUES(said_verse),
               notes = VALUES(notes)`,
            [sessionId, studentId, isPresent, offeringAmount, saidVerse, notes]
          );
        }

        await conn.commit();
      } catch (error) {
        await conn.rollback();
        throw error;
      } finally {
        conn.release();
      }

      return this.getSundaySheet({ classId: classIdNum, sundayDate: validDate, actor });
    },

    async getSundayHistory({ classId, limit = 30, actor = null }) {
      const classIdNum = Number(classId);
      const limitNum = Math.min(Math.max(Number(limit) || 30, 1), 200);
      const isTeacherScoped = actor && actor.role !== 'admin';
      const params = isTeacherScoped ? [actor.id, classIdNum, limitNum] : [classIdNum, limitNum];

      const [rows] = await pool().query(
        `SELECT
           ss.id AS session_id,
           ss.sunday_date,
           ss.lesson_title,
           ss.memory_verse_ref,
           COUNT(st.id) AS total_marked,
           COALESCE(SUM(CASE WHEN st.id IS NOT NULL AND sr.is_present = 1 THEN 1 ELSE 0 END), 0) AS present_count,
           COALESCE(SUM(CASE WHEN st.id IS NOT NULL AND sr.said_verse = 1 THEN 1 ELSE 0 END), 0) AS verses_count,
           COALESCE(SUM(CASE WHEN st.id IS NOT NULL THEN sr.offering_amount ELSE 0 END), 0.00) AS total_offering
         FROM sunday_sessions ss
         LEFT JOIN sunday_records sr ON sr.session_id = ss.id
         LEFT JOIN students st ON st.id = sr.student_id ${isTeacherScoped ? 'AND st.teacher_id = ?' : ''}
         WHERE ss.class_id = ?
         GROUP BY ss.id, ss.sunday_date, ss.lesson_title, ss.memory_verse_ref
         ORDER BY ss.sunday_date DESC
         LIMIT ?`,
        params
      );
      return rows.map((r) => ({
        ...r,
        total_marked: Number(r.total_marked),
        present_count: Number(r.present_count),
        verses_count: Number(r.verses_count),
        total_offering: Number(r.total_offering),
      }));
    },

    async getStudentReports({ classId, from = null, to = null, actor = null }) {
      const classIdNum = Number(classId);
      const dateFilters = [];
      const params = [classIdNum];

      if (from) {
        dateFilters.push('ss.sunday_date >= ?');
        params.push(validateDateString(from));
      }
      if (to) {
        dateFilters.push('ss.sunday_date <= ?');
        params.push(validateDateString(to));
      }

      const sessionFilterSql = dateFilters.length ? `AND ${dateFilters.join(' AND ')}` : '';

      const [sessionCountRows] = await pool().query(
        `SELECT COUNT(*) AS total_sessions
         FROM sunday_sessions ss
         WHERE ss.class_id = ? ${sessionFilterSql}`,
        params
      );
      const totalSessions = Number(sessionCountRows[0]?.total_sessions || 0);

      const isTeacherScoped = actor && actor.role !== 'admin';
      const joinParams = [...params.slice(1), classIdNum];
      if (isTeacherScoped) joinParams.push(actor.id);

      const [rows] = await pool().query(
        `SELECT
           st.id AS student_id,
           st.full_name,
           st.age,
           st.parent_name,
           st.is_active,
           COUNT(ss.id) AS records_count,
           COALESCE(SUM(CASE WHEN ss.id IS NOT NULL AND sr.is_present = 1 THEN 1 ELSE 0 END), 0) AS attended_count,
           COALESCE(SUM(CASE WHEN ss.id IS NOT NULL AND sr.said_verse = 1 THEN 1 ELSE 0 END), 0) AS verses_count,
           COALESCE(SUM(CASE WHEN ss.id IS NOT NULL THEN sr.offering_amount ELSE 0 END), 0.00) AS total_offering,
           MAX(CASE WHEN ss.id IS NOT NULL AND sr.is_present = 1 THEN ss.sunday_date ELSE NULL END) AS last_attended_date
         FROM students st
         LEFT JOIN sunday_records sr ON sr.student_id = st.id
         LEFT JOIN sunday_sessions ss
           ON ss.id = sr.session_id
           ${dateFilters.length ? `AND ${dateFilters.join(' AND ')}` : ''}
         WHERE st.class_id = ? AND st.is_active = 1
           ${isTeacherScoped ? 'AND st.teacher_id = ?' : ''}
         GROUP BY st.id, st.full_name, st.age, st.parent_name, st.is_active
         ORDER BY st.full_name ASC`,
        joinParams
      );

      return {
        totalSessions,
        students: rows.map((r) => {
          const attended = Number(r.attended_count);
          const verses = Number(r.verses_count);
          return {
            student_id: r.student_id,
            full_name: r.full_name,
            age: r.age,
            parent_name: r.parent_name,
            attended_count: attended,
            verses_count: verses,
            attendance_rate: totalSessions > 0 ? Math.round((attended / totalSessions) * 100) : 0,
            verse_rate: attended > 0 ? Math.round((verses / attended) * 100) : 0,
            total_offering: Number(r.total_offering),
            last_attended_date: r.last_attended_date || null,
          };
        }),
      };
    },
  };
}
