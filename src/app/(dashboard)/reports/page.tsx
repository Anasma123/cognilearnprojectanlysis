'use client';

import React, { useState, useMemo } from 'react';
import { useApp } from '@/lib/context/AppContext';
import {
  exportStudentsToExcel,
  exportGroupsToExcel,
  exportAttendanceToExcel,
  exportWeeklyReportsToExcel,
  exportTasksToExcel,
  exportAutomatedGroupReportToExcel,
  exportAutomatedStudentReportToExcel
} from '@/lib/utils/exportExcel';
import {
  generateStudentProfilePdf,
  generateGroupSummaryPdf,
  generateAttendancePdf,
  generateFinalProjectReportPdf,
  generateCollegeReportPdf,
  generateFilteredGroupsPdf,
  generateFilteredStudentsPdf,
  generateComprehensiveGroupDossierPdf
} from '@/lib/utils/exportPdf';
import { Group, Student, Project } from '@/lib/types';
import { formatCurrencyIndian, formatDateIndian } from '@/lib/utils/formatters';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/common/StatusBadge';
import { StudentDossierModal } from '@/components/students/StudentDossierModal';
import { ProjectPortfolioModal } from '@/components/projects/ProjectPortfolioModal';
import {
  FileBarChart,
  FileSpreadsheet,
  FileDown,
  Printer,
  Users,
  GraduationCap,
  FolderKanban,
  CalendarDays,
  CalendarCheck2,
  Building2,
  Eye,
  CheckCircle2,
  DollarSign,
  TrendingUp,
  Layers,
  Sparkles,
  Search,
  Filter,
  ArrowUpDown,
  SlidersHorizontal,
  ExternalLink,
  Presentation,
  Check,
  Clock,
  AlertCircle,
  Phone,
  Mail,
  ShieldCheck,
  Award,
  BookOpen,
  UserCheck
} from 'lucide-react';

