import React, { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { DatePicker, Input, Modal, message } from "antd";
import { DashboardSkeleton } from "../../../components/Skeletons";
import {
  approveLeave,
  getAttendance,
  getHRDashboard,
  getLeaveApplications,
  getPayroll,
  getStaffList,
  getStatutoryReportRaw,
  rejectLeave,
} from "../hr.service";
import { getDepartments } from "../../staff/staff.service";
import { useHrDashboardMetrics } from "../hooks/useHrRules";

const currency = (value) => `Rs ${Number(value || 0).toLocaleString("en-IN")}`;

const monthKey = (d) => dayjs(d).format("YYYY-MM");
const monthLabel = (d) => dayjs(d).format("MMM YY");

const EMPTY = {
  totalStaff: 0,
  attendancePercent: 0,
  pendingLeaves: 0,
  pendingPermissions: 0,
  presentToday: 0,
  absentToday: 0,
  onLeaveToday: 0,
};

const isTeaching = (text = "") => {
  const t = String(text).toLowerCase();
  return t.includes("teach") || t.includes("faculty") || t.includes("prof") || t.includes("hod");
};

const isOps = (text = "") => {
  const t = String(text).toLowerCase();
  return t.includes("ops") || t.includes("operation") || t.includes("support") || t.includes("maintenance") || t.includes("security");
};

const leaveBucket = (leave) => {
  const code = String(leave?.leaveType?.code || leave?.leaveType?.name || "").toLowerCase();
  if (code.includes("sick") || code === "sl") return "Sick Leaves";
  if (code.includes("casual") || code === "cl") return "Casual Leaves";
  return "Paid Leaves";
};

const getWeekNo = (date) => {
  const d = dayjs(date);
  if (!d.isValid()) return 0;
  const day = d.date();
  return Math.max(0, Math.min(3, Math.floor((day - 1) / 7)));
};

const buildAttendanceAreaPath = (trend) => {
  const points = trend.map((w, idx) => {
    const x = trend.length > 1 ? (idx / (trend.length - 1)) * 100 : 0;
    const y = 95 - (Math.max(0, Math.min(100, w.presentPct || 0)) * 0.7);
    return { x, y };
  });
  if (!points.length) return "M0,95 L100,95 L100,100 L0,100 Z";
  const start = `M${points[0].x},${points[0].y}`;
  const lines = points.slice(1).map((p) => ` L${p.x},${p.y}`).join("");
  return `${start}${lines} L100,100 L0,100 Z`;
};

const getLeaveStart = (leave) => leave?.fromDate || leave?.startDate || leave?.date || leave?.appliedDate || null;
const getLeaveEnd = (leave) => leave?.toDate || leave?.endDate || leave?.date || leave?.fromDate || leave?.startDate || null;

const toCategoryLabel = (category) => {
  const c = String(category || "").toUpperCase();
  if (c === "TEACHING_REGULAR") return "Teaching Staff – Regular";
  if (c === "TEACHING_TRAINEE") return "Teaching Staff – Trainee";
  if (c === "NON_TEACHING_REGULAR") return "Non-Teaching Staff – Regular";
  if (c === "NON_TEACHING_TRAINEE") return "Non-Teaching Staff – Trainee";
  if (c === "NON_TEACHING_ACTING_DRIVER") return "Non-Teaching Staff – Acting Driver (Day-Based)";
  if (c === "SPORTS_STAFF") return "Sports Staff";
  return formatCreatedCategory(category || "Uncategorized");
};

const formatCreatedCategory = (category) => {
  const raw = String(category || "").trim();
  if (!raw) return "Uncategorized";
  return raw
    .toLowerCase()
    .split("_")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : part))
    .join(" ");
};

