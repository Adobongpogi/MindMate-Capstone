import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardList, Search, Download, Eye, Bell, UserPlus, Activity,
  ChevronLeft, ChevronRight, X, Filter, MessageSquare, Calendar,
  TrendingUp, Moon, Heart, AlertTriangle, Plus, Edit, Copy, Archive,
  Trash2, UploadCloud, EyeOff, Save, ListPlus, ArrowUp, ArrowDown,
} from 'lucide-react';
import {
  subscribeSelfAssessmentManagement,
  filterAssessments,
  queueHighRiskAssessmentAlerts,
  getStudentMoodLogs,
  notifyCounselorForAssessment,
  createAssessmentNLPAlert,
  saveAssessmentTemplate,
  updateAssessmentTemplateStatus,
  duplicateAssessmentTemplate,
  deleteAssessmentTemplate,
  deleteAssessmentQuestion,
  updateAssessmentQuestionStatus,
  updateAssessmentQuestionOrder,
  ASSESSMENT_CATEGORIES,
  TARGET_AUDIENCES,
  TEMPLATE_STATUSES,
  QUESTION_TYPES,
  DEFAULT_RISK_RULES,
  RISK_LEVEL_STYLES,
  TYPE_STYLES,
} from './firestoreSelfAssessments';

const TYPE_FILTERS = [
  { value: 'All Types', label: 'All Types' },
  { value: 'wellness', label: 'Wellness' },
  { value: 'mood', label: 'Mood' },
  { value: 'sleep', label: 'Sleep' },
  { value: 'anxiety', label: 'Anxiety' },
  { value: 'burnout', label: 'Burnout' },
];

const RISK_FILTERS = ['All Risk Levels', 'Low', 'Mild', 'Moderate', 'High', 'Critical', 'High/Critical'];

function fmtNum(v) {
  const n = Number(v);
  return (Number.isFinite(n) ? n : 0).toLocaleString();
}

function fmtTrend(trend) {
  const n = Number(trend) || 0;
  const sign = n > 0 ? '' : n < 0 ? '' : '';
  return `${sign} ${Math.abs(n)}% this week`;
}

function Avatar({ src, name }) {
  const initials = (name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  if (!src) {
    return (
      <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center text-green-700 text-xs font-bold flex-shrink-0">
        {initials}
      </div>
    );
  }
  return <img src={src} alt={name} className="h-8 w-8 rounded-full object-cover flex-shrink-0" />;
}

function RiskBadge({ level }) {
  const s = RISK_LEVEL_STYLES[level] || RISK_LEVEL_STYLES.Low;
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${s.bg} ${s.text} ${s.border}`}>
      {level}
    </span>
  );
}

function TypeBadge({ type, label }) {
  const s = TYPE_STYLES[type] || { text: 'text-slate-600', bg: 'bg-slate-50', label: label || type };
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${s.bg} ${s.text}`}>
      {s.label || label}
    </span>
  );
}

