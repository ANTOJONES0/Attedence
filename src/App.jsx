import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, BookHeart, CalendarCheck2, LogOut, Plus, ShieldCheck, Users } from 'lucide-react';
import { api, getAuthToken } from './api';
import { getMostRecentSunday } from './utils/dates';
import LoginScreen from './components/LoginScreen';
import SundayRollTab from './components/SundayRollTab';
import StudentsTab from './components/StudentsTab';
import ReportsTab from './components/ReportsTab';
import TeachersTab from './components/TeachersTab';
import { ClassModal, MysqlSetupModal, StudentModal } from './components/Modals';

export default function App() {
  const [activeTab, setActiveTab] = useState('roll');
  const [health, setHealth] = useState(null);
  const [mysqlModalOpen, setMysqlModalOpen] = useState(false);

  const [currentTeacher, setCurrentTeacher] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState(null);
  const [sundayDate, setSundayDate] = useState(() => getMostRecentSunday());

  const [sheet, setSheet] = useState(null);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [sheetSaving, setSheetSaving] = useState(false);

  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [includeInactive, setIncludeInactive] = useState(false);

  const [teachers, setTeachers] = useState([]);
  const [teachersLoading, setTeachersLoading] = useState(false);

  const [history, setHistory] = useState([]);
  const [report, setReport] = useState({ totalSessions: 0, students: [] });
  const [reportsLoading, setReportsLoading] = useState(false);
  const [dateRange, setDateRange] = useState({ from: '', to: '' });

  const [studentModal, setStudentModal] = useState({ open: false, student: null });
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [bannerError, setBannerError] = useState('');

  const currencySymbol = health?.currencySymbol || '₹';

  const loadHealth = useCallback(async () => {
    const h = await api.getHealth();
    setHealth(h);
    return h;
  }, []);

  const loadClasses = useCallback(async () => {
    const cls = await api.listClasses();
    setClasses(cls);
    setSelectedClassId((prev) => {
      if (prev && cls.some((c) => c.id === prev)) return prev;
      return cls[0]?.id ?? null;
    });
  }, []);

  const loadTeachersList = useCallback(async (teacher) => {
    if (teacher?.role !== 'admin') return;
    setTeachersLoading(true);
    try {
      const list = await api.listTeachers();
      setTeachers(list);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setTeachersLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const h = await loadHealth();
      if (!h.mysql?.connected || !getAuthToken()) {
        setAuthChecked(true);
        return;
      }
      try {
        const { teacher } = await api.me();
        setCurrentTeacher(teacher);
        await loadClasses();
        await loadTeachersList(teacher);
      } catch {
        api.logout();
        setCurrentTeacher(null);
      } finally {
        setAuthChecked(true);
      }
    })();
  }, [loadHealth, loadClasses, loadTeachersList]);

  const handleLogin = async (username, password) => {
    const { teacher } = await api.login(username, password);
    setCurrentTeacher(teacher);
    setActiveTab('roll');
    await loadClasses();
    await loadTeachersList(teacher);
  };

  const handleLogout = () => {
    api.logout();
    setCurrentTeacher(null);
    setClasses([]);
    setSelectedClassId(null);
    setSheet(null);
    setStudents([]);
    setTeachers([]);
    setHistory([]);
    setReport({ totalSessions: 0, students: [] });
    setBannerError('');
  };

  const loadSundaySheet = useCallback(async () => {
    if (!selectedClassId || !currentTeacher || !health?.mysql?.connected) return;
    setSheetLoading(true);
    try {
      const data = await api.getSundaySheet(selectedClassId, sundayDate);
      setSheet(data);
      setBannerError('');
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setSheetLoading(false);
    }
  }, [selectedClassId, sundayDate, currentTeacher, health?.mysql?.connected]);

  const loadStudents = useCallback(async () => {
    if (!selectedClassId || !currentTeacher || !health?.mysql?.connected) return;
    setStudentsLoading(true);
    try {
      const list = await api.listStudents(selectedClassId, includeInactive);
      setStudents(list);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setStudentsLoading(false);
    }
  }, [selectedClassId, includeInactive, currentTeacher, health?.mysql?.connected]);

  const loadReports = useCallback(async () => {
    if (!selectedClassId || !currentTeacher || !health?.mysql?.connected) return;
    setReportsLoading(true);
    try {
      const [hist, rep] = await Promise.all([
        api.getSundayHistory(selectedClassId, 50),
        api.getStudentReports(selectedClassId, dateRange.from, dateRange.to),
      ]);
      setHistory(hist);
      setReport(rep);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setReportsLoading(false);
    }
  }, [selectedClassId, dateRange, currentTeacher, health?.mysql?.connected]);

  useEffect(() => {
    if (!currentTeacher) return;
    if (activeTab === 'roll') loadSundaySheet();
    if (activeTab === 'students') loadStudents();
    if (activeTab === 'reports') loadReports();
    if (activeTab === 'teachers') loadTeachersList(currentTeacher);
  }, [activeTab, currentTeacher, loadSundaySheet, loadStudents, loadReports, loadTeachersList]);

  const handleSaveSheet = async (payload) => {
    setSheetSaving(true);
    try {
      const updated = await api.saveSundaySheet(payload);
      setSheet(updated);
      setBannerError('');
      return true;
    } catch (err) {
      setBannerError(err.message);
      return false;
    } finally {
      setSheetSaving(false);
    }
  };

  const handleSaveStudent = async (form) => {
    if (studentModal.student) {
      await api.updateStudent(studentModal.student.id, form);
    } else {
      await api.createStudent(form);
    }
    await Promise.all([loadStudents(), loadSundaySheet(), loadClasses()]);
  };

  const handleToggleStudentActive = async (student) => {
    await api.updateStudent(student.id, { is_active: !student.is_active });
    await Promise.all([loadStudents(), loadSundaySheet(), loadClasses()]);
  };

  const handleDeleteStudent = async (student) => {
    if (
      !window.confirm(
        `Permanently delete ${student.full_name} and all their Sunday records? Use Archive instead if you want to keep past Sunday totals.`
      )
    ) {
      return;
    }
    await api.deleteStudent(student.id);
    await Promise.all([loadStudents(), loadSundaySheet(), loadClasses()]);
  };

  const handleCreateClass = async (form) => {
    const created = await api.createClass(form);
    await loadClasses();
    setSelectedClassId(created.id);
  };

  const handleCreateTeacher = async (form) => {
    await api.createTeacher(form);
    await loadTeachersList(currentTeacher);
  };

  const handleUpdateTeacher = async (id, form) => {
    await api.updateTeacher(id, form);
    await loadTeachersList(currentTeacher);
  };

  const mysqlConnected = Boolean(health?.mysql?.connected);
  const isAdmin = currentTeacher?.role === 'admin';

  if (!authChecked) {
    return (
      <div className="login-page">
        <div className="empty-state">Loading Sunday Shepherd...</div>
      </div>
    );
  }

  return (
    <>
      {!currentTeacher ? (
        <LoginScreen
          health={health}
          onLogin={handleLogin}
          onOpenMysqlSetup={() => setMysqlModalOpen(true)}
        />
      ) : (
        <div className="app-shell">
          <header className="topbar">
            <div className="topbar-inner">
              <div className="brand">
                <div className="brand-icon">
                  <BookHeart size={22} />
                </div>
                <div>
                  <h1 className="brand-title">Sunday Shepherd</h1>
                  <p className="brand-sub">
                    {currentTeacher.full_name} ({isAdmin ? 'Admin' : 'Teacher'})
                  </p>
                </div>
              </div>

              <div className="topbar-controls">
                {classes.length > 0 && (
                  <div className="class-picker">
                    {isAdmin || classes.length > 1 ? (
                      <select
                        aria-label="Select Church Class"
                        value={selectedClassId || ''}
                        onChange={(e) => setSelectedClassId(Number(e.target.value))}
                      >
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.active_student_count ?? 0})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        style={{
                          fontWeight: 600,
                          fontSize: '0.9rem',
                          padding: '0.28rem 0.55rem',
                          color: 'var(--ink)',
                        }}
                      >
                        {classes[0].name} ({classes[0].active_student_count ?? 0})
                      </span>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        className="btn btn-sm btn-icon"
                        title="New Class"
                        onClick={() => setClassModalOpen(true)}
                      >
                        <Plus size={14} />
                      </button>
                    )}
                  </div>
                )}

                <nav className={`nav-tabs ${isAdmin ? 'nav-tabs-4' : ''}`} aria-label="Main navigation">
                  <button
                    type="button"
                    className={`nav-tab ${activeTab === 'roll' ? 'active' : ''}`}
                    onClick={() => setActiveTab('roll')}
                  >
                    <CalendarCheck2 size={15} />
                    <span>Roll</span>
                  </button>
                  <button
                    type="button"
                    className={`nav-tab ${activeTab === 'students' ? 'active' : ''}`}
                    onClick={() => setActiveTab('students')}
                  >
                    <Users size={15} />
                    <span>Students</span>
                  </button>
                  <button
                    type="button"
                    className={`nav-tab ${activeTab === 'reports' ? 'active' : ''}`}
                    onClick={() => setActiveTab('reports')}
                  >
                    <BarChart3 size={15} />
                    <span>Reports</span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      className={`nav-tab ${activeTab === 'teachers' ? 'active' : ''}`}
                      onClick={() => setActiveTab('teachers')}
                    >
                      <ShieldCheck size={15} />
                      <span>Teachers</span>
                    </button>
                  )}
                </nav>

                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleLogout}
                  title={`Sign out (${currentTeacher.full_name})`}
                >
                  <LogOut size={15} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </header>

          <main className="main-content stack-lg">
            {bannerError && (
              <div className="banner error">
                <span>{bannerError}</span>
                <button type="button" className="btn btn-sm" onClick={() => setBannerError('')}>
                  Dismiss
                </button>
              </div>
            )}

            {mysqlConnected && !selectedClassId && activeTab !== 'teachers' && (
              <div className="card empty-state">
                <Users size={34} />
                <h3>No class assigned to {currentTeacher.full_name} yet</h3>
                <p>Create your Sunday class or ask your Admin to assign students to your account.</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setClassModalOpen(true)}
                >
                  <Plus size={16} />
                  Create My Class
                </button>
              </div>
            )}

            {mysqlConnected && selectedClassId && activeTab === 'roll' && (
              <SundayRollTab
                classId={selectedClassId}
                sundayDate={sundayDate}
                onChangeDate={setSundayDate}
                currencySymbol={currencySymbol}
                sheet={sheet}
                loading={sheetLoading}
                saving={sheetSaving}
                onSaveSheet={handleSaveSheet}
                onQuickAddStudent={() => setStudentModal({ open: true, student: null })}
              />
            )}

            {mysqlConnected && selectedClassId && activeTab === 'students' && (
              <StudentsTab
                students={students}
                loading={studentsLoading}
                includeInactive={includeInactive}
                onToggleIncludeInactive={setIncludeInactive}
                onAddStudent={() => setStudentModal({ open: true, student: null })}
                onEditStudent={(st) => setStudentModal({ open: true, student: st })}
                onToggleActive={handleToggleStudentActive}
                onDeleteStudent={handleDeleteStudent}
              />
            )}

            {mysqlConnected && selectedClassId && activeTab === 'reports' && (
              <ReportsTab
                history={history}
                report={report}
                loading={reportsLoading}
                currencySymbol={currencySymbol}
                dateRange={dateRange}
                onChangeDateRange={setDateRange}
                onOpenSunday={(date) => {
                  setSundayDate(date);
                  setActiveTab('roll');
                }}
              />
            )}

            {mysqlConnected && isAdmin && activeTab === 'teachers' && (
              <TeachersTab
                teachers={teachers}
                loading={teachersLoading}
                onCreateTeacher={handleCreateTeacher}
                onUpdateTeacher={handleUpdateTeacher}
              />
            )}
          </main>

          <StudentModal
            open={studentModal.open}
            onClose={() => setStudentModal({ open: false, student: null })}
            onSubmit={handleSaveStudent}
            initialStudent={studentModal.student}
            classes={classes}
            defaultClassId={selectedClassId}
            teachers={teachers}
            currentTeacher={currentTeacher}
          />

          <ClassModal
            open={classModalOpen}
            onClose={() => setClassModalOpen(false)}
            onSubmit={handleCreateClass}
            teachers={teachers}
            currentTeacher={currentTeacher}
          />
        </div>
      )}

      <MysqlSetupModal
        open={mysqlModalOpen}
        onClose={() => setMysqlModalOpen(false)}
        health={health}
        onInitDb={(seedSample) => api.initDb(seedSample)}
        onConfigureDb={(payload) => api.configureDb(payload)}
        onRefreshHealth={loadHealth}
      />
    </>
  );
}
