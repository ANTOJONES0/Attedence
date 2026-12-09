import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { hashPassword, signToken, verifyPassword, verifyToken } from './auth.js';
import {
  createRepository,
  isSunday,
  normalizeOffering,
  validateDateString,
} from './repository.js';
import { createApp } from './index.js';

function createFakeMysqlPool() {
  const state = {
    nextTeacherId: 3,
    nextClassId: 3,
    nextStudentId: 1,
    nextSessionId: 1,
    teachers: [
      {
        id: 1,
        username: 'rachel',
        password_hash: hashPassword('teacher123'),
        full_name: 'Sister Rachel',
        role: 'teacher',
        is_active: 1,
      },
      {
        id: 2,
        username: 'thomas',
        password_hash: hashPassword('teacher123'),
        full_name: 'Brother Thomas',
        role: 'teacher',
        is_active: 1,
      },
    ],
    classes: [
      { id: 1, name: 'Primary Class', teacher_id: 1, teacher_name: 'Sister Rachel', age_range: '5-8' },
      { id: 2, name: 'Junior Class', teacher_id: 2, teacher_name: 'Brother Thomas', age_range: '9-12' },
    ],
    students: [],
    sessions: [],
    records: [],
    committed: 0,
    rolledBack: 0,
  };

  async function handleQuery(sql, params = []) {
    const q = sql.replace(/\s+/g, ' ').trim();

    if (q.startsWith('SELECT * FROM teachers WHERE LOWER(username) = ?')) {
      return [state.teachers.filter((t) => t.username.toLowerCase() === params[0])];
    }

    if (q.startsWith('SELECT id, username, full_name, role, is_active FROM teachers WHERE id = ?')) {
      return [state.teachers.filter((t) => t.id === params[0])];
    }

    if (q.startsWith('SELECT c.*,')) {
      if (params.length === 0) {
        return [
          state.classes.map((c) => ({
            ...c,
            assigned_teacher_name: state.teachers.find((t) => t.id === c.teacher_id)?.full_name || null,
            active_student_count: state.students.filter((s) => s.class_id === c.id && s.is_active === 1).length,
          })),
        ];
      }
      const [tid] = params;
      return [
        state.classes
          .filter(
            (c) =>
              c.teacher_id === tid ||
              state.students.some((s) => s.class_id === c.id && s.teacher_id === tid)
          )
          .map((c) => ({
            ...c,
            assigned_teacher_name: state.teachers.find((t) => t.id === c.teacher_id)?.full_name || null,
            active_student_count: state.students.filter(
              (s) => s.class_id === c.id && s.teacher_id === tid && s.is_active === 1
            ).length,
          })),
      ];
    }

    if (q.startsWith('SELECT teacher_id FROM classes WHERE id = ?')) {
      return [state.classes.filter((c) => c.id === params[0])];
    }

    if (q.startsWith('SELECT id, name FROM classes WHERE teacher_id = ?')) {
      return [state.classes.filter((c) => c.teacher_id === params[0])];
    }

    if (q.startsWith('INSERT INTO classes')) {
      const [name, teacher_id, teacher_name, age_range] = params;
      const row = { id: state.nextClassId++, name, teacher_id, teacher_name, age_range };
      state.classes.push(row);
      return [{ insertId: row.id }];
    }

    if (q.startsWith('SELECT * FROM classes WHERE id = ?')) {
      return [state.classes.filter((c) => c.id === params[0])];
    }

    if (q.startsWith('INSERT INTO students')) {
      const [class_id, teacher_id, full_name, age, parent_name, parent_phone, notes] = params;
      const row = {
        id: state.nextStudentId++,
        class_id,
        teacher_id,
        full_name,
        age,
        parent_name,
        parent_phone,
        notes,
        is_active: 1,
      };
      state.students.push(row);
      return [{ insertId: row.id }];
    }

    if (q.includes('FROM students s JOIN classes c ON c.id = s.class_id') && q.includes('WHERE s.id = ?')) {
      return [
        state.students
          .filter((s) => s.id === params[0])
          .map((s) => ({
            ...s,
            class_name: state.classes.find((c) => c.id === s.class_id)?.name || '',
            assigned_teacher_name: state.teachers.find((t) => t.id === s.teacher_id)?.full_name || null,
          })),
      ];
    }

    if (q.includes('FROM students s JOIN classes c ON c.id = s.class_id')) {
      let rows = [...state.students];
      if (q.includes('s.class_id = ?') && q.includes('s.teacher_id = ?')) {
        rows = rows.filter((s) => s.class_id === params[0] && s.teacher_id === params[1]);
      } else if (q.includes('s.teacher_id = ?')) {
        rows = rows.filter((s) => s.teacher_id === params[0]);
      }
      if (q.includes('s.is_active = 1')) {
        rows = rows.filter((s) => s.is_active === 1);
      }
      return [
        rows.map((s) => ({
          ...s,
          class_name: state.classes.find((c) => c.id === s.class_id)?.name || '',
          assigned_teacher_name: state.teachers.find((t) => t.id === s.teacher_id)?.full_name || null,
        })),
      ];
    }

    if (q.startsWith('SELECT * FROM students WHERE id = ?') || q.startsWith('SELECT teacher_id FROM students WHERE id = ?')) {
      return [state.students.filter((s) => s.id === params[0])];
    }

    if (q.startsWith('SELECT id FROM students WHERE class_id = ? AND teacher_id = ?')) {
      return [state.students.filter((s) => s.class_id === params[0] && s.teacher_id === params[1])];
    }

    if (q.startsWith('SELECT * FROM sunday_sessions WHERE class_id = ? AND sunday_date = ?')) {
      return [state.sessions.filter((s) => s.class_id === params[0] && s.sunday_date === params[1])];
    }

    if (q.startsWith('SELECT id FROM sunday_sessions WHERE class_id = ? AND sunday_date = ?')) {
      return [state.sessions.filter((s) => s.class_id === params[0] && s.sunday_date === params[1])];
    }

    if (q.startsWith('INSERT INTO sunday_sessions')) {
      const [class_id, sunday_date, memory_verse_ref, memory_verse_text, lesson_title, teacher_notes] = params;
      const existing = state.sessions.find((s) => s.class_id === class_id && s.sunday_date === sunday_date);
      if (existing) {
        Object.assign(existing, { memory_verse_ref, memory_verse_text, lesson_title, teacher_notes });
      } else {
        state.sessions.push({
          id: state.nextSessionId++,
          class_id,
          sunday_date,
          memory_verse_ref,
          memory_verse_text,
          lesson_title,
          teacher_notes,
        });
      }
      return [{ affectedRows: 1 }];
    }

    if (q.startsWith('INSERT INTO sunday_records')) {
      const [session_id, student_id, is_present, offering_amount, said_verse, notes] = params;
      const existing = state.records.find(
        (r) => r.session_id === session_id && r.student_id === student_id
      );
      if (existing) {
        Object.assign(existing, { is_present, offering_amount, said_verse, notes });
      } else {
        state.records.push({
          id: state.records.length + 1,
          session_id,
          student_id,
          is_present,
          offering_amount,
          said_verse,
          notes,
          marked_at: '2026-12-06T10:00:00Z',
        });
      }
      return [{ affectedRows: 1 }];
    }

    if (q.includes('FROM students st LEFT JOIN sunday_records sr')) {
      const [sessionId, classId, teacherId] = params;
      const rows = state.students
        .filter(
          (st) =>
            st.class_id === classId &&
            st.is_active === 1 &&
            (teacherId === undefined || st.teacher_id === teacherId)
        )
        .sort((a, b) => a.full_name.localeCompare(b.full_name))
        .map((st) => {
          const rec = state.records.find((r) => r.session_id === sessionId && r.student_id === st.id);
          return {
            student_id: st.id,
            full_name: st.full_name,
            age: st.age,
            parent_name: st.parent_name,
            parent_phone: st.parent_phone,
            is_active: st.is_active,
            teacher_id: st.teacher_id,
            is_present: rec ? rec.is_present : 0,
            offering_amount: rec ? rec.offering_amount : 0,
            said_verse: rec ? rec.said_verse : 0,
            notes: rec ? rec.notes : '',
            marked_at: rec ? rec.marked_at : null,
          };
        });
      return [rows];
    }

    if (q.includes('FROM sunday_sessions ss LEFT JOIN sunday_records sr')) {
      const isScoped = params.length === 3;
      const teacherId = isScoped ? params[0] : null;
      const classId = isScoped ? params[1] : params[0];
      const limit = isScoped ? params[2] : params[1];

      const rows = state.sessions
        .filter((ss) => ss.class_id === classId)
        .sort((a, b) => b.sunday_date.localeCompare(a.sunday_date))
        .slice(0, limit)
        .map((ss) => {
          const recs = state.records.filter((r) => {
            if (r.session_id !== ss.id) return false;
            if (!isScoped) return true;
            const st = state.students.find((s) => s.id === r.student_id);
            return st && st.teacher_id === teacherId;
          });
          return {
            session_id: ss.id,
            sunday_date: ss.sunday_date,
            lesson_title: ss.lesson_title,
            memory_verse_ref: ss.memory_verse_ref,
            total_marked: recs.length,
            present_count: recs.filter((r) => r.is_present === 1).length,
            verses_count: recs.filter((r) => r.said_verse === 1).length,
            total_offering: recs.reduce((sum, r) => sum + Number(r.offering_amount), 0),
          };
        });
      return [rows];
    }

    throw new Error(`Unhandled fake query: ${q}`);
  }

  return {
    state,
    pool: {
      query: handleQuery,
      async getConnection() {
        return {
          query: handleQuery,
          async beginTransaction() {},
          async commit() {
            state.committed += 1;
          },
          async rollback() {
            state.rolledBack += 1;
          },
          release() {},
        };
      },
    },
  };
}