export default function ReportsPage() {
  const { colleges, courses, students, groups, projects, attendance, weeklyReports, tasks, evaluations, payments, mentors, staffMembers, documents } = useApp();

  // Active Main Tab: defaults to 'groups' so user sees filtered results immediately!
  const [activeTab, setActiveTab] = useState<'groups' | 'students' | 'projects' | 'college' | 'attendance'>('groups');

  // Filter & Search Controls
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCollegeId, setSelectedCollegeId] = useState<string>(() => colleges[0]?.id || 'MES_DEFAULT');
  const [selectedCourseId, setSelectedCourseId] = useState('ALL');
  const [selectedGroupId, setSelectedGroupId] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState<'ALL' | 'PAID' | 'DUE'>('ALL');
  const [sortBy, setSortBy] = useState<'name_asc' | 'name_desc' | 'progress_desc' | 'progress_asc' | 'attendance_desc' | 'code_asc'>('progress_desc');

  // Full College Dossier Modal State
  const [showCollegeModal, setShowCollegeModal] = useState(false);
  const [collegeActiveTab, setCollegeActiveTab] = useState<'overview' | 'groups' | 'students' | 'departments' | 'staff' | 'finance'>('overview');
  const [collegeModalSearch, setCollegeModalSearch] = useState('');
  const [collegeModalDeptFilter, setCollegeModalDeptFilter] = useState('ALL');

  // Comprehensive Group Dossier Modal State
  const [selectedGroupDossier, setSelectedGroupDossier] = useState<Group | null>(null);

  // Comprehensive Student Dossier Modal State
  const [selectedStudentDossier, setSelectedStudentDossier] = useState<Student | null>(null);

  // Comprehensive Project Portfolio Modal State
  const [selectedProjectPortfolio, setSelectedProjectPortfolio] = useState<Project | null>(null);

  const handleDownloadGroupDossier = (grp: Group) => {
    const prj = collegeProjects.find(p => p.group_id === grp.id) || grp.project;
    const grpStudents = students.filter(s => s.group_id === grp.id || (grp.member_ids || []).includes(s.id));
    const grpPayments = payments.filter(p => grpStudents.some(s => s.id === p.student_id));
    const grpAttendance = attendance.filter(a => a.group_id === grp.id || grpStudents.some(s => s.id === a.student_id));
    const grpTasks = tasks.filter(t => t.group_id === grp.id || (prj && t.project_id === prj.id));
    const grpWeekly = weeklyReports.filter(w => w.group_id === grp.id);
    const staffName = grp.coordinator_name || grp.mentor?.full_name || prj?.mentor?.full_name || staffMembers.find(s => s.id === grp.mentor_id || s.id === prj?.mentor_id)?.full_name || 'Staff Coordinator';

    generateComprehensiveGroupDossierPdf({
      group: grp,
      project: prj,
      students: grpStudents,
      payments: grpPayments,
      attendance: grpAttendance,
      tasks: grpTasks,
      weeklyReports: grpWeekly,
      staffInChargeName: staffName
    });
  };

  // Resolved College Object
  const currentCollege = useMemo(() => {
    const found = colleges.find(c => c.id === selectedCollegeId);
    if (found) return found;
    return {
      id: selectedCollegeId || 'MES_DEFAULT',
      name: colleges[0]?.name || 'MES College of Engineering & Technology',
      code: colleges[0]?.code || 'MES-INST',
      created_at: new Date().toISOString()
    };
  }, [colleges, selectedCollegeId]);

  // College-Scoped Entities
  const collegeStudents = useMemo(() => {
    if (!students || !Array.isArray(students)) return [];
    if (colleges.length === 0 || selectedCollegeId === 'MES_DEFAULT') return students;
    const filtered = students.filter(s => s && s.college_id === selectedCollegeId);
    return filtered.length > 0 ? filtered : students;
  }, [students, colleges, selectedCollegeId]);

  const collegeGroups = useMemo(() => {
    if (!groups || !Array.isArray(groups)) return [];
    if (colleges.length === 0 || selectedCollegeId === 'MES_DEFAULT') return groups;
    const filtered = groups.filter(g => g && g.college_id === selectedCollegeId);
    return filtered.length > 0 ? filtered : groups;
  }, [groups, colleges, selectedCollegeId]);

  const collegeProjects = useMemo(() => {
    if (!projects || !Array.isArray(projects)) return [];
    const groupIds = new Set(collegeGroups.map(g => g.id));
    return projects.filter(p => p && groupIds.has(p.group_id));
  }, [projects, collegeGroups]);

  const collegePayments = useMemo(() => {
    if (!payments || !Array.isArray(payments)) return [];
    const studentIds = new Set(collegeStudents.map(s => s.id));
    return payments.filter(p => p && studentIds.has(p.student_id));
  }, [payments, collegeStudents]);

  const collegeAttendance = useMemo(() => {
    if (!attendance || !Array.isArray(attendance)) return [];
    const studentIds = new Set(collegeStudents.map(s => s.id));
    return attendance.filter(a => a && studentIds.has(a.student_id));
  }, [attendance, collegeStudents]);

  const collegeDepartments = useMemo(() => {
    if (!courses || !Array.isArray(courses)) return [];
    if (colleges.length === 0 || selectedCollegeId === 'MES_DEFAULT') return courses;
    const filtered = courses.filter(c => c && c.college_id === selectedCollegeId);
    return filtered.length > 0 ? filtered : courses;
  }, [courses, colleges, selectedCollegeId]);

  // Aggregated Stats for Current College
  const collegeMetrics = useMemo(() => {
    const totalStudents = collegeStudents.length;
    const totalGroups = collegeGroups.length;
    const totalProjects = collegeProjects.length;
    const completedProjects = collegeProjects.filter(p => p.status === 'completed' || p.progress_percentage === 100).length;
    const ongoingProjects = collegeProjects.filter(p => p.status !== 'completed' && p.progress_percentage < 100).length;

    const avgProgress = collegeProjects.length > 0
      ? Math.round(collegeProjects.reduce((acc, p) => acc + (p.progress_percentage || 0), 0) / collegeProjects.length)
      : 0;

    const totalFeeCollected = collegePayments.reduce((acc, p) => acc + ((p && p.paid_amount) || 0), 0);
    const totalFeePending = collegePayments.reduce((acc, p) => acc + ((p && p.balance_amount) || 0), 0);

    const totalAtt = collegeAttendance.length;
    const presentAtt = collegeAttendance.filter(a => a && (a.status === 'present' || a.status === 'late')).length;
    const attendancePercentage = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;

    return {
      totalStudents,
      totalGroups,
      totalProjects,
      completedProjects,
      ongoingProjects,
      avgProgress,
      totalFeeCollected,
      totalFeePending,
      attendancePercentage
    };
  }, [collegeStudents, collegeGroups, collegeProjects, collegePayments, collegeAttendance]);

  // Helper map for student attendance rate
  const studentAttendanceMap = useMemo(() => {
    const map = new Map<string, { total: number; present: number; percentage: number }>();
    attendance.forEach(rec => {
      const cur = map.get(rec.student_id) || { total: 0, present: 0, percentage: 100 };
      cur.total += 1;
      if (rec.status === 'present' || rec.status === 'late') cur.present += 1;
      cur.percentage = Math.round((cur.present / cur.total) * 100);
      map.set(rec.student_id, cur);
    });
    return map;
  }, [attendance]);

  // Students with Low Attendance (< 75%)
  const lowAttendanceStudents = useMemo(() => {
    return collegeStudents.filter(s => {
      const att = studentAttendanceMap.get(s.id);
      return att && att.total > 0 && att.percentage < 75;
    });
  }, [collegeStudents, studentAttendanceMap]);

  // Faculty & Coordinators for Current College
  const collegeStaffList = useMemo(() => {
    const list: {
      staff: any;
      assignedGroups: Group[];
      assignedProjects: Project[];
    }[] = [];

    const staffIdSet = new Set<string>();
    collegeGroups.forEach(g => { if (g.mentor_id) staffIdSet.add(g.mentor_id); });
    collegeProjects.forEach(p => { if (p.mentor_id) staffIdSet.add(p.mentor_id); });

    (staffMembers || []).forEach(sm => {
      const assignedGrp = collegeGroups.filter(g => g.mentor_id === sm.id || g.coordinator_name === sm.full_name);
      const assignedPrj = collegeProjects.filter(p => p.mentor_id === sm.id);
      if (staffIdSet.has(sm.id) || assignedGrp.length > 0 || assignedPrj.length > 0) {
        list.push({ staff: sm, assignedGroups: assignedGrp, assignedProjects: assignedPrj });
      }
    });

    // Also include mentors directly assigned on groups
    collegeGroups.forEach(g => {
      if (g.mentor && !list.some(item => item.staff.id === g.mentor?.id || item.staff.full_name === g.mentor?.full_name)) {
        list.push({
          staff: {
            id: g.mentor.id,
            full_name: g.mentor.full_name,
            email: g.mentor.email,
            phone: g.mentor.phone,
            role: 'staff',
            designation: 'Project Mentor',
            is_active: true
          },
          assignedGroups: [g],
          assignedProjects: collegeProjects.filter(p => p.group_id === g.id)
        });
      }
    });

    return list;
  }, [collegeGroups, collegeProjects, staffMembers]);

  // Comprehensive Financials for College
  const collegeFinancials = useMemo(() => {
    const assessed = collegePayments.reduce((acc, p) => acc + ((p && p.total_fee) || 0), 0) || (collegeStudents.length * 5000);
    const collected = collegePayments.reduce((acc, p) => acc + ((p && p.paid_amount) || 0), 0);
    const pending = Math.max(0, assessed - collected);
    const fullyPaidCount = collegePayments.filter(p => p && (p.status === 'paid' || p.balance_amount === 0)).length;
    const pendingStudents = collegeStudents.filter(s => {
      const pay = collegePayments.find(p => p.student_id === s.id);
      if (!pay) return (s.paid_amount || 0) < (s.total_fee || 5000);
      return pay.status !== 'paid' && (pay.balance_amount || 0) > 0;
    });
    const rate = assessed > 0 ? Math.round((collected / assessed) * 100) : 0;
    return {
      assessed,
      collected,
      pending,
      fullyPaidCount,
      pendingCount: pendingStudents.length,
      pendingStudents,
      rate
    };
  }, [collegePayments, collegeStudents]);

  // Filtered & Sorted Groups
  const filteredGroups = useMemo(() => {
    let list = collegeGroups.filter(g => {
      if (selectedCourseId !== 'ALL' && g.course_id !== selectedCourseId) return false;
      if (selectedStatus !== 'ALL' && g.status !== selectedStatus) return false;

      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const prj = collegeProjects.find(p => p.group_id === g.id);
        const nameMatch = g.name.toLowerCase().includes(query);
        const codeMatch = g.group_code.toLowerCase().includes(query);
        const projectMatch = (prj?.title || g.project_title || '').toLowerCase().includes(query);
        const mentorMatch = (g.mentor?.full_name || '').toLowerCase().includes(query);
        return nameMatch || codeMatch || projectMatch || mentorMatch;
      }
      return true;
    });

    list.sort((a, b) => {
      const prjA = collegeProjects.find(p => p.group_id === a.id);
      const prjB = collegeProjects.find(p => p.group_id === b.id);
      const progA = prjA?.progress_percentage ?? 0;
      const progB = prjB?.progress_percentage ?? 0;

      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'name_desc') return b.name.localeCompare(a.name);
      if (sortBy === 'code_asc') return a.group_code.localeCompare(b.group_code);
      if (sortBy === 'progress_desc') return progB - progA;
      if (sortBy === 'progress_asc') return progA - progB;
      return 0;
    });

    return list;
  }, [collegeGroups, collegeProjects, selectedCourseId, selectedStatus, searchTerm, sortBy]);

  // Filtered & Sorted Students
  const filteredStudents = useMemo(() => {
    let list = collegeStudents.filter(s => {
      if (selectedGroupId !== 'ALL' && s.group_id !== selectedGroupId) return false;
      if (selectedCourseId !== 'ALL' && s.course_id !== selectedCourseId) return false;
      if (selectedStatus !== 'ALL' && s.status !== selectedStatus) return false;

      const pay = collegePayments.find(p => p.student_id === s.id);
      if (selectedPaymentStatus === 'PAID') {
        if (pay && pay.balance_amount > 0) return false;
      } else if (selectedPaymentStatus === 'DUE') {
        if (!pay || pay.balance_amount <= 0) return false;
      }

      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const grp = collegeGroups.find(g => g.id === s.group_id);
        const nameMatch = s.full_name.toLowerCase().includes(query);
        const regMatch = s.student_reg_no.toLowerCase().includes(query);
        const emailMatch = (s.email || '').toLowerCase().includes(query);
        const groupMatch = (grp?.name || grp?.group_code || '').toLowerCase().includes(query);
        return nameMatch || regMatch || emailMatch || groupMatch;
      }
      return true;
    });

    list.sort((a, b) => {
      const attA = studentAttendanceMap.get(a.id)?.percentage ?? 100;
      const attB = studentAttendanceMap.get(b.id)?.percentage ?? 100;

      if (sortBy === 'name_asc') return a.full_name.localeCompare(b.full_name);
      if (sortBy === 'name_desc') return b.full_name.localeCompare(a.full_name);
      if (sortBy === 'code_asc') return a.student_reg_no.localeCompare(b.student_reg_no);
      if (sortBy === 'attendance_desc') return attB - attA;
      return 0;
    });

    return list;
  }, [collegeStudents, collegeGroups, collegePayments, studentAttendanceMap, selectedGroupId, selectedCourseId, selectedStatus, selectedPaymentStatus, searchTerm, sortBy]);

  // Filtered & Sorted Projects
  const filteredProjects = useMemo(() => {
    let list = collegeProjects.filter(p => {
      const grp = collegeGroups.find(g => g.id === p.group_id);
      if (selectedGroupId !== 'ALL' && p.group_id !== selectedGroupId) return false;
      if (selectedStatus !== 'ALL' && p.status !== selectedStatus) return false;

      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const titleMatch = p.title.toLowerCase().includes(query);
        const codeMatch = p.project_code.toLowerCase().includes(query);
        const groupMatch = (grp?.name || grp?.group_code || '').toLowerCase().includes(query);
        const techMatch = (p.technologies || []).some(t => t.toLowerCase().includes(query));
        return titleMatch || codeMatch || groupMatch || techMatch;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'name_asc') return a.title.localeCompare(b.title);
      if (sortBy === 'name_desc') return b.title.localeCompare(a.title);
      if (sortBy === 'code_asc') return a.project_code.localeCompare(b.project_code);
      if (sortBy === 'progress_desc') return (b.progress_percentage || 0) - (a.progress_percentage || 0);
      if (sortBy === 'progress_asc') return (a.progress_percentage || 0) - (b.progress_percentage || 0);
      return 0;
    });

    return list;
  }, [collegeProjects, collegeGroups, selectedGroupId, selectedStatus, searchTerm, sortBy]);

  // Download College Official PDF
  const handleDownloadCollegePdf = () => {
    generateCollegeReportPdf({
      college: currentCollege,
      departments: collegeDepartments,
      students: collegeStudents,
      groups: collegeGroups,
      projects: collegeProjects,
      payments: collegePayments,
      attendance: collegeAttendance,
      staffMembers: staffMembers,
      tasks: tasks
    });
  };

  // Download Exact Filtered Results as PDF
  const handleDownloadFilteredPdf = () => {
    const filterContext = searchTerm ? `Query: "${searchTerm}"` : `Cohort Filter: ${currentCollege.name}`;
    if (activeTab === 'students') {
      generateFilteredStudentsPdf(filteredStudents, collegePayments, studentAttendanceMap, `Student Academic & Fee Ledger (${filterContext})`);
    } else if (activeTab === 'projects') {
      generateFilteredGroupsPdf(filteredGroups, filteredProjects, `Academic Projects & Dissertation Portfolio (${filterContext})`);
    } else if (activeTab === 'attendance') {
      generateAttendancePdf(collegeAttendance, currentCollege.name, 'Filtered Lab Attendance Sessions');
    } else {
      generateFilteredGroupsPdf(filteredGroups, collegeProjects, `Cohort Groups Directory (${filterContext})`);
    }
  };

  // Export Active Tab to Excel
  const handleExportActiveTabExcel = () => {
    if (activeTab === 'groups' || activeTab === 'college') {
      exportGroupsToExcel(filteredGroups, `${currentCollege.code || 'MES'}_Filtered_Groups.xlsx`);
    } else if (activeTab === 'students') {
      exportStudentsToExcel(filteredStudents, `${currentCollege.code || 'MES'}_Filtered_Students.xlsx`);
    } else if (activeTab === 'attendance') {
      exportAttendanceToExcel(collegeAttendance, `${currentCollege.code || 'MES'}_Filtered_Attendance.xlsx`);
    } else if (activeTab === 'projects') {
      exportTasksToExcel(tasks, `${currentCollege.code || 'MES'}_Filtered_Projects_Tasks.xlsx`);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
              Institutional Documentation & Audit Engine
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Academic Reports & PDF Generator
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Download institutional dossiers, group-wise cohort reports, single student profiles, and filtered PDF/Excel sheets.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleDownloadCollegePdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            Download College PDF
          </button>
          <button
            onClick={handleExportActiveTabExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Tab to Excel
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>

      {/* Featured Institutional Banner with Live KPIs */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 text-white shadow-md border border-slate-700/50 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-blue-600/20 border border-blue-400/30 flex items-center justify-center text-blue-400 shadow-inner">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30">
                    Active Institution
                  </span>
                  <span className="text-xs font-mono text-slate-400">
                    Code: {currentCollege.code || 'N/A'}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-white mt-1">
                  {currentCollege.name}
                </h2>
              </div>
            </div>

            {/* Select College Dropdown */}
            <div className="flex items-center gap-2.5">
              <label className="text-xs text-slate-300 font-medium shrink-0">Switch Institution:</label>
              <select
                value={selectedCollegeId}
                onChange={(e) => setSelectedCollegeId(e.target.value)}
                className="bg-slate-800 border border-slate-600 text-white rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {colleges.length > 0 ? (
                  colleges.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name} ({col.code || 'INST'})
                    </option>
                  ))
                ) : (
                  <option value="MES_DEFAULT">MES College of Engineering & Technology</option>
                )}
              </select>
            </div>
          </div>

          {/* KPI Cards Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
            <div className="bg-white/5 border border-white/10 rounded-xl p-3 backdrop-blur-xs">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Total Students</span>
              <p className="text-lg font-black text-white mt-0.5">{collegeMetrics.totalStudents}</p>
              <span className="text-[10px] text-slate-400">Enrolled Roster</span>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-xl p-3 backdrop-blur-xs">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Project Groups</span>
              <p className="text-lg font-black text-white mt-0.5">{collegeMetrics.totalGroups}</p>
              <span className="text-[10px] text-slate-400">Active Cohorts</span>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-xl p-3 backdrop-blur-xs">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Project Velocity</span>
              <p className="text-lg font-black text-blue-400 mt-0.5">{collegeMetrics.avgProgress}%</p>
              <span className="text-[10px] text-slate-400">{collegeMetrics.completedProjects} Completed</span>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-xl p-3 backdrop-blur-xs">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Lab Attendance</span>
              <p className="text-lg font-black text-white mt-0.5">{collegeMetrics.attendancePercentage}%</p>
              <span className="text-[10px] text-slate-400">Compliance Rate</span>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-xl p-3 backdrop-blur-xs">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Fee Collected</span>
              <p className="text-lg font-black text-emerald-400 mt-0.5">{formatCurrencyIndian(collegeMetrics.totalFeeCollected)}</p>
              <span className="text-[10px] text-slate-400">Realized Collections</span>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-xl p-3 backdrop-blur-xs">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Fee Outstanding</span>
              <p className="text-lg font-black text-rose-300 mt-0.5">{formatCurrencyIndian(collegeMetrics.totalFeePending)}</p>
              <span className="text-[10px] text-rose-300/80">Pending Recovery</span>
            </div>
          </div>

          {/* Action Row */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-700/60">
            <p className="text-xs text-slate-400">
              Official university-compliant reporting documents with institution seals and mentor sign-offs.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCollegeModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold border border-white/20 transition-all cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                View Full Dossier
              </button>
              <button
                type="button"
                onClick={handleDownloadCollegePdf}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold shadow-md transition-all cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                Download Master PDF
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Advanced Filter, Search, and Sort Control Toolbar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Real-Time Instant Search Bar */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Instant search by name, student reg no, group name, project title, or tech stack..."
              className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          {/* Quick Clear Filter if active */}
          {(searchTerm || selectedCourseId !== 'ALL' || selectedGroupId !== 'ALL' || selectedStatus !== 'ALL' || selectedPaymentStatus !== 'ALL') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedCourseId('ALL');
                setSelectedGroupId('ALL');
                setSelectedStatus('ALL');
                setSelectedPaymentStatus('ALL');
              }}
              className="text-xs text-blue-600 hover:text-blue-800 font-semibold px-2 py-1 self-end lg:self-center cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>

        {/* Multi-Filters Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5 pt-1">
          {/* Department / Course Filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Course / Dept</label>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none"
            >
              <option value="ALL">All Departments</option>
              {collegeDepartments.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          {/* Cohort Group Filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Cohort Group</label>
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none"
            >
              <option value="ALL">All Groups</option>
              {collegeGroups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </div>

          {/* Lifecycle Status Filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Status</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="completed">Completed (100%)</option>
              <option value="testing">Testing Phase</option>
              <option value="development">Development Phase</option>
              <option value="design">Design Phase</option>
              <option value="planning">Planning Phase</option>
              <option value="active">Active</option>
            </select>
          </div>

          {/* Fee Payment Status Filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Fee Payment</label>
            <select
              value={selectedPaymentStatus}
              onChange={(e) => setSelectedPaymentStatus(e.target.value as any)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none"
            >
              <option value="ALL">All Payment States</option>
              <option value="PAID">Fully Paid</option>
              <option value="DUE">Outstanding Balance</option>
            </select>
          </div>

          {/* Sort By Dropdown */}
          <div className="col-span-2 sm:col-span-4 lg:col-span-1">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
              <ArrowUpDown className="w-3 h-3 text-slate-400" />
              Sort By
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none"
            >
              <option value="progress_desc">Progress (High → Low)</option>
              <option value="progress_asc">Progress (Low → High)</option>
              <option value="name_asc">Name (A → Z)</option>
              <option value="name_desc">Name (Z → A)</option>
              <option value="code_asc">Code / Reg No</option>
              <option value="attendance_desc">Attendance % (High → Low)</option>
            </select>
          </div>
        </div>

        {/* Filtered Search Results Action Banner (Direct Download of Filtered Results) */}
        <div className="bg-gradient-to-r from-blue-50/90 via-indigo-50/80 to-purple-50/90 p-4 rounded-xl border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-bold text-[10px] uppercase tracking-wider">
                Filtered Active Results
              </span>
              <span className="text-xs font-bold text-slate-900">
                {filteredGroups.length} Cohort Groups &middot; {filteredStudents.length} Students Matching Criteria
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Click below to download an official PDF or Excel dossier matching your exact filter and sort choices.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleDownloadFilteredPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm transition-colors cursor-pointer"
              title="Download Filtered Results as PDF"
            >
              <FileDown className="w-4 h-4" />
              Download Filtered PDF
            </button>

            <button
              onClick={handleExportActiveTabExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm transition-colors cursor-pointer"
              title="Download Filtered Results as Excel"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Download Filtered Excel
            </button>
          </div>
        </div>
      </div>

      {/* Segmented Interactive Report Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('groups')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'groups'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          Cohort Groups Report ({filteredGroups.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('students')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'students'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          Single Student Ledger ({filteredStudents.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('projects')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'projects'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FolderKanban className="w-4 h-4" />
          Project Portfolios ({filteredProjects.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('college')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'college'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Institutional Dossier Cards
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('attendance')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'attendance'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          Lab Attendance Sheets ({collegeAttendance.length})
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: COHORT GROUPS REPORT (Group-Wise Live View & One-Click PDF)        */}
      {/* ========================================================================= */}
      {activeTab === 'groups' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Cohort Project Groups Registry</h3>
              <p className="text-xs text-slate-500">
                Filtered: {filteredGroups.length} of {collegeGroups.length} groups. Download group-wise summaries or batch Excel.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadFilteredPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Filtered Groups PDF
              </button>
              <button
                onClick={() => exportGroupsToExcel(filteredGroups, `${currentCollege.code || 'MES'}_Groups_Filtered.xlsx`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Groups XLSX
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                  <th className="py-3 px-4">Group Name</th>
                  <th className="py-3 px-4">Project Title</th>
                  <th className="py-3 px-4">Leader / Mentor</th>
                  <th className="py-3 px-4">Phases Verified</th>
                  <th className="py-3 px-4">Velocity</th>
                  <th className="py-3 px-4 text-right">Group PDF Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredGroups.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      No cohort groups match your active filters.
                    </td>
                  </tr>
                ) : (
                  filteredGroups.map((g) => {
                    const prj = collegeProjects.find(p => p.group_id === g.id) || g.project;
                    const progress = prj?.progress_percentage ?? 0;
                    const phases = prj?.lifecycle_phases;

                    return (
                      <tr key={g.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{g.name}</div>
                          <div className="text-[10px] text-slate-400">{g.members?.length || 0} Members</div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 max-w-[220px]">
                          <div className="font-semibold truncate">{prj?.title || g.project_title || 'N/A'}</div>
                          <div className="text-[10px] text-slate-400 truncate">{prj?.category || 'Full-Stack Software System'}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800">{g.leader?.full_name || 'Leader Assigned'}</div>
                          <div className="text-[10px] text-blue-600 font-medium">Mentor: {g.mentor?.full_name || 'Assigned Mentor'}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1 flex-wrap text-[10px]">
                            <span className={`px-1.5 py-0.5 rounded font-semibold ${phases?.planning ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'}`}>
                              Plan {phases?.planning ? '✓' : ''}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded font-semibold ${phases?.design ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-400'}`}>
                              Design {phases?.design ? '✓' : ''}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded font-semibold ${phases?.development ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-400'}`}>
                              Dev {phases?.development ? '✓' : ''}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded font-semibold ${phases?.testing ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-400'}`}>
                              Test {phases?.testing ? '✓' : ''}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-slate-800">{progress}%</span>
                            <div className="w-16 bg-slate-200 h-2 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${progress === 100 ? 'bg-emerald-500' : 'bg-blue-600'}`}
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedGroupDossier(g)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                              title="View Full Cohort Dossier on Screen"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-600" />
                              View Details
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadGroupDossier(g)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                              title="Download Single Complete PDF with Fees, Attendance & Details"
                            >
                              <FileDown className="w-3.5 h-3.5 text-blue-600" />
                              Download PDF
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: SINGLE STUDENT ACADEMIC & FEE LEDGER                               */}
      {/* ========================================================================= */}
      {activeTab === 'students' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Student Academic Standing & Fee Dossier</h3>
              <p className="text-xs text-slate-500">
                Filtered: {filteredStudents.length} of {collegeStudents.length} enrolled students. Download single student profiles or batch Excel.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadFilteredPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Filtered Students PDF
              </button>
              <button
                onClick={() => exportStudentsToExcel(filteredStudents, `${currentCollege.code || 'MES'}_Students_Filtered.xlsx`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Students XLSX
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                  <th className="py-3 px-4">Reg No</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Course / Dept</th>
                  <th className="py-3 px-4">Cohort Group</th>
                  <th className="py-3 px-4">Attendance Rate</th>
                  <th className="py-3 px-4">Fee Clearance</th>
                  <th className="py-3 px-4 text-right">Student PDF Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No student records match your active search and filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((s) => {
                    const pay = collegePayments.find(p => p.student_id === s.id);
                    const grp = collegeGroups.find(g => g.id === s.group_id);
                    const att = studentAttendanceMap.get(s.id) || { total: 0, present: 0, percentage: 100 };

                    return (
                      <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-slate-800">
                          {s.student_reg_no}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{s.full_name}</div>
                          <div className="text-[10px] text-slate-400">{s.email || '-'}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-medium">
                          {s.course?.name || s.department || 'Degree Program'}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-blue-700">{grp?.name || 'Unassigned'}</span>
                          <span className="block text-[10px] text-slate-500">{s.assigned_role}</span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className={`font-bold ${att.percentage >= 85 ? 'text-emerald-700' : 'text-amber-700'}`}>
                              {att.percentage}%
                            </span>
                            <span className="text-[10px] text-slate-400">({att.present}/{att.total || 0} classes)</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {pay?.status === 'paid' || (pay && pay.balance_amount <= 0) ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px] border border-emerald-200">
                              <Check className="w-3 h-3" /> Paid Full
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold text-[10px] border border-rose-200">
                              Due: {formatCurrencyIndian(pay?.balance_amount ?? 5000)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedStudentDossier(s)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                              title="View Student Academic & Financial Dossier"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const prj = collegeProjects.find(p => p.group_id === grp?.id) || projects.find(p => p.group_id === grp?.id);
                                const stAttendance = collegeAttendance.filter(a => a.student_id === s.id);
                                const stTasks = tasks.filter(t => t.assigned_student_id === s.id || (grp && t.group_id === grp.id));
                                const staffName = grp?.coordinator_name || grp?.mentor?.full_name || prj?.mentor?.full_name || staffMembers.find(st => st.id === grp?.mentor_id || st.id === prj?.mentor_id)?.full_name || 'Staff Coordinator';
                                generateStudentProfilePdf(s, {
                                  group: grp,
                                  project: prj,
                                  payment: pay,
                                  attendanceRecords: stAttendance,
                                  tasks: stTasks,
                                  staffInChargeName: staffName
                                });
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                              title="Download Official Student Profile PDF"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              Single PDF
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: PROJECT PORTFOLIOS & MILESTONES                                    */}
      {/* ========================================================================= */}
      {activeTab === 'projects' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Project Architectures & Dissertation Portfolios</h3>
              <p className="text-xs text-slate-500">Showing {filteredProjects.length} of {collegeProjects.length} registered projects.</p>
            </div>
            <button
              onClick={() => exportTasksToExcel(tasks, `${currentCollege.code || 'MES'}_Projects_Tasks.xlsx`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export Tasks XLSX
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                  <th className="py-3 px-4">Project Title</th>
                  <th className="py-3 px-4">Category & Stack</th>
                  <th className="py-3 px-4">Lifecycle Phases</th>
                  <th className="py-3 px-4">Presentations</th>
                  <th className="py-3 px-4">Velocity</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProjects.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      No project portfolios match your search criteria.
                    </td>
                  </tr>
                ) : (
                  filteredProjects.map((p) => {
                    const grp = collegeGroups.find(g => g.id === p.group_id);
                    const evalRecord = evaluations.find(e => e.project_id === p.id);
                    const phases = p.lifecycle_phases;
                    const presCount = p.presentations?.length || 0;

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 max-w-[220px]">
                          <div className="font-bold text-slate-900 truncate">{p.title}</div>
                          <div className="text-[10px] text-slate-400">Cohort: {grp?.name || 'Group'}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-800 font-semibold">{p.category}</div>
                          <div className="flex items-center gap-1 flex-wrap mt-0.5">
                            {(p.technologies || []).slice(0, 3).map((t, idx) => (
                              <span key={idx} className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 text-[10px]">
                                {t}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1 flex-wrap text-[10px]">
                            <span className={`px-1.5 py-0.5 rounded font-semibold ${phases?.planning ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'}`}>
                              Plan {phases?.planning ? '✓' : ''}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded font-semibold ${phases?.design ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-400'}`}>
                              Design {phases?.design ? '✓' : ''}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded font-semibold ${phases?.development ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-400'}`}>
                              Dev {phases?.development ? '✓' : ''}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded font-semibold ${phases?.testing ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-400'}`}>
                              Test {phases?.testing ? '✓' : ''}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            <Presentation className="w-3 h-3" />
                            {presCount} {presCount === 1 ? 'Round' : 'Rounds'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-slate-800">{p.progress_percentage}%</span>
                            <div className="w-16 bg-slate-200 h-2 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${p.progress_percentage === 100 ? 'bg-emerald-500' : 'bg-blue-600'}`}
                                style={{ width: `${p.progress_percentage}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedProjectPortfolio(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                              title="View Project Architecture & Dissertation Portfolio"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const prjStudents = students.filter(st => st.group_id === grp?.id || (grp?.member_ids || []).includes(st.id));
                                const prjTasks = tasks.filter(t => t.project_id === p.id || (grp && t.group_id === grp.id));
                                const prjDocs = documents.filter(d => d.project_id === p.id || (grp && d.group_id === grp.id));
                                const staffName = grp?.coordinator_name || grp?.mentor?.full_name || p.mentor?.full_name || staffMembers.find(st => st.id === grp?.mentor_id || st.id === p.mentor_id)?.full_name || 'Staff Coordinator';
                                generateFinalProjectReportPdf(p, grp, evalRecord, {
                                  students: prjStudents,
                                  tasks: prjTasks,
                                  documents: prjDocs,
                                  staffInChargeName: staffName
                                });
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                              title="Download Final Project Dissertation PDF"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              Project PDF
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: INSTITUTIONAL DOSSIER CARDS                                        */}
      {/* ========================================================================= */}
      {activeTab === 'college' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Quick Export Card 1: College Master */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                    Institutional
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">Institutional Master Dossier</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Full institutional report including affiliated departments, cohort groups, students roster, fee collections, and project milestones.
                </p>
              </div>
              <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCollegeModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  View
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCollegePdf}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  Generate PDF
                </button>
                <button
                  type="button"
                  onClick={() => exportStudentsToExcel(collegeStudents)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Excel
                </button>
              </div>
            </div>

            {/* Quick Export Card 2: Student Roster */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                    Student Ledger
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">Complete Student Directory</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Enrolled student roster, university registration numbers, contact directory, and assigned group roles.
                </p>
              </div>
              <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadFilteredPdf}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  Generate PDF
                </button>
                <button
                  type="button"
                  onClick={() => exportStudentsToExcel(filteredStudents)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Excel
                </button>
              </div>
            </div>

            {/* Quick Export Card 3: Groups Dossier */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600">
                    <Users className="w-5 h-5" />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                    Cohorts
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">Project Groups Dossier</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Cohort breakdown, appointed team leaders, assigned mentors, topics, and projected timelines.
                </p>
              </div>
              <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadFilteredPdf}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  Generate PDF
                </button>
                <button
                  type="button"
                  onClick={() => exportGroupsToExcel(filteredGroups)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Excel
                </button>
              </div>
            </div>
          </div>

          {/* Department Breakdown Section */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Academic Departments & Courses</h3>
                <p className="text-xs text-slate-500">Distribution of enrolled students and active cohort groups across degree programs.</p>
              </div>
              <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
                {collegeDepartments.length} Departments
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {collegeDepartments.map((dept) => {
                const deptStudents = collegeStudents.filter(s => s.course_id === dept.id || s.department === dept.name);
                const deptGroups = collegeGroups.filter(g => g.course_id === dept.id);

                return (
                  <div key={dept.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-900">{dept.name}</h4>
                      <span className="text-[10px] font-mono bg-white px-2 py-0.5 rounded border border-slate-200 font-bold text-slate-600">
                        {dept.code || 'DEPT'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                      <span>{deptStudents.length} Students</span>
                      <span>{deptGroups.length} Project Groups</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: LAB ATTENDANCE AUDIT                                               */}
      {/* ========================================================================= */}
      {activeTab === 'attendance' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Lab Attendance & Punctuality Audit Sheet</h3>
              <p className="text-xs text-slate-500">Official log of lab sessions, presence stamps, and leave records.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => generateAttendancePdf(collegeAttendance, currentCollege.name, 'All Recorded Sessions')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Attendance PDF
              </button>
              <button
                onClick={() => exportAttendanceToExcel(collegeAttendance, `${currentCollege.code || 'MES'}_Attendance_Ledger.xlsx`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Excel
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Reg No</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Cohort Group</th>
                  <th className="py-3 px-4">Session</th>
                  <th className="py-3 px-4">Attendance Status</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {collegeAttendance.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No attendance records found for this institution.
                    </td>
                  </tr>
                ) : (
                  collegeAttendance.slice(0, 50).map((a) => {
                    const stu = collegeStudents.find(s => s.id === a.student_id);
                    const grp = collegeGroups.find(g => g.id === a.group_id || g.id === stu?.group_id);

                    return (
                      <tr key={a.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-medium text-slate-700">
                          {formatDateIndian(a.date)}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-800">
                          {stu?.student_reg_no || '-'}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {stu?.full_name || 'Student'}
                        </td>
                        <td className="py-3 px-4 font-bold text-blue-700">
                          {grp?.name || '-'}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {a.session_type === 'daily' ? 'Daily Lab' : 'Project Review'}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="py-3 px-4 text-slate-500 max-w-[200px] truncate">
                          {a.remarks || '-'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full On-Screen College Dossier Modal */}
      {showCollegeModal && (
        <Modal
          isOpen={true}
          onClose={() => setShowCollegeModal(false)}
          title={`Institutional Master Dossier: ${currentCollege.name}`}
          subtitle={`College Code: ${currentCollege.code || 'MES-INST'} | Official Comprehensive Academic, Attendance & Financial Audit`}
          maxWidth="6xl"
        >
          <div className="space-y-5">
            {/* Executive College Hero Banner */}
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-5 rounded-2xl text-white shadow-md border border-slate-700/60">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="p-2 rounded-xl bg-blue-500/20 text-blue-300 border border-blue-400/30">
                    <Building2 className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-black tracking-tight text-white">{currentCollege.name}</h3>
                    <p className="text-xs text-slate-300">
                      Institutional Code: <span className="font-mono font-bold text-blue-300">{currentCollege.code || 'MES-INST'}</span> &middot; Academic Year: 2024–2025
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <GraduationCap className="w-3.5 h-3.5 text-blue-400" />
                    <strong className="text-white">{collegeMetrics.totalStudents}</strong> Enrolled Students
                  </span>
                  <span>&bull;</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-indigo-400" />
                    <strong className="text-white">{collegeMetrics.totalGroups}</strong> Project Groups
                  </span>
                  <span>&bull;</span>
                  <span className="inline-flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                    <strong className="text-white">{collegeMetrics.avgProgress}%</strong> Mean Velocity
                  </span>
                  <span>&bull;</span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-400" />
                    <strong className="text-white">{collegeMetrics.attendancePercentage}%</strong> Lab Attendance
                  </span>
                </div>
              </div>

              {/* Action Buttons inside Modal */}
              <div className="flex flex-wrap items-center gap-2 self-stretch lg:self-center">
                <button
                  type="button"
                  onClick={handleDownloadCollegePdf}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  Download Master PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-xl border border-white/20 transition-all cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print Dossier
                </button>
                <button
                  type="button"
                  onClick={() => exportStudentsToExcel(collegeStudents, `${currentCollege.code || 'MES'}_Full_Student_Roster.xlsx`)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600/90 hover:bg-emerald-600 text-white text-xs font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Export Excel
                </button>
              </div>
            </div>

            {/* Quick KPI Stat Chips */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Students</span>
                <p className="text-base font-black text-slate-900 mt-0.5">{collegeMetrics.totalStudents}</p>
                <span className="text-[10px] text-slate-500">Active Enrollment</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Cohort Groups</span>
                <p className="text-base font-black text-indigo-700 mt-0.5">{collegeMetrics.totalGroups}</p>
                <span className="text-[10px] text-indigo-600">{collegeMetrics.completedProjects} Completed</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Mean Velocity</span>
                <p className="text-base font-black text-amber-600 mt-0.5">{collegeMetrics.avgProgress}%</p>
                <span className="text-[10px] text-slate-500">Across All Projects</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Lab Attendance</span>
                <p className="text-base font-black text-emerald-700 mt-0.5">{collegeMetrics.attendancePercentage}%</p>
                <span className={`text-[10px] font-bold ${lowAttendanceStudents.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {lowAttendanceStudents.length > 0 ? `${lowAttendanceStudents.length} Flagged <75%` : '100% Compliant'}
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Fee Commitment</span>
                <p className="text-base font-black text-slate-900 mt-0.5">{formatCurrencyIndian(collegeFinancials.assessed)}</p>
                <span className="text-[10px] text-slate-500">{collegeFinancials.fullyPaidCount} Paid In Full</span>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Outstanding Due</span>
                <p className="text-base font-black text-rose-600 mt-0.5">{formatCurrencyIndian(collegeFinancials.pending)}</p>
                <span className="text-[10px] text-slate-500">{collegeFinancials.rate}% Realization</span>
              </div>
            </div>

            {/* Modal Navigation Tabs */}
            <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2 overflow-x-auto scrollbar-none">
              <button
                type="button"
                onClick={() => setCollegeActiveTab('overview')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  collegeActiveTab === 'overview'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <FileBarChart className="w-3.5 h-3.5" />
                Executive Overview
              </button>

              <button
                type="button"
                onClick={() => setCollegeActiveTab('groups')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  collegeActiveTab === 'groups'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Project Groups ({collegeGroups.length})
              </button>

              <button
                type="button"
                onClick={() => setCollegeActiveTab('students')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  collegeActiveTab === 'students'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Students & Attendance ({collegeStudents.length})
              </button>

              <button
                type="button"
                onClick={() => setCollegeActiveTab('departments')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  collegeActiveTab === 'departments'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                Departments ({collegeDepartments.length})
              </button>

              <button
                type="button"
                onClick={() => setCollegeActiveTab('staff')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  collegeActiveTab === 'staff'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Faculty Supervisors ({collegeStaffList.length})
              </button>

              <button
                type="button"
                onClick={() => setCollegeActiveTab('finance')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  collegeActiveTab === 'finance'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <DollarSign className="w-3.5 h-3.5" />
                Fee & Revenue Ledger
              </button>
            </div>

            {/* TAB 1: EXECUTIVE OVERVIEW */}
            {collegeActiveTab === 'overview' && (
              <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Attendance Health Audit Card */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
                          <CalendarCheck2 className="w-4 h-4" />
                        </span>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">Lab Attendance & Discipline Audit</h4>
                          <p className="text-[11px] text-slate-500">Attendance threshold compliance (75% minimum required)</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-800">
                        {collegeMetrics.attendancePercentage}% Overall
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600">
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span>Total Recorded Lab Sessions</span>
                        <strong className="text-slate-900">{collegeAttendance.length} Sessions</strong>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span>Validated Present / Late Stamps</span>
                        <strong className="text-emerald-700">
                          {collegeAttendance.filter(a => a.status === 'present' || a.status === 'late').length} Sessions
                        </strong>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span>Excused Leaves & Absences</span>
                        <strong className="text-slate-800">
                          {collegeAttendance.filter(a => a.status === 'absent' || a.status === 'leave').length} Records
                        </strong>
                      </div>
                      <div className="flex justify-between py-1">
                        <span>Students Falling Below 75%</span>
                        <strong className={lowAttendanceStudents.length > 0 ? 'text-rose-600 font-bold' : 'text-emerald-700'}>
                          {lowAttendanceStudents.length} Students
                        </strong>
                      </div>
                    </div>

                    {/* Low Attendance Alert Box */}
                    {lowAttendanceStudents.length > 0 ? (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
                        <div className="flex items-center gap-2 text-rose-800 font-bold text-xs">
                          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                          <span>Attendance Warning Notice Required ({lowAttendanceStudents.length} Students)</span>
                        </div>
                        <div className="max-h-28 overflow-y-auto space-y-1">
                          {lowAttendanceStudents.map(s => {
                            const att = studentAttendanceMap.get(s.id);
                            return (
                              <div key={s.id} className="flex items-center justify-between text-[11px] bg-white/80 px-2 py-1 rounded border border-rose-100">
                                <span className="font-semibold text-slate-800">{s.full_name} ({s.student_reg_no})</span>
                                <span className="font-bold text-rose-600">{att?.percentage || 0}% ({att?.present}/{att?.total} Sessions)</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-emerald-800 text-xs font-semibold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>100% Attendance Compliance: All students meet the required minimum attendance threshold.</span>
                      </div>
                    )}
                  </div>

                  {/* Financial Collections & Revenue Ledger Card */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-lg bg-blue-50 text-blue-700">
                          <DollarSign className="w-4 h-4" />
                        </span>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">Fee Assessment & Realization Audit</h4>
                          <p className="text-[11px] text-slate-500">Student fee collection status and outstanding dues</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-xs font-black bg-blue-100 text-blue-800">
                        {collegeFinancials.rate}% Realized
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-500 font-semibold">
                        <span>Realization Progress</span>
                        <span>{formatCurrencyIndian(collegeFinancials.collected)} / {formatCurrencyIndian(collegeFinancials.assessed)}</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-emerald-500 h-2 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(5, collegeFinancials.rate))}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600">
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span>Total Assessed Fee Commitment</span>
                        <strong className="text-slate-900">{formatCurrencyIndian(collegeFinancials.assessed)}</strong>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span>Realized Revenue to Date</span>
                        <strong className="text-emerald-700">{formatCurrencyIndian(collegeFinancials.collected)}</strong>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span>Pending Recovery / Dues</span>
                        <strong className="text-rose-600 font-bold">{formatCurrencyIndian(collegeFinancials.pending)}</strong>
                      </div>
                      <div className="flex justify-between py-1">
                        <span>Paid-in-Full vs Pending Clearance</span>
                        <strong className="text-slate-900">
                          {collegeFinancials.fullyPaidCount} Clear &middot; <span className="text-rose-600">{collegeFinancials.pendingCount} Pending</span>
                        </strong>
                      </div>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded-xl text-[11px] text-slate-600 flex items-center justify-between border border-slate-100">
                      <span>Audit Action:</span>
                      <button
                        type="button"
                        onClick={() => setCollegeActiveTab('finance')}
                        className="text-blue-700 font-bold hover:underline cursor-pointer"
                      >
                        Inspect Pending Accounts &rarr;
                      </button>
                    </div>
                  </div>
                </div>

                {/* Project Lifecycle & System Architecture Health */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700">
                        <FolderKanban className="w-4 h-4" />
                      </span>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">Capstone Project Architecture & Lifecycle Velocity</h4>
                        <p className="text-[11px] text-slate-500">Distribution of cohort groups across engineering lifecycle phases</p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-xs font-black bg-indigo-100 text-indigo-800">
                      {collegeMetrics.totalProjects} Active Projects
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
                      <span className="text-[10px] text-slate-500 font-bold uppercase">1. Planning</span>
                      <p className="text-sm font-black text-slate-900 mt-0.5">
                        {collegeProjects.filter(p => p.lifecycle_phases?.planning).length} / {collegeProjects.length}
                      </p>
                      <span className="text-[10px] text-slate-500">Requirements Done</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
                      <span className="text-[10px] text-slate-500 font-bold uppercase">2. Architecture & Design</span>
                      <p className="text-sm font-black text-slate-900 mt-0.5">
                        {collegeProjects.filter(p => p.lifecycle_phases?.design).length} / {collegeProjects.length}
                      </p>
                      <span className="text-[10px] text-slate-500">UI & Schema Ready</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
                      <span className="text-[10px] text-slate-500 font-bold uppercase">3. Core Development</span>
                      <p className="text-sm font-black text-slate-900 mt-0.5">
                        {collegeProjects.filter(p => p.lifecycle_phases?.development).length} / {collegeProjects.length}
                      </p>
                      <span className="text-[10px] text-slate-500">Code Implemented</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
                      <span className="text-[10px] text-slate-500 font-bold uppercase">4. Verification & QA</span>
                      <p className="text-sm font-black text-slate-900 mt-0.5">
                        {collegeProjects.filter(p => p.lifecycle_phases?.testing).length} / {collegeProjects.length}
                      </p>
                      <span className="text-[10px] text-slate-500">Testing & Defense</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PROJECT GROUPS DIRECTORY */}
            {collegeActiveTab === 'groups' && (
              <div className="space-y-3">
                {/* Search Bar inside Tab */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={collegeModalSearch}
                      onChange={(e) => setCollegeModalSearch(e.target.value)}
                      placeholder="Search groups by name, project title, tech stack, or mentor..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  {collegeModalSearch && (
                    <button
                      type="button"
                      onClick={() => setCollegeModalSearch('')}
                      className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                  <div className="overflow-x-auto max-h-96">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50/90 sticky top-0 z-10 border-b border-slate-200 text-slate-600 uppercase font-bold text-[10px]">
                          <th className="py-2.5 px-3">#</th>
                          <th className="py-2.5 px-3">Group Name & Code</th>
                          <th className="py-2.5 px-3">Project Title & Tech Stack</th>
                          <th className="py-2.5 px-3">Staff Coordinator</th>
                          <th className="py-2.5 px-3">Leader & Members</th>
                          <th className="py-2.5 px-3">Lifecycle Phases</th>
                          <th className="py-2.5 px-3">Progress</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {collegeGroups.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="py-8 text-center text-slate-400">
                              No project groups formed under this college yet.
                            </td>
                          </tr>
                        ) : (
                          collegeGroups
                            .filter(g => {
                              if (!collegeModalSearch.trim()) return true;
                              const q = collegeModalSearch.toLowerCase();
                              const proj = collegeProjects.find(p => p.group_id === g.id) || g.project;
                              return (
                                g.name.toLowerCase().includes(q) ||
                                (g.group_code && g.group_code.toLowerCase().includes(q)) ||
                                (proj?.title && proj.title.toLowerCase().includes(q)) ||
                                (g.coordinator_name && g.coordinator_name.toLowerCase().includes(q)) ||
                                (proj?.technologies && proj.technologies.some(t => t.toLowerCase().includes(q)))
                              );
                            })
                            .map((g, idx) => {
                              const proj = collegeProjects.find(p => p.group_id === g.id) || g.project;
                              const staffName = g.coordinator_name || g.mentor?.full_name || proj?.mentor?.full_name || 'Staff Coordinator';
                              const lp = proj?.lifecycle_phases;
                              const memberCount = (g.member_ids?.length) || collegeStudents.filter(s => s.group_id === g.id).length;

                              return (
                                <tr key={g.id} className="hover:bg-slate-50/80 transition-colors">
                                  <td className="py-2.5 px-3 text-slate-400 font-mono">{idx + 1}</td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-bold text-slate-900">{g.name}</div>
                                    <span className="text-[10px] font-mono text-slate-500 font-semibold">{g.group_code || 'GRP'}</span>
                                  </td>
                                  <td className="py-2.5 px-3 max-w-[240px]">
                                    <div className="font-semibold text-slate-900 truncate" title={proj?.title || g.project_title || g.name}>
                                      {proj?.title || g.project_title || g.name}
                                    </div>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      {proj?.technologies && proj.technologies.length > 0 ? (
                                        proj.technologies.slice(0, 3).map((t, i) => (
                                          <span key={i} className="text-[9px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-mono">
                                            {t}
                                          </span>
                                        ))
                                      ) : (
                                        <span className="text-[9px] text-slate-400">Full-Stack Tech</span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span className="font-medium text-slate-700">{staffName}</span>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-slate-900">{g.leader?.full_name || 'Assigned'}</div>
                                    <span className="text-[10px] text-slate-500">{memberCount} Members</span>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono font-bold text-[11px] text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
                                        {(lp?.planning ? 1 : 0) + (lp?.design ? 1 : 0) + (lp?.development ? 1 : 0) + (lp?.testing ? 1 : 0)}/4
                                      </span>
                                      <div className="flex items-center gap-1">
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${lp?.planning ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'}`}>
                                          Plan
                                        </span>
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${lp?.design ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'}`}>
                                          Design
                                        </span>
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${lp?.development ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'}`}>
                                          Dev
                                        </span>
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${lp?.testing ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'}`}>
                                          Test
                                        </span>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="flex items-center gap-2">
                                      <div className="w-12 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                        <div
                                          className="bg-blue-600 h-1.5 rounded-full"
                                          style={{ width: `${proj?.progress_percentage || 0}%` }}
                                        />
                                      </div>
                                      <span className="font-bold text-slate-800 text-[11px]">{proj?.progress_percentage || 0}%</span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <StatusBadge status={g.status || 'active'} />
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadGroupDossier(g)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-[11px] font-bold transition-colors cursor-pointer"
                                      title="Download Group Dossier PDF"
                                    >
                                      <FileDown className="w-3 h-3" />
                                      PDF
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: STUDENTS & ATTENDANCE LEDGER */}
            {collegeActiveTab === 'students' && (
              <div className="space-y-3">
                {/* Search Bar & Department Filter */}
                <div className="flex flex-col sm:flex-row items-center gap-2">
                  <div className="relative flex-1 w-full">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={collegeModalSearch}
                      onChange={(e) => setCollegeModalSearch(e.target.value)}
                      placeholder="Search students by name, reg no, phone, group, or role..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <select
                    value={collegeModalDeptFilter}
                    onChange={(e) => setCollegeModalDeptFilter(e.target.value)}
                    className="w-full sm:w-auto px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
                  >
                    <option value="ALL">All Departments ({collegeDepartments.length})</option>
                    {collegeDepartments.map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                  {collegeModalSearch && (
                    <button
                      type="button"
                      onClick={() => setCollegeModalSearch('')}
                      className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                  <div className="overflow-x-auto max-h-96">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50/90 sticky top-0 z-10 border-b border-slate-200 text-slate-600 uppercase font-bold text-[10px]">
                          <th className="py-2.5 px-3">#</th>
                          <th className="py-2.5 px-3">Reg No</th>
                          <th className="py-2.5 px-3">Student Name & Contact</th>
                          <th className="py-2.5 px-3">Course / Dept</th>
                          <th className="py-2.5 px-3">Cohort Group</th>
                          <th className="py-2.5 px-3">Role</th>
                          <th className="py-2.5 px-3">Lab Attendance</th>
                          <th className="py-2.5 px-3">Fee Commitment</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Profile</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {collegeStudents.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="py-8 text-center text-slate-400">
                              No students enrolled under this college yet.
                            </td>
                          </tr>
                        ) : (
                          collegeStudents
                            .filter(s => {
                              if (collegeModalDeptFilter !== 'ALL' && s.course_id !== collegeModalDeptFilter && s.department !== collegeModalDeptFilter) return false;
                              if (!collegeModalSearch.trim()) return true;
                              const q = collegeModalSearch.toLowerCase();
                              const grp = collegeGroups.find(g => g.id === s.group_id);
                              return (
                                s.full_name.toLowerCase().includes(q) ||
                                (s.student_reg_no && s.student_reg_no.toLowerCase().includes(q)) ||
                                (s.phone && s.phone.includes(q)) ||
                                (s.email && s.email.toLowerCase().includes(q)) ||
                                (grp?.name && grp.name.toLowerCase().includes(q)) ||
                                (s.assigned_role && s.assigned_role.toLowerCase().includes(q))
                              );
                            })
                            .map((s, idx) => {
                              const pay = collegePayments.find(p => p.student_id === s.id);
                              const grp = collegeGroups.find(g => g.id === s.group_id);
                              const attStat = studentAttendanceMap.get(s.id);
                              const attPercent = attStat && attStat.total > 0 ? attStat.percentage : 100;
                              const isLowAtt = attStat && attStat.total > 0 && attStat.percentage < 75;
                              const isPaid = pay?.status === 'paid' || pay?.balance_amount === 0;

                              return (
                                <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                                  <td className="py-2.5 px-3 text-slate-400 font-mono">{idx + 1}</td>
                                  <td className="py-2.5 px-3 font-mono font-bold text-slate-800">
                                    {s.student_reg_no || `ST-${idx + 1}`}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-slate-900">{s.full_name}</div>
                                    <div className="text-[10px] text-slate-500 flex items-center gap-2">
                                      {s.phone && <span>{s.phone}</span>}
                                      {s.email && <span className="truncate max-w-[120px]">{s.email}</span>}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600">
                                    {s.course?.name || s.department || 'BCA'}
                                  </td>
                                  <td className="py-2.5 px-3 font-bold text-blue-700">
                                    {grp?.name || 'Unassigned'}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                      s.assigned_role === 'Leader' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                                    }`}>
                                      {s.assigned_role || 'Member'}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black ${
                                      isLowAtt
                                        ? 'bg-rose-100 text-rose-800'
                                        : attPercent >= 85
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}>
                                      {attPercent}% {isLowAtt && '(!)'}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    {isPaid ? (
                                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                                        PAID IN FULL
                                      </span>
                                    ) : (
                                      <div>
                                        <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold text-[10px]">
                                          Due: {formatCurrencyIndian(pay?.balance_amount ?? 5000)}
                                        </span>
                                        <div className="text-[9px] text-slate-400 mt-0.5">
                                          Paid: {formatCurrencyIndian(pay?.paid_amount ?? 0)}
                                        </div>
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <StatusBadge status={s.status || 'active'} />
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedStudentDossier(s)}
                                      className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[10px] font-bold transition-colors cursor-pointer"
                                    >
                                      <Eye className="w-3 h-3" />
                                      View
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: DEPARTMENTS & DEGREE PROGRAMS */}
            {collegeActiveTab === 'departments' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 max-h-96 overflow-y-auto pr-1">
                {collegeDepartments.length === 0 ? (
                  <div className="col-span-3 p-8 text-center text-slate-400 text-xs">
                    No degree departments registered under this college.
                  </div>
                ) : (
                  collegeDepartments.map((dept) => {
                    const deptStudents = collegeStudents.filter(s => s.course_id === dept.id || s.department === dept.name);
                    const deptGroups = collegeGroups.filter(g => g.course_id === dept.id);
                    const deptProjects = collegeProjects.filter(p => deptGroups.some(g => g.id === p.group_id));
                    const deptAvgProgress = deptProjects.length > 0
                      ? Math.round(deptProjects.reduce((acc, p) => acc + (p.progress_percentage || 0), 0) / deptProjects.length)
                      : 0;

                    return (
                      <div key={dept.id} className="p-4 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-3 hover:border-blue-300 transition-colors">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-black text-slate-900 leading-tight">{dept.name}</h4>
                            <span className="text-[10px] font-mono text-slate-500 font-semibold">{dept.code || 'DEPT'}</span>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {deptStudents.length} Students
                          </span>
                        </div>

                        <div className="space-y-1.5 text-xs text-slate-600 pt-1 border-t border-slate-100">
                          <div className="flex justify-between">
                            <span>Project Cohorts:</span>
                            <strong className="text-slate-900">{deptGroups.length} Groups</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Mean Department Progress:</span>
                            <strong className="text-slate-900">{deptAvgProgress}%</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Program Duration:</span>
                            <span className="text-slate-600">{(dept as any).duration || '3 Years Degree'}</span>
                          </div>
                        </div>

                        <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-blue-600 h-1.5 rounded-full"
                            style={{ width: `${deptAvgProgress}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* TAB 5: FACULTY SUPERVISORS & MENTORS */}
            {collegeActiveTab === 'staff' && (
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto max-h-96">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/90 sticky top-0 z-10 border-b border-slate-200 text-slate-600 uppercase font-bold text-[10px]">
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Faculty / Mentor Name</th>
                        <th className="py-2.5 px-3">Designation & Role</th>
                        <th className="py-2.5 px-3">Contact (Email & Phone)</th>
                        <th className="py-2.5 px-3">Assigned Cohort Groups</th>
                        <th className="py-2.5 px-3 text-right">Supervised Projects</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {collegeStaffList.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            No faculty members or project coordinators linked yet.
                          </td>
                        </tr>
                      ) : (
                        collegeStaffList.map((item, idx) => (
                          <tr key={item.staff.id || idx} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-2.5 px-3 text-slate-400 font-mono">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-bold text-slate-900">
                              {item.staff.full_name}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                                {item.staff.designation || (item.staff.role === 'admin' ? 'Academic Head' : 'Faculty Mentor')}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              <div className="text-[11px] font-mono text-slate-800">{item.staff.email || '-'}</div>
                              {item.staff.phone && <div className="text-[10px] text-slate-500">{item.staff.phone}</div>}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex flex-wrap gap-1">
                                {item.assignedGroups.length > 0 ? (
                                  item.assignedGroups.map(g => (
                                    <span key={g.id} className="text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-semibold border border-blue-100">
                                      {g.name}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-[10px] text-slate-400">General Supervision</span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                              {item.assignedProjects.length} Projects
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 6: FINANCIAL AUDIT & REVENUE LEDGER */}
            {collegeActiveTab === 'finance' && (
              <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                {/* Executive Finance Summary Header */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-bold uppercase block">Total Fee Assessed</span>
                    <p className="text-sm font-black text-slate-900 mt-0.5">{formatCurrencyIndian(collegeFinancials.assessed)}</p>
                    <span className="text-[10px] text-slate-500">{collegeStudents.length} Enrolled Students</span>
                  </div>
                  <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                    <span className="text-[10px] text-emerald-700 font-bold uppercase block">Collected Revenue</span>
                    <p className="text-sm font-black text-emerald-800 mt-0.5">{formatCurrencyIndian(collegeFinancials.collected)}</p>
                    <span className="text-[10px] text-emerald-600">{collegeFinancials.rate}% Realization</span>
                  </div>
                  <div className="p-3 bg-rose-50 rounded-xl border border-rose-200">
                    <span className="text-[10px] text-rose-700 font-bold uppercase block">Outstanding Balance</span>
                    <p className="text-sm font-black text-rose-700 mt-0.5">{formatCurrencyIndian(collegeFinancials.pending)}</p>
                    <span className="text-[10px] text-rose-600">{collegeFinancials.pendingCount} Pending Accounts</span>
                  </div>
                  <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-200">
                    <span className="text-[10px] text-indigo-700 font-bold uppercase block">Clearance Health</span>
                    <p className="text-sm font-black text-indigo-800 mt-0.5">{collegeFinancials.fullyPaidCount} / {collegeStudents.length}</p>
                    <span className="text-[10px] text-indigo-600">Students Paid in Full</span>
                  </div>
                </div>

                {/* Table of Pending Accounts for Administrative Follow-Up */}
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                  <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">Pending Student Accounts Requiring Clearance ({collegeFinancials.pendingStudents.length})</h4>
                      <p className="text-[10px] text-slate-500">Official ledger list for financial reconciliation and fee notices</p>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-rose-100 text-rose-800">
                      Total Due: {formatCurrencyIndian(collegeFinancials.pending)}
                    </span>
                  </div>

                  <div className="overflow-x-auto max-h-80">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50/90 sticky top-0 z-10 border-b border-slate-200 text-slate-600 uppercase font-bold text-[10px]">
                          <th className="py-2 px-3">#</th>
                          <th className="py-2 px-3">Reg No</th>
                          <th className="py-2 px-3">Student Name</th>
                          <th className="py-2 px-3">Phone</th>
                          <th className="py-2 px-3">Dept / Course</th>
                          <th className="py-2 px-3">Cohort Group</th>
                          <th className="py-2 px-3 text-right">Assessed Fee</th>
                          <th className="py-2 px-3 text-right">Paid to Date</th>
                          <th className="py-2 px-3 text-right">Balance Due</th>
                          <th className="py-2 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {collegeFinancials.pendingStudents.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="py-8 text-center text-emerald-600 font-bold">
                              No outstanding dues! All student fees have been collected in full.
                            </td>
                          </tr>
                        ) : (
                          collegeFinancials.pendingStudents.map((s, idx) => {
                            const pay = collegePayments.find(p => p.student_id === s.id);
                            const grp = collegeGroups.find(g => g.id === s.group_id);
                            const paidAmt = pay ? pay.paid_amount : (s.paid_amount || 0);
                            const totalAmt = pay ? pay.total_fee : (s.total_fee || 5000);
                            const dueAmt = pay ? pay.balance_amount : Math.max(0, totalAmt - paidAmt);

                            return (
                              <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                                <td className="py-2 px-3 text-slate-400 font-mono">{idx + 1}</td>
                                <td className="py-2 px-3 font-mono font-bold text-slate-800">{s.student_reg_no}</td>
                                <td className="py-2 px-3 font-semibold text-slate-900">{s.full_name}</td>
                                <td className="py-2 px-3 text-slate-600 font-mono">{s.phone || '-'}</td>
                                <td className="py-2 px-3 text-slate-600">{s.course?.name || s.department || 'BCA'}</td>
                                <td className="py-2 px-3 font-bold text-blue-700">{grp?.name || 'Unassigned'}</td>
                                <td className="py-2 px-3 text-right font-mono">{formatCurrencyIndian(totalAmt)}</td>
                                <td className="py-2 px-3 text-right font-mono text-emerald-700">{formatCurrencyIndian(paidAmt)}</td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-rose-600">{formatCurrencyIndian(dueAmt)}</td>
                                <td className="py-2 px-3 text-center">
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                                    PENDING
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Bottom Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200">
              <div className="text-xs text-slate-500">
                Official Institutional Record: <strong className="text-slate-800">{currentCollege.name}</strong> &middot; Generated {formatDateIndian(new Date().toISOString())}
              </div>

              <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end">
                <button
                  type="button"
                  onClick={handleDownloadCollegePdf}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  Download Complete College PDF
                </button>

                <button
                  type="button"
                  onClick={() => setShowCollegeModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* COMPREHENSIVE GROUP DOSSIER & ACADEMIC AUDIT MODAL                        */}
      {/* ========================================================================= */}
      {selectedGroupDossier && (() => {
        const grp = selectedGroupDossier;
        const prj = collegeProjects.find(p => p.group_id === grp.id) || grp.project;
        const grpStudents = students.filter(s => s.group_id === grp.id || (grp.member_ids || []).includes(s.id));
        const grpPayments = payments.filter(p => grpStudents.some(s => s.id === p.student_id));
        const grpAttendance = attendance.filter(a => a.group_id === grp.id || grpStudents.some(s => s.id === a.student_id));
        const grpTasks = tasks.filter(t => t.group_id === grp.id || (prj && t.project_id === prj.id));
        const grpWeekly = weeklyReports.filter(w => w.group_id === grp.id);
        const staffName = grp.coordinator_name || grp.mentor?.full_name || prj?.mentor?.full_name || staffMembers.find(s => s.id === grp.mentor_id || s.id === prj?.mentor_id)?.full_name || 'Staff Coordinator';

        const totalFee = grpPayments.reduce((acc, p) => acc + (p.total_fee || 15000), 0);
        const paidFee = grpPayments.reduce((acc, p) => acc + (p.paid_amount || 0), 0);
        const balanceFee = grpPayments.reduce((acc, p) => acc + (p.balance_amount || 0), 0);

        const totalAttSessions = grpAttendance.length;
        const presentAttSessions = grpAttendance.filter(a => a.status === 'present' || a.status === 'late').length;
        const avgAttendanceRate = totalAttSessions > 0 ? Math.round((presentAttSessions / totalAttSessions) * 100) : 100;

        return (
          <Modal
            isOpen={true}
            onClose={() => setSelectedGroupDossier(null)}
            title={`Cohort Academic Dossier: ${grp.name}`}
            subtitle="Comprehensive Academic, Attendance & Financial Audit"
            maxWidth="4xl"
          >
            <div className="space-y-6 text-xs max-h-[75vh] overflow-y-auto pr-1">
              {/* Header Action Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-blue-50/80 border border-blue-200 rounded-xl">
                <div>
                  <span className="font-bold text-blue-950 text-sm">{grp.name}</span>
                  <p className="text-slate-600 text-[11px] mt-0.5">
                    Staff In-Charge: <strong className="text-blue-800">{staffName}</strong> • Leader: <strong className="text-slate-800">{grp.leader?.full_name || 'Assigned'}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadGroupDossier(grp)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-xs transition-colors cursor-pointer shrink-0"
                >
                  <FileDown className="w-4 h-4" />
                  Download Full PDF Dossier
                </button>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Overall Progress</span>
                  <span className="text-lg font-black text-emerald-600">{prj?.progress_percentage ?? 0}%</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Team Attendance</span>
                  <span className={`text-lg font-black ${avgAttendanceRate >= 75 ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {avgAttendanceRate}%
                  </span>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Fee Collected</span>
                  <span className="text-lg font-black text-slate-900">{formatCurrencyIndian(paidFee)}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Outstanding Balance</span>
                  <span className={`text-lg font-black ${balanceFee === 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {formatCurrencyIndian(balanceFee)}
                  </span>
                </div>
              </div>

              {/* Project Blueprint */}
              <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 text-sm">Project Blueprint & Deliverables</h4>
                  <div className="flex items-center gap-1">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${prj?.lifecycle_phases?.planning ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'}`}>
                      Planning {prj?.lifecycle_phases?.planning ? '✓' : ''}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${prj?.lifecycle_phases?.design ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-400'}`}>
                      Design {prj?.lifecycle_phases?.design ? '✓' : ''}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${prj?.lifecycle_phases?.development ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-400'}`}>
                      Development {prj?.lifecycle_phases?.development ? '✓' : ''}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${prj?.lifecycle_phases?.testing ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-400'}`}>
                      Testing {prj?.lifecycle_phases?.testing ? '✓' : ''}
                    </span>
                  </div>
                </div>
                <p className="font-semibold text-slate-800">{prj?.title || grp.project_title || 'N/A'}</p>
                <p className="text-slate-600 text-xs">{prj?.description || 'Capstone academic project.'}</p>
                {prj?.technologies && (
                  <div className="flex items-center gap-1 flex-wrap pt-1">
                    {prj.technologies.map((t, idx) => (
                      <span key={idx} className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-medium border border-slate-200">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Student Roster with Fees & Attendance */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 text-sm">Student Academic & Financial Details ({grpStudents.length} Members)</h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                        <th className="py-2.5 px-3">Student Name</th>
                        <th className="py-2.5 px-3">Reg No</th>
                        <th className="py-2.5 px-3">Role</th>
                        <th className="py-2.5 px-3">Attendance</th>
                        <th className="py-2.5 px-3">Fee Status</th>
                        <th className="py-2.5 px-3 text-right">Fee Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {grpStudents.map(s => {
                        const sRecords = grpAttendance.filter(a => a.student_id === s.id);
                        const sPresent = sRecords.filter(a => a.status === 'present' || a.status === 'late').length;
                        const sRate = sRecords.length > 0 ? Math.round((sPresent / sRecords.length) * 100) : 100;
                        const sPay = grpPayments.find(p => p.student_id === s.id);
                        const sBalance = sPay?.balance_amount ?? 0;

                        return (
                          <tr key={s.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-semibold text-slate-900">
                              {s.full_name}
                              <div className="text-[10px] text-slate-400">{s.email}</div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">{s.student_reg_no || '-'}</td>
                            <td className="py-2.5 px-3">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${s.id === grp.group_leader_id ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-600'}`}>
                                {s.id === grp.group_leader_id ? 'Leader' : 'Member'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className={`font-bold ${sRate >= 75 ? 'text-emerald-700' : 'text-amber-700'}`}>
                                {sRate}%
                              </span>
                              <span className="text-[10px] text-slate-400 block">{sPresent}/{sRecords.length} sessions</span>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${sBalance === 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                                {sBalance === 0 ? 'Paid' : 'Due'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800">
                              {formatCurrencyIndian(sBalance)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Sprint Tasks */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 text-sm">Sprint Tasks ({grpTasks.length} Work Packages)</h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                        <th className="py-2 px-3">Task Title</th>
                        <th className="py-2 px-3">Priority</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Due Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {grpTasks.length === 0 ? (
                        <tr><td colSpan={4} className="py-4 text-center text-slate-400">No sprint tasks recorded.</td></tr>
                      ) : (
                        grpTasks.map(t => (
                          <tr key={t.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-medium text-slate-800">{t.title}</td>
                            <td className="py-2 px-3 uppercase text-[10px] font-bold text-slate-600">{t.priority}</td>
                            <td className="py-2 px-3 uppercase text-[10px] font-bold text-blue-700">{t.status}</td>
                            <td className="py-2 px-3 text-slate-500">{t.due_date ? formatDateIndian(t.due_date) : '-'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Weekly Reports & Feedback */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 text-sm">Weekly Progress & Review Submissions ({grpWeekly.length} Weeks)</h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                  <div className="divide-y divide-slate-100">
                    {grpWeekly.length === 0 ? (
                      <div className="p-4 text-center text-slate-400">No weekly review submissions logged yet.</div>
                    ) : (
                      grpWeekly.map(w => (
                        <div key={w.id} className="p-3 text-xs space-y-1 hover:bg-slate-50">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900">Week {w.week_number} ({formatDateIndian(w.start_date)} - {formatDateIndian(w.end_date)})</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 uppercase">{w.review_status}</span>
                          </div>
                          <p className="text-slate-600 text-[11px]"><strong>Accomplished:</strong> {w.activities_completed}</p>
                          {w.mentor_feedback && (
                            <p className="text-emerald-700 text-[11px]"><strong>Staff Feedback:</strong> {w.mentor_feedback}</p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </Modal>
        );
      })()}

      {/* Comprehensive Student Dossier Modal */}
      <StudentDossierModal
        isOpen={!!selectedStudentDossier}
        onClose={() => setSelectedStudentDossier(null)}
        student={selectedStudentDossier}
      />

      {/* Comprehensive Project Portfolio Modal */}
      <ProjectPortfolioModal
        isOpen={!!selectedProjectPortfolio}
        onClose={() => setSelectedProjectPortfolio(null)}
        project={selectedProjectPortfolio}
      />
    </div>
  );
}