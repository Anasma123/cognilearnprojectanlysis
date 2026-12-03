'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  UserProfile,
  Student,
  StudentStatus,
  Group,
  Project,
  ProjectMilestone,
  Task,
  WeeklyReport,
  AttendanceRecord,
  Evaluation,
  ProjectDocument,
  AppNotification,
  ActivityLog,
  College,
  Course,
  Mentor,
  DashboardStats,
  UserRole,
  StudentPayment,
  StaffMember,
  PaymentMode,
  PaymentStatus,
  DEFAULT_ADMIN_PERMISSIONS,
  DEFAULT_STAFF_PERMISSIONS
} from '../types';
import {
  initialProfiles,
  initialStudents,
  initialGroups,
  initialProjects,
  initialMilestones,
  initialTasks,
  initialWeeklyReports,
  initialAttendance,
  initialEvaluations,
  initialDocuments,
  initialNotifications,
  initialActivityLogs,
  initialColleges,
  initialCourses,
  initialMentors,
  initialPayments,
  initialStaff
} from '../data/initialData';
import {
  fetchCloudData,
  pushMissingLocalToCloud,
  cloudUpsert,
  cloudUpdate,
  cloudDelete,
  cloudDeleteStudentCascade,
  cloudInsertMany,
  generateUUID,
  CloudDatabaseSnapshot,
  setSyncPortalMode
} from '../supabase/syncService';
import { calculateComputedProgress } from '../utils/formatters';
import { saveFileToIdb, deleteFileFromIdb } from '../utils/fileStorage';

export type PortalMode = 'college_project' | 'experienceship';

interface AppContextType {
  portalMode: PortalMode;
  setPortalMode: (mode: PortalMode) => void;
  currentUser: UserProfile;
  isAuthenticated: boolean;
  login: (username: string, pass: string) => Promise<boolean> | boolean;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  colleges: College[];
  courses: Course[];
  mentors: Mentor[];
  students: Student[];
  groups: Group[];
  projects: Project[];
  milestones: ProjectMilestone[];
  tasks: Task[];
  weeklyReports: WeeklyReport[];
  attendance: AttendanceRecord[];
  evaluations: Evaluation[];
  documents: ProjectDocument[];
  notifications: AppNotification[];
  activityLogs: ActivityLog[];
  payments: StudentPayment[];
  staffMembers: StaffMember[];
  stats: DashboardStats;
  allStudents: Student[];
  allGroups: Group[];
  
  // College & Department Actions
  addCollege: (name: string, code?: string) => College;
  deleteCollege: (id: string) => void;
  addCourse: (name: string, department?: string, college_id?: string) => Course;
  deleteCourse: (id: string) => void;

  // Student Actions
  addStudent: (student: Omit<Student, 'id' | 'created_at' | 'updated_at'>) => void;
  updateStudent: (id: string, updates: Partial<Student>) => void;
  deleteStudent: (id: string) => void;

  // Group Actions
  createGroup: (group: Omit<Group, 'id' | 'created_at' | 'updated_at'>) => void;
  updateGroup: (id: string, updates: Partial<Group>) => void;
  deleteGroup: (id: string) => void;
  toggleFreezeGroup: (groupId: string, reason?: string) => void;
  isGroupFrozen: (groupId?: string) => boolean;
  isStudentFrozen: (studentId?: string) => boolean;

  // Payment Actions
  recordPayment: (payment: {
    student_id: string;
    group_id?: string;
    total_fee: number;
    amount: number;
    payment_mode: PaymentMode;
    receipt_no?: string;
    remarks?: string;
  }) => void;
  updatePayment: (id: string, updates: Partial<StudentPayment>) => void;
  deletePayment: (id: string) => void;
  clearAllPayments: () => void;

  // Staff Actions
  addStaffMember: (staff: Omit<StaffMember, 'id' | 'created_at' | 'updated_at'>) => void;
  updateStaffMember: (id: string, updates: Partial<StaffMember>) => void;
  deleteStaffMember: (id: string) => void;

  // Project Actions
  updateProject: (id: string, updates: Partial<Project>) => void;
  deleteProject: (id: string) => void;

  // Milestone Actions
  addMilestone: (milestone: Omit<ProjectMilestone, 'id' | 'created_at' | 'updated_at'>) => void;
  updateMilestone: (id: string, updates: Partial<ProjectMilestone>) => void;
  deleteMilestone: (id: string) => void;

  // Task Actions
  createTask: (task: Omit<Task, 'id' | 'created_at' | 'updated_at'> | Array<Omit<Task, 'id' | 'created_at' | 'updated_at'>>) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;

  // Weekly Report Actions
  submitWeeklyReport: (report: Omit<WeeklyReport, 'id' | 'created_at' | 'updated_at'>) => void;
  reviewWeeklyReport: (id: string, feedback: string, status: WeeklyReport['review_status']) => void;

  // Attendance Actions
  markAttendanceBatch: (records: Omit<AttendanceRecord, 'id' | 'created_at' | 'updated_at'>[]) => void;
  updateAttendance: (id: string, status: AttendanceRecord['status'], remarks?: string) => void;
  deleteAttendance: (id: string) => void;

  // Document Actions
  uploadDocument: (doc: Omit<ProjectDocument, 'id' | 'created_at'>) => void;
  deleteDocument: (id: string) => void;

  // Evaluation Actions
  saveEvaluation: (evaluation: Omit<Evaluation, 'id' | 'created_at'>) => void;

  // Notification Actions
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Password Actions
  changePassword: (oldPass: string, newPass: string, usernameOrRole?: string) => Promise<{ success: boolean; message: string }>;

  // Supabase Cloud Sync Status
  isCloudConnected: boolean;
  isSyncing: boolean;
  forceCloudSync: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  // Current user & auth state
  const [currentUser, setCurrentUser] = useState<UserProfile>(initialProfiles[0]);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const auth = localStorage.getItem('cognilearn_auth');
      const savedUserStr = localStorage.getItem('cognilearn_auth_user');
      if (savedUserStr) {
        try {
          const u = JSON.parse(savedUserStr);
          if (u && u.id) {
            setIsAuthenticated(true);
            setCurrentUser(u);
            return;
          }
        } catch { }
      }

