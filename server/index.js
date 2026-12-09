import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { signToken, verifyToken } from './auth.js';
import { config, updateMysqlConfig } from './config.js';
import { checkConnection, closePool, initDatabase } from './db.js';
import { createRepository } from './repository.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

export function createApp({ repo = createRepository() } = {}) {
  const app = express();
  app.use(express.json());

  const asyncHandler = (fn) => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

  const requireAuth = asyncHandler(async (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const payload = verifyToken(token);
    if (!payload?.sub) {
      return res.status(401).json({ error: 'Please sign in to continue.' });
    }
    const teacher = await repo.getTeacherById(payload.sub);
    if (!teacher || !teacher.is_active) {
      return res.status(401).json({ error: 'Teacher account is inactive or not found.' });
    }
    req.teacher = teacher;
    return next();
  });

  const requireAdmin = (req, res, next) => {
    if (req.teacher?.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    return next();
  };

  app.get('/api/ping', (_req, res) => {
    res.json({ ok: true });
  });

  app.get(
    '/api/health',
    asyncHandler(async (_req, res) => {
      try {
        const status = await checkConnection();
        res.json({
          status: 'ok',
          mysql: {
            connected: true,
            host: config.mysql.host,
            port: config.mysql.port,
            user: config.mysql.user,
            database: config.mysql.database,
            databaseExists: status.databaseExists,
          },
          currencySymbol: config.currencySymbol,
        });
      } catch (err) {
        res.status(503).json({
          status: 'error',
          mysql: {
            connected: false,
            host: config.mysql.host,
            port: config.mysql.port,
            user: config.mysql.user,
            database: config.mysql.database,
            error: err.message,
          },
          currencySymbol: config.currencySymbol,
        });
      }
    })
  );

  app.post(
    '/api/db/configure',
    asyncHandler(async (req, res) => {
      const { host, port, user, password, database, currencySymbol, seedSample } = req.body || {};
      updateMysqlConfig({ host, port, user, password, database, currencySymbol });
      await closePool();
      await initDatabase({ seedSample: Boolean(seedSample) });
      const status = await checkConnection();
      res.json({
        ok: true,
        mysql: {
          connected: true,
          host: config.mysql.host,
          port: config.mysql.port,
          user: config.mysql.user,
          database: config.mysql.database,
          databaseExists: status.databaseExists,
        },
        currencySymbol: config.currencySymbol,
      });
    })
  );

  app.post(
    '/api/db/init',
    asyncHandler(async (req, res) => {
      const seedSample = Boolean(req.body?.seedSample);
      await initDatabase({ seedSample });
      res.json({ ok: true, seeded: seedSample });
    })
  );

  // Auth routes
  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      const { username, password } = req.body || {};
      const teacher = await repo.authenticateTeacher(username, password);
      const token = signToken({ sub: teacher.id, role: teacher.role });
      res.json({ token, teacher });
    })
  );

  app.get(
    '/api/auth/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.json({ teacher: req.teacher });
    })
  );

  // Teacher management (admin only)
  app.get(
    '/api/teachers',
    requireAuth,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const teachers = await repo.listTeachers();
      res.json(teachers);
    })
  );

  app.post(
    '/api/teachers',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const created = await repo.createTeacher(req.body || {});
      res.status(201).json(created);
    })
  );

  app.put(
    '/api/teachers/:id',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const updated = await repo.updateTeacher(req.params.id, req.body || {});
      res.json(updated);
    })
  );

  // Protected class, student, Sunday sheet & report routes
  app.get(
    '/api/classes',
    requireAuth,
    asyncHandler(async (req, res) => {
      const classes = await repo.listClasses({ teacher: req.teacher });
      res.json(classes);
    })
  );

  app.post(
    '/api/classes',
    requireAuth,
    asyncHandler(async (req, res) => {
      const created = await repo.createClass(req.body || {}, req.teacher);
      res.status(201).json(created);
    })
  );

  app.put(
    '/api/classes/:id',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const updated = await repo.updateClass(req.params.id, req.body || {});
      res.json(updated);
    })
  );

  app.get(
    '/api/students',
    requireAuth,
    asyncHandler(async (req, res) => {
      const students = await repo.listStudents({
        classId: req.query.classId,
        teacherId: req.query.teacherId,
        includeInactive: req.query.includeInactive === 'true',
        actor: req.teacher,
      });
      res.json(students);
    })
  );

  app.post(
    '/api/students',
    requireAuth,
    asyncHandler(async (req, res) => {
      const created = await repo.createStudent(req.body || {}, req.teacher);
      res.status(201).json(created);
    })
  );

  app.put(
    '/api/students/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const updated = await repo.updateStudent(req.params.id, req.body || {}, req.teacher);
      res.json(updated);
    })
  );

  app.delete(
    '/api/students/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const result = await repo.deleteStudent(req.params.id, req.teacher);
      res.json(result);
    })
  );

  app.get(
    '/api/sundays/sheet',
    requireAuth,
    asyncHandler(async (req, res) => {
      const sheet = await repo.getSundaySheet({
        classId: req.query.classId,
        sundayDate: req.query.date,
        actor: req.teacher,
      });
      res.json(sheet);
    })
  );

  app.put(
    '/api/sundays/sheet',
    requireAuth,
    asyncHandler(async (req, res) => {
      const body = req.body || {};
      const sheet = await repo.saveSundaySheet({
        classId: body.classId,
        sundayDate: body.sundayDate,
        sessionMeta: body.sessionMeta,
        records: body.records,
        actor: req.teacher,
      });
      res.json(sheet);
    })
  );

  app.get(
    '/api/sundays/history',
    requireAuth,
    asyncHandler(async (req, res) => {
      const history = await repo.getSundayHistory({
        classId: req.query.classId,
        limit: req.query.limit,
        actor: req.teacher,
      });
      res.json(history);
    })
  );

  app.get(
    '/api/reports/students',
    requireAuth,
    asyncHandler(async (req, res) => {
      const report = await repo.getStudentReports({
        classId: req.query.classId,
        from: req.query.from || null,
        to: req.query.to || null,
        actor: req.teacher,
      });
      res.json(report);
    })
  );

  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    const status = err.status || (err.code === 'ER_DUP_ENTRY' ? 409 : 500);
    res.status(status).json({
      error: err.message || 'Internal server error',
      code: err.code || undefined,
    });
  });

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const app = createApp();
  initDatabase()
    .then(() => {
      console.log(`Connected to MySQL (${config.mysql.host}:${config.mysql.port}/${config.mysql.database}).`);
    })
    .catch((err) => {
      console.warn(
        `MySQL not ready on startup (${err.message}). Server will still start so setup instructions can be shown in the UI.`
      );
    })
    .finally(() => {
      app.listen(config.port, '0.0.0.0', () => {
        console.log(`Church Sunday Class Tracker running at http://localhost:${config.port}`);
      });
    });
}
