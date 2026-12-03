'use client';

import React, { useState } from 'react';
import { useApp } from '@/lib/context/AppContext';
import { Group } from '@/lib/types';
import { formatDateIndian } from '@/lib/utils/formatters';
import { exportGroupsToExcel } from '@/lib/utils/exportExcel';
import { generateGroupSummaryPdf } from '@/lib/utils/exportPdf';
import { StatusBadge } from '@/components/common/StatusBadge';
import { GroupModal } from '@/components/groups/GroupModal';
import { GroupCommandHubModal } from '@/components/groups/GroupCommandHubModal';
import { Modal } from '@/components/ui/Modal';
import {
  Users,
  Plus,
  FileSpreadsheet,
  FileDown,
  Edit,
  Trash2,
  FolderKanban,
  UserCheck,
  Calendar,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Snowflake,
  Lock,
  Unlock,
  ShieldAlert
} from 'lucide-react';

export default function GroupsPage() {
  const { groups, projects, weeklyReports, colleges, deleteGroup, toggleFreezeGroup, isGroupFrozen, currentUser, portalMode } = useApp();
  const isExperienceship = portalMode === 'experienceship';

  const [showAddModal, setShowAddModal] = useState(false);
  const [groupToEdit, setGroupToEdit] = useState<Group | null>(null);
  const [viewingGroup, setViewingGroup] = useState<Group | null>(null);
  const [groupToDelete, setGroupToDelete] = useState<Group | null>(null);
  const [groupToFreeze, setGroupToFreeze] = useState<{ group: Group; action: 'freeze' | 'unfreeze' } | null>(null);
  const [freezeReason, setFreezeReason] = useState('');

  const handleDeleteConfirm = () => {
    if (groupToDelete) {
      deleteGroup(groupToDelete.id);
      setGroupToDelete(null);
    }
  };

  const handleFreezeConfirm = () => {
    if (groupToFreeze) {
      toggleFreezeGroup(groupToFreeze.group.id, freezeReason.trim() || undefined);
      setGroupToFreeze(null);
      setFreezeReason('');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
              Total {isExperienceship ? 'Batches' : 'Cohorts'}: {groups.length} {isExperienceship ? 'Batches' : 'Academic Groups'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            {isExperienceship ? 'Experienceship Batches' : 'Academic Project Groups'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            {isExperienceship
              ? 'Mixed-college & course batches, staff coordinators, schedules, and member rosters.'
              : 'Academic project cohorts, student leader assignments, staff coordinators, and deliverables.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => exportGroupsToExcel(groups)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg border border-emerald-200 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>

          {(currentUser.role === 'admin' || currentUser.role === 'staff' || currentUser.role === 'mentor') && (
            <button
              onClick={() => { setGroupToEdit(null); setShowAddModal(true); }}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              {isExperienceship ? 'Form Batch' : 'Form Group'}
            </button>
          )}
        </div>
      </div>

      {/* Groups Grid */}
      {groups.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-400 text-xs">
          {isExperienceship
            ? 'No batches created yet. Click “Form Batch” above to create your first batch.'
            : 'No project groups created yet. Click “Form Group” above to create the first cohort.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {groups.map((group) => {
          const project = projects.find(p => p.group_id === group.id);
          const groupWeekly = weeklyReports.filter(w => w.group_id === group.id);
          const isFrozen = Boolean(group.is_frozen || isGroupFrozen(group.id));

          return (
            <div
              key={group.id}
              className={`bg-white rounded-2xl border ${
                isFrozen
                  ? 'border-cyan-300 ring-2 ring-cyan-200/60 shadow-sm bg-gradient-to-b from-cyan-50/20 via-white to-white'
                  : 'border-slate-200 shadow-xs hover:shadow-md'
              } transition-all flex flex-col justify-between overflow-hidden group`}
            >
              <div className="p-5">
                {/* Top Badge & Status */}
                <div className="flex items-center justify-between mb-3">
                  {isFrozen ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-50 text-cyan-800 text-[11px] font-black border border-cyan-300 shadow-xs">
                      <Snowflake className="w-3 h-3 text-cyan-600 animate-spin" style={{ animationDuration: '6s' }} />
                      FROZEN COHORT
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-slate-400">Cohort Active</span>
                  )}
                  <StatusBadge status={isFrozen ? 'frozen' : group.status} />
                </div>

                {/* Group Name & Project Title */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors flex items-center gap-1.5">
                      {group.name}
                      {isFrozen && (
                        <span title="Group and assets are locked">
                          <Lock className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                        </span>
                      )}
                    </h3>
                    <p className="text-xs font-medium text-slate-600 mt-1 line-clamp-2">
                      {group.project_title || project?.title || 'No Project Assigned'}
                    </p>
                  </div>
                </div>

                {isFrozen && (
                  <div className="mt-3 p-2 bg-cyan-50/80 rounded-xl border border-cyan-200/80 text-[11px] text-cyan-900 flex items-center gap-2">
                    <Snowflake className="w-4 h-4 text-cyan-600 shrink-0" />
                    <span className="font-medium">
                      All project assets, tasks, and future attendance are locked.
                    </span>
                  </div>
                )}

                {/* Meta details */}
                <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">College:</span>
                    <span className="font-semibold text-slate-800">{group.college?.name || colleges.find(c => c.id === group.college_id)?.name || 'MES College'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Staff In-Charge:</span>
                    <span className="font-semibold text-blue-700">{group.coordinator_name || group.mentor?.full_name || 'Staff'}</span>
                  </div>
                  {!isExperienceship && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Group Leader:</span>
                      <span className="font-semibold text-slate-800">{group.leader?.full_name || 'Appointed'}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Members Count:</span>
                    <span className="font-semibold text-slate-800">{group.members?.length || 0} Students</span>
                  </div>
                </div>

                {/* Progress bar */}
                {project && (
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-500 font-medium">Progress</span>
                      <span className="font-bold text-emerald-600">{project.progress_percentage}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${project.progress_percentage}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Card Footer Actions */}
              <div className="px-5 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
                <button
                  onClick={() => setViewingGroup(group)}
                  className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                  360° Command Hub
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => generateGroupSummaryPdf(group, project, groupWeekly)}
                    title="Export Group Dossier PDF"
                    className="p-1.5 rounded-md hover:bg-slate-200 text-slate-600"
                  >
                    <FileDown className="w-4 h-4" />
                  </button>

                  {(currentUser.role === 'admin' || currentUser.role === 'staff') && (
                    <>
                      {/* Freeze / Unfreeze Toggle Button */}
                      <button
                        onClick={() => {
                          setGroupToFreeze({
                            group,
                            action: isFrozen ? 'unfreeze' : 'freeze'
                          });
                          setFreezeReason(group.frozen_reason || '');
                        }}
                        title={isFrozen ? 'Unfreeze Group & Unlock Assets' : 'Freeze Group & Lock Assets'}
                        className={`p-1.5 rounded-md transition-colors ${
                          isFrozen
                            ? 'bg-cyan-100 hover:bg-cyan-200 text-cyan-800 border border-cyan-300'
                            : 'hover:bg-cyan-50 text-slate-500 hover:text-cyan-700'
                        }`}
                      >
                        {isFrozen ? (
                          <Unlock className="w-4 h-4 text-cyan-700" />
                        ) : (
                          <Snowflake className="w-4 h-4 text-slate-500 hover:text-cyan-600" />
                        )}
                      </button>

                      {isFrozen ? (
                        <>
                          <button
                            disabled
                            title="Group is frozen. Unfreeze to edit group details."
                            className="p-1.5 rounded-md bg-slate-100 text-slate-300 cursor-not-allowed"
                          >
                            <Lock className="w-4 h-4" />
                          </button>
                          <button
                            disabled
                            title="Group is frozen. Unfreeze to delete group."
                            className="p-1.5 rounded-md bg-slate-100 text-slate-300 cursor-not-allowed"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => { setGroupToEdit(group); setShowAddModal(true); }}
                            title="Edit Group"
                            className="p-1.5 rounded-md hover:bg-slate-200 text-slate-600"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setGroupToDelete(group)}
                            title="Delete Group"
                            className="p-1.5 rounded-md hover:bg-rose-100 text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        </div>
      )}

      {/* Add / Edit Group Modal */}
      <GroupModal
        isOpen={showAddModal}
        onClose={() => { setShowAddModal(false); setGroupToEdit(null); }}
        groupToEdit={groupToEdit}
      />

      {/* 360° Group Command Hub Modal */}
      {viewingGroup && (
        <GroupCommandHubModal
          isOpen={true}
          onClose={() => setViewingGroup(null)}
          group={viewingGroup}
        />
      )}

      {/* Delete Group Modal */}
      {groupToDelete && (
        <Modal
          isOpen={true}
          onClose={() => setGroupToDelete(null)}
          title="Confirm Group Deletion"
          subtitle="Permanent database action"
          maxWidth="md"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Are you sure you want to delete group <strong className="text-slate-900">{groupToDelete.name}</strong>?
            </p>
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                onClick={() => setGroupToDelete(null)}
                className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-sm"
              >
                Delete Group
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Freeze / Unfreeze Group Modal */}
      {groupToFreeze && (
        <Modal
          isOpen={true}
          onClose={() => setGroupToFreeze(null)}
          title={groupToFreeze.action === 'freeze'
            ? (isExperienceship ? 'Freeze Batch & Assets' : 'Freeze Group & Capstone Assets')
            : (isExperienceship ? 'Unfreeze Batch & Assets' : 'Unfreeze Group & Academic Assets')}
          subtitle={`Target Cohort: ${groupToFreeze.group.name}`}
          maxWidth="md"
        >
          <div className="space-y-4">
            {groupToFreeze.action === 'freeze' ? (
              <div className="space-y-3">
                <div className="p-3.5 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-cyan-950">
                    <Snowflake className="w-4 h-4 text-cyan-700" />
                    Complete Cohort Freeze Protection
                  </div>
                  <p className="text-[11px] leading-relaxed text-cyan-800">
                    When this group is frozen:
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-cyan-800">
                    <li>The group information, members, and settings cannot be edited or deleted.</li>
                    <li>The capstone project and all its lifecycle phases/milestones become strictly read-only.</li>
                    <li>No new sprint tasks can be assigned to this group or its members.</li>
                    <li>Past attendance records remain safely preserved, but new or future attendance cannot be marked or modified.</li>
                  </ul>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Freeze Reason (Optional)
                  </label>
                  <input
                    type="text"
                    value={freezeReason}
                    onChange={(e) => setFreezeReason(e.target.value)}
                    placeholder="e.g. Semester project submission completed / Evaluation locked"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-cyan-500 bg-white"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 space-y-1.5">
                  <div className="flex items-center gap-2 font-bold text-emerald-950">
                    <Unlock className="w-4 h-4 text-emerald-700" />
                    Unfreeze Cohort & Unlock Modifications
                  </div>
                  <p className="text-[11px] leading-relaxed text-emerald-800">
                    Are you sure you want to unfreeze <strong className="text-emerald-950">{groupToFreeze.group.name}</strong>? This will re-enable project management, task assignments, and attendance marking for this group and its students.
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setGroupToFreeze(null)}
                className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleFreezeConfirm}
                className={`px-4 py-2 rounded-lg text-xs font-bold text-white shadow-sm transition-colors flex items-center gap-1.5 ${
                  groupToFreeze.action === 'freeze'
                    ? 'bg-cyan-600 hover:bg-cyan-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {groupToFreeze.action === 'freeze' ? (
                  <>
                    <Snowflake className="w-3.5 h-3.5" />
                    {isExperienceship ? 'Confirm Freeze Batch' : 'Confirm Freeze Group'}
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    {isExperienceship ? 'Confirm Unfreeze Batch' : 'Confirm Unfreeze Group'}
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
