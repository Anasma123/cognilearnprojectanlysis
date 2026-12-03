'use client';

import React, { useState, useMemo } from 'react';
import { useApp } from '@/lib/context/AppContext';
import { formatCurrencyIndian } from '@/lib/utils/formatters';
import { StatusBadge } from '@/components/common/StatusBadge';
import {
  TrendingUp,
  Users,
  CheckCircle2,
  CalendarCheck,
  IndianRupee,
  ChevronRight,
  Snowflake,
  Search
} from 'lucide-react';

export default function BatchProgressPage() {
  const { groups, students, tasks, attendance, payments, isGroupFrozen } = useApp();

  const [selectedBatchId, setSelectedBatchId] = useState<string>(groups[0]?.id || '');
  const [searchTerm, setSearchTerm] = useState('');

  const batchSummaries = useMemo(() => {
    return groups.map(batch => {
      const members = students.filter(
        s => s.group_id === batch.id || (batch.member_ids && batch.member_ids.includes(s.id))
      );
      const memberIds = new Set(members.map(m => m.id));
      const batchTasks = tasks.filter(
        t => t.group_id === batch.id || (t.assigned_student_id && memberIds.has(t.assigned_student_id))
      );
      const completedTasks = batchTasks.filter(t => t.status === 'completed').length;
      const taskRate = batchTasks.length > 0 ? Math.round((completedTasks / batchTasks.length) * 100) : 0;

      const batchAttendance = attendance.filter(
        a => a.group_id === batch.id || memberIds.has(a.student_id)
      );
      const presentCount = batchAttendance.filter(a => a.status === 'present').length;
      const attendanceRate = batchAttendance.length > 0 ? Math.round((presentCount / batchAttendance.length) * 100) : 100;

      return {
        batch,
        members,
        totalTasks: batchTasks.length,
        completedTasks,
        taskRate,
        attendanceRate,
        isFrozen: isGroupFrozen(batch.id)
      };
    });
  }, [groups, students, tasks, attendance, isGroupFrozen]);

  const activeBatchSummary = useMemo(() => {
    return batchSummaries.find(b => b.batch.id === selectedBatchId) || batchSummaries[0] || null;
  }, [batchSummaries, selectedBatchId]);

  const studentProgressRows = useMemo(() => {
    if (!activeBatchSummary) return [];
    const q = searchTerm.trim().toLowerCase();
    return activeBatchSummary.members
      .filter(m => !q || m.full_name.toLowerCase().includes(q) || String(m.student_reg_no).toLowerCase().includes(q))
      .map(member => {
        // Tasks assigned specifically to this student OR to the whole batch
        const memberTasks = tasks.filter(
          t =>
            t.assigned_student_id === member.id ||
            (t.group_id === activeBatchSummary.batch.id && !t.assigned_student_id)
        );
        const completed = memberTasks.filter(t => t.status === 'completed').length;
        const taskPercent = memberTasks.length > 0 ? Math.round((completed / memberTasks.length) * 100) : 0;

        const memberAtt = attendance.filter(a => a.student_id === member.id);
        const present = memberAtt.filter(a => a.status === 'present').length;
        const attPercent = memberAtt.length > 0 ? Math.round((present / memberAtt.length) * 100) : 100;

        const pay = payments.find(p => p.student_id === member.id);

        return {
          member,
          totalTasks: memberTasks.length,
          completedTasks: completed,
          taskPercent,
          totalSessions: memberAtt.length,
          presentSessions: present,
          attPercent,
          payment: pay
        };
      });
  }, [activeBatchSummary, tasks, attendance, payments, searchTerm]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
              Experienceship Analytics
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Batch & Student Progress
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Track overall batch completion and drill down into individual student task, attendance, and fee progress.
          </p>
        </div>

        {groups.length > 0 && (
          <div className="min-w-[220px]">
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
              Select Batch
            </label>
            <select
              value={activeBatchSummary?.batch.id || ''}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {groups.map(g => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.group_code})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Batch Overview Cards */}
      {batchSummaries.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-400 text-xs">
          No batches created yet. Form a batch in the Batches tab to track progress.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {batchSummaries.map(({ batch, members, totalTasks, completedTasks, taskRate, attendanceRate, isFrozen }) => {
              const isSelected = activeBatchSummary?.batch.id === batch.id;
              return (
                <button
                  key={batch.id}
                  type="button"
                  onClick={() => setSelectedBatchId(batch.id)}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/50 border-blue-400 ring-2 ring-blue-500/20 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-300 shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono font-bold text-slate-500">{batch.group_code}</span>
                        {isFrozen && (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-700 border border-cyan-200 text-[10px] font-bold flex items-center gap-0.5">
                            <Snowflake className="w-2.5 h-2.5" /> Frozen
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-black text-slate-900 mt-0.5">{batch.name}</h3>
                    </div>
                    <ChevronRight className={`w-4 h-4 shrink-0 ${isSelected ? 'text-blue-600' : 'text-slate-400'}`} />
                  </div>

                  <div className="space-y-2 text-xs">
                    <div>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="text-slate-500 font-medium">Task Completion ({completedTasks}/{totalTasks})</span>
                        <span className="font-bold text-slate-900">{taskRate}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-600 rounded-full" style={{ width: `${taskRate}%` }} />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[11px] text-slate-600">
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {members.length} Students
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-emerald-700">
                        <CalendarCheck className="w-3.5 h-3.5" />
                        {attendanceRate}% Attendance
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Individual Student Progress Table for Selected Batch */}
          {activeBatchSummary && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 bg-slate-50/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-black text-slate-900">
                    Individual Student Progress — {activeBatchSummary.batch.name}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {activeBatchSummary.members.length} students enrolled in this batch
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search student in batch..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">College & Course</th>
                      <th className="py-3 px-4">Tasks Progress</th>
                      <th className="py-3 px-4">Attendance</th>
                      <th className="py-3 px-4">Fee Status</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {studentProgressRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          No students found in this batch.
                        </td>
                      </tr>
                    ) : (
                      studentProgressRows.map(({ member, totalTasks, completedTasks, taskPercent, totalSessions, presentSessions, attPercent, payment }) => (
                        <tr key={member.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-bold text-slate-900 text-sm">{member.full_name}</p>
                            <p className="text-[11px] text-slate-500 font-mono">Reg: {member.student_reg_no}</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-800">{member.college?.name || '-'}</p>
                            <p className="text-[11px] text-slate-500">{member.course?.name || member.department || '-'}</p>
                          </td>
                          <td className="py-3 px-4 min-w-[160px]">
                            <div className="flex justify-between text-[11px] mb-1">
                              <span className="font-semibold text-slate-700">{completedTasks} / {totalTasks} done</span>
                              <span className="font-bold text-blue-700">{taskPercent}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-blue-600 rounded-full" style={{ width: `${taskPercent}%` }} />
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-bold text-emerald-700">{attPercent}%</span>
                            <span className="text-[11px] text-slate-400 block">
                              {presentSessions}/{totalSessions} present
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {payment ? (
                              <div>
                                <StatusBadge status={payment.status} />
                                <span className="text-[10px] text-slate-500 block mt-0.5 font-mono">
                                  Due: {formatCurrencyIndian(payment.balance_amount)}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <StatusBadge status={member.status} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
