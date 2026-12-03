'use client';

import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Task, TaskPriority, TaskStatus } from '@/lib/types';
import { useApp } from '@/lib/context/AppContext';
import { Users, User, CheckCircle2, Trash2, Snowflake, Lock } from 'lucide-react';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskToEdit?: Task | null;
}

export function TaskModal({ isOpen, onClose, taskToEdit }: TaskModalProps) {
  const { projects, groups, students, createTask, updateTask, deleteTask, isGroupFrozen, isStudentFrozen, portalMode } = useApp();
  const isExperienceship = portalMode === 'experienceship';

  const isTaskFrozen = Boolean(
    taskToEdit && (taskToEdit.is_frozen || isGroupFrozen(taskToEdit.group_id) || isStudentFrozen(taskToEdit.assigned_student_id))
  );

  const [targetMode, setTargetMode] = useState<'single' | 'selected_groups' | 'all_groups'>('single');
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    project_id: '',
    group_id: '',
    assigned_student_id: '', // Optional!
    assigned_date: new Date().toISOString().split('T')[0],
    due_date: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    priority: 'medium' as TaskPriority,
    status: 'todo' as TaskStatus,
    completion_notes: ''
  });

  useEffect(() => {
    if (!isOpen) return;

    if (taskToEdit) {
      setTargetMode('single');
      setFormData({
        title: taskToEdit.title || '',
        description: taskToEdit.description || '',
        project_id: taskToEdit.project_id || '',
        group_id: taskToEdit.group_id || '',
        assigned_student_id: taskToEdit.assigned_student_id || '',
        assigned_date: taskToEdit.assigned_date || new Date().toISOString().split('T')[0],
        due_date: taskToEdit.due_date || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
        priority: taskToEdit.priority || 'medium',
        status: taskToEdit.status || 'todo',
        completion_notes: taskToEdit.completion_notes || ''
      });
    } else {
      const defaultGroup = groups[0];
      const matchedProject = projects.find(p => p.group_id === defaultGroup?.id) || projects[0];

      setTargetMode('single');
      setFormData({
        title: '',
        description: '',
        group_id: defaultGroup?.id || '',
        project_id: matchedProject?.id || '',
        assigned_student_id: '', // Unassigned by default (Group Task)
        assigned_date: new Date().toISOString().split('T')[0],
        due_date: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
        priority: 'medium',
        status: 'todo',
        completion_notes: ''
      });
    }
  }, [taskToEdit, isOpen]);

  // Students belonging to the currently selected group
  const selectedGroup = groups.find(g => g.id === formData.group_id);
  const groupStudents = students.filter(s => 
    s.group_id === formData.group_id || (selectedGroup?.member_ids && selectedGroup.member_ids.includes(s.id))
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title) {
      alert('Please fill task title');
      return;
    }

    if (taskToEdit) {
      if (isTaskFrozen) {
        alert('This task belongs to a frozen group or student and cannot be edited.');
        return;
      }
      updateTask(taskToEdit.id, {
        ...formData,
        assigned_student_id: formData.assigned_student_id || undefined
      });
      onClose();
      return;
    }

    // Bulk Assignment to Selected Batches/Groups
    if (targetMode === 'selected_groups') {
      const activeSelected = groups.filter(g => selectedGroupIds.includes(g.id) && !isGroupFrozen(g.id));
      if (activeSelected.length === 0) {
        alert('Please select at least one active (non-frozen) batch.');
        return;
      }

      const tasksToCreate = activeSelected.map(g => {
        const prj = projects.find(p => p.group_id === g.id);
        return {
          title: formData.title,
          description: formData.description,
          group_id: g.id,
          project_id: prj?.id || projects[0]?.id || '',
          assigned_student_id: undefined,
          assigned_date: formData.assigned_date,
          due_date: formData.due_date,
          priority: formData.priority,
          status: formData.status,
          completion_notes: formData.completion_notes
        };
      });

      createTask(tasksToCreate);
      onClose();
      return;
    }

    // Bulk Assignment to ALL Groups (skip frozen groups!)
    if (targetMode === 'all_groups') {
      const activeGroups = groups.filter(g => !isGroupFrozen(g.id));
      if (activeGroups.length === 0) {
        alert('All groups are currently frozen. No tasks can be assigned to frozen cohorts.');
        return;
      }

      const tasksToCreate = activeGroups.map(g => {
        const prj = projects.find(p => p.group_id === g.id);
        return {
          title: formData.title,
          description: formData.description,
          group_id: g.id,
          project_id: prj?.id || projects[0]?.id || '',
          assigned_student_id: undefined, // Entire group task
          assigned_date: formData.assigned_date,
          due_date: formData.due_date,
          priority: formData.priority,
          status: formData.status,
          completion_notes: formData.completion_notes
        };
      });

      createTask(tasksToCreate);
      onClose();
      return;
    }

    // Single Group Task Assignment
    if (formData.group_id && isGroupFrozen(formData.group_id)) {
      alert('The selected group is frozen. Tasks cannot be assigned to frozen cohorts.');
      return;
    }
    if (formData.assigned_student_id && isStudentFrozen(formData.assigned_student_id)) {
      alert('The selected student belongs to a frozen group. Tasks cannot be assigned to frozen students.');
      return;
    }

    const prj = projects.find(p => p.group_id === formData.group_id) || projects.find(p => p.id === formData.project_id) || projects[0];
    createTask({
      title: formData.title,
      description: formData.description,
      group_id: formData.group_id,
      project_id: prj?.id || formData.project_id,
      assigned_student_id: formData.assigned_student_id || undefined,
      assigned_date: formData.assigned_date,
      due_date: formData.due_date,
      priority: formData.priority,
      status: formData.status,
      completion_notes: formData.completion_notes
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={taskToEdit ? 'Edit Task Details' : 'Assign New Project Task'}
      subtitle="Group-oriented task distribution and individual accountability tracking"
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {isTaskFrozen && (
          <div className="p-3.5 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900 flex items-start gap-2.5 shadow-xs">
            <Snowflake className="w-4 h-4 text-cyan-600 shrink-0 mt-0.5 animate-spin" style={{ animationDuration: '8s' }} />
            <div>
              <p className="font-bold text-cyan-950">This Task is Frozen & Read-Only</p>
              <p className="text-[11px] text-cyan-800 mt-0.5">
                This deliverable belongs to a frozen cohort or student. Task details, assignees, deadlines, and completion status cannot be changed until the cohort is unfrozen in the Groups portal.
              </p>
            </div>
          </div>
        )}

        <fieldset disabled={isTaskFrozen} className="space-y-4">
          {/* Assignment Scope Selector (Only for new tasks) */}
        {!taskToEdit && (
          <div className="p-1 bg-slate-100 rounded-xl flex gap-1">
            <button
              type="button"
              onClick={() => setTargetMode('single')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                targetMode === 'single'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              {isExperienceship ? 'Single Batch / Student' : 'Single Group Task'}
            </button>
            {isExperienceship && (
              <button
                type="button"
                onClick={() => setTargetMode('selected_groups')}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  targetMode === 'selected_groups'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Selected Batches ({selectedGroupIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setTargetMode('all_groups')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                targetMode === 'all_groups'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              {isExperienceship ? `All Batches (${groups.length})` : `Assign to All Groups (${groups.length} Groups)`}
            </button>
          </div>
        )}

        {/* Selected Batches Multi-Check */}
        {targetMode === 'selected_groups' && !taskToEdit && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
            <p className="text-xs font-bold text-slate-800">Select Batches to Assign Task:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
              {groups.map(g => {
                const frozen = isGroupFrozen(g.id);
                const checked = selectedGroupIds.includes(g.id);
                return (
                  <label
                    key={g.id}
                    className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer ${
                      frozen
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                        : checked
                        ? 'bg-blue-50 border-blue-300 text-blue-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={frozen}
                      checked={checked}
                      onChange={() => {
                        setSelectedGroupIds(prev =>
                          prev.includes(g.id) ? prev.filter(id => id !== g.id) : [...prev, g.id]
                        );
                      }}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span className="truncate">{g.name}</span>
                    {frozen && <span className="text-[10px] text-cyan-700 ml-auto">❄️</span>}
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Bulk Assignment Notice */}
        {targetMode === 'all_groups' && !taskToEdit && (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Simultaneous Cohort Broadcast</p>
              <p className="text-[11px] text-blue-700 mt-0.5">
                This will automatically generate a separate, independent task for all <strong>{groups.length} active groups</strong> in the task list. Each group will track its own completion.
              </p>
            </div>
          </div>
        )}

        {/* Task Title */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Task Title *
          </label>
          <input
            type="text"
            required
            value={formData.title}
            onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none"
            placeholder="e.g. Submit Software Requirement Specification (SRS) Document"
          />
        </div>

        {/* Task Description */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Task Description
          </label>
          <textarea
            rows={3}
            value={formData.description}
            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none"
            placeholder="Provide specific deliverables, acceptance criteria, or guidelines..."
          />
        </div>

        {/* Group & Assignee Selection (Hidden during bulk assign) */}
        {targetMode === 'single' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Target Project Group *
              </label>
              <select
                value={formData.group_id}
                required
                onChange={(e) => {
                  const newGroupId = e.target.value;
                  const prj = projects.find(p => p.group_id === newGroupId);
                  setFormData(prev => ({
                    ...prev,
                    group_id: newGroupId,
                    project_id: prj?.id || prev.project_id,
                    assigned_student_id: '' // Reset student selection when group changes
                  }));
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none bg-white font-medium"
              >
                {groups.length === 0 ? (
                  <option value="">-- No Groups Available --</option>
                ) : (
                  groups.map((g) => {
                    const frozen = isGroupFrozen(g.id);
                    return (
                      <option key={g.id} value={g.id} disabled={frozen} className={frozen ? 'text-slate-400 bg-slate-100' : ''}>
                        {g.name} {frozen ? '(❄️ Frozen Cohort - Locked)' : ''}
                      </option>
                    );
                  })
                )}
              </select>
              {groups.length === 0 && (
                <p className="text-[11px] text-amber-600 mt-1">
                  ⚠️ No project groups available. Please ask an Admin to assign a group to your account.
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Assignee (Student)
                </label>
                <span className="text-[10px] text-emerald-600 font-semibold bg-emerald-50 px-1.5 py-0.2 rounded">
                  Optional
                </span>
              </div>
              <select
                value={formData.assigned_student_id}
                onChange={(e) => setFormData(prev => ({ ...prev, assigned_student_id: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none bg-white"
              >
                <option value="">👥 Entire Group Task (No Specific Student)</option>
                {groupStudents.map((s) => {
                  const frozen = Boolean(isStudentFrozen(s.id) || (s.group_id && isGroupFrozen(s.group_id)));
                  return (
                    <option key={s.id} value={s.id} disabled={frozen} className={frozen ? 'text-slate-400 bg-slate-100' : ''}>
                      👤 {s.full_name} ({s.assigned_role || 'Team Member'}) {frozen ? '(❄️ Frozen)' : ''}
                    </option>
                  );
                })}
              </select>
              <p className="text-[10px] text-slate-400 mt-1">
                Leave unassigned to make it a shared group responsibility.
              </p>
            </div>
          </div>
        ) : null}

        {/* Priority & Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Priority Level *
            </label>
            <select
              value={formData.priority}
              onChange={(e) => setFormData({ ...formData, priority: e.target.value as TaskPriority })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none bg-white"
            >
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="high">High Priority</option>
              <option value="critical">Critical (Blocking)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Task Status *
            </label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as TaskStatus })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none bg-white"
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="under_review">Under Review</option>
              <option value="completed">Completed</option>
              <option value="blocked">Blocked</option>
              <option value="overdue">Overdue</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Assigned Date
            </label>
            <input
              type="date"
              value={formData.assigned_date}
              onChange={(e) => setFormData({ ...formData, assigned_date: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Due Date *
            </label>
            <input
              type="date"
              required
              value={formData.due_date}
              onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Completion Notes / PR Link
          </label>
          <input
            type="text"
            value={formData.completion_notes}
            onChange={(e) => setFormData({ ...formData, completion_notes: e.target.value })}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none"
            placeholder="e.g. Uploaded final SRS PDF or Git pull request"
          />
        </div>
        </fieldset>

        <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <div>
            {taskToEdit && !isTaskFrozen && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Are you sure you want to delete the task "${taskToEdit.title}"? This cannot be undone.`)) {
                    deleteTask(taskToEdit.id);
                    onClose();
                  }
                }}
                className="px-3.5 py-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 rounded-lg text-sm font-semibold transition-all inline-flex items-center gap-1.5"
                title="Permanently remove this task"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Task</span>
              </button>
            )}
            {taskToEdit && isTaskFrozen && (
              <span className="text-xs text-cyan-800 font-semibold flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-cyan-600" />
                Task Locked (Cohort Frozen)
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              {isTaskFrozen ? 'Close' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isTaskFrozen}
              className={`px-5 py-2 rounded-lg text-sm font-semibold shadow-sm transition-colors ${
                isTaskFrozen
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {isTaskFrozen
                ? 'Task Frozen (Locked)'
                : taskToEdit
                ? 'Save Changes'
                : targetMode === 'selected_groups'
                ? `Assign to ${selectedGroupIds.length} Selected Batch(es)`
                : targetMode === 'all_groups'
                ? (isExperienceship ? 'Assign to All Active Batches' : 'Create Task for All Active Groups')
                : (isExperienceship ? 'Assign Task' : 'Create Group Task')}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