export default function SelfAssessmentsPage({
  onOpenCaseProfile,
  onBookAppointment,
  onViewMoodLogs,
}) {
  const [data, setData] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All Types');
  const [riskFilter, setRiskFilter] = useState('All Risk Levels');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(8);
  const [selected, setSelected] = useState(null);
  const [templateEditor, setTemplateEditor] = useState(null);
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [scoreSummaryOpen, setScoreSummaryOpen] = useState(false);
  const [activeSummaryCard, setActiveSummaryCard] = useState('total');
  const [moodLogsModal, setMoodLogsModal] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  useEffect(() => {
    return subscribeSelfAssessmentManagement((dashboard) => {
      setData(dashboard);
      queueHighRiskAssessmentAlerts(dashboard.assessments, dashboard.studentMap);
    }, err => console.error('self assessments:', err));
  }, []);

  const assessments = data?.assessments || [];
  const templates = data?.templates || [];
  const questions = data?.questions || [];
  const summary = data?.summary || {};
  const isEmpty = data?.isEmpty ?? true;

  const filters = useMemo(() => ({
    search: searchQuery,
    type: typeFilter,
    riskLevel: riskFilter,
    startDate: startDate || null,
    endDate: endDate || null,
  }), [searchQuery, typeFilter, riskFilter, startDate, endDate]);

  const filtered = useMemo(() => filterAssessments(assessments, filters), [assessments, filters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginated = filtered.slice(startIndex, startIndex + rowsPerPage);

  useEffect(() => { setCurrentPage(1); }, [filters, rowsPerPage]);

  const resolveStudent = (id) => data?.studentMap?.get(String(id)) || null;

  const runAction = async (fn) => {
    setActionLoading(true);
    try { await fn(); } catch (err) {
      console.error(err);
      showFeedback(err?.message || 'Action failed.');
    } finally { setActionLoading(false); }
  };

  const handleExport = () => {
    const rows = [['Student Name', 'Email', 'Type', 'Score', 'Risk Level', 'Date']];
    filtered.forEach(a => {
      rows.push([
        a.studentName,
        a.studentEmail,
        a.typeLabel,
        `${a.percentage}%`,
        a.riskLevel,
        a.createdAtLabel,
      ]);
    });
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'self_assessments_report.csv';
    link.click();
  };

  const clearFilters = () => {
    setSearchQuery('');
    setTypeFilter('All Types');
    setRiskFilter('All Risk Levels');
    setStartDate('');
    setEndDate('');
    setActiveSummaryCard('total');
  };

  const applySummaryCard = (key) => {
    setActiveSummaryCard(key);
    setSearchQuery('');
    setStartDate('');
    setEndDate('');
    if (key === 'total') {
      setTypeFilter('All Types');
      setRiskFilter('All Risk Levels');
    } else if (key === 'wellness') {
      setTypeFilter('wellness');
      setRiskFilter('All Risk Levels');
    } else if (key === 'mood') {
      setTypeFilter('mood');
      setRiskFilter('All Risk Levels');
    } else if (key === 'sleep') {
      setTypeFilter('sleep');
      setRiskFilter('All Risk Levels');
    } else if (key === 'highRisk') {
      setTypeFilter('All Types');
      setRiskFilter('High/Critical');
    } else if (key === 'avgScore') {
      setScoreSummaryOpen(true);
    }
  };

  const newTemplate = () => ({
    title: '',
    description: '',
    category: 'Mental Health',
    targetAudience: 'All Students',
    targetValue: '',
    status: 'Draft',
    questions: [{
      text: '',
      type: 'Single Choice',
      options: ['Option 1', 'Option 2'],
      required: true,
    }],
    riskRules: DEFAULT_RISK_RULES.map(r => ({ ...r })),
  });

  const handleTemplateSave = async (template) => {
    await runAction(async () => {
      if (!template.title?.trim()) throw new Error('Assessment title is required.');
      if (!template.questions?.length) throw new Error('Add at least one question.');
      await saveAssessmentTemplate(template);
      setTemplateEditor(null);
      showFeedback('Assessment template saved.');
    });
  };

  const handleTemplateStatus = async (template, status) => {
    await runAction(async () => {
      await updateAssessmentTemplateStatus(template.id, status);
      showFeedback(status === 'Published' ? 'Assessment published to Student App.' : `Assessment moved to ${status}.`);
    });
  };

  const handleTemplateDelete = async (template) => {
    if (!window.confirm(`Delete "${template.title}"? This removes its template, questions, and risk rules.`)) return;
    await runAction(async () => {
      await deleteAssessmentTemplate(template);
      showFeedback('Assessment template deleted.');
    });
  };

  const handleQuestionDelete = async (question) => {
    if (!window.confirm(`Delete this question?`)) return;
    await runAction(async () => {
      await deleteAssessmentQuestion(question.id);
      showFeedback('Assessment question deleted.');
    });
  };

  const handleQuestionStatus = async (question, status) => {
    await runAction(async () => {
      await updateAssessmentQuestionStatus(question.id, status);
      showFeedback(status === 'Published' ? 'Question published.' : 'Question unpublished.');
    });
  };

  const handleQuestionMove = async (question, direction) => {
    const groupQuestions = questions
      .filter(q => q.assessmentType === question.assessmentType)
      .sort((a, b) => a.order - b.order);
    const currentIndex = groupQuestions.findIndex(q => q.id === question.id);
    const swapIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (currentIndex < 0 || swapIndex < 0 || swapIndex >= groupQuestions.length) return;
    const swap = groupQuestions[swapIndex];
    await runAction(async () => {
      await Promise.all([
        updateAssessmentQuestionOrder(question.id, swap.order),
        updateAssessmentQuestionOrder(swap.id, question.order),
      ]);
      showFeedback('Question order updated.');
    });
  };

  const questionGroupLabel = (type = 'wellness') => ({
    wellness: 'Wellness Check-in',
    mood: 'Mood Check-in',
    sleep: 'Sleep Check-in',
    anxiety: 'Anxiety Check-in',
    burnout: 'Burnout Check-in',
  }[type] || `${String(type || 'Wellness').replace(/\b\w/g, c => c.toUpperCase())} Check-in`);

  const questionGroupCategory = (type = 'wellness') => ({
    wellness: 'Wellness Check',
    mood: 'Emotional Wellness',
    sleep: 'Sleep Assessment',
    anxiety: 'Anxiety Assessment',
    burnout: 'Stress Assessment',
  }[type] || 'Wellness Check');

  const openQuestionCreator = (type = 'wellness') => {
    setTemplateEditor({
      ...newTemplate(),
      title: questionGroupLabel(type),
      category: questionGroupCategory(type),
      assessmentType: type,
      status: 'Draft',
      questions: [{
        text: '',
        questionText: '',
        type: 'Single Choice',
        options: ['Option 1', 'Option 2'],
        scoreValues: [0, 1],
        required: true,
        status: 'Draft',
        assessmentType: type,
      }],
    });
  };

  const openQuestionEditor = (question) => {
    const parent = templates.find(t => t.id === question.templateId);
    if (parent) {
      setTemplateEditor({
        ...parent,
        questions: parent.questions?.length ? parent.questions : [question],
        riskRules: parent.riskRules?.length ? parent.riskRules : DEFAULT_RISK_RULES.map(r => ({ ...r })),
      });
      return;
    }
    setTemplateEditor({
      ...newTemplate(),
      title: question.assessmentTitle || questionGroupLabel(question.assessmentType),
      category: questionGroupCategory(question.assessmentType),
      assessmentType: question.assessmentType,
      status: question.status || 'Draft',
      questions: [{ ...question }],
    });
  };

  const summaryTitle = {
    total: 'Showing: Total Assessments',
    wellness: 'Showing: Wellness Check-ins',
    mood: 'Showing: Mood Check-ins',
    sleep: 'Showing: Sleep Check-ins',
    highRisk: 'Showing: High/Critical Risk Results',
    avgScore: 'Showing: Average Score Summary',
  }[activeSummaryCard] || 'Showing: Student Results';

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl shadow-soft">
        <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold text-slate-600">Loading assessments</p>
      </div>
    );
  }

  const summaryCards = [
    { key: 'total', title: 'Total Assessments', Icon: ClipboardList, color: 'bg-green-50 text-green-700' },
    { key: 'wellness', title: 'Wellness Check-ins', Icon: Heart, color: 'bg-emerald-50 text-emerald-700' },
    { key: 'mood', title: 'Mood Check-ins', Icon: Activity, color: 'bg-purple-50 text-purple-700' },
    { key: 'sleep', title: 'Sleep Check-ins', Icon: Moon, color: 'bg-blue-50 text-blue-700' },
    { key: 'highRisk', title: 'High Risk', Icon: AlertTriangle, color: 'bg-red-50 text-red-700' },
    { key: 'avgScore', title: 'Average Score', Icon: TrendingUp, color: 'bg-amber-50 text-amber-700' },
  ];

  return (
    <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-300">
      {feedback && (
        <div className="bg-green-600 text-white px-4 py-3 rounded-2xl text-sm font-semibold">{feedback}</div>
      )}

      <PageHeader onExport={handleExport} onCreate={() => setTemplateEditor(newTemplate())} />

      <AssessmentTemplatesSection
        templates={templates}
        loading={actionLoading}
        onCreate={() => setTemplateEditor(newTemplate())}
        onEdit={(template) => setTemplateEditor({
          ...template,
          questions: template.questions?.length ? template.questions : newTemplate().questions,
          riskRules: template.riskRules?.length ? template.riskRules : DEFAULT_RISK_RULES.map(r => ({ ...r })),
        })}
        onDuplicate={(template) => runAction(async () => {
          await duplicateAssessmentTemplate(template);
          showFeedback('Assessment duplicated as draft.');
        })}
        onArchive={(template) => handleTemplateStatus(template, 'Archived')}
        onDelete={handleTemplateDelete}
        onPublish={(template) => handleTemplateStatus(template, 'Published')}
        onUnpublish={(template) => handleTemplateStatus(template, 'Draft')}
        onPreview={setPreviewTemplate}
      />

      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        {summaryCards.map(card => {
          const stat = summary[card.key] || { value: 0, trend: 0 };
          const display = card.key === 'avgScore'
            ? `${stat.value || 0}%`
            : fmtNum(stat.value);
          const sub = card.key === 'avgScore'
            ? (stat.label || 'Moderate')
            : fmtTrend(stat.trend);
          const active = activeSummaryCard === card.key;
          return (
            <button
              type="button"
              key={card.key}
              onClick={() => applySummaryCard(card.key)}
              className={`text-left bg-white border rounded-2xl p-3 sm:p-4 shadow-soft cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-md ${active ? 'border-green-500 shadow-md shadow-green-600/10' : 'border-slate-100'}`}
            >
              <div className={`p-2 rounded-xl ${card.color} inline-block mb-2`}>
                <card.Icon className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <p className={`text-xl sm:text-2xl font-bold ${card.key === 'highRisk' ? 'text-red-600' : card.key === 'avgScore' ? 'text-amber-600' : 'text-slate-800'}`}>
                {display}
              </p>
              <p className="text-[9px] sm:text-[10px] text-slate-400 font-medium">{sub}</p>
              <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase mt-1 leading-tight">{card.title}</p>
            </button>
          );
        })}
      </section>

      <AssessmentQuestionsSection
        templates={templates}
        questions={questions}
        onAdd={openQuestionCreator}
        onEdit={openQuestionEditor}
        onDelete={handleQuestionDelete}
        onPublish={(question) => handleQuestionStatus(question, 'Published')}
        onUnpublish={(question) => handleQuestionStatus(question, 'Draft')}
        onMove={handleQuestionMove}
      />

      <div className="bg-white border border-slate-100 rounded-2xl shadow-soft overflow-hidden">
        <div className="p-4 border-b border-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-slate-800 flex items-center gap-2">
              <Activity className="w-5 h-5 text-green-600" /> Student Results
            </h2>
            <p className="text-xs font-semibold text-slate-400 mt-0.5">{summaryTitle} ({fmtNum(filtered.length)})</p>
          </div>
          <button type="button" onClick={handleExport} className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 justify-center">
            <Download className="w-3.5 h-3.5" /> Export Report
          </button>
        </div>
        <div className="p-4 border-b border-slate-50 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative sm:col-span-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search student name, email, or student number"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl outline-none font-semibold"
              />
            </div>
            <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold text-slate-600">
              {TYPE_FILTERS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <select value={riskFilter} onChange={e => setRiskFilter(e.target.value)} className="px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold text-slate-600">
              {RISK_FILTERS.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="px-3 py-2 text-xs bg-slate-50 border rounded-xl font-semibold text-slate-600" />
              <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="px-3 py-2 text-xs bg-slate-50 border rounded-xl font-semibold text-slate-600" />
              <button type="button" onClick={clearFilters} className="px-3 py-2 text-xs font-bold text-green-700 bg-green-50 border border-green-200 rounded-xl flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" /> Clear Filters
              </button>
            </div>
          </div>
        </div>

        {paginated.length === 0 ? (
          <div className="p-12 text-center text-sm font-semibold text-slate-500">No assessments match your filters.</div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 lg:hidden">
              {paginated.map(row => (
                <ResultCard
                  key={row.id}
                  row={row}
                  onView={() => setSelected(row)}
                  onCase={() => onOpenCaseProfile?.(row.studentId)}
                  onNotify={() => runAction(async () => {
                    await notifyCounselorForAssessment(row, resolveStudent(row.studentId));
                    showFeedback('Counselor notified.');
                  })}
                  onMood={() => {
                    const logs = getStudentMoodLogs(data.moodLogs, row.studentId);
                    if (onViewMoodLogs) onViewMoodLogs(row.studentId);
                    else setMoodLogsModal({ student: row, logs });
                  }}
                />
              ))}
            </div>
            <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-xs min-w-[720px]">
              <thead>
                <tr className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  <th className="text-left px-4 py-3">Student Name</th>
                  <th className="text-left px-3 py-3">Email</th>
                  <th className="text-left px-3 py-3">Assessment Type</th>
                  <th className="text-left px-3 py-3">Score / %</th>
                  <th className="text-left px-3 py-3">Risk Level</th>
                  <th className="text-left px-3 py-3">Date Submitted</th>
                  <th className="text-left px-3 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map(row => (
                  <tr key={row.id} className="border-t border-slate-50 hover:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Avatar src={row.studentPhoto} name={row.studentName} />
                        <div>
                          <p className="font-bold text-slate-800">{row.studentName}</p>
                          <p className="text-[10px] text-slate-400">{row.studentNumber}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-slate-600 max-w-[140px] truncate">{row.studentEmail}</td>
                    <td className="px-3 py-3"><TypeBadge type={row.assessmentType} label={row.typeLabel} /></td>
                    <td className="px-3 py-3">
                      <span className="font-bold text-slate-800">{row.percentage}%</span>
                      {row.maxScore > 0 && <span className="text-slate-400 ml-1">({row.totalScore}/{row.maxScore})</span>}
                    </td>
                    <td className="px-3 py-3"><RiskBadge level={row.riskLevel} /></td>
                    <td className="px-3 py-3 text-slate-500 whitespace-nowrap">{row.createdAtLabel}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        <ActionBtn icon={Eye} title="View Details" onClick={() => setSelected(row)} />
                        <ActionBtn icon={UserPlus} title="Create Case Profile" onClick={() => onOpenCaseProfile?.(row.studentId)} />
                        <ActionBtn icon={Bell} title="Notify Counselor" onClick={() => runAction(async () => {
                          await notifyCounselorForAssessment(row, resolveStudent(row.studentId));
                          showFeedback('Counselor notified.');
                        })} />
                        <ActionBtn icon={Activity} title="View Mood Logs" onClick={() => {
                          const logs = getStudentMoodLogs(data.moodLogs, row.studentId);
                          if (onViewMoodLogs) onViewMoodLogs(row.studentId);
                          else setMoodLogsModal({ student: row, logs });
                        }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}

        <Pagination
          startIndex={startIndex}
          total={filtered.length}
          rowsPerPage={rowsPerPage}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          onRowsChange={setRowsPerPage}
        />
      </div>

      {selected && (
        <DetailModal
          assessment={selected}
          loading={actionLoading}
          onClose={() => setSelected(null)}
          onCaseProfile={() => { onOpenCaseProfile?.(selected.studentId); setSelected(null); }}
          onNotify={() => runAction(async () => {
            await notifyCounselorForAssessment(selected, resolveStudent(selected.studentId));
            showFeedback('Counselor notified.');
          })}
          onNLP={() => runAction(async () => {
            await createAssessmentNLPAlert(selected, resolveStudent(selected.studentId));
            showFeedback('NLP alert created.');
          })}
          onBookAppointment={() => { onBookAppointment?.(selected); setSelected(null); }}
          onMoodLogs={() => {
            const logs = getStudentMoodLogs(data.moodLogs, selected.studentId);
            setMoodLogsModal({ student: selected, logs });
          }}
        />
      )}

      {moodLogsModal && (
        <MoodLogsModal
          student={moodLogsModal.student}
          logs={moodLogsModal.logs}
          onClose={() => setMoodLogsModal(null)}
        />
      )}

      {templateEditor && (
        <AssessmentBuilderModal
          template={templateEditor}
          saving={actionLoading}
          onChange={setTemplateEditor}
          onClose={() => setTemplateEditor(null)}
          onSave={handleTemplateSave}
          onPreview={() => setPreviewTemplate(templateEditor)}
        />
      )}

      {previewTemplate && (
        <AssessmentPreviewModal
          template={previewTemplate}
          onClose={() => setPreviewTemplate(null)}
        />
      )}

      {scoreSummaryOpen && (
        <ScoreSummaryModal
          summary={summary}
          assessments={assessments}
          onClose={() => setScoreSummaryOpen(false)}
        />
      )}
    </div>
  );
}

function PageHeader({ onExport, onCreate }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-green-50 text-green-600"><ClipboardList className="w-6 h-6" /></div>
        <div>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Dashboard &gt; Self-Assessments</p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-800 tracking-tight">Self-Assessment Management</h1>
          <p className="text-xs text-slate-400 font-semibold mt-0.5">
            Monitor student wellness check-ins submitted from the MindMate student app.
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onCreate} className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5" /> Create Assessment
        </button>
        <button type="button" onClick={onExport} className="hidden sm:flex px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-bold items-center gap-1.5">
          <Download className="w-3.5 h-3.5" /> Export Report
        </button>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    Draft: 'bg-blue-50 text-blue-700 border-blue-200',
    Published: 'bg-green-50 text-green-700 border-green-200',
    Archived: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${styles[status] || styles.Draft}`}>{status}</span>;
}

function AssessmentTemplatesSection({
  templates,
  loading,
  onCreate,
  onEdit,
  onDuplicate,
  onArchive,
  onDelete,
  onPublish,
  onUnpublish,
  onPreview,
}) {
  return (
    <section className="bg-white border border-slate-100 rounded-2xl shadow-soft overflow-hidden">
      <div className="p-4 border-b border-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-extrabold text-slate-800 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-green-600" /> Assessment Templates
          </h2>
          <p className="text-xs text-slate-400 font-semibold mt-0.5">Create, manage, and publish questionnaires to the Student App.</p>
        </div>
        <button type="button" onClick={onCreate} className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5">
          <Plus className="w-4 h-4" /> Create Assessment
        </button>
      </div>
      <div className="overflow-x-auto">
        {templates.length === 0 ? (
          <div className="p-10 text-center">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-700">No assessment templates yet.</p>
            <p className="text-xs text-slate-400 mt-1">Create and publish templates so students can answer them in the app.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 p-4">
              {templates.map(template => (
                <div key={`card-${template.id}`} className="border border-slate-100 rounded-2xl p-4 bg-white shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-extrabold text-slate-800 truncate">{template.title}</p>
                      <p className="text-[10px] text-slate-400 font-semibold mt-1">{template.questionCount} questions</p>
                    </div>
                    <StatusBadge status={template.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-3 line-clamp-2">{template.description || 'No description'}</p>
                  <div className="mt-4 flex flex-wrap gap-1">
                    <ActionBtn icon={Eye} title="Preview Assessment" onClick={() => onPreview(template)} />
                    <ActionBtn icon={Edit} title="Edit Assessment" onClick={() => onEdit(template)} />
                    <ActionBtn icon={Copy} title="Duplicate Assessment" onClick={() => onDuplicate(template)} />
                    {template.status === 'Published' ? (
                      <ActionBtn icon={EyeOff} title="Unpublish Assessment" onClick={() => onUnpublish(template)} />
                    ) : template.status !== 'Archived' ? (
                      <ActionBtn icon={UploadCloud} title="Publish Assessment" onClick={() => onPublish(template)} />
                    ) : null}
                    <ActionBtn icon={Trash2} title="Delete Assessment" onClick={() => onDelete(template)} />
                  </div>
                </div>
              ))}
            </div>
            <table className="w-full text-xs min-w-[850px]">
              <thead>
                <tr className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  <th className="text-left px-4 py-3">Title</th>
                  <th className="text-left px-3 py-3">Category</th>
                  <th className="text-left px-3 py-3">Questions</th>
                  <th className="text-left px-3 py-3">Status</th>
                  <th className="text-left px-3 py-3">Target</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {templates.map(template => (
                  <tr key={template.id} className="border-t border-slate-50 hover:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <p className="font-extrabold text-slate-800">{template.title}</p>
                      <p className="text-[10px] text-slate-400 truncate max-w-[280px]">{template.description || 'No description'}</p>
                    </td>
                    <td className="px-3 py-3 text-slate-600 font-semibold">{template.category}</td>
                    <td className="px-3 py-3 text-slate-600 font-bold">{template.questionCount}</td>
                    <td className="px-3 py-3"><StatusBadge status={template.status} /></td>
                    <td className="px-3 py-3 text-slate-600 font-semibold">{template.targetAudience}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1 justify-end">
                        <ActionBtn icon={Eye} title="Preview Assessment" onClick={() => onPreview(template)} />
                        <ActionBtn icon={Edit} title="Edit Assessment" onClick={() => onEdit(template)} />
                        <ActionBtn icon={Copy} title="Duplicate Assessment" onClick={() => onDuplicate(template)} />
                        {template.status === 'Published' ? (
                          <ActionBtn icon={EyeOff} title="Unpublish Assessment" onClick={() => onUnpublish(template)} />
                        ) : template.status !== 'Archived' ? (
                          <ActionBtn icon={UploadCloud} title="Publish Assessment" onClick={() => onPublish(template)} />
                        ) : null}
                        {template.status !== 'Archived' && <ActionBtn icon={Archive} title="Archive Assessment" onClick={() => onArchive(template)} />}
                        <ActionBtn icon={Trash2} title="Delete Assessment" onClick={() => onDelete(template)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
      {loading && <div className="px-4 py-2 text-xs font-semibold text-green-700 bg-green-50">Saving assessment changes...</div>}
    </section>
  );
}

const QUESTION_TYPE_ORDER = ['wellness', 'mood', 'sleep', 'anxiety', 'burnout'];
const QUESTION_GROUP_ACCENTS = {
  wellness: 'text-green-700 bg-green-50 border-green-100',
  mood: 'text-purple-700 bg-purple-50 border-purple-100',
  sleep: 'text-blue-700 bg-blue-50 border-blue-100',
  anxiety: 'text-cyan-700 bg-cyan-50 border-cyan-100',
  burnout: 'text-red-700 bg-red-50 border-red-100',
};

function titleCaseType(type) {
  return String(type || 'assessment')
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

function typeOrder(type) {
  const index = QUESTION_TYPE_ORDER.indexOf(type);
  return index === -1 ? QUESTION_TYPE_ORDER.length : index;
}

function resolveTemplateType(template) {
  const raw = String(template?.assessmentType || template?.type || template?.category || template?.title || template?.id || '').toLowerCase();
  if (raw.includes('wellness')) return 'wellness';
  if (raw.includes('mood')) return 'mood';
  if (raw.includes('sleep')) return 'sleep';
  if (raw.includes('anxiety')) return 'anxiety';
  if (raw.includes('burnout')) return 'burnout';
  return raw || 'wellness';
}

function AssessmentQuestionsSection({ templates, questions, onAdd, onEdit, onDelete, onPublish, onUnpublish, onMove }) {
  const templateByType = new Map((templates || []).map(template => [resolveTemplateType(template), template]));
  const typeKeys = Array.from(new Set([
    ...QUESTION_TYPE_ORDER,
    ...(templates || []).map(resolveTemplateType),
    ...(questions || []).map(q => q.assessmentType).filter(Boolean),
  ])).sort((a, b) => typeOrder(a) - typeOrder(b) || a.localeCompare(b));

  const grouped = typeKeys.map(type => {
    const template = templateByType.get(type);
    return {
      key: type,
      title: template?.title || TYPE_STYLES[type]?.label || `${titleCaseType(type)} Check-in`,
      accent: QUESTION_GROUP_ACCENTS[type] || 'text-slate-700 bg-slate-50 border-slate-100',
      questions: (questions || []).filter(q => q.assessmentType === type).sort((a, b) => a.order - b.order),
    };
  });
  const totalQuestions = grouped.reduce((sum, group) => sum + group.questions.length, 0);

  return (
    <section className="bg-white border border-slate-100 rounded-2xl shadow-soft overflow-hidden">
      <div className="p-4 border-b border-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-extrabold text-slate-800 flex items-center gap-2">
            <ListPlus className="w-5 h-5 text-green-600" /> Assessment Questions
          </h2>
          <p className="text-xs text-slate-400 font-semibold mt-0.5">
            Questions from app check-ins and assessment templates, grouped by assessment type.
          </p>
        </div>
        <button type="button" onClick={() => onAdd('wellness')} className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5">
          <Plus className="w-4 h-4" /> Add Question
        </button>
      </div>

      {totalQuestions === 0 ? (
        <div className="p-10 text-center">
          <ListPlus className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-700">No assessment questions found.</p>
          <p className="text-xs text-slate-400 mt-1">Published app questions will appear here from Firestore.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4 p-4">
          {grouped.map(group => (
            <div key={group.key} className="border border-slate-100 rounded-2xl overflow-hidden">
              <div className={`px-4 py-3 border-b ${group.accent} flex items-center justify-between gap-2`}>
                <div>
                  <h3 className="font-extrabold text-sm">{group.title}</h3>
                  <p className="text-[10px] font-bold opacity-70">{group.questions.length} question{group.questions.length === 1 ? '' : 's'}</p>
                </div>
                <button type="button" onClick={() => onAdd(group.key)} className="px-2.5 py-1.5 bg-white/80 border border-white rounded-lg text-[10px] font-extrabold">
                  Add
                </button>
              </div>
              <div className="p-3 space-y-3 max-h-[520px] overflow-y-auto">
                {group.questions.length === 0 ? (
                  <p className="text-xs text-slate-400 font-semibold text-center py-8">No {group.title.toLowerCase()} questions yet.</p>
                ) : group.questions.map((question, index) => (
                  <QuestionCard
                    key={question.id || `${group.key}-${index}`}
                    question={question}
                    index={index}
                    isFirst={index === 0}
                    isLast={index === group.questions.length - 1}
                    onEdit={() => onEdit(question)}
                    onDelete={() => onDelete(question)}
                    onPublish={() => onPublish(question)}
                    onUnpublish={() => onUnpublish(question)}
                    onMoveUp={() => onMove(question, 'up')}
                    onMoveDown={() => onMove(question, 'down')}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function QuestionCard({
  question,
  index,
  isFirst,
  isLast,
  onEdit,
  onDelete,
  onPublish,
  onUnpublish,
  onMoveUp,
  onMoveDown,
}) {
  const options = Array.isArray(question.options) ? question.options : [];
  const scoreValues = Array.isArray(question.scoreValues) ? question.scoreValues : [];
  const score = scoreValues.length ? scoreValues.join(', ') : (question.score === '' || question.score === null || question.score === undefined ? '-' : question.score);
  const isPublished = question.status === 'Published';
  return (
    <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase">Question {index + 1}</p>
          <p className="text-xs sm:text-sm font-bold text-slate-800 mt-1 leading-snug">{question.text || 'Untitled question'}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-1 shrink-0">
          <ActionBtn icon={ArrowUp} title="Move Question Up" onClick={onMoveUp} disabled={isFirst} />
          <ActionBtn icon={ArrowDown} title="Move Question Down" onClick={onMoveDown} disabled={isLast} />
          <ActionBtn icon={Edit} title="Edit Question" onClick={onEdit} />
          {isPublished ? (
            <ActionBtn icon={EyeOff} title="Unpublish Question" onClick={onUnpublish} />
          ) : (
            <ActionBtn icon={UploadCloud} title="Publish Question" onClick={onPublish} />
          )}
          <ActionBtn icon={Trash2} title="Delete Question" onClick={onDelete} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="px-2 py-0.5 rounded-full bg-white border text-[10px] font-bold text-slate-500">{question.type || 'Single Choice'}</span>
        <StatusBadge status={question.status || 'Published'} />
        <span className="px-2 py-0.5 rounded-full bg-white border text-[10px] font-bold text-slate-500">Scores: {score}</span>
      </div>
      <div className="mt-3">
        <p className="text-[10px] font-extrabold text-slate-400 uppercase mb-1">Choices</p>
        {options.length === 0 ? (
          <p className="text-xs text-slate-500 font-semibold">Free response</p>
        ) : (
          <div className="flex flex-wrap gap-1">
            {options.map((option, i) => (
              <span key={`${option}-${i}`} className="px-2 py-1 rounded-lg bg-white border border-slate-100 text-[10px] font-semibold text-slate-600">
                {String(option)}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ResultCard({ row, onView, onCase, onNotify, onMood }) {
  return (
    <article className="border border-slate-100 rounded-2xl p-4 bg-white shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Avatar src={row.studentPhoto} name={row.studentName} />
          <div className="min-w-0">
            <p className="font-bold text-slate-800 truncate">{row.studentName}</p>
            <p className="text-[10px] text-slate-400 truncate">{row.studentEmail}</p>
            <p className="text-[10px] text-slate-400">{row.studentNumber}</p>
          </div>
        </div>
        <RiskBadge level={row.riskLevel} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <div className="bg-slate-50 rounded-xl p-2">
          <p className="text-[10px] uppercase font-bold text-slate-400">Type</p>
          <TypeBadge type={row.assessmentType} label={row.typeLabel} />
        </div>
        <div className="bg-slate-50 rounded-xl p-2">
          <p className="text-[10px] uppercase font-bold text-slate-400">Score</p>
          <p className="font-extrabold text-slate-800">{row.percentage}%</p>
        </div>
        <div className="bg-slate-50 rounded-xl p-2 col-span-2">
          <p className="text-[10px] uppercase font-bold text-slate-400">Submitted</p>
          <p className="font-semibold text-slate-600">{row.createdAtLabel}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <ActionBtn icon={Eye} title="View Result" onClick={onView} />
        <ActionBtn icon={UserPlus} title="Create Case Profile" onClick={onCase} />
        <ActionBtn icon={Bell} title="Notify Counselor" onClick={onNotify} />
        <ActionBtn icon={Activity} title="View Mood Logs" onClick={onMood} />
      </div>
    </article>
  );
}

function AssessmentBuilderModal({ template, onChange, onClose, onSave, onPreview, saving }) {
  const update = (patch) => onChange({ ...template, ...patch });
  const updateQuestion = (index, patch) => {
    const questions = [...(template.questions || [])];
    questions[index] = { ...questions[index], ...patch };
    if (patch.type) {
      questions[index].options = defaultQuestionOptions(patch.type);
      questions[index].scoreValues = questions[index].options.map((_, i) => i);
    }
    update({ questions });
  };
  const updateRule = (index, patch) => {
    const riskRules = [...(template.riskRules || DEFAULT_RISK_RULES)];
    riskRules[index] = { ...riskRules[index], ...patch };
    update({ riskRules });
  };
  const addQuestion = () => update({
    questions: [...(template.questions || []), {
      text: '',
      questionText: '',
      type: 'Single Choice',
      options: ['Option 1', 'Option 2'],
      scoreValues: [0, 1],
      required: true,
      status: template.status || 'Draft',
      assessmentType: template.assessmentType || (template.category?.toLowerCase?.().includes('mood') ? 'mood' : template.category?.toLowerCase?.().includes('sleep') ? 'sleep' : template.category?.toLowerCase?.().includes('anxiety') ? 'anxiety' : template.title?.toLowerCase?.().includes('burnout') ? 'burnout' : 'wellness'),
    }],
  });
  const removeQuestion = (index) => update({ questions: template.questions.filter((_, i) => i !== index) });

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-5xl rounded-t-3xl sm:rounded-3xl max-h-[94vh] overflow-hidden flex flex-col">
        <div className="p-5 border-b flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-slate-800">Create / Edit Assessment</h3>
            <p className="text-xs text-slate-400 font-semibold">Published templates appear automatically in the Student App.</p>
          </div>
          <button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="space-y-3">
            <Field label="Assessment Title" value={template.title} onChange={v => update({ title: v })} required />
            <Field label="Assessment Description" value={template.description} onChange={v => update({ description: v })} textarea />
            <SelectField label="Assessment Category" value={template.category} options={ASSESSMENT_CATEGORIES} onChange={v => update({ category: v })} />
            <SelectField label="Target Audience" value={template.targetAudience} options={TARGET_AUDIENCES} onChange={v => update({ targetAudience: v })} />
            {template.targetAudience !== 'All Students' && <Field label="Target Value" value={template.targetValue} onChange={v => update({ targetValue: v })} />}
            <SelectField label="Status" value={template.status} options={TEMPLATE_STATUSES} onChange={v => update({ status: v })} />
          </div>
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-800 text-sm">Questions ({template.questions?.length || 0})</h4>
              <button type="button" onClick={addQuestion} className="px-3 py-2 bg-green-600 text-white rounded-xl text-xs font-bold flex items-center gap-1">
                <ListPlus className="w-3.5 h-3.5" /> Add Question
              </button>
            </div>
            {(template.questions || []).map((q, index) => (
              <div key={index} className="border border-slate-100 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-slate-500">Question {index + 1}</p>
                  <button type="button" onClick={() => removeQuestion(index)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                </div>
                <Field label="Question" value={q.questionText || q.text} onChange={v => updateQuestion(index, { text: v, questionText: v })} />
                <SelectField label="Question Type" value={q.type} options={QUESTION_TYPES} onChange={v => updateQuestion(index, { type: v })} />
                <SelectField label="Status" value={q.status || template.status || 'Draft'} options={TEMPLATE_STATUSES} onChange={v => updateQuestion(index, { status: v })} />
                {!['Text Response', 'Paragraph Response'].includes(q.type) && (
                  <>
                    <Field label="Answer Choices (one per line)" value={(q.options || []).join('\n')} onChange={v => updateQuestion(index, { options: v.split('\n').map(x => x.trim()).filter(Boolean) })} textarea />
                    <Field label="Score Values (one per line, same order as choices)" value={(q.scoreValues || []).join('\n')} onChange={v => updateQuestion(index, { scoreValues: v.split('\n').map(x => Number(x.trim())).filter(v => Number.isFinite(v)) })} textarea />
                  </>
                )}
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
                  <input type="checkbox" checked={q.required ?? true} onChange={e => updateQuestion(index, { required: e.target.checked })} />
                  Required question
                </label>
              </div>
            ))}
            <div className="border border-slate-100 rounded-2xl p-3">
              <h4 className="font-bold text-slate-800 text-sm mb-3">Risk Scoring</h4>
              <div className="space-y-2">
                {(template.riskRules || DEFAULT_RISK_RULES).map((rule, index) => (
                  <div key={index} className="grid grid-cols-4 gap-2">
                    <input value={rule.label} onChange={e => updateRule(index, { label: e.target.value })} className="px-3 py-2 bg-slate-50 border rounded-xl text-xs font-semibold" />
                    <input type="number" value={rule.min} onChange={e => updateRule(index, { min: e.target.value })} className="px-3 py-2 bg-slate-50 border rounded-xl text-xs font-semibold" />
                    <input type="number" placeholder="No max" value={rule.max ?? ''} onChange={e => updateRule(index, { max: e.target.value })} className="px-3 py-2 bg-slate-50 border rounded-xl text-xs font-semibold" />
                    <input value={rule.level} onChange={e => updateRule(index, { level: e.target.value })} className="px-3 py-2 bg-slate-50 border rounded-xl text-xs font-semibold" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="p-4 border-t bg-slate-50 flex flex-col sm:flex-row justify-end gap-2">
          <button type="button" onClick={onPreview} className="px-4 py-2 bg-white border text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1"><Eye className="w-3.5 h-3.5" /> Preview</button>
          <button type="button" onClick={() => onSave(template)} disabled={saving} className="px-5 py-2 bg-green-600 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1"><Save className="w-3.5 h-3.5" /> Save Changes</button>
        </div>
      </div>
    </div>
  );
}

function defaultQuestionOptions(type) {
  if (type === 'Rating Scale (1-5)') return ['1', '2', '3', '4', '5'];
  if (type === 'Rating Scale (1-10)') return ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
  if (type === 'Yes / No') return ['Yes', 'No'];
  if (type === 'Emoji Mood Scale') return ['Very Sad', 'Sad', 'Neutral', 'Happy', 'Very Happy'];
  if (type === 'Text Response' || type === 'Paragraph Response') return [];
  return ['Option 1', 'Option 2'];
}

function AssessmentPreviewModal({ template, onClose }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-5 border-b flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-slate-800">{template.title || 'Untitled Assessment'}</h3>
            <p className="text-xs text-slate-400">{template.category}  {template.questions?.length || 0} Questions</p>
          </div>
          <button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="p-5 overflow-y-auto space-y-4">
          <p className="text-sm text-slate-600">{template.description || 'No description provided.'}</p>
          {(template.questions || []).map((q, i) => (
            <div key={i} className="bg-slate-50 rounded-2xl p-4">
              <p className="font-bold text-slate-800 text-sm">{i + 1}. {q.text || 'Untitled question'}</p>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">{q.type}</p>
              <div className="mt-3 space-y-2">
                {['Text Response', 'Paragraph Response'].includes(q.type) ? (
                  <div className="h-16 rounded-xl border bg-white" />
                ) : (q.options || []).map((option, idx) => (
                  <div key={idx} className="px-3 py-2 bg-white border rounded-xl text-xs font-semibold text-slate-600">{option}</div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, textarea, required }) {
  return (
    <label className="block">
      <span className="block text-[10px] font-bold text-slate-400 uppercase mb-1">{label}{required ? ' *' : ''}</span>
      {textarea ? (
        <textarea rows="3" value={value || ''} onChange={e => onChange(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none resize-none" />
      ) : (
        <input value={value || ''} onChange={e => onChange(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none" />
      )}
    </label>
  );
}

function SelectField({ label, value, options, onChange }) {
  return (
    <label className="block">
      <span className="block text-[10px] font-bold text-slate-400 uppercase mb-1">{label}</span>
      <select value={value || options[0]} onChange={e => onChange(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none font-semibold">
        {options.map(option => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}

function ActionBtn({ icon: Icon, title, onClick, disabled }) {
  return (
    <button type="button" title={title} onClick={onClick} disabled={disabled} className="p-1.5 rounded-lg border border-slate-100 text-slate-400 hover:bg-green-50 hover:text-green-600 hover:border-green-200 transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-slate-400 disabled:hover:border-slate-100">
      <Icon className="w-3.5 h-3.5" />
    </button>
  );
}

function Pagination({ startIndex, total, rowsPerPage, currentPage, totalPages, onPageChange, onRowsChange }) {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-t border-slate-50 text-xs">
      <span className="text-slate-500">
        Showing {total === 0 ? 0 : startIndex + 1} to {Math.min(startIndex + rowsPerPage, total)} of {total} results
      </span>
      <div className="flex items-center gap-3">
        <select value={rowsPerPage} onChange={e => onRowsChange(Number(e.target.value))} className="px-2 py-1 border rounded-lg text-xs font-semibold">
          {[6, 8, 10, 20].map(n => <option key={n} value={n}>{n} rows</option>)}
        </select>
        <div className="flex gap-1">
          <button type="button" disabled={currentPage === 1} onClick={() => onPageChange(currentPage - 1)} className="p-1.5 border rounded-lg disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
          <span className="px-2 py-1 font-bold">{currentPage} / {totalPages}</span>
          <button type="button" disabled={currentPage === totalPages} onClick={() => onPageChange(currentPage + 1)} className="p-1.5 border rounded-lg disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>
    </div>
  );
}

function DetailModal({ assessment, onClose, loading, onCaseProfile, onNotify, onNLP, onBookAppointment, onMoodLogs }) {
  const recs = assessment.recommendations || assessment.recommendation || [];
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl border w-full sm:max-w-2xl max-h-[92vh] overflow-hidden flex flex-col">
        <div className="p-5 border-b flex items-center justify-between shrink-0">
          <h3 className="font-bold text-slate-800">Assessment Details</h3>
          <button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 text-sm">
          <div className="flex items-center gap-3">
            <Avatar src={assessment.studentPhoto} name={assessment.studentName} />
            <div>
              <p className="font-bold text-slate-800">{assessment.studentName}</p>
              <p className="text-xs text-slate-500">{assessment.studentEmail}  {assessment.studentNumber}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <TypeBadge type={assessment.assessmentType} label={assessment.typeLabel} />
            <RiskBadge level={assessment.riskLevel} />
            <span className="px-2 py-0.5 bg-slate-100 rounded-full text-xs font-bold text-slate-600">{assessment.createdAtLabel}</span>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-green-50 p-3 rounded-xl"><p className="text-[10px] text-slate-400 uppercase">Score</p><p className="font-bold text-lg text-green-700">{assessment.percentage}%</p></div>
            <div className="bg-slate-50 p-3 rounded-xl"><p className="text-[10px] text-slate-400 uppercase">Points</p><p className="font-bold text-lg">{assessment.totalScore}/{assessment.maxScore}</p></div>
            <div className="bg-slate-50 p-3 rounded-xl"><p className="text-[10px] text-slate-400 uppercase">Risk</p><p className="font-bold text-sm mt-1">{assessment.riskLabel}</p></div>
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase mb-2">Questions & Answers</p>
            <div className="space-y-2">
              {(assessment.answers || []).map((qa, i) => (
                <div key={qa.questionId || i} className="bg-slate-50 p-3 rounded-xl">
                  <p className="text-xs font-semibold text-slate-700 mb-1">{i + 1}. {qa.question}</p>
                  <p className="text-xs text-green-700 font-bold">{qa.answer}</p>
                </div>
              ))}
            </div>
          </div>
          {recs.length > 0 && (
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase mb-2">Recommendations</p>
              <ul className="space-y-1">
                {recs.map((r, i) => (
                  <li key={i} className="text-xs text-slate-600 flex gap-2"><span className="text-green-600"></span>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="p-4 sm:p-5 border-t bg-slate-50/50 grid grid-cols-2 sm:flex sm:flex-wrap gap-2 justify-end shrink-0">
          <button type="button" disabled={loading} onClick={onNLP} className="px-3 py-2 bg-red-50 text-red-700 rounded-xl text-xs font-bold">Create NLP Alert</button>
          <button type="button" disabled={loading} onClick={onNotify} className="px-3 py-2 bg-purple-50 text-purple-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1"><Bell className="w-3.5 h-3.5" /> Notify Counselor</button>
          <button type="button" disabled={loading} onClick={onCaseProfile} className="px-3 py-2 bg-blue-50 text-blue-700 rounded-xl text-xs font-bold">Create Case Profile</button>
          <button type="button" onClick={onMoodLogs} className="px-3 py-2 bg-amber-50 text-amber-700 rounded-xl text-xs font-bold">View Mood Logs</button>
          <button type="button" onClick={onBookAppointment} className="px-3 py-2 bg-green-50 text-green-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1"><Calendar className="w-3.5 h-3.5" /> Book Appointment</button>
          <button type="button" disabled={loading} className="px-3 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1 col-span-2 sm:col-span-1">
            <MessageSquare className="w-3.5 h-3.5" /> Message via Sage
          </button>
        </div>
      </div>
    </div>
  );
}

function MoodLogsModal({ student, logs, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl border w-full max-w-md p-6">
        <div className="flex justify-between mb-4">
          <h3 className="font-bold">Mood Logs  {student.studentName}</h3>
          <button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        {logs.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">No mood logs found for this student.</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {logs.map(log => (
              <div key={log.id} className="bg-slate-50 p-3 rounded-xl text-xs flex justify-between">
                <span className="font-bold text-slate-700">{log.moodType || log.mood || 'Mood'}</span>
                <span className="text-slate-400">{log.moodLabel || log.stressLevel || ''}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ScoreSummaryModal({ summary, assessments, onClose }) {
  const riskCounts = ['Low', 'Mild', 'Moderate', 'High', 'Critical'].map(level => ({
    level,
    count: (assessments || []).filter(a => a.riskLevel === level).length,
  }));
  const typeCounts = [
    { key: 'wellness', label: 'Wellness Check-ins' },
    { key: 'mood', label: 'Mood Check-ins' },
    { key: 'sleep', label: 'Sleep Check-ins' },
  ].map(type => ({
    ...type,
    count: (assessments || []).filter(a => a.assessmentType === type.key).length,
  }));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl border w-full sm:max-w-2xl max-h-[92vh] overflow-hidden flex flex-col">
        <div className="p-5 border-b flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-slate-800">Average Score Summary</h3>
            <p className="text-xs text-slate-400 font-semibold">Realtime score and risk overview from Firestore submissions.</p>
          </div>
          <button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-amber-50 rounded-2xl p-4 border border-amber-100">
              <p className="text-[10px] font-bold text-amber-700 uppercase">Average Score</p>
              <p className="text-3xl font-extrabold text-amber-700 mt-1">{summary?.avgScore?.value || 0}%</p>
              <p className="text-xs font-semibold text-amber-700/70">{summary?.avgScore?.label || 'Low'} risk average</p>
            </div>
            <div className="bg-green-50 rounded-2xl p-4 border border-green-100">
              <p className="text-[10px] font-bold text-green-700 uppercase">Total Results</p>
              <p className="text-3xl font-extrabold text-green-700 mt-1">{fmtNum(assessments?.length || 0)}</p>
              <p className="text-xs font-semibold text-green-700/70">Submitted assessments</p>
            </div>
            <div className="bg-red-50 rounded-2xl p-4 border border-red-100">
              <p className="text-[10px] font-bold text-red-700 uppercase">High/Critical</p>
              <p className="text-3xl font-extrabold text-red-700 mt-1">{fmtNum(summary?.highRisk?.value || 0)}</p>
              <p className="text-xs font-semibold text-red-700/70">Needs review</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-slate-100 rounded-2xl p-4">
              <h4 className="font-extrabold text-slate-800 text-sm mb-3">Risk Level Summary</h4>
              <div className="space-y-2">
                {riskCounts.map(item => (
                  <div key={item.level} className="flex items-center justify-between gap-3 text-xs">
                    <RiskBadge level={item.level} />
                    <span className="font-extrabold text-slate-700">{fmtNum(item.count)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="border border-slate-100 rounded-2xl p-4">
              <h4 className="font-extrabold text-slate-800 text-sm mb-3">Assessment Type Summary</h4>
              <div className="space-y-2">
                {typeCounts.map(item => (
                  <div key={item.key} className="flex items-center justify-between gap-3 text-xs">
                    <TypeBadge type={item.key} label={item.label} />
                    <span className="font-extrabold text-slate-700">{fmtNum(item.count)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="p-4 border-t bg-slate-50 flex justify-end">
          <button type="button" onClick={onClose} className="px-4 py-2 bg-green-600 text-white rounded-xl text-xs font-bold">Close</button>
        </div>
      </div>
    </div>
  );
}