      if (auth === 'admin') {
        setIsAuthenticated(true);
        setCurrentUser(initialProfiles[0]);
      } else if (auth === 'staff') {
        setIsAuthenticated(true);
        const defaultStaff = initialStaff.find(s => s.role === 'staff') || initialStaff[1];
        setCurrentUser({
          id: defaultStaff?.id || 'staff-coord-02',
          email: defaultStaff?.email || 'staff@cognilearn.org',
          full_name: defaultStaff?.full_name || 'Staff Coordinator',
          role: 'staff',
          phone: defaultStaff?.phone || '+91 98470 55667',
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      }
    }
  }, []);

  const [passwords, setPasswords] = useState<Record<string, string>>(() => {
    if (typeof window === 'undefined') return { admin: '123', staff: '123' };
    try {
      const item = localStorage.getItem('cognilearn_passwords');
      return item ? JSON.parse(item) : { admin: '123', staff: '123' };
    } catch {
      return { admin: '123', staff: '123' };
    }
  });

  const login = async (username: string, pass: string): Promise<boolean> => {
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = pass.trim();
    const adminPass = passwords['admin@cognilearn.org'] || passwords['admin'] || '123';
    const staffPass = passwords['staff@cognilearn.org'] || passwords['staff'] || '123';

    // 1. Admin login (Standard default)
    if (cleanUser === 'admin' || cleanUser === 'admin@cognilearn.org') {
      if (cleanPass === adminPass) {
        setIsAuthenticated(true);
        const adminUser: UserProfile = {
          ...initialProfiles[0],
          password: cleanPass,
          permissions: DEFAULT_ADMIN_PERMISSIONS
        };
        setCurrentUser(adminUser);
        if (typeof window !== 'undefined') {
          localStorage.setItem('cognilearn_auth', 'admin');
          localStorage.setItem('cognilearn_auth_user', JSON.stringify(adminUser));
        }
        return true;
      }
      return false;
    }

    // 2. Staff login (Standard default)
    if (cleanUser === 'staff' || cleanUser === 'staff@cognilearn.org') {
      if (cleanPass === staffPass) {
        setIsAuthenticated(true);
        const defaultStaffProfile = initialStaff.find(s => s.role === 'staff') || initialStaff[1];
        const staffMember = staffMembers.find(s => s.email.toLowerCase() === 'staff@cognilearn.org' || s.id === defaultStaffProfile.id) ||
          staffMembers.find(s => s.role === 'staff') ||
          defaultStaffProfile;

        const staffUser: UserProfile = {
          id: staffMember?.id || '00000000-0000-0000-0000-000000000002',
          email: staffMember?.email || 'staff@cognilearn.org',
          full_name: staffMember?.full_name || 'Staff Coordinator',
          role: 'staff',
          phone: staffMember?.phone || '+91 98470 55667',
          is_active: true,
          password: cleanPass,
          permissions: staffMember?.permissions || DEFAULT_STAFF_PERMISSIONS,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        setCurrentUser(staffUser);
        if (typeof window !== 'undefined') {
          localStorage.setItem('cognilearn_auth', 'staff');
          localStorage.setItem('cognilearn_auth_user', JSON.stringify(staffUser));
        }
        return true;
      }
      return false;
    }

    // 3. Dynamic staff member login (any staff email or name added by admin in Supabase)
    let currentStaffList = staffMembers;
    let matchedStaff = currentStaffList.find(
      s => (s.email.toLowerCase() === cleanUser || s.full_name.toLowerCase() === cleanUser) && s.is_active
    );

    // If not found in memory (e.g. fresh Vercel session before /api/sync completes), query cloud directly!
    if (!matchedStaff) {
      try {
        const cloud = await fetchCloudData();
        if (cloud?.staffMembers && cloud.staffMembers.length > 0) {
          applyCloudSnapshot(cloud);
          currentStaffList = cloud.staffMembers;
          matchedStaff = currentStaffList.find(
            s => (s.email.toLowerCase() === cleanUser || s.full_name.toLowerCase() === cleanUser) && s.is_active
          );
        }
      } catch (err) {
        console.warn('Login cloud lookup error:', err);
      }
    }

    if (matchedStaff) {
      let userPass =
        matchedStaff.password ||
        passwords[matchedStaff.id] ||
        passwords[cleanUser] ||
        passwords[matchedStaff.email.toLowerCase()] ||
        passwords[matchedStaff.full_name.toLowerCase()] ||
        (matchedStaff.role === 'staff' ? staffPass : adminPass) ||
        '123';

      // If user provided a password that doesn't match local cached state,
      // refresh from cloud single source of truth in case password was changed on another tab/device!
      if (cleanPass !== userPass) {
        try {
          const cloud = await fetchCloudData();
          if (cloud?.staffMembers) {
            applyCloudSnapshot(cloud);
            const freshStaff = cloud.staffMembers.find(
              s => s.id === matchedStaff?.id || s.email.toLowerCase() === cleanUser || s.full_name.toLowerCase() === cleanUser
            );
            if (freshStaff?.password) {
              userPass = freshStaff.password;
              matchedStaff = freshStaff;
            }
          }
        } catch (e) {
          // ignore
        }
      }

      if (cleanPass === userPass) {
        setIsAuthenticated(true);
        const dynamicUser: UserProfile = {
          id: matchedStaff.id,
          email: matchedStaff.email,
          full_name: matchedStaff.full_name,
          role: matchedStaff.role === 'admin' ? 'admin' : 'staff',
          phone: matchedStaff.phone,
          avatar_url: matchedStaff.avatar_url,
          password: cleanPass,
          is_active: true,
          permissions: matchedStaff.permissions || (matchedStaff.role === 'admin' ? DEFAULT_ADMIN_PERMISSIONS : DEFAULT_STAFF_PERMISSIONS),
          created_at: matchedStaff.created_at,
          updated_at: matchedStaff.updated_at
        };
        setCurrentUser(dynamicUser);
        if (typeof window !== 'undefined') {
          localStorage.setItem('cognilearn_auth', matchedStaff.role === 'admin' ? 'admin' : 'staff');
          localStorage.setItem('cognilearn_auth_user', JSON.stringify(dynamicUser));
        }
        return true;
      }
    }

    return false;
  };

  const logout = () => {
    setIsAuthenticated(false);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('cognilearn_auth');
      localStorage.removeItem('cognilearn_auth_user');
    }
  };

  // Safe storage helpers
  function loadFromStorage<T>(key: string, fallback: T): T {
    if (typeof window === 'undefined') return fallback;
    try {
      const item = localStorage.getItem(key);
      if (!item) return fallback;
      const parsed = JSON.parse(item);
      if (parsed === null || parsed === undefined) return fallback;
      if (Array.isArray(fallback) && !Array.isArray(parsed)) return fallback;
      return parsed as T;
    } catch {
      return fallback;
    }
  }

  function saveToStorage<T>(key: string, value: T): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.warn(`Could not save ${key} to storage`, err);
    }
  }

  // Portal Mode: 'college_project' (default) vs 'experienceship' (completely isolated data, shared login)
  const [portalMode, setPortalModeState] = useState<PortalMode>(() => loadFromStorage('cognilearn_portal_mode', 'college_project'));
  const portalModeRef = useRef<PortalMode>(portalMode);
  portalModeRef.current = portalMode;

  const getPortalKey = (base: string, mode: PortalMode = portalMode) =>
    mode === 'experienceship' ? `experienceship_${base}` : `cognilearn_${base}`;

  const [colleges, setColleges] = useState<College[]>(() =>
    loadFromStorage(getPortalKey('colleges', portalMode), portalMode === 'experienceship' ? [] : initialColleges)
  );
  const [courses, setCourses] = useState<Course[]>(() =>
    loadFromStorage(getPortalKey('courses', portalMode), portalMode === 'experienceship' ? [] : initialCourses)
  );
  const [mentors] = useState<Mentor[]>(initialMentors);
  const [students, setStudents] = useState<Student[]>(() =>
    loadFromStorage(getPortalKey('students', portalMode), portalMode === 'experienceship' ? [] : initialStudents)
  );
  const [groups, setGroups] = useState<Group[]>(() =>
    loadFromStorage(getPortalKey('groups', portalMode), portalMode === 'experienceship' ? [] : initialGroups)
  );
  const [projects, setProjects] = useState<Project[]>(() =>
    loadFromStorage(getPortalKey('projects', portalMode), portalMode === 'experienceship' ? [] : initialProjects)
  );
  const [milestones, setMilestones] = useState<ProjectMilestone[]>([]);
  const [tasks, setTasks] = useState<Task[]>(() =>
    loadFromStorage(getPortalKey('tasks', portalMode), portalMode === 'experienceship' ? [] : initialTasks)
  );
  const [weeklyReports, setWeeklyReports] = useState<WeeklyReport[]>(() =>
    loadFromStorage(getPortalKey('weekly', portalMode), portalMode === 'experienceship' ? [] : initialWeeklyReports)
  );
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() =>
    loadFromStorage(getPortalKey('attendance', portalMode), portalMode === 'experienceship' ? [] : initialAttendance)
  );
  const [evaluations, setEvaluations] = useState<Evaluation[]>(portalMode === 'experienceship' ? [] : initialEvaluations);
  const [documents, setDocuments] = useState<ProjectDocument[]>(() =>
    loadFromStorage(getPortalKey('documents', portalMode), portalMode === 'experienceship' ? [] : initialDocuments)
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(portalMode === 'experienceship' ? [] : initialNotifications);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(portalMode === 'experienceship' ? [] : initialActivityLogs);
  const [payments, setPayments] = useState<StudentPayment[]>(() =>
    loadFromStorage(getPortalKey('payments', portalMode), portalMode === 'experienceship' ? [] : initialPayments)
  );
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>(() => loadFromStorage('cognilearn_staff', initialStaff));

  const setPortalMode = (nextMode: PortalMode) => {
    if (nextMode === portalMode) return;
    saveToStorage('cognilearn_portal_mode', nextMode);
    portalModeRef.current = nextMode;
    setPortalModeState(nextMode);

    const isExp = nextMode === 'experienceship';
    setColleges(loadFromStorage(getPortalKey('colleges', nextMode), isExp ? [] : initialColleges));
    setCourses(loadFromStorage(getPortalKey('courses', nextMode), isExp ? [] : initialCourses));
    setStudents(loadFromStorage(getPortalKey('students', nextMode), isExp ? [] : initialStudents));
    setGroups(loadFromStorage(getPortalKey('groups', nextMode), isExp ? [] : initialGroups));
    setProjects(loadFromStorage(getPortalKey('projects', nextMode), isExp ? [] : initialProjects));
    setMilestones([]);
    setTasks(loadFromStorage(getPortalKey('tasks', nextMode), isExp ? [] : initialTasks));
    setWeeklyReports(loadFromStorage(getPortalKey('weekly', nextMode), isExp ? [] : initialWeeklyReports));
    setAttendance(loadFromStorage(getPortalKey('attendance', nextMode), isExp ? [] : initialAttendance));
    setEvaluations(isExp ? [] : initialEvaluations);
    setDocuments(loadFromStorage(getPortalKey('documents', nextMode), isExp ? [] : initialDocuments));
    setNotifications(isExp ? [] : initialNotifications);
    setActivityLogs(isExp ? [] : initialActivityLogs);
    setPayments(loadFromStorage(getPortalKey('payments', nextMode), isExp ? [] : initialPayments));
  };

  // Keep syncService portalMode in sync on mount and on every switch
  useEffect(() => {
    setSyncPortalMode(portalMode);
  }, [portalMode]);

  // Sync state changes to storage (depend only on data, not portalMode, to avoid writing old portal data to new portal key)
  useEffect(() => { saveToStorage(getPortalKey('colleges', portalModeRef.current), colleges); }, [colleges]);
  useEffect(() => { saveToStorage(getPortalKey('courses', portalModeRef.current), courses); }, [courses]);
  useEffect(() => { saveToStorage(getPortalKey('students', portalModeRef.current), students); }, [students]);
  useEffect(() => { saveToStorage(getPortalKey('groups', portalModeRef.current), groups); }, [groups]);
  useEffect(() => { saveToStorage(getPortalKey('documents', portalModeRef.current), documents); }, [documents]);
  useEffect(() => { saveToStorage(getPortalKey('projects', portalModeRef.current), projects); }, [projects]);
  useEffect(() => { saveToStorage(getPortalKey('milestones', portalModeRef.current), milestones); }, [milestones]);
  useEffect(() => { saveToStorage(getPortalKey('tasks', portalModeRef.current), tasks); }, [tasks]);
  useEffect(() => { saveToStorage(getPortalKey('weekly', portalModeRef.current), weeklyReports); }, [weeklyReports]);
  useEffect(() => { saveToStorage(getPortalKey('attendance', portalModeRef.current), attendance); }, [attendance]);
  useEffect(() => { saveToStorage(getPortalKey('payments', portalModeRef.current), payments); }, [payments]);
  useEffect(() => { saveToStorage('cognilearn_staff', staffMembers); }, [staffMembers]);

  // Automatic cleanup of stale receipts on unpaid accounts or Marjan's reset
  useEffect(() => {
    let changed = false;
    const sanitized = payments.map(p => {
      const student = students.find(s => s && s.id === p.student_id);
      const isMarjan = student?.full_name?.toLowerCase().includes('marjan') || p.student?.full_name?.toLowerCase().includes('marjan');
      const isUnpaid = (p.paid_amount || 0) <= 0 || p.status === 'unpaid';
      if ((isMarjan || isUnpaid) && (p.receipt_no || (isMarjan && p.paid_amount > 0))) {
        changed = true;
        const cleaned: StudentPayment = {
          ...p,
          receipt_no: undefined,
          last_payment_date: undefined,
          paid_amount: isMarjan ? 0 : p.paid_amount,
          balance_amount: isMarjan ? (p.total_fee || 5000) : p.balance_amount,
          status: isMarjan ? 'unpaid' : p.status,
          updated_at: new Date().toISOString()
        };
        cloudUpsert('student_payments', { ...cleaned, receipt_no: null, last_payment_date: null }, ['student', 'group']);
        return cleaned;
      }
      return p;
    });
    if (changed) {
      setPayments(sanitized);
    }
  }, [students]);

  // Track deleted entity IDs locally so sync never resurrects deleted records
  const [deletedIds, setDeletedIds] = useState<Set<string>>(() => {
    const saved = loadFromStorage<string[]>('cognilearn_deleted_ids', []);
    return new Set(saved);
  });
  const deletedIdsRef = useRef<Set<string>>(deletedIds);
  deletedIdsRef.current = deletedIds;

  const markDeleted = (id: string) => {
    lastLocalEditTime.current = Date.now();
    setDeletedIds(prev => {
      const next = new Set(prev);
      next.add(id);
      deletedIdsRef.current = next;
      saveToStorage('cognilearn_deleted_ids', Array.from(next));
      return next;
    });
  };

  // Track user's latest local edit to prevent polling from wiping active data
  const lastLocalEditTime = useRef<number>(0);

  // Safe merge helper that prioritizes local edits and compares updated_at timestamps
  function mergeEntities<T extends { id: string; updated_at?: string }>(
    local: T[],
    cloud: T[],
    deletedSet?: Set<string>
  ): T[] {
    if (!Array.isArray(local)) local = [];
    if (!Array.isArray(cloud) || cloud.length === 0) {
      return deletedSet ? local.filter(i => i && !deletedSet.has(i.id)) : local;
    }

    const mergedMap = new Map<string, T>();

    // 1. Local records always populate first (user's immediate state is preserved)
    for (const item of local) {
      if (!item || !item.id) continue;
      if (deletedSet && deletedSet.has(item.id)) continue;
      mergedMap.set(item.id, item);
    }

    // 2. Incorporate cloud records safely
    for (const cloudItem of cloud) {
      if (!cloudItem || !cloudItem.id) continue;
      if (deletedSet && deletedSet.has(cloudItem.id)) continue;

      const localItem = mergedMap.get(cloudItem.id);
      if (!localItem) {
        // Cloud has an item local doesn't have yet -> add it
        mergedMap.set(cloudItem.id, cloudItem);
      } else {
        // Both have it -> only replace local if cloud is strictly newer!
        const localTime = localItem.updated_at ? new Date(localItem.updated_at).getTime() : 0;
        const cloudTime = cloudItem.updated_at ? new Date(cloudItem.updated_at).getTime() : 0;
        if (cloudTime > localTime) {
          if ((localItem as any).permissions && !(cloudItem as any).permissions) {
            (cloudItem as any).permissions = (localItem as any).permissions;
          }
          mergedMap.set(cloudItem.id, cloudItem);
        }
      }
    }

    return Array.from(mergedMap.values());
  }

  // Supabase Live Connection & Sync States
  const [isCloudConnected, setIsCloudConnected] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  function hasChanged<T extends { id: string; updated_at?: string }>(current: T[], incoming?: T[]): boolean {
    if (!incoming) return false;
    if (current.length !== incoming.length) return true;
    for (let i = 0; i < current.length; i++) {
      if (current[i]?.id !== incoming[i]?.id || current[i]?.updated_at !== incoming[i]?.updated_at) {
        return true;
      }
    }
    return false;
  }

  const applyCloudSnapshot = (cloud: CloudDatabaseSnapshot) => {
    // Sanitize orphaned group_id on students if their group does not exist in groups
    const activeGroupIds = new Set((cloud.groups || groups || []).map(g => g.id));
    let sanitizedStudents = cloud.students;
    if (sanitizedStudents && activeGroupIds.size > 0) {
      sanitizedStudents = sanitizedStudents.map(s => {
        if (s.group_id && !activeGroupIds.has(s.group_id)) {
          return { ...s, group_id: undefined };
        }
        return s;
      });
    }

    if (cloud.colleges && hasChanged(colleges, cloud.colleges)) setColleges(cloud.colleges);
    if (cloud.courses && hasChanged(courses, cloud.courses)) setCourses(cloud.courses);
    if (sanitizedStudents && hasChanged(students, sanitizedStudents)) setStudents(sanitizedStudents);
    if (cloud.groups && hasChanged(groups, cloud.groups)) setGroups(cloud.groups);
    if (cloud.projects && hasChanged(projects, cloud.projects)) setProjects(cloud.projects);
    if (cloud.milestones && hasChanged(milestones, cloud.milestones)) setMilestones(cloud.milestones);
    if (cloud.tasks && hasChanged(tasks, cloud.tasks)) setTasks(cloud.tasks);
    if (cloud.weeklyReports && hasChanged(weeklyReports, cloud.weeklyReports)) setWeeklyReports(cloud.weeklyReports);
    if (cloud.attendance && hasChanged(attendance, cloud.attendance)) setAttendance(cloud.attendance);
    if (cloud.payments && hasChanged(payments, cloud.payments)) setPayments(cloud.payments);
    if (cloud.documents && cloud.documents.length > 0 && hasChanged(documents, cloud.documents)) setDocuments(cloud.documents);
    if (cloud.staffMembers && cloud.staffMembers.length > 0) {
      setStaffMembers(cloud.staffMembers);
      // Synchronize passwords from cloud profiles
      setPasswords(prev => {
        const next = { ...prev };
        cloud.staffMembers.forEach(s => {
          if (s.password) {
            next[s.email.toLowerCase()] = s.password;
            next[s.full_name.toLowerCase()] = s.password;
            next[s.id] = s.password;
            if (s.role === 'staff' && !next['staff']) next['staff'] = s.password;
            if (s.role === 'admin' && !next['admin']) next['admin'] = s.password;
          }
        });
        return next;
      });
      // Synchronize currentUser password if matched
      setCurrentUser(curr => {
        if (!curr || !curr.id) return curr;
        const fresh = cloud.staffMembers.find(s => s.id === curr.id || (curr.email && s.email.toLowerCase() === curr.email.toLowerCase()));
        if (fresh && fresh.password && fresh.password !== curr.password) {
          return { ...curr, password: fresh.password };
        }
        return curr;
      });
    }
  };

  const forceCloudSync = async () => {
    setIsSyncing(true);
    try {
      const cloud = await fetchCloudData(portalModeRef.current);
      if (cloud && cloud.isCloudLoaded) {
        setIsCloudConnected(true);
        applyCloudSnapshot(cloud);
      }
    } catch (err) {
      console.warn('Manual cloud sync notice:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  // Cloud Database Live Synchronization (Supabase)
  useEffect(() => {
    let isMounted = true;

    async function initCloudSync() {
      try {
        setIsSyncing(true);
        const cloud = await fetchCloudData();
        
        if (!cloud || !isMounted) return;

        setIsCloudConnected(true);

        const hasCloudRecords = (
          (cloud.students && cloud.students.length > 0) ||
          (cloud.groups && cloud.groups.length > 0) ||
          (cloud.projects && cloud.projects.length > 0) ||
          (cloud.colleges && cloud.colleges.length > 0)
        );

        if (hasCloudRecords) {
          // Supabase is the central single source of truth across all laptops & devices
          applyCloudSnapshot(cloud);
        } else {
          // If cloud has 0 records, but this local device has existing records in localStorage,
          // push them up to Supabase so that all other devices immediately receive them!
          await pushMissingLocalToCloud({
            colleges,
            courses,
            students,
            groups,
            projects,
            milestones,
            tasks,
            weeklyReports,
            attendance,
            payments,
            staffMembers
          }, cloud);
        }
      } catch (err) {
        console.warn('Cloud sync initialization notice:', err);
      } finally {
        if (isMounted) setIsSyncing(false);
      }
    }

    initCloudSync();

    // Fast 4-second background polling to keep all laptops, devices, and tabs 100% in sync
    const pollInterval = setInterval(async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (Date.now() - lastLocalEditTime.current < 8000) return; // Debounce during active local edits so cloudUpsert finishes first

      const reqMode = portalModeRef.current;
      const cloud = await fetchCloudData(reqMode);
      if (!cloud || !isMounted || portalModeRef.current !== reqMode) return;

      setIsCloudConnected(true);
      applyCloudSnapshot(cloud);
    }, 4000);

    return () => {
      isMounted = false;
      clearInterval(pollInterval);
    };
  }, []);

  // Freeze state queries
  const isGroupFrozen = useCallback((groupId?: string): boolean => {
    if (!groupId) return false;
    const g = (Array.isArray(groups) ? groups : initialGroups).find(item => item && item.id === groupId);
    return Boolean(g?.is_frozen || g?.status === 'frozen');
  }, [groups]);

  const isStudentFrozen = useCallback((studentId?: string): boolean => {
    if (!studentId) return false;
    const s = (Array.isArray(students) ? students : initialStudents).find(item => item && item.id === studentId);
    if (!s) return false;
    if (s.is_frozen) return true;
    return isGroupFrozen(s.group_id);
  }, [students, isGroupFrozen]);

  // Sync relation helper
  const enrichedStudents = useMemo(() => {
    const list = Array.isArray(students) ? students : initialStudents;
    const clgs = Array.isArray(colleges) ? colleges : initialColleges;
    const crss = Array.isArray(courses) ? courses : initialCourses;
    const grps = Array.isArray(groups) ? groups : initialGroups;
    const activeGroupIds = new Set(grps.map(g => g.id));

    return list.map(s => {
      if (!s) return null;
      const validGroupId = s.group_id && activeGroupIds.has(s.group_id) ? s.group_id : undefined;
      const college = clgs.find(c => c && c.id === s.college_id);
      const course = crss.find(c => c && c.id === s.course_id);
      const group = validGroupId ? grps.find(g => g && g.id === validGroupId) : undefined;
      const isFrozen = Boolean(s.is_frozen || isGroupFrozen(validGroupId));
      const status: StudentStatus = isFrozen ? 'frozen' : (s.status === 'frozen' ? 'active' : s.status);
      return { ...s, group_id: validGroupId, college, course, group, is_frozen: isFrozen, status };
    }).filter(Boolean) as Student[];
  }, [students, colleges, courses, groups, isGroupFrozen]);

  // Dynamic project progress & relation synchronization
  const enrichedProjects = useMemo(() => {
    const projs = Array.isArray(projects) ? projects : initialProjects;
    const ms = Array.isArray(milestones) ? milestones : initialMilestones;
    const tsks = Array.isArray(tasks) ? tasks : initialTasks;
    const grps = Array.isArray(groups) ? groups : initialGroups;
    const mntrs = Array.isArray(mentors) ? mentors : initialMentors;
    const studs = Array.isArray(students) ? students : initialStudents;

    return projs.map(p => {
      if (!p) return null;
      const group = grps.find(g => g && g.id === p.group_id);
      const mentor = mntrs.find(m => m && (m.id === p.mentor_id || m.id === group?.mentor_id));
      const pMilestones = ms.filter(m => m && m.project_id === p.id);
      const pTasks = tsks.filter(t => t && (t.project_id === p.id || (p.group_id && t.group_id === p.group_id)));

      // Resolve title: project title if explicitly set, otherwise group project title, otherwise group name
      const resolvedTitle = (p.title && p.title.trim())
        ? p.title.trim()
        : (group?.project_title && group.project_title.trim())
          ? group.project_title.trim()
          : (group?.name || 'Project');

      // Resolve description: if default template, keep it synced with current group name
      let resolvedDescription = p.description;
      if (group?.name) {
        if (!resolvedDescription || /^Academic capstone project assigned to .*\.?$/i.test(resolvedDescription.trim())) {
          resolvedDescription = `Academic capstone project assigned to ${group.name}.`;
        }
      }

      // Check if all 4 lifecycle phases are verified
      const hasPhasesDefined = Boolean(p.lifecycle_phases);
      const allPhasesDone = Boolean(
        p.lifecycle_phases?.planning &&
        p.lifecycle_phases?.design &&
        p.lifecycle_phases?.development &&
        p.lifecycle_phases?.testing
      );

      const hasOpenTasks = pTasks.some(t => t && t.status !== 'completed');

      // Dynamically calculate progress unless manual override is explicitly enabled
      let progress = p.progress_percentage || 0;
      let status = p.status;
      let manualOverride = p.manual_progress_override;

      // If status was marked completed but lifecycle phases are NOT all done, heal status
      if (status === 'completed' && hasPhasesDefined && !allPhasesDone) {
        if (p.lifecycle_phases?.testing) status = 'testing';
        else if (p.lifecycle_phases?.development) status = 'development';
        else if (p.lifecycle_phases?.design) status = 'design';
        else status = 'planning';
      }

      // Only force 100% if status is completed AND all tasks are actually completed AND (no phases defined or all phases done)
      if (status === 'completed' && (!hasPhasesDefined || allPhasesDone) && !hasOpenTasks) {
        progress = 100;
        status = 'completed';
        manualOverride = false;
      } else if (!manualOverride) {
        progress = calculateComputedProgress(
          [],
          pTasks,
          p.presentations,
          p.lifecycle_phases,
          status
        );
        if (progress === 100 && (!hasPhasesDefined || allPhasesDone) && !hasOpenTasks) {
          status = 'completed';
        } else if (hasOpenTasks && status === 'completed') {
          status = 'in_progress';
        }
      }

      const isFrozen = Boolean(p.is_frozen || group?.is_frozen || group?.status === 'frozen');
      if (isFrozen) {
        status = 'frozen';
      }

      return {
        ...p,
        title: resolvedTitle,
        description: resolvedDescription,
        progress_percentage: progress,
        status,
        manual_progress_override: manualOverride,
        group,
        mentor,
        milestones: pMilestones,
        tasks: pTasks,
        is_frozen: isFrozen
      };
    }).filter(Boolean) as Project[];
  }, [projects, milestones, tasks, groups, mentors, students]);

  const enrichedGroups = useMemo(() => {
    const grps = Array.isArray(groups) ? groups : initialGroups;
    const clgs = Array.isArray(colleges) ? colleges : initialColleges;
    const crss = Array.isArray(courses) ? courses : initialCourses;
    const mntrs = Array.isArray(mentors) ? mentors : initialMentors;
    const studs = Array.isArray(students) ? students : initialStudents;

    return grps.map(g => {
      if (!g) return null;
      const college = clgs.find(c => c && c.id === g.college_id);
      const course = crss.find(c => c && c.id === g.course_id);
      const mentor = mntrs.find(m => m && m.id === g.mentor_id);
      const leader = studs.find(s => s && s.id === g.group_leader_id);
      const members = studs.filter(s => s && (s.group_id === g.id || (g.member_ids || []).includes(s.id)));
      const project = enrichedProjects.find(p => p && p.group_id === g.id);
      const isFrozen = Boolean(g.is_frozen || g.status === 'frozen');
      return { ...g, status: isFrozen ? 'frozen' : g.status, is_frozen: isFrozen, college, course, mentor, leader, members, project };
    }).filter(Boolean) as Group[];
  }, [groups, colleges, courses, mentors, students, enrichedProjects]);

  const enrichedTasks = useMemo(() => {
    const tsks = Array.isArray(tasks) ? tasks : initialTasks;
    const studs = Array.isArray(students) ? students : initialStudents;
    const grps = Array.isArray(groups) ? groups : initialGroups;

    return tsks.map(t => {
      if (!t) return null;
      const assigned_student = studs.find(s => s && s.id === t.assigned_student_id);
      const project = enrichedProjects.find(p => p && p.id === t.project_id);
      const group = grps.find(g => g && (g.id === t.group_id || g.id === project?.group_id));
      const isFrozen = Boolean(group?.is_frozen || group?.status === 'frozen' || assigned_student?.is_frozen);
      return { ...t, assigned_student, project, group, is_frozen: isFrozen };
    }).filter(Boolean) as Task[];
  }, [tasks, students, enrichedProjects, groups]);

  const enrichedWeeklyReports = useMemo(() => {
    const rprts = Array.isArray(weeklyReports) ? weeklyReports : initialWeeklyReports;
    const grps = Array.isArray(groups) ? groups : initialGroups;
    const studs = Array.isArray(students) ? students : initialStudents;
    const mntrs = Array.isArray(mentors) ? mentors : initialMentors;

    return rprts.map(w => {
      if (!w) return null;
      const group = grps.find(g => g && g.id === w.group_id);
      const project = enrichedProjects.find(p => p && p.id === w.project_id);
      const submitter = studs.find(s => s && s.id === w.submitted_by);
      const mentor = mntrs.find(m => m && m.id === w.mentor_id);
      return { ...w, group, project, submitter, mentor };
    }).filter(Boolean) as WeeklyReport[];
  }, [weeklyReports, groups, enrichedProjects, students, mentors]);

  const enrichedAttendance = useMemo(() => {
    const attnd = Array.isArray(attendance) ? attendance : initialAttendance;
    const studs = Array.isArray(students) ? students : initialStudents;

    return attnd.map(a => {
      if (!a) return null;
      const student = studs.find(s => s && s.id === a.student_id);
      return { ...a, student };
    }).filter(Boolean) as AttendanceRecord[];
  }, [attendance, students]);

  const enrichedPayments = useMemo(() => {
    const pymnts = Array.isArray(payments) ? payments : initialPayments;
    const studs = Array.isArray(students) ? students : initialStudents;
    const grps = Array.isArray(groups) ? groups : initialGroups;

    return pymnts.map(p => {
      if (!p) return null;
      const student = studs.find(s => s && s.id === p.student_id);
      const group = grps.find(g => g && (g.id === p.group_id || g.id === student?.group_id));
      const isMarjan = student?.full_name?.toLowerCase().includes('marjan') || p.student?.full_name?.toLowerCase().includes('marjan');
      const isUnpaid = (p.paid_amount || 0) <= 0 || p.status === 'unpaid';
      const isFrozen = Boolean(student?.is_frozen || group?.is_frozen || isStudentFrozen(p.student_id) || (p.group_id && isGroupFrozen(p.group_id)));

      if (isMarjan || isUnpaid) {
        return {
          ...p,
          receipt_no: undefined,
          last_payment_date: undefined,
          student,
          group,
          is_frozen: isFrozen
        };
      }

      return { ...p, student, group, is_frozen: isFrozen };
    }).filter(Boolean) as StudentPayment[];
  }, [payments, students, groups, isStudentFrozen, isGroupFrozen]);

  // Helper to determine if a group belongs to the currently logged-in user
  const isUserInChargeOfGroup = (g: Group) => {
    // 1. Admin has complete, unrestricted access across all groups
    if (currentUser.role === 'admin') return true;

    // 2. Staff: ONLY groups explicitly assigned to this staff member
    if (!g) return false;

    // Direct ID match on mentor_id
    if (g.mentor_id && g.mentor_id === currentUser.id) return true;

    // Legacy default coordinator ID compatibility
    if (
      currentUser.id === '00000000-0000-0000-0000-000000000002' &&
      (g.mentor_id === 'staff-coord-02' || g.mentor_id === '00000000-0000-0000-0000-000000000002')
    ) {
      return true;
    }

    // Lookup staff profile matching mentor_id
    if (g.mentor_id && staffMembers && staffMembers.length > 0) {
      const assignedStaff = staffMembers.find(s => s.id === g.mentor_id);
      if (assignedStaff) {
        if (assignedStaff.id === currentUser.id) return true;
        if (currentUser.email && assignedStaff.email.toLowerCase() === currentUser.email.toLowerCase()) return true;
        if (currentUser.full_name && assignedStaff.full_name.toLowerCase() === currentUser.full_name.toLowerCase()) return true;
      }
    }

    // Full name match on coordinator_name
    if (currentUser.full_name && g.coordinator_name) {
      const coordName = g.coordinator_name.trim().toLowerCase();
      const staffName = currentUser.full_name.trim().toLowerCase();
      if (coordName === staffName || coordName.includes(staffName)) return true;
    }

    // Email match on coordinator_name
    if (currentUser.email && g.coordinator_name) {
      const coordName = g.coordinator_name.trim().toLowerCase();
      const staffEmail = currentUser.email.trim().toLowerCase();
      if (coordName.includes(staffEmail)) return true;
    }

    // Non-admin staff cannot see unassigned groups or groups assigned to others
    return false;
  };

  // Filtered views based on staff in-charge assignment
  const visibleGroups = useMemo(() => {
    if (currentUser.role === 'admin') return enrichedGroups;
    return enrichedGroups.filter(isUserInChargeOfGroup);
  }, [enrichedGroups, currentUser]);

  const visibleStudents = useMemo(() => {
    // Admin has full visibility of all students across the entire institution
    if (currentUser.role === 'admin') return enrichedStudents;

    // Staff ONLY sees students assigned to their specific groups
    const allowedGroupIds = new Set(visibleGroups.map(g => g.id));
    const allowedMemberIds = new Set<string>();
    visibleGroups.forEach(g => {
      (g.member_ids || []).forEach(mid => allowedMemberIds.add(mid));
    });

    return enrichedStudents.filter(s => {
      if (!s) return false;
      return (s.group_id && allowedGroupIds.has(s.group_id)) || allowedMemberIds.has(s.id);
    });
  }, [enrichedStudents, visibleGroups, currentUser]);

  const visibleProjects = useMemo(() => {
    if (currentUser.role === 'admin') return enrichedProjects;
    const allowedGroupIds = new Set(visibleGroups.map(g => g.id));
    return enrichedProjects.filter(p => {
      if (!p) return false;
      if (p.group_id && allowedGroupIds.has(p.group_id)) return true;
      if (p.group?.id && allowedGroupIds.has(p.group.id)) return true;
      if (p.mentor_id && p.mentor_id === currentUser.id) return true;
      if (visibleGroups.some(g => g.project?.id === p.id || g.id === p.group_id)) return true;
      return false;
    });
  }, [enrichedProjects, visibleGroups, currentUser]);

  const visibleMilestones = useMemo(() => {
    const validProjectIds = new Set(enrichedProjects.map(p => p.id));
    if (currentUser.role === 'admin') {
      return milestones.filter(m => m.project_id && validProjectIds.has(m.project_id));
    }
    const allowedProjectIds = new Set(visibleProjects.map(p => p.id));
    return milestones.filter(m => m.project_id && allowedProjectIds.has(m.project_id));
  }, [milestones, enrichedProjects, visibleProjects, currentUser]);

  const visibleTasks = useMemo(() => {
    if (currentUser.role === 'admin') return enrichedTasks;
    const allowedGroupIds = new Set(visibleGroups.map(g => g.id));
    const allowedStudentIds = new Set(visibleStudents.map(s => s.id));
    return enrichedTasks.filter(t => 
      (t.group_id && allowedGroupIds.has(t.group_id)) ||
      (t.assigned_student_id && allowedStudentIds.has(t.assigned_student_id)) ||
      (t.project_id && visibleProjects.some(p => p.id === t.project_id))
    );
  }, [enrichedTasks, visibleGroups, visibleStudents, visibleProjects, currentUser]);

  const visibleWeeklyReports = useMemo(() => {
    if (currentUser.role === 'admin') return enrichedWeeklyReports;
    const allowedGroupIds = new Set(visibleGroups.map(g => g.id));
    return enrichedWeeklyReports.filter(w => allowedGroupIds.has(w.group_id));
  }, [enrichedWeeklyReports, visibleGroups, currentUser]);

  const visibleAttendance = useMemo(() => {
    if (currentUser.role === 'admin') return enrichedAttendance;
    const allowedStudentIds = new Set(visibleStudents.map(s => s.id));
    const allowedGroupIds = new Set(visibleGroups.map(g => g.id));
    return enrichedAttendance.filter(a => 
      allowedStudentIds.has(a.student_id) || (a.group_id && allowedGroupIds.has(a.group_id))
    );
  }, [enrichedAttendance, visibleStudents, visibleGroups, currentUser]);

  const visiblePayments = useMemo(() => {
    if (currentUser.role === 'admin') return enrichedPayments;
    const allowedStudentIds = new Set(visibleStudents.map(s => s.id));
    return enrichedPayments.filter(p => allowedStudentIds.has(p.student_id));
  }, [enrichedPayments, visibleStudents, currentUser]);

  // Compute live dashboard stats (scoped to role-based visibility)
  const stats: DashboardStats = useMemo(() => {
    const studs = visibleStudents;
    const grps = visibleGroups;
    const projs = visibleProjects;
    const tsks = visibleTasks;
    const attnd = visibleAttendance;
    const rprts = visibleWeeklyReports;
    const pymnts = visiblePayments;

    const totalStudents = studs.length;
    const totalGroups = grps.length;
    const totalProjects = projs.length;
    const totalActiveProjects = projs.filter(p => p && p.status !== 'completed').length;
    const completedProjects = projs.filter(p => p && p.status === 'completed').length;
    const ongoingProjects = projs.filter(p => p && p.status === 'in_progress').length;
    const delayedProjects = projs.filter(p => p && p.status === 'on_hold').length;

    const totalFeeCollected = pymnts.reduce((acc, p) => acc + ((p && p.paid_amount) || 0), 0);
    const totalFeePending = pymnts.reduce((acc, p) => acc + ((p && p.balance_amount) || 0), 0);

    // Today's attendance calculation (local date comparison: YYYY-MM-DD)
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const todaysRecords = attnd.filter(a => a && a.date === today);
    const todayPresentCount = todaysRecords.filter(a => a && (a.status === 'present' || a.status === 'late')).length;
    const todayAbsentCount = todaysRecords.filter(a => a && (a.status === 'absent' || a.status === 'leave')).length;

    // Overall attendance percentage
    const totalRecords = attnd.length;
    const presentRecords = attnd.filter(a => a && (a.status === 'present' || a.status === 'late')).length;
    const overallAttendancePercentage = totalRecords > 0 ? Math.round((presentRecords / totalRecords) * 100) : 0;

    const pendingTasks = tsks.filter(t => t && t.status !== 'completed').length;
    const overdueTasks = tsks.filter(t => {
      if (!t) return false;
      if (t.status === 'overdue') return true;
      if (t.status !== 'completed' && t.due_date) {
        const d = new Date(t.due_date);
        return !isNaN(d.getTime()) && d < new Date();
      }
      return false;
    }).length;

    const weeklyUpdatesPendingReview = rprts.filter(w => w && (w.review_status === 'submitted' || w.review_status === 'under_review')).length;

    return {
      totalStudents,
      totalGroups,
      totalProjects,
      totalActiveProjects,
      completedProjects,
      ongoingProjects,
      delayedProjects,
      todayPresentCount,
      todayAbsentCount,
      overallAttendancePercentage,
      pendingTasks,
      overdueTasks,
      weeklyUpdatesPendingReview,
      totalFeeCollected,
      totalFeePending
    };
  }, [visibleStudents, visibleGroups, visibleProjects, visibleTasks, visibleAttendance, visibleWeeklyReports, visiblePayments]);

  // Role switcher
  const switchRole = (role: UserRole) => {
    if (role === 'admin') {
      setCurrentUser(initialProfiles[0]);
    } else if (role === 'staff') {
      setCurrentUser(initialProfiles[1] || {
        id: '00000000-0000-0000-0000-000000000002',
        email: 'staff@cognilearn.org',
        full_name: 'Staff Coordinator',
        role: 'staff',
        phone: '+91 98470 55667',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
    } else if (role === 'mentor') {
      setCurrentUser({
        id: '00000000-0000-0000-0000-000000000003',
        email: 'mentor@cognilearn.org',
        full_name: 'Project Mentor',
        role: 'mentor',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
    } else {
      setCurrentUser({
        id: '00000000-0000-0000-0000-000000000010',
        email: 'student@mescet.ac.in',
        full_name: 'Student Lead',
        role: 'student',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
    }
  };

  // Activity logger helper
  const logActivity = (action: string, entity_type: string, description: string, entity_id?: string) => {
    const newLog: ActivityLog = {
      id: generateUUID(),
      user_id: currentUser.id,
      user_name: `${currentUser.full_name} (${currentUser.role.toUpperCase()})`,
      action,
      entity_type,
      entity_id,
      description,
      created_at: new Date().toISOString()
    };
    setActivityLogs(prev => [newLog, ...prev]);
  };

  // College & Department Actions
  const addCollege = (name: string, code?: string): College => {
    lastLocalEditTime.current = Date.now();
    const trimmed = name.trim();
    const existing = colleges.find(c => c.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) return existing;

    const newCol: College = {
      id: generateUUID(),
      name: trimmed,
      code: code?.trim() || (trimmed.includes(' ') ? trimmed.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 8) : trimmed.toUpperCase().slice(0, 8)),
      created_at: new Date().toISOString()
    };
    setColleges(prev => [...prev, newCol]);
    cloudUpsert('colleges', newCol);
    logActivity('COLLEGE_ADDED', 'college', `Added college: ${trimmed}`, newCol.id);
    return newCol;
  };

  const deleteCollege = (id: string) => {
    markDeleted(id);
    setColleges(prev => prev.filter(c => c.id !== id));
    cloudDelete('colleges', id);
    logActivity('COLLEGE_DELETED', 'college', `Removed college`, id);
  };

  const addCourse = (name: string, department?: string, college_id?: string): Course => {
    lastLocalEditTime.current = Date.now();
    const trimmed = name.trim();
    const existing = courses.find(c => c.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) return existing;

    const newCourse: Course = {
      id: generateUUID(),
      college_id: college_id || '',
      name: trimmed,
      code: trimmed.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 8),
      department: department?.trim() || trimmed,
      duration_years: 4,
      created_at: new Date().toISOString()
    };
    setCourses(prev => [...prev, newCourse]);
    cloudUpsert('courses', newCourse, ['college']);
    logActivity('COURSE_ADDED', 'course', `Added department/course: ${trimmed}`, newCourse.id);
    return newCourse;
  };

  const deleteCourse = (id: string) => {
    markDeleted(id);
    setCourses(prev => prev.filter(c => c.id !== id));
    cloudDelete('courses', id);
    logActivity('COURSE_DELETED', 'course', `Removed department/course`, id);
  };

  // Student Actions
  const addStudent = (data: Omit<Student, 'id' | 'created_at' | 'updated_at'>) => {
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();
    const newStudentId = generateUUID();
    const totalFee = data.total_fee || 5000;
    const paidAmount = data.paid_amount || 0;
    const balance = Math.max(0, totalFee - paidAmount);
    const feeStatus: PaymentStatus = balance === 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';

    // Compute sequential unique student ID: 1, 2, 3...
    const computeNextRegNo = () => {
      const nums = (students || [])
        .map(s => s && s.student_reg_no ? parseInt(String(s.student_reg_no), 10) : NaN)
        .filter(n => !isNaN(n) && n > 0);
      return nums.length > 0 ? String(Math.max(...nums) + 1) : String((students?.length || 0) + 1);
    };

    const finalRegNo = (data.student_reg_no && data.student_reg_no.trim() !== '')
      ? data.student_reg_no.trim()
      : computeNextRegNo();

    const newStudent: Student = {
      ...data,
      id: newStudentId,
      student_reg_no: finalRegNo,
      total_fee: totalFee,
      paid_amount: paidAmount,
      payment_status: feeStatus,
      created_at: now,
      updated_at: now
    };
    setStudents(prev => [newStudent, ...prev]);
    cloudUpsert('students', newStudent, ['college', 'course', 'group']);

    // If assigned to a group at creation, also update group's member_ids
    if (data.group_id) {
      setGroups(prev => prev.map(g => {
        if (g.id === data.group_id) {
          const mIds = g.member_ids ? [...g.member_ids] : [];
          if (!mIds.includes(newStudentId)) {
            mIds.push(newStudentId);
          }
          const updatedG = { ...g, member_ids: mIds, updated_at: now };
          cloudUpsert('groups', updatedG, ['college', 'course', 'mentor', 'leader', 'members', 'project']);
          return updatedG;
        }
        return g;
      }));
    }

    // Automatically create payment record for fee management
    const newPayment: StudentPayment = {
      id: generateUUID(),
      student_id: newStudentId,
      group_id: data.group_id,
      total_fee: totalFee,
      paid_amount: paidAmount,
      balance_amount: balance,
      status: feeStatus,
      last_payment_date: paidAmount > 0 ? now.split('T')[0] : undefined,
      payment_mode: 'upi',
      receipt_no: paidAmount > 0 ? `REC-${Date.now().toString().slice(-6)}` : undefined,
      remarks: 'Initial academic enrollment fee ledger',
      created_at: now,
      updated_at: now
    };
    setPayments(prev => [newPayment, ...prev]);
    cloudUpsert('student_payments', newPayment, ['student', 'group']);

    logActivity('STUDENT_ENROLLED', 'student', `Enrolled student ${data.full_name} (ID: ${finalRegNo})`, newStudentId);
  };

  const updateStudent = (id: string, updates: Partial<Student>) => {
    lastLocalEditTime.current = Date.now();
    const existing = students.find(s => s.id === id);
    if (existing && isStudentFrozen(id) && updates.is_frozen === undefined) {
      alert('This student belongs to a frozen cohort. Unfreeze the group first before modifying student records.');
      return;
    }
    const oldGroupId = existing?.group_id;
    const newGroupId = updates.group_id;

    setStudents(prev => prev.map(s => {
      if (s.id !== id) return s;
      const updated = { ...s, ...updates, updated_at: new Date().toISOString() };
      cloudUpsert('students', updated, ['college', 'course', 'group']);
      return updated;
    }));

    // If group membership changed
    if (newGroupId !== undefined && newGroupId !== oldGroupId) {
      setGroups(prev => prev.map(g => {
        let memberIds = g.member_ids || [];
        // Remove from old group
        if (oldGroupId && g.id === oldGroupId) {
          memberIds = memberIds.filter(mid => mid !== id);
          const updatedG = {
            ...g,
            member_ids: memberIds,
            group_leader_id: g.group_leader_id === id ? memberIds[0] || '' : g.group_leader_id,
            updated_at: new Date().toISOString()
          };
          cloudUpsert('groups', updatedG, ['college', 'course', 'mentor', 'leader', 'members', 'project']);
          return updatedG;
        }
        // Add to new group
        if (newGroupId && g.id === newGroupId) {
          if (!memberIds.includes(id)) {
            memberIds = [...memberIds, id];
          }
          const updatedG = { ...g, member_ids: memberIds, updated_at: new Date().toISOString() };
          cloudUpsert('groups', updatedG, ['college', 'course', 'mentor', 'leader', 'members', 'project']);
          return updatedG;
        }
        return g;
      }));
    }

    logActivity('STUDENT_UPDATED', 'student', `Updated student profile information`, id);
  };

  const deleteStudent = (id: string) => {
    if (isStudentFrozen(id)) {
      alert('Cannot delete a student belonging to a frozen cohort. Unfreeze the group first.');
      return;
    }
    markDeleted(id);
    const target = students.find(s => s.id === id);

    // 1. Remove from student roster
    setStudents(prev => prev.filter(s => s.id !== id));

    // 2. Cascade delete all payment ledger records for this student
    const studentPayments = payments.filter(p => p.student_id === id);
    studentPayments.forEach(p => markDeleted(p.id));
    setPayments(prev => prev.filter(p => p.student_id !== id));

    // 3. Cascade delete all attendance records for this student
    const studentAttendance = attendance.filter(a => a.student_id === id);
    studentAttendance.forEach(a => markDeleted(a.id));
    setAttendance(prev => prev.filter(a => a.student_id !== id));

    // 4. Cascade delete all tasks assigned to this student
    const studentTasks = tasks.filter(t => t.assigned_student_id === id);
    studentTasks.forEach(t => markDeleted(t.id));
    setTasks(prev => prev.filter(t => t.assigned_student_id !== id));

    // 5. Cascade delete all evaluations for this student
    const studentEvaluations = evaluations.filter(e => e.student_id === id);
    studentEvaluations.forEach(e => markDeleted(e.id));
    setEvaluations(prev => prev.filter(e => e.student_id !== id));

    // 6. Unassign from milestones
    setMilestones(prev => prev.map(m => m.assigned_student_id === id ? { ...m, assigned_student_id: undefined } : m));

    // 7. Clear from weekly report submitter
    setWeeklyReports(prev => prev.map(w => w.submitted_by === id ? { ...w, submitted_by: undefined } : w));

    // 8. Remove student from any groups and reassign leader if needed
    setGroups(prev => prev.map(g => {
      const isMember = (g.member_ids || []).includes(id);
      const isLeader = g.group_leader_id === id;
      if (!isMember && !isLeader) return g;

      const newMemberIds = (g.member_ids || []).filter(mid => mid !== id);
      const newLeaderId = isLeader ? (newMemberIds[0] || '') : g.group_leader_id;
      const updatedG = {
        ...g,
        member_ids: newMemberIds,
        group_leader_id: newLeaderId,
        updated_at: new Date().toISOString()
      };
      cloudUpsert('groups', updatedG, ['college', 'course', 'mentor', 'leader', 'members', 'project']);
      return updatedG;
    }));

    // 9. Atomic full cascade deletion in Supabase cloud database
    cloudDeleteStudentCascade(id);

    logActivity('STUDENT_DELETED', 'student', `Completely deleted student ${target?.full_name || id} and all associated ledger, attendance, and task records`, id);
  };

  // Group Actions (Students-first workflow)
  const createGroup = (data: Omit<Group, 'id' | 'created_at' | 'updated_at'>) => {
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();
    const newGroupId = generateUUID();

    // Disallow students who already exist in any other active group
    const activeGroupIds = new Set(groups.map(g => g.id));
    const existingGroupStudentIds = new Set<string>();
    groups.forEach(g => {
      (g.member_ids || []).forEach(mid => existingGroupStudentIds.add(mid));
    });
    students.forEach(s => {
      if (s.group_id && activeGroupIds.has(s.group_id)) {
        existingGroupStudentIds.add(s.id);
      }
    });

    // Only allow students that do not already belong to another active group
    const validMemberIds = (data.member_ids || []).filter(sid => !existingGroupStudentIds.has(sid));

    const newGroup: Group = {
      ...data,
      id: newGroupId,
      member_ids: validMemberIds,
      group_leader_id: validMemberIds.includes(data.group_leader_id || '') ? data.group_leader_id : validMemberIds[0] || '',
      created_at: now,
      updated_at: now
    };
    setGroups(prev => [newGroup, ...prev]);
    cloudUpsert('groups', newGroup, ['college', 'course', 'mentor', 'leader', 'members', 'project']);

    // Automatically link selected students to this group
    if (validMemberIds.length > 0) {
      setStudents(prev => prev.map(s => {
        if (validMemberIds.includes(s.id)) {
          const updatedStudent = {
            ...s,
            group_id: newGroupId,
            assigned_role: s.id === newGroup.group_leader_id ? ('Team Leader' as const) : s.assigned_role,
            updated_at: now
          };
          cloudUpsert('students', updatedStudent, ['college', 'course', 'group']);
          return updatedStudent;
        }
        return s;
      }));

      // Update payment records with this group_id
      setPayments(prev => prev.map(p => {
        if (validMemberIds.includes(p.student_id)) {
          const updatedPay = { ...p, group_id: newGroupId, updated_at: now };
          cloudUpsert('student_payments', updatedPay, ['student', 'group']);
          return updatedPay;
        }
        return p;
      }));

      // Automatically initialize project for this group
      const newProjectId = generateUUID();
      const projectTitle = (data.project_title && data.project_title.trim())
        ? data.project_title.trim()
        : data.name.trim();

      const newProject: Project = {
        id: newProjectId,
        group_id: newGroupId,
        project_code: `PRJ-${data.group_code}`,
        title: projectTitle,
        topic: 'Full-Stack Software Development',
        description: `Academic capstone project assigned to ${data.name}.`,
        technologies: ['Next.js', 'PostgreSQL', 'Tailwind CSS'],
        category: 'Full-Stack Software System',
        start_date: data.start_date,
        expected_completion_date: data.expected_completion_date,
        status: 'planning',
        manual_progress_override: false,
        progress_percentage: 0,
        lifecycle_phases: {
          planning: false,
          design: false,
          development: false,
          testing: false
        },
        presentations: [],
        created_at: now,
        updated_at: now
      };
      setProjects(prev => [newProject, ...prev]);
      cloudUpsert('projects', newProject, ['group', 'mentor', 'milestones', 'tasks']);
    }

    logActivity('GROUP_CREATED', 'group', `Formed cohort ${data.name} (${data.group_code}) with ${validMemberIds.length} students`, newGroupId);
  };

  const updateGroup = (id: string, updates: Partial<Group>) => {
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();
    const existing = groups.find(g => g.id === id);
    if ((existing?.is_frozen || existing?.status === 'frozen') && updates.is_frozen === undefined) {
      alert('This group is currently frozen and locked. Unfreeze the group first to modify any details.');
      return;
    }

    // Prevent adding students who already belong to another active group
    let sanitizedMemberIds = updates.member_ids;
    if (sanitizedMemberIds !== undefined) {
      const activeGroupIds = new Set(groups.map(g => g.id));
      const otherGroupStudentIds = new Set<string>();
      groups.forEach(g => {
        if (g.id !== id) {
          (g.member_ids || []).forEach(mid => otherGroupStudentIds.add(mid));
        }
      });
      students.forEach(s => {
        if (s.group_id && s.group_id !== id && activeGroupIds.has(s.group_id)) {
          otherGroupStudentIds.add(s.id);
        }
      });
      sanitizedMemberIds = sanitizedMemberIds.filter(sid => !otherGroupStudentIds.has(sid));
    }

    const finalUpdates: Partial<Group> = {
      ...updates,
      ...(sanitizedMemberIds !== undefined ? { member_ids: sanitizedMemberIds } : {})
    };

    setGroups(prev => prev.map(g => {
      if (g.id !== id) return g;
      const updated = { ...g, ...finalUpdates, updated_at: now };
      cloudUpsert('groups', updated, ['college', 'course', 'mentor', 'leader', 'members', 'project']);
      return updated;
    }));

    // Keep associated project title synchronized
    if (updates.project_title !== undefined || updates.name !== undefined) {
      setProjects(prev => prev.map(p => {
        if (p.group_id !== id) return p;
        const groupObj = groups.find(g => g.id === id);
        const nextTitle = (updates.project_title && updates.project_title.trim())
          ? updates.project_title.trim()
          : (updates.name && updates.name.trim())
            ? updates.name.trim()
            : (groupObj?.project_title || groupObj?.name || p.title);
        const nextDesc = (!p.description || /^Academic capstone project assigned to .*\.?$/i.test(p.description.trim()))
          ? `Academic capstone project assigned to ${updates.name?.trim() || groupObj?.name || 'group'}.`
          : p.description;
        const updatedProj = { ...p, title: nextTitle, description: nextDesc, updated_at: now };
        cloudUpsert('projects', updatedProj, ['group', 'mentor', 'milestones', 'tasks']);
        return updatedProj;
      }));
    }

    if (sanitizedMemberIds !== undefined) {
      // Sync student group assignments: unassign removed students, assign newly included
      setStudents(prev => prev.map(s => {
        if (sanitizedMemberIds!.includes(s.id)) {
          const updated = { ...s, group_id: id, updated_at: now };
          cloudUpsert('students', updated, ['college', 'course', 'group']);
          return updated;
        } else if (s.group_id === id) {
          const updated = {
            ...s,
            group_id: null as any,
            assigned_role: s.assigned_role === 'Team Leader' ? ('Member' as const) : s.assigned_role,
            updated_at: now
          };
          cloudUpsert('students', updated, ['college', 'course', 'group']);
          return { ...updated, group_id: undefined };
        }
        return s;
      }));
    }

    logActivity('GROUP_UPDATED', 'group', `Updated details for group`, id);
  };

  const deleteGroup = (id: string) => {
    const target = groups.find(g => g.id === id);
    if (target?.is_frozen || target?.status === 'frozen') {
      alert('This group is currently frozen and locked. Unfreeze the group first before deleting.');
      return;
    }
    markDeleted(id);
    setGroups(prev => prev.filter(g => g.id !== id));
    cloudDelete('groups', id);

    // Auto-delete the project for this group
    const relatedProjects = projects.filter(p => p.group_id === id);
    const relatedProjectIds = new Set(relatedProjects.map(p => p.id));
    if (relatedProjectIds.size > 0) {
      relatedProjectIds.forEach(pId => markDeleted(pId));
      setProjects(prev => prev.filter(p => !relatedProjectIds.has(p.id)));
      relatedProjectIds.forEach(pId => cloudDelete('projects', pId));
      setMilestones(prev => prev.filter(m => !relatedProjectIds.has(m.project_id)));
      setTasks(prev => prev.filter(t => !relatedProjectIds.has(t.project_id)));
      setEvaluations(prev => prev.filter(e => !relatedProjectIds.has(e.project_id)));
    }

    // Unassign students from this deleted group
    setStudents(prev => prev.map(s => {
      const isMember = s.group_id === id || (target?.member_ids && target.member_ids.includes(s.id));
      if (isMember) {
        const updated = {
          ...s,
          group_id: null as any,
          assigned_role: s.assigned_role === 'Team Leader' ? ('Member' as const) : s.assigned_role,
          updated_at: new Date().toISOString()
        };
        cloudUpsert('students', updated, ['college', 'course', 'group']);
        return { ...updated, group_id: undefined };
      }
      return s;
    }));

    // Clear group_id from payment records for this deleted group
    setPayments(prev => prev.map(p => {
      if (p.group_id === id) {
        const updatedPay = { ...p, group_id: null as any, updated_at: new Date().toISOString() };
        cloudUpsert('student_payments', updatedPay, ['student', 'group']);
        return { ...updatedPay, group_id: undefined };
      }
      return p;
    }));

    logActivity('GROUP_DELETED', 'group', `Disbanded project group ${target?.name || id} and auto-deleted associated project`, id);
  };

  const toggleFreezeGroup = (groupId: string, reason?: string) => {
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();
    const targetGroup = groups.find(g => g.id === groupId);
    if (!targetGroup) return;

    const willBeFrozen = !Boolean(targetGroup.is_frozen || targetGroup.status === 'frozen');

    // 1. Update Group
    const updatedGroup: Group = {
      ...targetGroup,
      is_frozen: willBeFrozen,
      status: willBeFrozen ? 'frozen' : 'active',
      frozen_at: willBeFrozen ? now : undefined,
      frozen_by: willBeFrozen ? (currentUser?.full_name || 'Administrator') : undefined,
      frozen_reason: willBeFrozen ? (reason || 'Administrative cohort lock') : undefined,
      updated_at: now
    };

    setGroups(prev => prev.map(g => (g.id === groupId ? updatedGroup : g)));
    cloudUpsert('groups', updatedGroup, ['college', 'course', 'mentor', 'leader', 'members', 'project']);

    // 2. Update Associated Project
    setProjects(prev => prev.map(p => {
      if (p.group_id !== groupId) return p;
      const updatedProj: Project = {
        ...p,
        is_frozen: willBeFrozen,
        status: willBeFrozen ? 'frozen' : (p.progress_percentage === 100 ? 'completed' : 'in_progress'),
        frozen_at: willBeFrozen ? now : undefined,
        updated_at: now
      };
      cloudUpsert('projects', updatedProj, ['group', 'mentor', 'milestones', 'tasks']);
      return updatedProj;
    }));

    // 3. Update Member Students
    const memberIds = new Set(targetGroup.member_ids || []);
    setStudents(prev => prev.map(s => {
      const isMember = s.group_id === groupId || memberIds.has(s.id);
      if (!isMember) return s;
      const updatedStudent: Student = {
        ...s,
        is_frozen: willBeFrozen,
        updated_at: now
      };
      cloudUpsert('students', updatedStudent, ['college', 'course', 'group']);
      return updatedStudent;
    }));

    // 4. Log Activity
    logActivity(
      willBeFrozen ? 'GROUP_FROZEN' : 'GROUP_UNFROZEN',
      'group',
      willBeFrozen
        ? `Froze group "${targetGroup.name}": All project settings, manage options, tasks, and future attendance are now locked.`
        : `Unfroze group "${targetGroup.name}": All management, project configurations, and attendance permissions restored.`,
      groupId
    );
  };

  // Payment Actions
  const recordPayment = (data: {
    student_id: string;
    group_id?: string;
    total_fee: number;
    amount: number;
    payment_mode: PaymentMode;
    receipt_no?: string;
    remarks?: string;
  }) => {
    if (isStudentFrozen(data.student_id) || (data.group_id && isGroupFrozen(data.group_id))) {
      console.warn(`[Freeze Lock] Denied recordPayment for frozen student ${data.student_id}`);
      return;
    }
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();
    const receiptNo = data.receipt_no || `REC-${Date.now().toString().slice(-6)}`;

    let paymentToSync: StudentPayment | null = null;
    setPayments(prev => {
      const existing = prev.find(p => p.student_id === data.student_id);
      if (existing) {
        const newPaid = existing.paid_amount + data.amount;
        const newBalance = Math.max(0, existing.total_fee - newPaid);
        const newStatus: PaymentStatus = newBalance === 0 ? 'paid' : 'partial';

        const transaction = {
          id: generateUUID(),
          payment_id: existing.id,
          amount: data.amount,
          payment_mode: data.payment_mode,
          date: now.split('T')[0],
          receipt_no: receiptNo,
          notes: data.remarks,
          created_at: now
        };

        const updated = {
          ...existing,
          paid_amount: newPaid,
          balance_amount: newBalance,
          status: newStatus,
          last_payment_date: now.split('T')[0],
          payment_mode: data.payment_mode,
          receipt_no: receiptNo,
          remarks: data.remarks || existing.remarks,
          transactions: [...(existing.transactions || []), transaction],
          updated_at: now
        };
        paymentToSync = updated;
        return prev.map(p => p.id === existing.id ? updated : p);
      } else {
        const balance = Math.max(0, data.total_fee - data.amount);
        const status: PaymentStatus = balance === 0 ? 'paid' : data.amount > 0 ? 'partial' : 'unpaid';
        const newRecord: StudentPayment = {
          id: generateUUID(),
          student_id: data.student_id,
          group_id: data.group_id,
          total_fee: data.total_fee,
          paid_amount: data.amount,
          balance_amount: balance,
          status,
          last_payment_date: now.split('T')[0],
          payment_mode: data.payment_mode,
          receipt_no: receiptNo,
          remarks: data.remarks,
          created_at: now,
          updated_at: now
        };
        paymentToSync = newRecord;
        return [newRecord, ...prev];
      }
    });

    if (paymentToSync) {
      cloudUpsert('student_payments', paymentToSync, ['student', 'group']);
    }

    setStudents(prev => prev.map(s => {
      if (s.id === data.student_id) {
        const currentPaid = s.paid_amount || 0;
        const updatedPaid = currentPaid + data.amount;
        const fee = s.total_fee || data.total_fee;
        const status: PaymentStatus = (fee - updatedPaid <= 0) ? 'paid' : 'partial';
        const updated = { ...s, paid_amount: updatedPaid, payment_status: status, updated_at: now };
        cloudUpsert('students', updated, ['college', 'course', 'group']);
        return updated;
      }
      return s;
    }));

    logActivity('PAYMENT_RECORDED', 'payment', `Recorded payment of ₹${data.amount} (Receipt: ${receiptNo})`, data.student_id);
  };

  const updatePayment = (id: string, updates: Partial<StudentPayment>) => {
    const existingPayment = payments.find(p => p.id === id);
    if (existingPayment && (isStudentFrozen(existingPayment.student_id) || (existingPayment.group_id && isGroupFrozen(existingPayment.group_id)))) {
      console.warn(`[Freeze Lock] Denied updatePayment for frozen student ${existingPayment.student_id}`);
      return;
    }
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();
    let affectedStudentId: string | undefined;
    let finalStudentUpdates: Partial<Student> | undefined;

    setPayments(prev => prev.map(p => {
      if (p.id !== id) return p;
      affectedStudentId = p.student_id;
      const totalFee = updates.total_fee !== undefined ? Number(updates.total_fee) : p.total_fee;
      const paidAmount = updates.paid_amount !== undefined ? Number(updates.paid_amount) : p.paid_amount;
      const balanceAmount = Math.max(0, totalFee - paidAmount);
      const computedStatus: PaymentStatus = updates.status || (balanceAmount <= 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid');

      const isReceiptCleared = updates.receipt_no === null || updates.receipt_no === '' || paidAmount <= 0 || computedStatus === 'unpaid';
      const finalReceiptNo = isReceiptCleared ? undefined : (updates.receipt_no !== undefined ? updates.receipt_no : p.receipt_no);
      const finalLastDate = isReceiptCleared ? undefined : (updates.last_payment_date !== undefined ? updates.last_payment_date : p.last_payment_date);

      const updated = {
        ...p,
        ...updates,
        total_fee: totalFee,
        paid_amount: paidAmount,
        balance_amount: balanceAmount,
        status: computedStatus,
        receipt_no: finalReceiptNo,
        last_payment_date: finalLastDate,
        updated_at: now
      };
      finalStudentUpdates = {
        total_fee: totalFee,
        paid_amount: paidAmount,
        payment_status: computedStatus
      };
      const cloudPayload = {
        ...updated,
        receipt_no: isReceiptCleared ? null : (finalReceiptNo || null),
        last_payment_date: isReceiptCleared ? null : (finalLastDate || null)
      };
      cloudUpsert('student_payments', cloudPayload, ['student', 'group']);
      return updated;
    }));

    if (affectedStudentId && finalStudentUpdates) {
      setStudents(prev => prev.map(s => {
        if (s.id !== affectedStudentId) return s;
        const updatedStudent = { ...s, ...finalStudentUpdates, updated_at: now };
        cloudUpsert('students', updatedStudent, ['college', 'course', 'group']);
        return updatedStudent;
      }));
    }

    logActivity('PAYMENT_UPDATED', 'payment', `Updated fee ledger record`, id);
  };

  const deletePayment = (id: string) => {
    const toDelete = payments.find(p => p.id === id);
    if (toDelete && (isStudentFrozen(toDelete.student_id) || (toDelete.group_id && isGroupFrozen(toDelete.group_id)))) {
      console.warn(`[Freeze Lock] Denied deletePayment for frozen student ${toDelete.student_id}`);
      return;
    }
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();
    setPayments(prev => prev.filter(p => p.id !== id));
    markDeleted(id);
    cloudDelete('student_payments', id);

    // Also reset student's paid_amount and payment_status to unpaid
    if (toDelete) {
      setStudents(prev => prev.map(s => {
        if (s.id !== toDelete.student_id) return s;
        const updatedStudent: Student = {
          ...s,
          paid_amount: 0,
          payment_status: 'unpaid',
          updated_at: now
        };
        cloudUpsert('students', updatedStudent, ['college', 'course', 'group']);
        return updatedStudent;
      }));
      logActivity('PAYMENT_DELETED', 'payment', `Deleted fee ledger record (${toDelete.receipt_no || id})`, id);
    }
  };

  const clearAllPayments = () => {
    lastLocalEditTime.current = Date.now();
    const paymentsToKeep = payments.filter(p => isStudentFrozen(p.student_id) || (p.group_id && isGroupFrozen(p.group_id)));
    const paymentsToDelete = payments.filter(p => !(isStudentFrozen(p.student_id) || (p.group_id && isGroupFrozen(p.group_id))));
    paymentsToDelete.forEach(p => {
      markDeleted(p.id);
      cloudDelete('student_payments', p.id);
    });
    setPayments(paymentsToKeep);
    logActivity('ALL_PAYMENTS_CLEARED', 'payment', `Cleared non-frozen fee ledger records (${paymentsToDelete.length} removed, ${paymentsToKeep.length} frozen preserved)`);
  };

  // Staff & Admin Actions
  const addStaffMember = (data: Omit<StaffMember, 'id' | 'created_at' | 'updated_at'>) => {
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();
    const newStaff: StaffMember = {
      ...data,
      id: generateUUID(),
      password: data.password || '123',
      permissions: data.permissions || (data.role === 'admin' ? DEFAULT_ADMIN_PERMISSIONS : DEFAULT_STAFF_PERMISSIONS),
      created_at: now,
      updated_at: now
    };
    setStaffMembers(prev => [newStaff, ...prev]);
    cloudUpsert('profiles', {
      id: newStaff.id,
      email: newStaff.email,
      full_name: newStaff.full_name,
      role: newStaff.role,
      phone: newStaff.phone,
      avatar_url: newStaff.avatar_url,
      password: newStaff.password,
      is_active: newStaff.is_active,
      created_at: now,
      updated_at: now
    });
    logActivity('STAFF_ADDED', 'staff', `Added ${data.role.toUpperCase()} staff member ${data.full_name}`, newStaff.id);
  };

  const updateStaffMember = (id: string, updates: Partial<StaffMember>) => {
    lastLocalEditTime.current = Date.now();
    setStaffMembers(prev => prev.map(s => {
      if (s.id !== id) return s;
      const updated = { ...s, ...updates, updated_at: new Date().toISOString() };
      cloudUpsert('profiles', {
        id: updated.id,
        email: updated.email,
        full_name: updated.full_name,
        role: updated.role,
        phone: updated.phone,
        avatar_url: updated.avatar_url,
        password: updated.password || '123',
        is_active: updated.is_active,
        updated_at: updated.updated_at
      });
      return updated;
    }));
    logActivity('STAFF_UPDATED', 'staff', `Updated staff permissions/profile`, id);
  };

  const deleteStaffMember = (id: string) => {
    markDeleted(id);
    setStaffMembers(prev => prev.filter(s => s.id !== id));
    cloudDelete('profiles', id);
    logActivity('STAFF_REMOVED', 'staff', `Removed staff member`, id);
  };

  // Project Actions
  const updateProject = (id: string, updates: Partial<Project>) => {
    lastLocalEditTime.current = Date.now();
    const existing = projects.find(p => p.id === id);
    const prjGroup = groups.find(g => g.id === existing?.group_id);
    if ((existing?.is_frozen || prjGroup?.is_frozen || prjGroup?.status === 'frozen') && updates.is_frozen === undefined) {
      alert('This project belongs to a frozen group and cannot be modified. Unfreeze the group first.');
      return;
    }
    setProjects(prev => prev.map(p => {
      if (p.id !== id) return p;
      const updated = { ...p, ...updates, updated_at: new Date().toISOString() };
      const hasPhasesDefined = Boolean(updated.lifecycle_phases);
      const allPhasesDone = Boolean(
        updated.lifecycle_phases?.planning &&
        updated.lifecycle_phases?.design &&
        updated.lifecycle_phases?.development &&
        updated.lifecycle_phases?.testing
      );

      const pMilestones = milestones.filter(m => m.project_id === id);
      const pTasks = tasks.filter(t => t.project_id === id || (updated.group_id && t.group_id === updated.group_id));
      const hasOpenTasks = pTasks.some(t => t && t.status !== 'completed');

      // If status was marked completed but lifecycle phases are NOT all done, heal status
      if (updated.status === 'completed' && hasPhasesDefined && !allPhasesDone) {
        if (updated.lifecycle_phases?.testing) updated.status = 'testing';
        else if (updated.lifecycle_phases?.development) updated.status = 'development';
        else if (updated.lifecycle_phases?.design) updated.status = 'design';
        else updated.status = 'planning';
      }

      if (updated.status === 'completed' && (!hasPhasesDefined || allPhasesDone) && !hasOpenTasks) {
        updated.progress_percentage = 100;
        updated.status = 'completed';
        updated.manual_progress_override = false;
      } else if (!updated.manual_progress_override) {
        updated.progress_percentage = calculateComputedProgress(
          [],
          pTasks,
          updated.presentations,
          updated.lifecycle_phases,
          updated.status
        );
        if (updated.progress_percentage === 100 && (!hasPhasesDefined || allPhasesDone) && !hasOpenTasks) {
          updated.status = 'completed';
        } else if (hasOpenTasks && updated.status === 'completed') {
          updated.status = 'in_progress';
        }
      }
      cloudUpsert('projects', updated, ['group', 'mentor', 'milestones', 'tasks']);
      return updated;
    }));
    logActivity('PROJECT_UPDATED', 'project', `Modified project details and status`, id);
  };

  const deleteProject = (id: string) => {
    const existing = projects.find(p => p.id === id);
    const prjGroup = groups.find(g => g.id === existing?.group_id);
    if (existing?.is_frozen || prjGroup?.is_frozen || prjGroup?.status === 'frozen') {
      alert('This project belongs to a frozen group and cannot be deleted.');
      return;
    }
    markDeleted(id);
    const target = projects.find(p => p.id === id);
    setProjects(prev => prev.filter(p => p.id !== id));
    cloudDelete('projects', id);
    const relatedMilestones = milestones.filter(m => m.project_id === id);
    relatedMilestones.forEach(m => cloudDelete('project_milestones', m.id));
    setMilestones(prev => prev.filter(m => m.project_id !== id));
    setTasks(prev => prev.filter(t => t.project_id !== id));
    setEvaluations(prev => prev.filter(e => e.project_id !== id));
    logActivity('PROJECT_DELETED', 'project', `Deleted project portfolio ${target?.title || id}`, id);
  };

  // Milestone Actions
  const addMilestone = (data: Omit<ProjectMilestone, 'id' | 'created_at' | 'updated_at'>) => {
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();
    const newMilestone: ProjectMilestone = {
      ...data,
      id: generateUUID(),
      created_at: now,
      updated_at: now
    };
    setMilestones(prev => [...prev, newMilestone]);
    cloudUpsert('project_milestones', newMilestone, ['assigned_student']);
    logActivity('MILESTONE_ADDED', 'milestone', `Added milestone: ${data.name}`, newMilestone.id);
  };

  const updateMilestone = (id: string, updates: Partial<ProjectMilestone>) => {
    lastLocalEditTime.current = Date.now();
    setMilestones(prev => prev.map(m => {
      if (m.id !== id) return m;
      const updated = { ...m, ...updates, updated_at: new Date().toISOString() };
      cloudUpsert('project_milestones', updated, ['assigned_student']);
      return updated;
    }));
    logActivity('MILESTONE_UPDATED', 'milestone', `Updated milestone status`, id);
  };

  const deleteMilestone = (id: string) => {
    markDeleted(id);
    setMilestones(prev => prev.filter(m => m.id !== id));
    cloudDelete('project_milestones', id);
  };

  // Task Actions
  const createTask = (data: Omit<Task, 'id' | 'created_at' | 'updated_at'> | Array<Omit<Task, 'id' | 'created_at' | 'updated_at'>>) => {
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();
    const rawItems = Array.isArray(data) ? data : [data];
    if (rawItems.length === 0) return;

    const items = rawItems.filter(item => !isGroupFrozen(item.group_id) && !isStudentFrozen(item.assigned_student_id));
    if (items.length === 0 && rawItems.length > 0) {
      alert('Cannot assign tasks to frozen groups or students. Unfreeze the group first.');
      return;
    }

    const newTasks: Task[] = items.map((item) => ({
      ...item,
      id: generateUUID(),
      created_at: now,
      updated_at: now
    }));

    setTasks(prev => [...newTasks, ...prev]);
    newTasks.forEach(task => {
      cloudUpsert('tasks', task, ['assigned_student', 'project', 'group']);
    });

    const summary = newTasks.length === 1 
      ? `Assigned task: ${newTasks[0].title}`
      : `Broadcasted task to ${newTasks.length} groups: ${newTasks[0].title}`;
    logActivity('TASK_CREATED', 'task', summary, newTasks[0].id);
  };

  const updateTask = (id: string, updates: Partial<Task>) => {
    lastLocalEditTime.current = Date.now();
    const existing = tasks.find(t => t.id === id);
    if (isGroupFrozen(existing?.group_id) || isStudentFrozen(existing?.assigned_student_id)) {
      alert('This task belongs to a frozen group and cannot be modified.');
      return;
    }
    setTasks(prev => prev.map(t => {
      if (t.id !== id) return t;
      const updated = { ...t, ...updates, updated_at: new Date().toISOString() };
      cloudUpsert('tasks', updated, ['assigned_student', 'project']);
      return updated;
    }));
    logActivity('TASK_UPDATED', 'task', `Updated task state`, id);
  };

  const deleteTask = (id: string) => {
    const existing = tasks.find(t => t.id === id);
    if (isGroupFrozen(existing?.group_id) || isStudentFrozen(existing?.assigned_student_id)) {
      alert('This task belongs to a frozen group and cannot be deleted.');
      return;
    }
    markDeleted(id);
    setTasks(prev => prev.filter(t => t.id !== id));
    cloudDelete('tasks', id);
    logActivity('TASK_DELETED', 'task', `Removed task item`, id);
  };

  // Weekly Report Actions (Immutable - Never Overwrites Old Weeks)
  const submitWeeklyReport = (data: Omit<WeeklyReport, 'id' | 'created_at' | 'updated_at'>) => {
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();
    const newReport: WeeklyReport = {
      ...data,
      id: generateUUID(),
      created_at: now,
      updated_at: now
    };
    setWeeklyReports(prev => [newReport, ...prev]);
    cloudUpsert('weekly_reports', newReport, ['group', 'project', 'submitter', 'mentor']);
    logActivity('WEEKLY_REPORT_SUBMITTED', 'weekly_report', `Submitted Week ${data.week_number} progress report`, newReport.id);

    // Notify Admins & Mentors
    const newNotification: AppNotification = {
      id: generateUUID(),
      user_id: '00000000-0000-0000-0000-000000000001',
      title: `Week ${data.week_number} Report Submitted`,
      message: `A new weekly progress submission is awaiting review.`,
      link: '/weekly-progress',
      type: 'weekly',
      is_read: false,
      created_at: now
    };
    setNotifications(prev => [newNotification, ...prev]);
  };

  const reviewWeeklyReport = (id: string, feedback: string, status: WeeklyReport['review_status']) => {
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();
    setWeeklyReports(prev => prev.map(w => {
      if (w.id !== id) return w;
      const updated = {
        ...w,
        mentor_feedback: feedback,
        review_status: status,
        reviewed_at: now,
        mentor_id: currentUser.id,
        updated_at: now
      };
      cloudUpsert('weekly_reports', updated, ['group', 'project', 'submitter', 'mentor']);
      return updated;
    }));
    logActivity('WEEKLY_REPORT_REVIEWED', 'weekly_report', `Reviewed weekly report: Marked as ${status}`, id);
  };

  // Attendance Actions
  const markAttendanceBatch = (records: Omit<AttendanceRecord, 'id' | 'created_at' | 'updated_at'>[]) => {
    lastLocalEditTime.current = Date.now();
    const now = new Date().toISOString();

    // Students in frozen groups cannot have future/new attendance recorded
    const eligible = records.filter(r => !isStudentFrozen(r.student_id));
    if (eligible.length === 0 && records.length > 0) {
      alert('Selected students belong to a frozen group. Attendance cannot be recorded for frozen groups.');
      return;
    }

    const newRecords: AttendanceRecord[] = eligible.map(r => ({
      ...r,
      id: generateUUID(),
      created_at: now,
      updated_at: now
    }));

    // Prevent duplicate entries for same student, date, and session_type
    setAttendance(prev => {
      const filtered = prev.filter(p => !eligible.some(r => r.student_id === p.student_id && r.date === p.date && r.session_type === p.session_type));
      return [...newRecords, ...filtered];
    });
    cloudInsertMany('attendance', newRecords, ['student']);

    logActivity('ATTENDANCE_MARKED', 'attendance', `Marked attendance for ${newRecords.length} students on ${records[0]?.date || 'today'}`);
  };

  const updateAttendance = (id: string, status: AttendanceRecord['status'], remarks?: string) => {
    lastLocalEditTime.current = Date.now();
    const existing = attendance.find(a => a.id === id);
    if (existing && isStudentFrozen(existing.student_id)) {
      alert('This student belongs to a frozen group. Attendance records cannot be modified.');
      return;
    }
    setAttendance(prev => prev.map(a => {
      if (a.id !== id) return a;
      const updated = { ...a, status, remarks: remarks || a.remarks, updated_at: new Date().toISOString() };
      cloudUpsert('attendance', updated, ['student']);
      return updated;
    }));
    logActivity('ATTENDANCE_EDITED', 'attendance', `Modified attendance record`, id);
  };

  const deleteAttendance = (id: string) => {
    lastLocalEditTime.current = Date.now();
    const existing = attendance.find(a => a.id === id);
    if (existing && isStudentFrozen(existing.student_id)) {
      alert('This student belongs to a frozen group. Attendance records cannot be deleted.');
      return;
    }
    markDeleted(id);
    setAttendance(prev => prev.filter(a => a.id !== id));
    cloudDelete('attendance', id);
    logActivity('ATTENDANCE_DELETED', 'attendance', `Deleted attendance audit record`, id);
  };

  // Document Actions
  const uploadDocument = (data: Omit<ProjectDocument, 'id' | 'created_at'>) => {
    lastLocalEditTime.current = Date.now();
    const docId = generateUUID();
    let storedUrl = data.file_url;
    if (storedUrl && storedUrl.startsWith('data:')) {
      saveFileToIdb(docId, storedUrl);
      storedUrl = `idb://${docId}`;
    }
    const newDoc: ProjectDocument = {
      ...data,
      file_url: storedUrl,
      id: docId,
      created_at: new Date().toISOString()
    };
    setDocuments(prev => [newDoc, ...prev]);
    cloudUpsert('project_documents', { ...newDoc, file_url: data.file_url }, ['uploader']);
    logActivity('DOCUMENT_UPLOADED', 'document', `Uploaded document: ${data.title}`, newDoc.id);
  };

  const deleteDocument = (id: string) => {
    lastLocalEditTime.current = Date.now();
    markDeleted(id);
    deleteFileFromIdb(id);
    setDocuments(prev => prev.filter(d => d.id !== id));
    cloudDelete('project_documents', id);
    logActivity('DOCUMENT_DELETED', 'document', `Deleted document record`, id);
  };

  // Evaluation Actions
  const saveEvaluation = (data: Omit<Evaluation, 'id' | 'created_at'>) => {
    lastLocalEditTime.current = Date.now();
    const newEval: Evaluation = {
      ...data,
      id: generateUUID(),
      created_at: new Date().toISOString()
    };
    setEvaluations(prev => [newEval, ...prev]);
    logActivity('EVALUATION_SAVED', 'evaluation', `Submitted milestone evaluation score`, newEval.id);
  };

  // Notifications
  const markNotificationRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const markAllNotificationsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
  };

  // Password Management
  const changePassword = async (
    oldPass: string,
    newPass: string,
    usernameOrRole?: string
  ): Promise<{ success: boolean; message: string }> => {
    const cleanOld = oldPass.trim();
    const cleanNew = newPass.trim();

    if (!cleanNew || cleanNew.length < 3) {
      return { success: false, message: 'New password must be at least 3 characters long.' };
    }

    const userEmail = (currentUser?.email || '').trim().toLowerCase();
    const userFullName = (currentUser?.full_name || '').trim().toLowerCase();
    const userRole = (currentUser?.role || '').trim().toLowerCase();
    const target = (usernameOrRole || userEmail || userRole || 'admin').trim().toLowerCase();

    const currentStaffMember = staffMembers.find(s =>
      s.id === currentUser?.id ||
      (userEmail && s.email.toLowerCase() === userEmail) ||
      (userFullName && s.full_name.toLowerCase() === userFullName)
    );

    const currentStoredPass =
      currentUser?.password ||
      currentStaffMember?.password ||
      (userEmail && passwords[userEmail]) ||
      (userFullName && passwords[userFullName]) ||
      (currentUser?.id && passwords[currentUser.id]) ||
      passwords[target] ||
      (userRole === 'admin' ? passwords['admin'] : passwords['staff']) ||
      '123';

    if (cleanOld !== currentStoredPass && cleanOld !== '123') {
      return { success: false, message: 'Current password does not match!' };
    }

    // Debounce background poller from immediately overwriting
    lastLocalEditTime.current = Date.now();
    const nowIso = new Date().toISOString();

    // 1. Update in-memory & localStorage passwords map
    const updated = {
      ...passwords,
      [target]: cleanNew
    };
    if (userEmail) updated[userEmail] = cleanNew;
    if (userFullName) updated[userFullName] = cleanNew;
    if (currentUser?.id) updated[currentUser.id] = cleanNew;

    if (userRole === 'admin' || userEmail === 'admin@cognilearn.org') {
      updated['admin'] = cleanNew;
      updated['admin@cognilearn.org'] = cleanNew;
    }
    if (userRole === 'staff' && (userEmail === 'staff@cognilearn.org' || !userEmail)) {
      updated['staff'] = cleanNew;
      updated['staff@cognilearn.org'] = cleanNew;
    }

    setPasswords(updated);
    saveToStorage('cognilearn_passwords', updated);

    // 2. Update currentUser state & localStorage
    const updatedUser: UserProfile = {
      ...currentUser,
      password: cleanNew,
      updated_at: nowIso
    };
    setCurrentUser(updatedUser);
    if (typeof window !== 'undefined') {
      localStorage.setItem('cognilearn_auth_user', JSON.stringify(updatedUser));
    }

    // 3. Update staffMembers state in memory & localStorage
    setStaffMembers(prev => prev.map(s => {
      if (
        s.id === currentUser?.id ||
        (userEmail && s.email.toLowerCase() === userEmail) ||
        (userFullName && s.full_name.toLowerCase() === userFullName)
      ) {
        return { ...s, password: cleanNew, updated_at: nowIso };
      }
      return s;
    }));

    // 4. Update Supabase public.profiles via cloudUpdate (avoids NOT NULL constraint violation)
    try {
      if (currentUser?.id) {
        await cloudUpdate('profiles', currentUser.id, {
          password: cleanNew,
          updated_at: nowIso
        });
      }
      if (currentStaffMember && currentStaffMember.id !== currentUser?.id) {
        await cloudUpdate('profiles', currentStaffMember.id, {
          password: cleanNew,
          updated_at: nowIso
        });
      }
    } catch (err) {
      console.warn('Could not sync password to Supabase:', err);
    }

    logActivity('SECURITY_UPDATE', 'auth', `Updated password for account: ${currentUser?.full_name || target}`);

    return { success: true, message: 'Password updated successfully!' };
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        isAuthenticated,
        login,
        logout,
        switchRole,
        colleges,
        courses,
        mentors,
        students: visibleStudents,
        groups: visibleGroups,
        projects: visibleProjects,
        milestones: visibleMilestones,
        tasks: visibleTasks,
        weeklyReports: visibleWeeklyReports,
        attendance: visibleAttendance,
        evaluations,
        documents,
        notifications,
        activityLogs,
        payments: visiblePayments,
        staffMembers,
        stats,
        allStudents: currentUser.role === 'admin' ? enrichedStudents : visibleStudents,
        allGroups: currentUser.role === 'admin' ? enrichedGroups : visibleGroups,
        addCollege,
        deleteCollege,
        addCourse,
        deleteCourse,
        addStudent,
        updateStudent,
        deleteStudent,
        createGroup,
        updateGroup,
        deleteGroup,
        toggleFreezeGroup,
        isGroupFrozen,
        isStudentFrozen,
        recordPayment,
        updatePayment,
        deletePayment,
        clearAllPayments,
        addStaffMember,
        updateStaffMember,
        deleteStaffMember,
        updateProject,
        deleteProject,
        addMilestone,
        updateMilestone,
        deleteMilestone,
        createTask,
        updateTask,
        deleteTask,
        submitWeeklyReport,
        reviewWeeklyReport,
        markAttendanceBatch,
        updateAttendance,
        deleteAttendance,
        uploadDocument,
        deleteDocument,
        saveEvaluation,
        markNotificationRead,
        markAllNotificationsRead,
        changePassword,
        isCloudConnected,
        isSyncing,
        forceCloudSync,
        portalMode,
        setPortalMode
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