const HRDashboardPage = ({ onNavigate }) => {
  const [loading, setLoading] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(dayjs());
  const [search, setSearch] = useState("");
  const [sortDesc, setSortDesc] = useState(true);
  const [dashboard, setDashboard] = useState(EMPTY);
  const [attendanceRows, setAttendanceRows] = useState([]);
  const [pendingLeaves, setPendingLeaves] = useState([]);
  const [approvedLeaves, setApprovedLeaves] = useState([]);
  const [payrollRows, setPayrollRows] = useState([]);
  const [staffRows, setStaffRows] = useState([]);
  const [departments, setDepartments] = useState([]);
  const { data: ruleMetrics } = useHrDashboardMetrics(monthKey(selectedMonth));
  const [statutorySeries, setStatutorySeries] = useState([]);
  const [actionLoading, setActionLoading] = useState(null);

  const fetchAll = async () => {
    setLoading(true);
    const m = monthKey(selectedMonth);

    try {
      const months = Array.from({ length: 6 }, (_, i) => selectedMonth.subtract(5 - i, "month"));
      const statutoryPromise = Promise.all(
        months.map((d) => getStatutoryReportRaw(monthKey(d)).catch(() => [])),
      );

      const [
        dashRes,
        attendanceRes,
        pendingLeavesRes,
        approvedLeavesRes,
        payrollRes,
        staffRes,
        departmentsRes,
      ] = await Promise.all([
        getHRDashboard({ month: m }),
        getAttendance({ month: m }),
        getLeaveApplications({ status: "PENDING", month: m }),
        getLeaveApplications({ status: "APPROVED", month: m }),
        getPayroll({ month: m }),
        getStaffList(),
        getDepartments(),
      ]);

      setDashboard({ ...EMPTY, ...(dashRes || {}) });
      setAttendanceRows(Array.isArray(attendanceRes) ? attendanceRes : []);
      setPendingLeaves(Array.isArray(pendingLeavesRes) ? pendingLeavesRes : []);
      setApprovedLeaves(Array.isArray(approvedLeavesRes) ? approvedLeavesRes : []);
      setPayrollRows(Array.isArray(payrollRes) ? payrollRes : payrollRes?.data || []);
      setStaffRows(Array.isArray(staffRes) ? staffRes : []);
      setDepartments(Array.isArray(departmentsRes) ? departmentsRes : []);
      setLoading(false);

      const statutoryRaw = await statutoryPromise;
      const trend = statutoryRaw.map((rows, i) => {
        const total = (Array.isArray(rows) ? rows : []).reduce(
          (sum, r) => sum + Number(r.pfDeduction || 0) + Number(r.employerPfContribution || 0) + Number(r.esiDeduction || 0) + Number(r.employerEsiContribution || 0),
          0,
        );
        return { label: monthLabel(months[i]), total };
      });
      setStatutorySeries(trend);
    } catch (err) {
      console.error(err);
      message.error("Failed to load HR dashboard data");
      setDashboard(EMPTY);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth]);

  const attendanceTrend = useMemo(() => {
    const weeks = [
      { present: 0, late: 0, absent: 0 },
      { present: 0, late: 0, absent: 0 },
      { present: 0, late: 0, absent: 0 },
      { present: 0, late: 0, absent: 0 },
    ];

    attendanceRows.forEach((r) => {
      const i = getWeekNo(r.date);
      if (!weeks[i]) return;
      const status = String(r.status || "").toUpperCase();
      if (status === "PRESENT") weeks[i].present += 1;
      else if (status === "LATE") weeks[i].late += 1;
      else if (status === "ABSENT") weeks[i].absent += 1;
    });

    return weeks.map((w, i) => {
      const total = w.present + w.late + w.absent;
      return {
        label: `Week ${String(i + 1).padStart(2, "0")}`,
        presentPct: total ? Math.round((w.present / total) * 100) : 0,
        latePct: total ? Math.round((w.late / total) * 100) : 0,
        absentPct: total ? Math.round((w.absent / total) * 100) : 0,
      };
    });
  }, [attendanceRows]);

  const leaveMix = useMemo(() => {
    const buckets = { "Paid Leaves": 0, "Sick Leaves": 0, "Casual Leaves": 0 };
    approvedLeaves.forEach((l) => {
      buckets[leaveBucket(l)] += Number(l.days || 0);
    });
    const total = buckets["Paid Leaves"] + buckets["Sick Leaves"] + buckets["Casual Leaves"];
    return { ...buckets, total };
  }, [approvedLeaves]);

  const todayApprovedLeaveCount = useMemo(() => {
    const today = dayjs().startOf("day");
    return approvedLeaves.reduce((sum, leave) => {
      const startRaw = getLeaveStart(leave);
      const endRaw = getLeaveEnd(leave);
      if (!startRaw) return sum;

      const start = dayjs(startRaw).startOf("day");
      const end = dayjs(endRaw || startRaw).endOf("day");
      if (!start.isValid() || !end.isValid()) return sum;
      const inRange = (today.isAfter(start) || today.isSame(start, "day")) && (today.isBefore(end) || today.isSame(end, "day"));
      return inRange ? sum + 1 : sum;
    }, 0);
  }, [approvedLeaves]);

  const presentTodayFromAttendance = useMemo(() => {
    const today = dayjs();
    return attendanceRows.reduce((count, row) => {
      const status = String(row?.status || "").toUpperCase();
      const isToday = dayjs(row?.date).isSame(today, "day");
      return status === "PRESENT" && isToday ? count + 1 : count;
    }, 0);
  }, [attendanceRows]);

  const payrollDist = useMemo(() => {
    const counters = {
      "Technical & Staff (Regular)": { amount: 0, count: 0 },
      "Technical & Staff (Trainee)": { amount: 0, count: 0 },
      "Plant Operations (Regular)": { amount: 0, count: 0 },
      "Plant Operations (Trainee)": { amount: 0, count: 0 },
    };

    const staffCategoryById = new Map(staffRows.map((s) => [s.id, String(s.category || "").toUpperCase()]));

    payrollRows.forEach((p) => {
      const amount = Number(p.netSalary || 0);
      const c = String(p.staff?.category || staffCategoryById.get(p.staffId) || "").toUpperCase();
      if (c.includes("TEACHING") && c.includes("TRAINEE")) {
        counters["Technical & Staff (Trainee)"].amount += amount;
        counters["Technical & Staff (Trainee)"].count += 1;
      } else if (c.includes("TEACHING")) {
        counters["Technical & Staff (Regular)"].amount += amount;
        counters["Technical & Staff (Regular)"].count += 1;
      } else if (c.includes("NON_TEACHING") && c.includes("TRAINEE")) {
        counters["Plant Operations (Trainee)"].amount += amount;
        counters["Plant Operations (Trainee)"].count += 1;
      } else {
        counters["Plant Operations (Regular)"].amount += amount;
        counters["Plant Operations (Regular)"].count += 1;
      }
    });

    const rows = Object.entries(counters).map(([label, value]) => ({
      label,
      amount: value.amount,
      count: value.count,
    }));
    const total = rows.reduce((sum, row) => sum + row.amount, 0);
    return { rows, total };
  }, [payrollRows, staffRows]);

  const staffByDepartment = useMemo(() => {
    const map = new Map();
    departments.forEach(d => map.set(d.name, 0));
    staffRows.forEach((s) => {
      const dept = s.department || "Unknown";
      map.set(dept, (map.get(dept) || 0) + 1);
    });

    let arr = Array.from(map.entries()).map(([name, count]) => ({ name, count }));
    if (search.trim()) {
      const q = search.toLowerCase();
      arr = arr.filter((x) => x.name.toLowerCase().includes(q));
    }
    arr.sort((a, b) => (sortDesc ? b.count - a.count : a.count - b.count));
    return arr;
  }, [staffRows, departments, search, sortDesc]);

  const staffCategoryCounts = useMemo(() => {
    const counters = new Map();

    staffRows.forEach((s) => {
      const key = String(s.category || "UNCATEGORIZED").toUpperCase();
      counters.set(key, (counters.get(key) || 0) + 1);
    });

    const total = Array.from(counters.values()).reduce((sum, n) => sum + n, 0);
    const denominator = total || 1;
    return {
      total,
      rows: Array.from(counters.entries())
        .map(([key, value]) => ({
          key,
          label: formatCreatedCategory(key),
          value,
          pct: Math.round((value / denominator) * 100),
        }))
        .sort((a, b) => b.value - a.value),
    };
  }, [staffRows]);

  const handleApproveLeave = (id) => {
    Modal.confirm({
      title: "Approve leave",
      content: "Confirm this leave approval?",
      onOk: async () => {
        setActionLoading(id);
        try {
          await approveLeave(id, {});
          message.success("Leave approved");
          fetchAll();
        } catch {
          message.error("Failed to approve leave");
        }
        setActionLoading(null);
      },
    });
  };

  const handleRejectLeave = (id) => {
    let reason = "";
    Modal.confirm({
      title: "Reject leave",
      content: <Input.TextArea id="hr-reject-leave-reason" name="hrRejectLeaveReason" rows={3} placeholder="Reason (optional)" onChange={(e) => { reason = e.target.value; }} />,
      okButtonProps: { danger: true },
      onOk: async () => {
        setActionLoading(id);
        try {
          await rejectLeave(id, { rejectionNote: reason });
          message.success("Leave rejected");
          fetchAll();
        } catch {
          message.error("Failed to reject leave");
        }
        setActionLoading(null);
      },
    });
  };

  const exportReport = () => {
    const payload = {
      month: monthKey(selectedMonth),
      dashboard,
      attendanceTrend,
      leaveMix,
      payrollDist,
      staffByDepartment,
      staffCategoryCounts,
      statutorySeries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `hr-dashboard-${monthKey(selectedMonth)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !dashboard) {
    return <DashboardSkeleton />;
  }

  const monthlyPayroll = payrollDist.total;
  const monthlyPayrollInr = `INR ${Number(monthlyPayroll || 0).toLocaleString("en-IN")}`;
  const attendancePeak = attendanceTrend.reduce((best, cur, idx) => {
    if (!best || cur.presentPct > best.presentPct) return { ...cur, idx };
    return best;
  }, null);
  const leaveTotal = leaveMix.total || 1;
  const paidPct = Math.round(((leaveMix["Paid Leaves"] || 0) / leaveTotal) * 100);
  const sickPct = Math.round(((leaveMix["Sick Leaves"] || 0) / leaveTotal) * 100);
  const casualPct = Math.max(0, 100 - paidPct - sickPct);
  const paidArc = Math.round((paidPct / 100) * 440);
  const sickArc = Math.round((sickPct / 100) * 440);
  const casualArc = Math.round((casualPct / 100) * 440);
  const selectedMonthLabel = selectedMonth.format("MMM YYYY");
  const now = dayjs();
  const monthEnd = selectedMonth.endOf("month");
  const daysUntilMonthEnd = selectedMonth.isSame(now, "month") ? Math.max(0, monthEnd.diff(now, "day")) : null;
  const leavePriorityLabel = todayApprovedLeaveCount >= 10 ? "High priority" : todayApprovedLeaveCount > 0 ? "Monitor" : "Low";
  const attendanceAreaPath = buildAttendanceAreaPath(attendanceTrend);
  const presentTodayPct = dashboard.totalStaff ? Math.min(100, Math.round((presentTodayFromAttendance / dashboard.totalStaff) * 100)) : 0;

  return (
    <div className="kodex-content-enter min-h-screen bg-[#F7F9FC] text-[#0F172A]">
      <main className="min-h-screen p-0">
        <div className="mb-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight text-[#123B70] m-0">Enterprise HR Overview</h2>
              <p className="text-slate-500 text-sm mt-1 mb-0">Real-time tracking of workforce attendance, payroll, and operational health.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate?.("hr-payroll")}
                className="flex items-center gap-1.5 rounded-xl bg-[#123B70] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#2878D0] transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">point_of_sale</span>
                Monthly Payroll
              </button>
              <button
                type="button"
                onClick={() => onNavigate?.("shift-management")}
                className="flex items-center gap-1.5 rounded-xl bg-white border border-[#DCE6F2] px-3.5 py-2 text-xs font-bold text-[#123B70] shadow-xs hover:bg-[#EAF3FF] transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-base text-[#2878D0]">schedule</span>
                Shift Management
              </button>
              <button
                type="button"
                onClick={() => onNavigate?.("bonus-management")}
                className="flex items-center gap-1.5 rounded-xl bg-white border border-[#DCE6F2] px-3.5 py-2 text-xs font-bold text-[#123B70] shadow-xs hover:bg-[#EAF3FF] transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-base text-[#2878D0]">redeem</span>
                Bonus Management
              </button>
              <DatePicker picker="month" allowClear={false} value={selectedMonth} onChange={(d) => d && setSelectedMonth(d)} />
            </div>
          </div>

          {/* 4 Primary KPI Cards */}
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="flex h-full flex-col justify-between rounded-xl border border-[#E6ECF5] bg-white p-3.5 shadow-[0_2px_10px_rgba(18,59,112,0.04)]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="m-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Employees</p>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#123B70]">
                  <span className="material-symbols-outlined text-lg">groups</span>
                </div>
              </div>
              <div className="flex items-end justify-between gap-2">
                <h3 className="m-0 truncate text-2xl font-extrabold text-[#123B70]">{ruleMetrics?.totalEmployees ?? dashboard.totalStaff ?? 0}</h3>
                <span className="shrink-0 rounded-full bg-[#EAF3FF] px-2 py-0.5 text-[11px] font-bold text-[#2878D0]">
                  {dashboard.pendingPermissions || 0} permissions
                </span>
              </div>
            </div>

            <div className="flex h-full flex-col justify-between rounded-xl border border-[#E6ECF5] bg-white p-3.5 shadow-[0_2px_10px_rgba(18,59,112,0.04)]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="m-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">Present Today</p>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#2878D0]">
                  <span className="material-symbols-outlined text-lg">how_to_reg</span>
                </div>
              </div>
              <div className="flex items-end justify-between gap-3">
                <h3 className="m-0 truncate text-2xl font-extrabold text-[#123B70]">{ruleMetrics?.presentToday ?? presentTodayFromAttendance}</h3>
                <div className="mb-1.5 h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-[#EAF0F7]">
                  <div className="h-full rounded-full bg-[#2878D0]" style={{ width: `${presentTodayPct}%` }} />
                </div>
              </div>
            </div>

            <div className="flex h-full flex-col justify-between rounded-xl border border-[#E6ECF5] bg-white p-3.5 shadow-[0_2px_10px_rgba(18,59,112,0.04)]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="m-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">Employees on Leave</p>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#123B70]">
                  <span className="material-symbols-outlined text-lg">pending_actions</span>
                </div>
              </div>
              <div className="flex items-end justify-between gap-2">
                <h3 className="m-0 truncate text-2xl font-extrabold text-[#123B70]">{ruleMetrics?.employeesOnLeave ?? todayApprovedLeaveCount}</h3>
                <span className="shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-600">
                  {leavePriorityLabel}
                </span>
              </div>
            </div>

            <div className="flex h-full flex-col justify-between rounded-xl border border-[#E6ECF5] bg-white p-3.5 shadow-[0_2px_10px_rgba(18,59,112,0.04)]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="m-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">Monthly Payroll</p>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#123B70]">
                  <span className="material-symbols-outlined text-lg">payments</span>
                </div>
              </div>
              <div className="flex items-end justify-between gap-2">
                <h3 className="m-0 truncate text-xl font-extrabold text-[#123B70]" title={monthlyPayrollInr}>{monthlyPayrollInr}</h3>
                <span className="shrink-0 text-[10px] font-bold uppercase text-slate-400">
                  {daysUntilMonthEnd === null ? selectedMonthLabel : `${daysUntilMonthEnd} days left`}
                </span>
              </div>
            </div>
          </div>

          {/* 6 Secondary KPI Cards */}
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            <div className="flex h-full flex-col justify-between rounded-xl border border-[#E6ECF5] bg-white p-3 shadow-[0_2px_8px_rgba(18,59,112,0.04)]">
              <p className="m-0 mb-1 truncate text-xs font-semibold text-slate-500">Absent Today</p>
              <h4 className="m-0 truncate text-xl font-extrabold text-rose-600">{ruleMetrics?.absentToday ?? dashboard.absentToday ?? 0}</h4>
            </div>
            <div className="flex h-full flex-col justify-between rounded-xl border border-[#E6ECF5] bg-white p-3 shadow-[0_2px_8px_rgba(18,59,112,0.04)]">
              <p className="m-0 mb-1 truncate text-xs font-semibold text-slate-500">Late Arrivals</p>
              <h4 className="m-0 truncate text-xl font-extrabold text-amber-600">{ruleMetrics?.lateArrivals ?? 0}</h4>
            </div>
            <div className="flex h-full flex-col justify-between rounded-xl border border-[#E6ECF5] bg-white p-3 shadow-[0_2px_8px_rgba(18,59,112,0.04)]">
              <p className="m-0 mb-1 truncate text-xs font-semibold text-slate-500">Overtime Employees</p>
              <h4 className="m-0 truncate text-xl font-extrabold text-[#2878D0]">{ruleMetrics?.overtimeEmployees ?? 0}</h4>
            </div>
            <div className="flex h-full flex-col justify-between rounded-xl border border-[#E6ECF5] bg-white p-3 shadow-[0_2px_8px_rgba(18,59,112,0.04)]">
              <p className="m-0 mb-1 truncate text-xs font-semibold text-slate-500">Grace Bonus Eligible</p>
              <h4 className="m-0 truncate text-xl font-extrabold text-emerald-600">{ruleMetrics?.graceBonusEligibleEmployees ?? 0}</h4>
            </div>
            <div className="flex h-full flex-col justify-between rounded-xl border border-[#E6ECF5] bg-white p-3 shadow-[0_2px_8px_rgba(18,59,112,0.04)]">
              <p className="m-0 mb-1 truncate text-xs font-semibold text-slate-500">Total OT Hours</p>
              <h4 className="m-0 truncate text-xl font-extrabold text-[#123B70]">{ruleMetrics?.totalOvertimeHours ?? 0}h</h4>
            </div>
            <div className="flex h-full flex-col justify-between rounded-xl border border-[#E6ECF5] bg-white p-3 shadow-[0_2px_8px_rgba(18,59,112,0.04)]">
              <p className="m-0 mb-1 truncate text-xs font-semibold text-slate-500">Total OT Amount</p>
              <h4 className="m-0 truncate text-xl font-extrabold text-[#123B70]">₹{Number(ruleMetrics?.totalOvertimeAmount || 0).toLocaleString("en-IN")}</h4>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-4 pb-6">
          <div className="col-span-12 rounded-xl border border-[#E6ECF5] bg-white p-5 shadow-[0_2px_10px_rgba(18,59,112,0.04)]">
            <div className="mb-4"><div><h3 className="text-lg font-extrabold text-[#123B70] m-0">Staff Headcount by Department</h3><p className="text-xs text-slate-500 mt-0.5 mb-0">Human resource distribution by department</p></div></div>
            <div className="grid grid-cols-1 gap-x-10 gap-y-2.5 md:grid-cols-2">
              {staffByDepartment.map((d) => {
                return (
                  <div key={d.name} className="flex items-center justify-between border-b border-[#E6ECF5] pb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#43474d]">{d.name}</span>
                    <span className="text-sm font-black text-[#00152a]">{d.count} STAFF</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>


    </div>
  );
};

export default HRDashboardPage;
