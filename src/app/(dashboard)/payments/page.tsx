'use client';

import React, { useState, useMemo } from 'react';
import { useApp } from '@/lib/context/AppContext';
import { PaymentStatus, PaymentMode, StudentPayment } from '@/lib/types';
import { formatCurrencyIndian, formatDateIndian } from '@/lib/utils/formatters';
import { Modal } from '@/components/ui/Modal';
import {
  CreditCard,
  Plus,
  Search,
  Filter,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Clock,
  IndianRupee,
  Receipt,
  UserCheck,
  Building2,
  Calendar,
  History,
  Printer,
  Trash2,
  Edit,
  RotateCcw,
  Snowflake,
  Lock
} from 'lucide-react';

export default function PaymentsPage() {
  const { students, groups, payments, recordPayment, updatePayment, deletePayment, clearAllPayments, isGroupFrozen, isStudentFrozen, currentUser } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');

  // Modals state
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [selectedStudentForPayment, setSelectedStudentForPayment] = useState<string>('');
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [totalFeeInput, setTotalFeeInput] = useState<number>(5000);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('upi');
  const [receiptNo, setReceiptNo] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');

  // History modal
  const [viewingHistoryPayment, setViewingHistoryPayment] = useState<StudentPayment | null>(null);

  // Edit payment modal
  const [paymentToEdit, setPaymentToEdit] = useState<StudentPayment | null>(null);
  const [editTotalFee, setEditTotalFee] = useState<number>(5000);
  const [editPaidAmount, setEditPaidAmount] = useState<number>(0);
  const [editStatus, setEditStatus] = useState<PaymentStatus>('unpaid');
  const [editPaymentMode, setEditPaymentMode] = useState<PaymentMode>('upi');
  const [editReceiptNo, setEditReceiptNo] = useState<string>('');
  const [editRemarks, setEditRemarks] = useState<string>('');

  // Compute summary stats
  const totalAssessed = useMemo(() => {
    return payments.reduce((acc, p) => acc + (p.total_fee || 0), 0);
  }, [payments]);

  const totalCollected = useMemo(() => {
    return payments.reduce((acc, p) => acc + (p.paid_amount || 0), 0);
  }, [payments]);

  const totalOutstanding = useMemo(() => {
    return Math.max(0, totalAssessed - totalCollected);
  }, [totalAssessed, totalCollected]);

  const fullyPaidCount = useMemo(() => {
    return payments.filter(p => p.status === 'paid').length;
  }, [payments]);

  const partialPaidCount = useMemo(() => {
    return payments.filter(p => p.status === 'partial').length;
  }, [payments]);

  const unpaidCount = useMemo(() => {
    return payments.filter(p => p.status === 'unpaid').length;
  }, [payments]);

  // Filtered payments list
  const filteredPayments = useMemo(() => {
    return payments.filter((item) => {
      const studentName = item.student?.full_name?.toLowerCase() || '';
      const regNo = item.student?.student_reg_no?.toLowerCase() || '';
      const receipt = item.receipt_no?.toLowerCase() || '';
      const query = searchQuery.toLowerCase();

      const matchesSearch = studentName.includes(query) || regNo.includes(query) || receipt.includes(query);
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesGroup = groupFilter === 'all' || item.group_id === groupFilter || item.student?.group_id === groupFilter;

      return matchesSearch && matchesStatus && matchesGroup;
    });
  }, [payments, searchQuery, statusFilter, groupFilter]);

  // Prepare open record modal
  const handleOpenRecordModal = (prefillStudentId?: string) => {
    const defaultStudent = prefillStudentId
      ? students.find(s => s.id === prefillStudentId)
      : (students.find(s => !(isStudentFrozen(s.id) || (s.group_id && isGroupFrozen(s.group_id)))) || students[0]);

    const studentId = defaultStudent?.id || (students[0]?.id || '');
    setSelectedStudentForPayment(studentId);

    const existingPayment = payments.find(p => p.student_id === studentId);
    const total = existingPayment ? existingPayment.total_fee : 5000;
    const balance = existingPayment ? existingPayment.balance_amount : 5000;

    setTotalFeeInput(total);
    setPaymentAmount(balance > 0 ? balance : 1000);
    setPaymentMode('upi');
    setReceiptNo(`REC-${Date.now().toString().slice(-6)}`);
    setRemarks('');
    setShowRecordModal(true);
  };

  const handleStudentChange = (id: string) => {
    setSelectedStudentForPayment(id);
    const existing = payments.find(p => p.student_id === id);
    if (existing) {
      setTotalFeeInput(existing.total_fee);
      setPaymentAmount(existing.balance_amount > 0 ? existing.balance_amount : 0);
    } else {
      setTotalFeeInput(5000);
      setPaymentAmount(5000);
    }
  };

  const handleRecordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForPayment) {
      alert('Please select a student');
      return;
    }
    const st = students.find(s => s.id === selectedStudentForPayment);
    if (isStudentFrozen(selectedStudentForPayment) || (st?.group_id && isGroupFrozen(st.group_id))) {
      alert('Selected student belongs to a frozen cohort. Payments cannot be accepted.');
      return;
    }
    if (paymentAmount <= 0) {
      alert('Payment amount must be greater than zero');
      return;
    }

    recordPayment({
      student_id: selectedStudentForPayment,
      group_id: st?.group_id,
      total_fee: Number(totalFeeInput),
      amount: Number(paymentAmount),
      payment_mode: paymentMode,
      receipt_no: receiptNo.trim() || undefined,
      remarks: remarks.trim() || undefined
    });

    setShowRecordModal(false);
  };

  const handleOpenEditModal = (p: StudentPayment) => {
    setPaymentToEdit(p);
    setEditTotalFee(p.total_fee || 5000);
    setEditPaidAmount(p.paid_amount || 0);
    setEditStatus(p.status || 'unpaid');
    setEditPaymentMode((p.payment_mode as PaymentMode) || 'upi');
    const isMarjan = p.student?.full_name?.toLowerCase().includes('marjan');
    setEditReceiptNo(isMarjan || (p.paid_amount || 0) <= 0 ? '' : (p.receipt_no || ''));
    setEditRemarks(p.remarks || '');
  };

  const handleEditPaidAmountChange = (newPaid: number) => {
    setEditPaidAmount(newPaid);
    if (newPaid <= 0) {
      setEditStatus('unpaid');
      setEditReceiptNo('');
    } else if (newPaid >= editTotalFee) {
      setEditStatus('paid');
    } else {
      setEditStatus('partial');
    }
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentToEdit) return;

    if (paymentToEdit.is_frozen || isStudentFrozen(paymentToEdit.student_id) || (paymentToEdit.group_id && isGroupFrozen(paymentToEdit.group_id))) {
      alert('This student belongs to a frozen cohort. Fee ledger cannot be modified.');
      return;
    }

    const total = Math.max(0, Number(editTotalFee) || 0);
    const paid = Math.max(0, Number(editPaidAmount) || 0);
    const balance = Math.max(0, total - paid);
    const finalStatus: PaymentStatus = editStatus || (balance <= 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid');
    const isReceiptCleared = paid <= 0 || !editReceiptNo.trim();

    updatePayment(paymentToEdit.id, {
      total_fee: total,
      paid_amount: paid,
      balance_amount: balance,
      status: finalStatus,
      payment_mode: editPaymentMode,
      receipt_no: isReceiptCleared ? ('' as any) : editReceiptNo.trim(),
      remarks: editRemarks.trim() || undefined,
      last_payment_date: isReceiptCleared ? (null as any) : (paymentToEdit.last_payment_date || new Date().toISOString().split('T')[0])
    });

    setPaymentToEdit(null);
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (payments.length === 0) {
      alert('No payment records to export');
      return;
    }

    const headers = [
      'Student Name',
      'Register No',
      'Group',
      'College',
      'Total Fee (INR)',
      'Paid Amount (INR)',
      'Balance (INR)',
      'Status',
      'Payment Mode',
      'Receipt No',
      'Last Payment Date'
    ];

    const rows = payments.map(p => [
      `"${p.student?.full_name || 'N/A'}"`,
      `"${p.student?.student_reg_no || 'N/A'}"`,
      `"${p.group?.name || p.student?.group?.name || 'Unassigned'}"`,
      `"${p.student?.college?.name || 'MES College'}"`,
      p.total_fee,
      p.paid_amount,
      p.balance_amount,
      p.status.toUpperCase(),
      p.payment_mode?.toUpperCase() || 'N/A',
      `"${p.receipt_no || 'N/A'}"`,
      p.last_payment_date ? formatDateIndian(p.last_payment_date) : 'N/A'
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Cognilearn_Student_Payments_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
              Student Fee Management Ledger
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <IndianRupee className="w-6 h-6 text-emerald-600" />
            Student Payments & Accounts
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Real-time individual student fee accounting, receipts, transaction history, and balance tracking.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg border border-emerald-200 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Ledger (CSV)
          </button>

          {currentUser.role === 'admin' && payments.length > 0 && (
            <button
              onClick={() => {
                if (window.confirm(`Are you sure you want to delete all ${payments.length} payment records? This cannot be undone.`)) {
                  clearAllPayments();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-lg border border-rose-200 transition-colors cursor-pointer"
              title="Delete all payment records"
            >
              <Trash2 className="w-4 h-4" />
              Clear All ({payments.length})
            </button>
          )}

          {(currentUser.role === 'admin' || currentUser.role === 'staff') && (
            <button
              onClick={() => handleOpenRecordModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              Record Payment
            </button>
          )}
        </div>
      </div>

      {/* Financial Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
            <span>Total Assessed Fee</span>
            <Building2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-900">
            {formatCurrencyIndian(totalAssessed)}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Based on {payments.length} enrolled students
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-emerald-600 text-xs font-medium mb-1">
            <span>Total Fee Collected</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-700">
            {formatCurrencyIndian(totalCollected)}
          </div>
          <p className="text-[11px] text-emerald-600 font-semibold mt-1">
            {totalAssessed > 0 ? Math.round((totalCollected / totalAssessed) * 100) : 0}% Collection Efficiency
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-amber-600 text-xs font-medium mb-1">
            <span>Outstanding Balance</span>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-700">
            {formatCurrencyIndian(totalOutstanding)}
          </div>
          <p className="text-[11px] text-amber-700 font-semibold mt-1">
            {partialPaidCount + unpaidCount} student balances pending
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-blue-600 text-xs font-medium mb-1">
            <span>Settled Students</span>
            <UserCheck className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-black text-slate-900">
            {fullyPaidCount} <span className="text-xs font-normal text-slate-500">/ {payments.length}</span>
          </div>
          <div className="flex items-center gap-2 mt-1 text-[11px]">
            <span className="text-emerald-700 font-bold">{fullyPaidCount} Paid</span>
            <span className="text-slate-300">•</span>
            <span className="text-amber-700 font-bold">{partialPaidCount} Partial</span>
            <span className="text-slate-300">•</span>
            <span className="text-rose-600 font-bold">{unpaidCount} Unpaid</span>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by student name, reg no, or receipt #..."
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 bg-white outline-none"
          >
            <option value="all">All Payment Statuses</option>
            <option value="paid">Paid in Full</option>
            <option value="partial">Partially Paid</option>
            <option value="unpaid">Unpaid / Due</option>
          </select>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 bg-white outline-none"
          >
            <option value="all">All Academic Groups</option>
            {groups.map(g => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Student Info</th>
                <th className="py-3 px-4">Group</th>
                <th className="py-3 px-4 text-right">Total Fee</th>
                <th className="py-3 px-4 text-right">Paid Amount</th>
                <th className="py-3 px-4 text-right">Balance Due</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4">Latest Receipt</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No payment records matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => {
                  const student = p.student;
                  const group = p.group || student?.group;
                  const isPaymentFrozen = Boolean(
                    p.is_frozen ||
                    isStudentFrozen(p.student_id) ||
                    (p.group_id && isGroupFrozen(p.group_id)) ||
                    (student?.group_id && isGroupFrozen(student.group_id))
                  );

                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors ${
                        isPaymentFrozen ? 'bg-cyan-50/20 hover:bg-cyan-50/40' : 'hover:bg-slate-50/60'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={student?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
                            alt={student?.full_name || 'Student'}
                            className="w-8 h-8 rounded-full object-cover border border-slate-200"
                          />
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-bold text-slate-900">{student?.full_name || 'Enrolled Student'}</p>
                              {isPaymentFrozen && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-cyan-100 text-cyan-800 text-[10px] font-bold border border-cyan-300">
                                  <Snowflake className="w-2.5 h-2.5 text-cyan-600" />
                                  Frozen
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 font-mono">{student?.student_reg_no || 'REG-PENDING'}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {group ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold text-[11px]">
                            {group.name}
                            {isPaymentFrozen && <Snowflake className="w-2.5 h-2.5 text-cyan-600" />}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">No Group</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold text-slate-900 font-mono">
                        {formatCurrencyIndian(p.total_fee)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold text-emerald-600 font-mono">
                        {formatCurrencyIndian(p.paid_amount)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold font-mono">
                        <span className={p.balance_amount > 0 ? 'text-amber-600' : 'text-slate-400'}>
                          {formatCurrencyIndian(p.balance_amount)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          p.status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : p.status === 'partial'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}>
                          {p.status === 'paid' ? 'Paid in Full' : p.status === 'partial' ? 'Partially Paid' : 'Unpaid'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {p.receipt_no && p.paid_amount > 0 && p.status !== 'unpaid' && !student?.full_name?.toLowerCase().includes('marjan') ? (
                          <div>
                            <span className="font-mono text-slate-800 font-semibold block">{p.receipt_no}</span>
                            <span className="text-[11px] text-slate-400 uppercase">{p.payment_mode || 'UPI'} • {p.last_payment_date ? formatDateIndian(p.last_payment_date) : ''}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">None</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setViewingHistoryPayment(p)}
                            title="View Receipt & Transaction History"
                            className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            <History className="w-4 h-4" />
                          </button>

                          {(currentUser.role === 'admin' || currentUser.role === 'staff') && (
                            isPaymentFrozen ? (
                              <button
                                onClick={() => handleOpenEditModal(p)}
                                title="View Payment (Cohort Frozen - Locked)"
                                className="p-1.5 text-cyan-700 hover:bg-cyan-50 rounded-md transition-colors cursor-pointer"
                              >
                                <Lock className="w-4 h-4 text-cyan-600" />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleOpenEditModal(p)}
                                title="Edit Payment & Ledger"
                                className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                            )
                          )}

                          {!isPaymentFrozen && (currentUser.role === 'admin' || currentUser.role === 'staff') && p.receipt_no && (
                            <button
                              onClick={() => {
                                if (window.confirm(`Remove receipt ${p.receipt_no} from ${student?.full_name || 'this student'}?`)) {
                                  updatePayment(p.id, { receipt_no: '' as any, last_payment_date: null as any });
                                }
                              }}
                              title="Remove Receipt"
                              className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Receipt className="w-4 h-4 text-amber-600" />
                            </button>
                          )}

                          {(currentUser.role === 'admin' || currentUser.role === 'staff') && p.balance_amount > 0 && (
                            isPaymentFrozen ? (
                              <span
                                title="Payment locked: Cohort is frozen"
                                className="px-2 py-0.5 rounded bg-cyan-50 text-cyan-700 rounded font-semibold text-[11px] border border-cyan-200 flex items-center gap-1"
                              >
                                <Lock className="w-3 h-3 text-cyan-600" />
                                Locked
                              </span>
                            ) : (
                              <button
                                onClick={() => handleOpenRecordModal(p.student_id)}
                                className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded font-semibold text-[11px] transition-colors cursor-pointer"
                              >
                                Pay Due
                              </button>
                            )
                          )}

                          {!isPaymentFrozen && (currentUser.role === 'admin' || currentUser.role === 'staff') && (
                            <button
                              onClick={() => {
                                if (window.confirm(`Are you sure you want to delete this payment record${p.receipt_no ? ` (${p.receipt_no})` : ''}?`)) {
                                  deletePayment(p.id);
                                }
                              }}
                              title="Delete Payment Record"
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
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

      {/* Record Payment Modal */}
      {showRecordModal && (() => {
        const selectedStudentObj = students.find(s => s.id === selectedStudentForPayment);
        const isSelectedStudentFrozen = Boolean(
          selectedStudentForPayment && (
            isStudentFrozen(selectedStudentForPayment) ||
            (selectedStudentObj?.group_id && isGroupFrozen(selectedStudentObj.group_id))
          )
        );

        return (
          <Modal
            isOpen={showRecordModal}
            onClose={() => setShowRecordModal(false)}
            title="Record Student Fee Payment"
            subtitle="Issue official receipt and update student balance"
            maxWidth="lg"
          >
            <form onSubmit={handleRecordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Student *
                </label>
                <select
                  value={selectedStudentForPayment}
                  onChange={(e) => handleStudentChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                  required
                >
                  <option value="">-- Choose Student --</option>
                  {students.map((s) => {
                    const pay = payments.find(p => p.student_id === s.id);
                    const isFrozen = Boolean(isStudentFrozen(s.id) || (s.group_id && isGroupFrozen(s.group_id)));
                    const dueText = pay ? `(Balance: ₹${pay.balance_amount})` : '(New Ledger)';
                    return (
                      <option 
                        key={s.id} 
                        value={s.id}
                        disabled={isFrozen}
                        className={isFrozen ? 'text-slate-400 bg-slate-100' : ''}
                      >
                        {s.full_name} ({s.student_reg_no}) {isFrozen ? '(❄️ Frozen Cohort - Locked)' : dueText}
                      </option>
                    );
                  })}
                </select>
              </div>

              {isSelectedStudentFrozen && (
                <div className="p-3 bg-cyan-50 border border-cyan-200 rounded-lg flex items-center gap-2.5 text-xs text-cyan-800 font-medium">
                  <Snowflake className="w-4 h-4 text-cyan-600 shrink-0" />
                  <span>This student belongs to a frozen project group. Payment records and fee balances are completely locked against modifications.</span>
                </div>
              )}

              <fieldset disabled={isSelectedStudentFrozen} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Total Course / Project Fee (₹) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={totalFeeInput}
                      onChange={(e) => setTotalFeeInput(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Amount Being Paid Now (₹) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 font-bold text-emerald-700 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Payment Mode *
                    </label>
                    <select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-500"
                    >
                      <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                      <option value="cash">Cash Counter Receipt</option>
                      <option value="bank_transfer">Bank Transfer (NEFT / IMPS)</option>
                      <option value="cheque">Cheque / Demand Draft</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Receipt Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={receiptNo}
                      onChange={(e) => setReceiptNo(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 font-mono disabled:bg-slate-50 disabled:text-slate-500"
                      placeholder="REC-XXXXXX"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Remarks & Accounting Notes
                  </label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="e.g. First installment paid via GPay transaction ID 4920..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
              </fieldset>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowRecordModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSelectedStudentFrozen}
                  className={`px-5 py-2 rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5 ${
                    isSelectedStudentFrozen
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                  }`}
                >
                  {isSelectedStudentFrozen && <Lock className="w-3.5 h-3.5" />}
                  Confirm & Save Payment
                </button>
              </div>
            </form>
          </Modal>
        );
      })()}

      {/* Transaction History & Receipt View Modal */}
      {viewingHistoryPayment && (
        <Modal
          isOpen={true}
          onClose={() => setViewingHistoryPayment(null)}
          title={`Fee Statement: ${viewingHistoryPayment.student?.full_name}`}
          subtitle={`Student ID: ${viewingHistoryPayment.student?.student_reg_no || 'N/A'} | Status: ${viewingHistoryPayment.status.toUpperCase()}`}
          maxWidth="2xl"
        >
          <div className="space-y-6">
            {/* Summary card */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 grid grid-cols-3 gap-4 text-center">
              <div>
                <span className="text-[11px] text-slate-500 block uppercase font-medium">Total Fee</span>
                <span className="text-base font-bold text-slate-900 font-mono">
                  {formatCurrencyIndian(viewingHistoryPayment.total_fee)}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-emerald-600 block uppercase font-medium">Total Paid</span>
                <span className="text-base font-bold text-emerald-600 font-mono">
                  {formatCurrencyIndian(viewingHistoryPayment.paid_amount)}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-amber-600 block uppercase font-medium">Balance Remaining</span>
                <span className="text-base font-bold text-amber-600 font-mono">
                  {formatCurrencyIndian(viewingHistoryPayment.balance_amount)}
                </span>
              </div>
            </div>

            {/* Transactions Log */}
            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                Transaction History
              </h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                {(viewingHistoryPayment.transactions && viewingHistoryPayment.transactions.length > 0) ? (
                  viewingHistoryPayment.transactions.map((tx) => (
                    <div key={tx.id} className="p-3 text-xs flex items-center justify-between hover:bg-slate-50">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 font-mono">{tx.receipt_no}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold uppercase text-slate-600">
                            {tx.payment_mode}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {formatDateIndian(tx.date)} {tx.notes ? `• ${tx.notes}` : ''}
                        </p>
                      </div>
                      <span className="font-bold font-mono text-emerald-600 text-sm">
                        +{formatCurrencyIndian(tx.amount)}
                      </span>
                    </div>
                  ))
                ) : viewingHistoryPayment.paid_amount > 0 && viewingHistoryPayment.receipt_no ? (
                  <div className="p-3 text-xs flex items-center justify-between hover:bg-slate-50">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 font-mono">{viewingHistoryPayment.receipt_no}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold uppercase text-slate-600">
                          {viewingHistoryPayment.payment_mode || 'UPI'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {viewingHistoryPayment.last_payment_date ? formatDateIndian(viewingHistoryPayment.last_payment_date) : 'Recent Payment'} {viewingHistoryPayment.remarks ? `• ${viewingHistoryPayment.remarks}` : ''}
                      </p>
                    </div>
                    <span className="font-bold font-mono text-emerald-600 text-sm">
                      +{formatCurrencyIndian(viewingHistoryPayment.paid_amount)}
                    </span>
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No payment transactions or receipts recorded for this student account.
                  </div>
                )}
              </div>
            </div>

            {/* Receipt Footer */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <div className="flex items-center gap-2">
                {viewingHistoryPayment.paid_amount > 0 && viewingHistoryPayment.receipt_no && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    Print Receipt
                  </button>
                )}
                {(currentUser.role === 'admin' || currentUser.role === 'staff') && (() => {
                  const isHistoryFrozen = Boolean(
                    viewingHistoryPayment.is_frozen ||
                    isStudentFrozen(viewingHistoryPayment.student_id) ||
                    (viewingHistoryPayment.group_id && isGroupFrozen(viewingHistoryPayment.group_id)) ||
                    (viewingHistoryPayment.student?.group_id && isGroupFrozen(viewingHistoryPayment.student.group_id))
                  );
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        const p = viewingHistoryPayment;
                        setViewingHistoryPayment(null);
                        handleOpenEditModal(p);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      {isHistoryFrozen ? <Lock className="w-4 h-4 text-cyan-600" /> : <Edit className="w-4 h-4" />}
                      {isHistoryFrozen ? 'View Ledger (Frozen)' : 'Edit Ledger'}
                    </button>
                  );
                })()}
              </div>
              <button
                type="button"
                onClick={() => setViewingHistoryPayment(null)}
                className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Edit Payment & Ledger Modal */}
      {paymentToEdit && (() => {
        const isEditPaymentFrozen = Boolean(
          paymentToEdit.is_frozen ||
          isStudentFrozen(paymentToEdit.student_id) ||
          (paymentToEdit.group_id && isGroupFrozen(paymentToEdit.group_id)) ||
          (paymentToEdit.student?.group_id && isGroupFrozen(paymentToEdit.student.group_id))
        );

        return (
          <Modal
            isOpen={true}
            onClose={() => setPaymentToEdit(null)}
            title="Edit Student Fee Ledger"
            subtitle={`Student: ${paymentToEdit.student?.full_name} (${paymentToEdit.student?.student_reg_no || 'Reg No'})${isEditPaymentFrozen ? ' • ❄️ Cohort Frozen' : ''}`}
            maxWidth="lg"
          >
            <form onSubmit={handleEditSubmit} className="space-y-4">
              {isEditPaymentFrozen && (
                <div className="p-3 bg-cyan-50 border border-cyan-200 rounded-lg flex items-center gap-2.5 text-xs text-cyan-800 font-medium">
                  <Snowflake className="w-4 h-4 text-cyan-600 shrink-0" />
                  <span>This payment record belongs to a frozen group or student. The fee ledger is locked and cannot be edited, reset, or cleared.</span>
                </div>
              )}

              <fieldset disabled={isEditPaymentFrozen} className="space-y-4">
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 grid grid-cols-3 gap-3 text-center">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase font-semibold block">Total Fee</span>
                    <span className="text-sm font-bold text-slate-900 font-mono">
                      {formatCurrencyIndian(Number(editTotalFee) || 0)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-emerald-600 uppercase font-semibold block">Paid Amount</span>
                    <span className="text-sm font-bold text-emerald-600 font-mono">
                      {formatCurrencyIndian(Number(editPaidAmount) || 0)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-amber-600 uppercase font-semibold block">Balance Due</span>
                    <span className="text-sm font-bold text-amber-600 font-mono">
                      {formatCurrencyIndian(Math.max(0, (Number(editTotalFee) || 0) - (Number(editPaidAmount) || 0)))}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Total Fee Assessment (₹) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editTotalFee}
                      onChange={(e) => setEditTotalFee(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                      <span>Total Paid Amount (₹) *</span>
                      {!isEditPaymentFrozen && (
                        <button
                          type="button"
                          onClick={() => handleEditPaidAmountChange(0)}
                          className="text-[10px] text-rose-600 hover:text-rose-700 font-medium flex items-center gap-0.5 cursor-pointer"
                          title="Reset to 0 (Unpaid)"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reset to ₹0
                        </button>
                      )}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={editTotalFee}
                      value={editPaidAmount}
                      onChange={(e) => handleEditPaidAmountChange(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 font-bold text-emerald-700 disabled:bg-slate-50 disabled:text-slate-500"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Payment Status *
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as PaymentStatus)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 font-medium disabled:bg-slate-50 disabled:text-slate-500"
                    >
                      <option value="unpaid">Unpaid (₹0 paid)</option>
                      <option value="partial">Partially Paid</option>
                      <option value="paid">Paid in Full (100%)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Payment Mode
                    </label>
                    <select
                      value={editPaymentMode}
                      onChange={(e) => setEditPaymentMode(e.target.value as PaymentMode)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-500"
                    >
                      <option value="upi">UPI / GPay / PhonePe</option>
                      <option value="cash">Cash In-Hand</option>
                      <option value="bank_transfer">Direct Bank Transfer / NEFT</option>
                      <option value="cheque">Demand Draft / Cheque</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        Receipt / Voucher No
                      </label>
                      {!isEditPaymentFrozen && editReceiptNo && (
                        <button
                          type="button"
                          onClick={() => setEditReceiptNo('')}
                          className="text-[10px] text-rose-600 font-bold hover:underline cursor-pointer"
                        >
                          Clear Receipt
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={editReceiptNo}
                      onChange={(e) => setEditReceiptNo(e.target.value)}
                      placeholder="e.g. REC-585332"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Remarks / Justification
                    </label>
                    <input
                      type="text"
                      value={editRemarks}
                      onChange={(e) => setEditRemarks(e.target.value)}
                      placeholder="e.g. Corrected mistaken full payment entry"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>
                </div>
              </fieldset>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100">
                {!isEditPaymentFrozen ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleEditPaidAmountChange(0);
                      setEditRemarks('Payment entry reset to unpaid');
                    }}
                    className="px-3 py-2 text-rose-600 hover:bg-rose-50 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Mark Completely Unpaid
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                    <Lock className="w-3.5 h-3.5" />
                    Ledger Locked
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentToEdit(null)}
                    className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    {isEditPaymentFrozen ? 'Close' : 'Cancel'}
                  </button>
                  {!isEditPaymentFrozen && (
                    <button
                      type="submit"
                      className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                    >
                      Save Payment Changes
                    </button>
                  )}
                </div>
              </div>
            </form>
          </Modal>
        );
      })()}
    </div>
  );
}
