import React, { useMemo } from 'react';
import { BookOpen, Calendar, Coins, Download, ExternalLink, Users } from 'lucide-react';
import { formatShortDate } from '../utils/dates';

function escapeCsv(val) {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function ReportsTab({
  history,
  report,
  loading,
  currencySymbol,
  dateRange,
  onChangeDateRange,
  onOpenSunday,
}) {
  const totals = useMemo(() => {
    const totalOfferingAllSundays = history.reduce((sum, h) => sum + Number(h.total_offering || 0), 0);
    const avgAttendance =
      history.length > 0
        ? Math.round(
            (history.reduce((sum, h) => sum + Number(h.present_count || 0), 0) / history.length) *
              10
          ) / 10
        : 0;
    const totalVersesAllSundays = history.reduce((sum, h) => sum + Number(h.verses_count || 0), 0);
    return { totalOfferingAllSundays, avgAttendance, totalVersesAllSundays };
  }, [history]);

  const exportCsv = () => {
    const headers = [
      'Student Name',
      'Age',
      'Parent',
      'Sundays Attended',
      'Attendance %',
      'Verses Recited',
      'Verse % (of Attended)',
      `Total Offering (${currencySymbol})`,
      'Last Attended Sunday',
    ];
    const lines = [headers.map(escapeCsv).join(',')];
    for (const s of report.students || []) {
      lines.push(
        [
          s.full_name,
          s.age ?? '',
          s.parent_name ?? '',
          s.attended_count,
          `${s.attendance_rate}%`,
          s.verses_count,
          `${s.verse_rate}%`,
          Number(s.total_offering || 0).toFixed(2),
          s.last_attended_date || '',
        ]
          .map(escapeCsv)
          .join(',')
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `church-class-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="stack-lg">
      {/* Top Overview KPIs */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Sundays</div>
            <div className="kpi-value">{history.length}</div>
            <div className="kpi-sub">Saved sessions</div>
          </div>
          <div className="kpi-icon slate">
            <Calendar size={18} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Avg Present</div>
            <div className="kpi-value">{totals.avgAttendance}</div>
            <div className="kpi-sub">Per Sunday</div>
          </div>
          <div className="kpi-icon green">
            <Users size={18} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Verses</div>
            <div className="kpi-value">{totals.totalVersesAllSundays}</div>
            <div className="kpi-sub">Verses recited</div>
          </div>
          <div className="kpi-icon gold">
            <BookOpen size={18} />
          </div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Offering Total</div>
            <div className="kpi-value">
              {currencySymbol}
              {totals.totalOfferingAllSundays.toFixed(2)}
            </div>
            <div className="kpi-sub">All Sundays</div>
          </div>
          <div className="kpi-icon green">
            <Coins size={18} />
          </div>
        </div>
      </section>

      {/* Per-student Report */}
      <section className="card">
        <div className="roll-header-bar">
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Student Attendance, Verses &amp; Offering Summary</h2>
            <p style={{ margin: '0.2rem 0 0', color: 'var(--ink-muted)', fontSize: '0.85rem' }}>
              Based on {report.totalSessions} Sunday session{report.totalSessions === 1 ? '' : 's'} in range.
            </p>
          </div>

          <div className="date-filter-row">
            <input
              type="date"
              className="input"
              aria-label="From date"
              value={dateRange.from}
              onChange={(e) => onChangeDateRange({ ...dateRange, from: e.target.value })}
            />
            <span style={{ color: 'var(--ink-muted)', fontSize: '0.85rem' }}>to</span>
            <input
              type="date"
              className="input"
              aria-label="To date"
              value={dateRange.to}
              onChange={(e) => onChangeDateRange({ ...dateRange, to: e.target.value })}
            />
            {(dateRange.from || dateRange.to) && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onChangeDateRange({ from: '', to: '' })}
              >
                Clear
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={exportCsv}
              disabled={!report.students?.length}
            >
              <Download size={14} />
              Export CSV
            </button>
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Loading report...</div>
        ) : !report.students?.length ? (
          <div className="empty-state">No student report data yet.</div>
        ) : (
          <>
            <div className="table-wrap desktop-table-only">
              <table className="roll-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Attended</th>
                    <th>Attendance Rate</th>
                    <th>Verses Said</th>
                    <th>Total Offering</th>
                    <th>Last Attended</th>
                  </tr>
                </thead>
                <tbody>
                  {report.students.map((s) => (
                    <tr key={s.student_id}>
                      <td>
                        <div className="student-name">{s.full_name}</div>
                        {s.parent_name && <div className="student-meta">Parent: {s.parent_name}</div>}
                      </td>
                      <td>
                        <strong>{s.attended_count}</strong> / {report.totalSessions}
                      </td>
                      <td>
                        <span className={`badge ${s.attendance_rate >= 70 ? 'badge-green' : 'badge-muted'}`}>
                          {s.attendance_rate}%
                        </span>
                      </td>
                      <td>
                        <strong>{s.verses_count}</strong>{' '}
                        <span className="student-meta">({s.verse_rate}% of attended)</span>
                      </td>
                      <td>
                        <strong>
                          {currencySymbol}
                          {Number(s.total_offering || 0).toFixed(2)}
                        </strong>
                      </td>
                      <td>{s.last_attended_date ? formatShortDate(s.last_attended_date) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-cards-list">
              {report.students.map((s) => (
                <div key={s.student_id} className="mobile-student-card">
                  <div className="mobile-card-top">
                    <div>
                      <div className="student-name">{s.full_name}</div>
                      {s.parent_name && <div className="student-meta">Parent: {s.parent_name}</div>}
                    </div>
                    <span className={`badge ${s.attendance_rate >= 70 ? 'badge-green' : 'badge-muted'}`}>
                      {s.attendance_rate}% Att.
                    </span>
                  </div>
                  <div className="mobile-kv-grid">
                    <div className="mobile-kv-item">
                      <span>Sundays Attended</span>
                      <strong>
                        {s.attended_count} / {report.totalSessions}
                      </strong>
                    </div>
                    <div className="mobile-kv-item">
                      <span>Verses Said</span>
                      <strong>
                        {s.verses_count} ({s.verse_rate}%)
                      </strong>
                    </div>
                    <div className="mobile-kv-item">
                      <span>Total Offering</span>
                      <strong>
                        {currencySymbol}
                        {Number(s.total_offering || 0).toFixed(2)}
                      </strong>
                    </div>
                    <div className="mobile-kv-item">
                      <span>Last Attended</span>
                      <strong>{s.last_attended_date ? formatShortDate(s.last_attended_date) : '—'}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Past Sundays History */}
      <section className="card">
        <h2 style={{ margin: '0 0 0.85rem', fontSize: '1.25rem' }}>Recorded Sundays History</h2>
        {history.length === 0 ? (
          <div className="empty-state">
            No Sunday sessions saved yet. Go to <strong>Sunday Roll</strong> and tap <strong>Save Roll</strong>.
          </div>
        ) : (
          <>
            <div className="table-wrap desktop-table-only">
              <table className="roll-table">
                <thead>
                  <tr>
                    <th>Sunday Date</th>
                    <th>Lesson &amp; Memory Verse</th>
                    <th>Present</th>
                    <th>Said Verses</th>
                    <th>Total Offering</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.session_id}>
                      <td>
                        <strong>{formatShortDate(h.sunday_date)}</strong>
                      </td>
                      <td>
                        <div>{h.lesson_title || <span className="student-meta">No lesson title</span>}</div>
                        {h.memory_verse_ref && (
                          <div className="student-meta">Verse: {h.memory_verse_ref}</div>
                        )}
                      </td>
                      <td>
                        <span className="badge badge-green">
                          {h.present_count} / {h.total_marked}
                        </span>
                      </td>
                      <td>{h.verses_count}</td>
                      <td>
                        <strong>
                          {currencySymbol}
                          {Number(h.total_offering || 0).toFixed(2)}
                        </strong>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => onOpenSunday(h.sunday_date)}
                        >
                          <ExternalLink size={14} />
                          Open Roll
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-cards-list">
              {history.map((h) => (
                <div key={h.session_id} className="mobile-student-card">
                  <div className="mobile-card-top">
                    <div>
                      <div className="student-name">{formatShortDate(h.sunday_date)}</div>
                      <div className="student-meta">
                        {h.lesson_title || 'No lesson title'}
                        {h.memory_verse_ref ? ` • ${h.memory_verse_ref}` : ''}
                      </div>
                    </div>
                    <span className="badge badge-green">
                      {h.present_count}/{h.total_marked} Present
                    </span>
                  </div>
                  <div className="mobile-kv-grid">
                    <div className="mobile-kv-item">
                      <span>Verses Said</span>
                      <strong>{h.verses_count}</strong>
                    </div>
                    <div className="mobile-kv-item">
                      <span>Total Offering</span>
                      <strong>
                        {currencySymbol}
                        {Number(h.total_offering || 0).toFixed(2)}
                      </strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => onOpenSunday(h.sunday_date)}
                  >
                    <ExternalLink size={14} />
                    Open Sunday Roll
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