function invokeApp(app, { method = 'GET', url = '/', body = null, token = '' } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body !== null && body !== undefined ? Buffer.from(JSON.stringify(body)) : null;
    const req = payload ? Readable.from([payload]) : Readable.from([]);
    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(payload ? { 'content-length': String(payload.length) } : {}),
    };
    req.socket = {};
    req.connection = req.socket;

    const chunks = [];
    const resHeaders = {};
    const res = new EventEmitter();
    res.statusCode = 200;
    res.headersSent = false;
    res.locals = {};
    res.setHeader = (k, v) => {
      resHeaders[k.toLowerCase()] = v;
    };
    res.getHeader = (k) => resHeaders[k.toLowerCase()];
    res.removeHeader = (k) => {
      delete resHeaders[k.toLowerCase()];
    };
    res.writeHead = (code, headers) => {
      res.statusCode = code;
      if (headers) {
        for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
      }
      return res;
    };
    res.write = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return true;
    };
    res.end = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      res.headersSent = true;
      const raw = Buffer.concat(chunks).toString('utf8');
      let json = null;
      try {
        json = raw ? JSON.parse(raw) : null;
      } catch {
        json = raw;
      }
      resolve({ status: res.statusCode, headers: resHeaders, body: json });
    };

    app(req, res, (err) => {
      if (err) reject(err);
    });
  });
}

test('password hashing, date, and offering helpers validate cleanly', () => {
  const hash = hashPassword('secret123');
  assert.equal(verifyPassword('secret123', hash), true);
  assert.equal(verifyPassword('wrongpass', hash), false);

  const token = signToken({ sub: 1, role: 'teacher' });
  const verified = verifyToken(token);
  assert.equal(verified.sub, 1);
  assert.equal(verifyToken(`${token}tampered`), null);

  assert.equal(validateDateString('2026-12-06'), '2026-12-06');
  assert.equal(isSunday('2026-12-06'), true);
  assert.equal(isSunday('2026-12-07'), false);
  assert.throws(() => validateDateString('2026-02-30'));
  assert.equal(normalizeOffering('5.255'), 5.26);
  assert.throws(() => normalizeOffering(-1));
});

test('teacher login scopes classes, students, and Sunday roll strictly to assigned teacher', async () => {
  const { pool } = createFakeMysqlPool();
  const repo = createRepository(() => pool);
  const app = createApp({ repo });

  // Unauthenticated access must be rejected
  const unauth = await invokeApp(app, { method: 'GET', url: '/api/classes' });
  assert.equal(unauth.status, 401);

  // Rachel signs in
  const loginRachel = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { username: 'rachel', password: 'teacher123' },
  });
  assert.equal(loginRachel.status, 200);
  const rachelToken = loginRachel.body.token;
  assert.equal(loginRachel.body.teacher.full_name, 'Sister Rachel');

  // Thomas signs in
  const loginThomas = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { username: 'thomas', password: 'teacher123' },
  });
  assert.equal(loginThomas.status, 200);
  const thomasToken = loginThomas.body.token;

  // Rachel cannot create a second class (1 class per teacher)
  const secondClassRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/classes',
    token: rachelToken,
    body: { name: 'Second Class' },
  });
  assert.equal(secondClassRes.status, 409);

  // Rachel creates a student -> automatically assigned to Rachel
  const rachelAdd = await invokeApp(app, {
    method: 'POST',
    url: '/api/students',
    token: rachelToken,
    body: { class_id: 1, full_name: 'Hannah Grace', age: 7 },
  });
  assert.equal(rachelAdd.status, 201);
  assert.equal(rachelAdd.body.teacher_id, 1);

  // Thomas creates a student -> automatically assigned to Thomas
  const thomasAdd = await invokeApp(app, {
    method: 'POST',
    url: '/api/students',
    token: thomasToken,
    body: { class_id: 2, full_name: 'Daniel Brooks', age: 10 },
  });
  assert.equal(thomasAdd.status, 201);
  assert.equal(thomasAdd.body.teacher_id, 2);

  // Rachel sees only her classes and students
  const rachelClasses = await invokeApp(app, { method: 'GET', url: '/api/classes', token: rachelToken });
  assert.equal(rachelClasses.body.length, 1);
  assert.equal(rachelClasses.body[0].name, 'Primary Class');

  const rachelStudents = await invokeApp(app, { method: 'GET', url: '/api/students', token: rachelToken });
  assert.equal(rachelStudents.body.length, 1);
  assert.equal(rachelStudents.body[0].full_name, 'Hannah Grace');

  // Rachel cannot save Sunday roll for Thomas's student
  const crossSave = await invokeApp(app, {
    method: 'PUT',
    url: '/api/sundays/sheet',
    token: rachelToken,
    body: {
      classId: 1,
      sundayDate: '2026-12-06',
      records: [{ student_id: thomasAdd.body.id, is_present: true, offering_amount: 5, said_verse: true }],
    },
  });
  assert.equal(crossSave.status, 403);

  // Rachel saves Sunday roll for her own student
  const validSave = await invokeApp(app, {
    method: 'PUT',
    url: '/api/sundays/sheet',
    token: rachelToken,
    body: {
      classId: 1,
      sundayDate: '2026-12-06',
      sessionMeta: { lesson_title: 'The Good Shepherd', memory_verse_ref: 'John 10:11' },
      records: [{ student_id: rachelAdd.body.id, is_present: true, offering_amount: 5.5, said_verse: true }],
    },
  });
  assert.equal(validSave.status, 200);
  assert.equal(validSave.body.summary.presentCount, 1);
  assert.equal(validSave.body.summary.versesCount, 1);
  assert.equal(validSave.body.summary.totalOffering, 5.5);
});
