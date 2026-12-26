import React, { useEffect, useState, useRef } from "react";
import {
  Card,
  Table,
  Button,
  Modal,
  Drawer,
  Select,
  DatePicker,
  Tag,
  Space,
  message,
  Row,
  Col,
  Tabs,
  Typography,
  Divider,
} from "antd";
import {
  PrinterOutlined,
  DownloadOutlined,
  SyncOutlined,
  FileTextOutlined,
  EyeOutlined,
  SearchOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  FilePdfOutlined,
  ExclamationCircleOutlined,
} from "@ant-design/icons";
import {
  getPayslips,
  getPayslipById,
  regeneratePayslip,
} from "../hr.service";
import { getDepartments } from "../../staff/staff.service";
import { getAdminSettings } from "../../settings/settings.service";
import { exportToCSV } from "../../../utils/exportCsv";
import { TablePageSkeleton, useDelayedLoading } from "../../../components/Skeletons";
import dayjs from "dayjs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import html2canvas from "html2canvas";

const { Option } = Select;
const { Text, Title } = Typography;

const PayslipPage = () => {
  const [payslips, setPayslips] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);
  const showSkeleton = useDelayedLoading(loading && payslips.length === 0);
  const [selectedMonth, setSelectedMonth] = useState(dayjs().format("YYYY-MM"));
  const [selectedDept, setSelectedDept] = useState(null);
  const [selectedType, setSelectedType] = useState("FORM_25B");

  // View modal state
  const [previewModalVisible, setPreviewModalVisible] = useState(false);
  const [currentPayslip, setCurrentPayslip] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState(null);
  const [confirmRecord, setConfirmRecord] = useState(null);
  const [adminSettings, setAdminSettings] = useState(null);
  const [exportingBulkPdf, setExportingBulkPdf] = useState(false);

  const payslipRef = useRef(null);
  const bulkExportRef = useRef(null);

  const fetchPayslipData = async () => {
    try {
      setLoading(true);
      const params = { month: selectedMonth };
      if (selectedDept) params.department = selectedDept;
      if (selectedType) params.type = selectedType;

      const data = await getPayslips(params);
      setPayslips(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      message.error("Failed to load payslips");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayslipData();
  }, [selectedMonth, selectedDept, selectedType]);

  useEffect(() => {
    const loadInit = async () => {
      try {
        const [depts, settings] = await Promise.all([
          getDepartments(),
          getAdminSettings().catch(() => null),
        ]);
        setDepartments(Array.isArray(depts) ? depts : []);
        setAdminSettings(settings);
      } catch (err) {
        console.error(err);
      }
    };
    loadInit();
  }, []);

  const handleOpenPreview = async (record) => {
    try {
      const full = await getPayslipById(record.id);
      setCurrentPayslip(full);
      setPreviewModalVisible(true);
    } catch (err) {
      message.error("Failed to load payslip details");
    }
  };

  const handleRegenerate = async (payrollId) => {
    if (!payrollId || regeneratingId) return;
    setRegeneratingId(payrollId);
    try {
      const updatedPayslips = await regeneratePayslip(payrollId);
      if (Array.isArray(updatedPayslips) && updatedPayslips.length > 0) {
        setPayslips((prev) =>
          prev.map((row) => {
            const match = updatedPayslips.find((u) => u.id === row.id);
            return match ? { ...row, ...match } : row;
          })
        );
      }
      await fetchPayslipData();
      if (previewModalVisible && currentPayslip?.payrollId === payrollId) {
        const full = await getPayslipById(currentPayslip.id);
        setCurrentPayslip(full);
      }
      setConfirmRecord(null);
      message.success("Payslip regenerated successfully with updated payroll values");
    } catch (err) {
      message.error(err?.response?.data?.message || "Failed to regenerate payslip");
    } finally {
      setRegeneratingId(null);
    }
  };

  const handleDownloadPDF = async () => {
    if (!payslipRef.current) return;
    try {
      setDownloadingPdf(true);
      const element = payslipRef.current;
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const imgWidth = 210;
      const pageHeight = 297;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(
        `${currentPayslip?.type === "FORM_25B" ? "Form_25B" : "Payslip"}_${
          currentPayslip?.staff?.employeeId || "Staff"
        }_${currentPayslip?.month || selectedMonth}.pdf`
      );
      message.success("PDF exported successfully");
    } catch (err) {
      console.error(err);
      message.error("Failed to export PDF");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const parseEarningsBreakdown = (eb) => {
    if (!eb) return {};
    if (typeof eb === "string") {
      try {
        return JSON.parse(eb);
      } catch {
        return {};
      }
    }
    return eb;
  };

  const getPayslipExtraAllowance = (r) => {
    const eb = parseEarningsBreakdown(r?.payroll?.earningsBreakdown);
    if (eb && eb.EXTRA_ALLOWANCE !== undefined) {
      return Number(eb.EXTRA_ALLOWANCE || 0);
    }
    const snapEarnings =
      r?.snapshot?.salaryDetails?.earnings || r?.snapshot?.earnings || [];
    const extraItem = snapEarnings.find(
      (e) =>
        typeof e?.label === "string" &&
        e.label.toLowerCase().includes("extra allowance")
    );
    return Number(extraItem?.amount || 0);
  };

  const getPayslipBonus = (r) => {
    if (r?.payroll && r.payroll.approvedBonus !== undefined) {
      return Number(r.payroll.approvedBonus || 0);
    }
    const snapEarnings =
      r?.snapshot?.salaryDetails?.earnings || r?.snapshot?.earnings || [];
    const bonusItem = snapEarnings.find(
      (e) =>
        typeof e?.label === "string" &&
        (e.label === "Bonus" || e.label.startsWith("Bonus /"))
    );
    return Number(bonusItem?.amount || 0);
  };

  const handleExportCSV = () => {
    if (!payslips || payslips.length === 0) {
      message.warning("No payslip records to export");
      return;
    }

    const rows = payslips.map((r) => {
      const p = r.payroll || {};
      const extraAll = getPayslipExtraAllowance(r);
      const bonus = getPayslipBonus(r);
      const netPay = Number(p.netPayRounded || p.netSalary || 0);

      return {
        "Payslip No": r.payslipNumber || "",
        "Employee ID": r.staff?.employeeId || "",
        "Employee Name": r.staff?.name || "",
        Department: r.staff?.department || "",
        Designation: r.staff?.designation || "",
        Month: r.month || "",
        "Document Type":
          r.type === "FORM_25B" ? "Form 25B-cum-Payslip" : "Employee Payslip",
        "Basic Salary (INR)": Number(p.basicSalary || 0),
        "DA (INR)": Number(p.da || 0),
        "HRA (INR)": Number(p.hra || 0),
        "Bonus (INR)": bonus,
        "Extra Allowance (INR)": extraAll,
        "Gross Pay (INR)": Number(p.grossSalary || 0),
        "PF Deduction (INR)": Number(p.pfDeduction || 0),
        "ESI Deduction (INR)": Number(p.esiDeduction || 0),
        "LOP Deduction (INR)": Number(p.lopDeduction || 0),
        "Total Deductions (INR)": Number(p.totalDeductions || 0),
        "Net Pay (INR)": netPay,
        "Generated At": r.generatedAt
          ? dayjs(r.generatedAt).format("DD-MMM-YYYY HH:mm")
          : "",
      };
    });

    exportToCSV(
      rows,
      `${selectedType === "FORM_25B" ? "form-25b" : "payslips"}-${selectedMonth || "all"}.csv`
    );
    message.success("Payslip & Form 25B CSV exported");
  };

  const handleExportListPDF = async () => {
    if (!payslips || payslips.length === 0) {
      message.warning("No payslip records to export");
      return;
    }

    try {
      setExportingBulkPdf(true);
      await new Promise((resolve) => setTimeout(resolve, 250));

      const container = bulkExportRef.current;
      if (!container) {
        throw new Error("Bulk export container not ready");
      }

      const slipElements = container.querySelectorAll(".bulk-slip-page");
      if (!slipElements.length) {
        throw new Error("No slips rendered for export");
      }

      const pdf = new jsPDF("p", "mm", "a4");
      const imgWidth = 210;
      const pageHeight = 297;

      for (let i = 0; i < slipElements.length; i++) {
        const el = slipElements[i];
        const canvas = await html2canvas(el, {
          scale: 2,
          useCORS: true,
          backgroundColor: "#ffffff",
        });
        const imgData = canvas.toDataURL("image/png");
        const imgHeight = (canvas.height * imgWidth) / canvas.width;

        if (i > 0) {
          pdf.addPage();
        }

        let heightLeft = imgHeight;
        let position = 0;

        pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;

        while (heightLeft > 0) {
          position = heightLeft - imgHeight;
          pdf.addPage();
          pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
          heightLeft -= pageHeight;
        }
      }

      pdf.save(
        `${selectedType === "FORM_25B" ? "Form_25B_All_Slips" : "Employee_Payslips_All"}_${selectedMonth}.pdf`
      );
      message.success(`Exported ${slipElements.length} ${selectedType === "FORM_25B" ? "Form 25B" : "Employee"} payslip(s) to PDF`);
    } catch (err) {
      console.error(err);
      message.error("Failed to export PDF");
    } finally {
      setExportingBulkPdf(false);
    }
  };

  const columns = [
    {
      title: "Payslip No.",
      dataIndex: "payslipNumber",
      key: "payslipNumber",
      render: (no) => <Tag color="blue" style={{ fontWeight: 700 }}>{no}</Tag>,
    },
    {
      title: "Employee ID",
      key: "employeeId",
      render: (_, r) => <Tag color="default">{r.staff?.employeeId}</Tag>,
    },
    {
      title: "Employee Name",
      key: "employeeName",
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 700 }}>{r.staff?.name}</div>
          <div style={{ fontSize: 11, color: "#64748b" }}>
            {r.staff?.department} • {r.staff?.designation}
          </div>
        </div>
      ),
    },
    {
      title: "Month",
      dataIndex: "month",
      key: "month",
      render: (m) => <Tag color="cyan">{m}</Tag>,
    },
    {
      title: "Document Type",
      dataIndex: "type",
      key: "type",
      render: (t) =>
        t === "FORM_25B" ? (
          <Tag color="purple" style={{ fontWeight: 600 }}>Form 25B-cum-Payslip</Tag>
        ) : (
          <Tag color="green" style={{ fontWeight: 600 }}>Employee Payslip</Tag>
        ),
    },
    {
      title: "Bonus",
      key: "bonus",
      render: (_, r) => {
        const val = getPayslipBonus(r);
        return val > 0 ? (
          <Tag color="gold" style={{ fontWeight: 700 }}>
            ₹{val.toLocaleString("en-IN")}
          </Tag>
        ) : (
          "-"
        );
      },
    },
    {
      title: "Extra Allowance",
      key: "extraAllowance",
      render: (_, r) => {
        const val = getPayslipExtraAllowance(r);
        return val > 0 ? (
          <Tag color="cyan" style={{ fontWeight: 700 }}>
            ₹{val.toLocaleString("en-IN")}
          </Tag>
        ) : (
          "-"
        );
      },
    },
    {
      title: "Net Pay",
      key: "netPay",
      render: (_, r) => (
        <span style={{ fontWeight: 800, color: "#0f172a" }}>
          ₹{Number(r.payroll?.netPayRounded || r.payroll?.netSalary || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      title: "Generated At",
      dataIndex: "generatedAt",
      key: "generatedAt",
      render: (d) => dayjs(d).format("DD-MMM-YYYY HH:mm"),
    },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      render: (_, r) => (
        <Space size={6} wrap={false}>
          <Button
            size="small"
            type="primary"
            icon={<EyeOutlined />}
            onClick={() => handleOpenPreview(r)}
            style={{
              height: 28,
              padding: "0 10px",
              borderRadius: 8,
              fontWeight: 600,
              fontSize: 12,
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            View / Print
          </Button>
          <Button
            size="small"
            icon={<SyncOutlined spin={regeneratingId === r.payrollId} />}
            loading={regeneratingId === r.payrollId}
            disabled={Boolean(regeneratingId)}
            onClick={() => setConfirmRecord(r)}
            style={{
              height: 28,
              padding: "0 10px",
              borderRadius: 8,
              fontWeight: 600,
              fontSize: 12,
              background: regeneratingId === r.payrollId ? "#e0e7ff" : "#eef2ff",
              borderColor: "#c7d2fe",
              color: "#3730a3",
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            {regeneratingId === r.payrollId ? "Regenerating..." : "Regenerate"}
          </Button>
        </Space>
      ),
    },
  ];

  const snapshot = currentPayslip?.snapshot || {};
  const isForm25B = currentPayslip?.type === "FORM_25B";

  // Filter out Loan EMI from deductions on employee payslip
  const isLoanDeduction = (d) => {
    if (!d || !d.label) return false;
    const l = d.label.toLowerCase();
    return l.includes("loan") || l.includes("கடன்") || l.includes("emi");
  };

  // Normalize earnings so Bonus and Extra Allowance always appear clearly even on older snapshots
  const normalizeEarnings = (rawEarnings, form25bMode) => {
    const list = Array.isArray(rawEarnings) ? rawEarnings.map((e) => ({ ...e })) : [];
    const eb = parseEarningsBreakdown(currentPayslip?.payroll?.earningsBreakdown);
    const extraFromPayroll = Number(eb?.EXTRA_ALLOWANCE || 0);
    const bonusFromPayroll =
      currentPayslip?.payroll?.approvedBonus !== undefined
        ? Number(currentPayslip.payroll.approvedBonus || 0)
        : null;

    const hasExtraRow = list.some(
      (e) =>
        typeof e.label === "string" &&
        e.label.toLowerCase().includes("extra allowance")
    );

    const normalized = list.map((e) => {
      if (typeof e.label !== "string") return e;
      if (
        e.label === "Bonus" ||
        e.label.startsWith("Bonus /") ||
        e.label.includes("Approved Bonus") ||
        e.label === "Bonus / Incentive"
      ) {
        return {
          ...e,
          label: form25bMode ? "Bonus / போனஸ்" : "Bonus",
          amount: bonusFromPayroll !== null ? bonusFromPayroll : e.amount,
        };
      }
      if (e.label.toLowerCase().includes("extra allowance")) {
        return {
          ...e,
          label: form25bMode ? "Extra Allowance / கூடுதல் படி" : "Extra Allowance",
          amount: currentPayslip?.payroll ? extraFromPayroll : e.amount,
        };
      }
      if (
        !hasExtraRow &&
        extraFromPayroll > 0 &&
        (e.label.startsWith("Others /") || e.label === "Food & Others")
      ) {
        return {
          ...e,
          amount: Math.max(0, Number(e.amount || 0) - extraFromPayroll),
        };
      }
      return e;
    });

    if (!hasExtraRow && currentPayslip?.payroll) {
      normalized.push({
        label: form25bMode ? "Extra Allowance / கூடுதல் படி" : "Extra Allowance",
        amount: extraFromPayroll,
      });
    }

    return normalized;
  };

  // For Form 25B
  const form25BEarnings = normalizeEarnings(snapshot.salaryDetails?.earnings, true);
  const form25BDeductions = (snapshot.paymentAndDeductions?.deductions || []).filter(
    (d) => !isLoanDeduction(d)
  );
  const form25BTotalDeductions = form25BDeductions.reduce((acc, d) => acc + Number(d.amount || 0), 0);
  const form25BGross = Number(snapshot.salaryDetails?.grossPay || 0);
  const form25BNetPay = Math.round(form25BGross - form25BTotalDeductions);

  // For Regular Payslip
  const regularEarnings = normalizeEarnings(snapshot.earnings, false);
  const regularDeductions = (snapshot.deductions || []).filter(
    (d) => !isLoanDeduction(d)
  );
  const regularTotalDeductions = regularDeductions.reduce((acc, d) => acc + Number(d.amount || 0), 0);
  const regularGross = Number(snapshot.grossPay || 0);
  const regularNetPay = Math.round(regularGross - regularTotalDeductions);

  const renderSlipDocument = (slip) => {
    if (!slip) return null;
    const currentPayslip = slip;
    const snapshot = slip.snapshot || {};
    const isForm25B = slip.type === "FORM_25B";

    return (
      <>
        {/* Header */}
        <div style={{ textAlign: "center", borderBottom: "2px solid #000000", paddingBottom: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#000000", textTransform: "uppercase" }}>
            {adminSettings?.schoolName || "TEXTILE MANUFACTURING MILLS PRIVATE LIMITED"}
          </h2>
          <div style={{ fontSize: 11, color: "#222222" }}>
            {adminSettings?.address || "SF No. 124/2, Mill Road, Avinashi, Tirupur, Tamil Nadu - 641602"}
          </div>
          <div style={{ fontSize: 13, fontWeight: 800, marginTop: 6, color: "#000000" }}>
            {isForm25B
              ? "FORM 25B-CUM-PAYSLIP / ஊதிய இரசீது மற்றும் படிவம் 25B"
              : "EMPLOYEE PAYSLIP / ஊழியர் ஊதிய இரசீது"}
          </div>
          <div style={{ fontSize: 11, color: "#333333" }}>
            {isForm25B && "[Rule 103-B of Tamil Nadu Factories Rules, 1950] • "}
            For the Month of: <strong>{currentPayslip.month}</strong>
          </div>
        </div>

        {isForm25B ? (
          /* CLIENT FORM 25B-CUM-PAYSLIP LAYOUT */
          (() => {
            const p = currentPayslip?.payroll || {};
            const st = currentPayslip?.staff || {};
            const emp = snapshot.employeeInfo || {};
            const att = snapshot.attendanceDetails || {};
            const payDed = snapshot.paymentAndDeductions || {};

            const totalSalaryDays = Number(p.totalSalaryDays || att.totalSalaryDays || 30);
            const attendedDays = Number(p.attendedDays ?? att.attendedDays ?? 0);
            const leaveWithWages = Number(p.leaveWithWages ?? att.leaveWithWages ?? 0);
            const holidays = Number(p.holidays ?? att.holidays ?? 0);
            const paidDays = Number(p.paidDays ?? att.paidDays ?? totalSalaryDays);
            const lopDays = Number(p.lopDays ?? att.lossOfPay ?? 0);
            const ratio = totalSalaryDays > 0 ? paidDays / totalSalaryDays : 1;

            const basic = Number(p.basicSalary || 0);
            const da = Number(p.da || 0);
            const hra = Number(p.hra || 0);
            const conveyance = Number(p.conveyanceAllowance || 0);
            const eb = parseEarningsBreakdown(p.earningsBreakdown);
            const extraAll = Number(eb?.EXTRA_ALLOWANCE || 0);
            const others = Number(p.foodAllowance || 0) + Number(p.medicalAllowance || 0) + Math.max(0, Number(p.otherAllowances || 0) - extraAll);
            const attnBonus = Number(p.attendanceBonus || 0);
            const bonus = Number(p.approvedBonus || 0);
            const otAmt = Number(p.overtimeAmount || 0);
            const busFare = Number(p.busFareAllowance || 0);
            const grossFixtures = basic + da + hra + conveyance + others + attnBonus + bonus + extraAll;
            const earnedGross = Math.round(grossFixtures * ratio);

            const pf = Number(p.pfDeduction || 0);
            const esi = Number(p.esiDeduction || 0);
            const transport = Number(p.transportDeduction || 0);
            const lunch = Number(p.lunchDeduction || 0);
            const advance = Number(p.advanceDeduction || 0);
            const lwf = 0;
            const tdsPt = Number(p.tdsDeduction || 0) + Number(p.ptDeduction || 0) + Number(p.otherDeductions || 0);
            const totalDed = Number(p.totalDeductions ?? form25BTotalDeductions ?? 0);
            const netPay = Number(p.netPayRounded || p.netSalary || form25BNetPay || 0);

            const c = {
              border: "1px solid #334155",
              padding: "3px 6px",
              fontSize: 11,
              verticalAlign: "middle",
            };
            const shaded = { ...c, background: "#e2e8f0", fontWeight: 700 };
            const num = { ...c, textAlign: "right", fontWeight: 600 };

            return (
              <div style={{ marginTop: 4 }}>
                <div
                  style={{
                    background: "#cbd5e1",
                    border: "1px solid #334155",
                    borderBottom: "none",
                    textAlign: "center",
                    padding: "4px 8px",
                    fontSize: 11,
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: 12 }}>
                    Form 25B-Cum-PaySlip for the month of {dayjs(currentPayslip.month).format("MMMM - YYYY")}
                  </div>
                  <div>(Prescribed Under Rule 103-B of the Factories Rules 1956)</div>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
                  <colgroup>
                    <col style={{ width: "26%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "36%" }} />
                    <col style={{ width: "14%" }} />
                  </colgroup>
                  <tbody>
                    <tr>
                      <td style={c}><strong>Reg.No / பதிவு எண்.</strong></td>
                      <td style={{ ...c, textAlign: "center", fontWeight: 700 }} colSpan={2}>
                        {emp.registrationNumber || st.registrationNumber || "-"}
                      </td>
                      <td style={c}><strong>Uan Number /</strong> {emp.uanNumber || "-"}</td>
                      <td style={c}><strong>ESI No /</strong> {emp.esiNumber || "-"}</td>
                    </tr>
                    <tr>
                      <td style={c}><strong>Emp.No / பணியாளர் எண்</strong></td>
                      <td style={{ ...c, textAlign: "center", fontWeight: 700 }} colSpan={2}>
                        {emp.employeeNumber || st.employeeId || "-"}
                      </td>
                      <td style={c}>Total Salary Days / மொத்த சம்பள நாட்கள்</td>
                      <td style={num}>{totalSalaryDays}</td>
                    </tr>
                    <tr>
                      <td style={c}><strong>Employee Name / தொழிலாளியின்பெயர்</strong></td>
                      <td style={{ ...c, textAlign: "center", fontWeight: 700 }} colSpan={2}>
                        {emp.employeeName || st.name || "-"}
                      </td>
                      <td style={c}>Attended Days / பணிக்கு வந்த நாட்கள்</td>
                      <td style={num}>{attendedDays}</td>
                    </tr>
                    <tr>
                      <td style={c}><strong>Department / துறை</strong></td>
                      <td style={{ ...c, textAlign: "center" }} colSpan={2}>
                        {emp.department || st.department || "-"}
                      </td>
                      <td style={c}>Leave With Wages / சம்பளமுடன் விடுப்பு</td>
                      <td style={num}>{leaveWithWages}</td>
                    </tr>
                    <tr>
                      <td style={c}><strong>Designation / பதவி</strong></td>
                      <td style={{ ...c, textAlign: "center" }} colSpan={2}>
                        {emp.designation || st.designation || "-"}
                      </td>
                      <td style={c}>Holidays / விடுமுறை நாட்கள்</td>
                      <td style={num}>{holidays}</td>
                    </tr>
                    <tr>
                      <td style={c}><strong>Date Of Joining / பணியில் சேர்ந்த தேதி</strong></td>
                      <td style={{ ...c, textAlign: "center" }} colSpan={2}>
                        {emp.dateOfJoining || "-"}
                      </td>
                      <td style={c}>Paid Days / சம்பளம் பெற்ற நாட்கள்</td>
                      <td style={num}>{paidDays}</td>
                    </tr>
                    <tr>
                      <td style={c}><strong>Account Number / வங்கி கணக்கு எண்.</strong></td>
                      <td style={{ ...c, textAlign: "center" }} colSpan={2}>
                        {emp.accountNumber || st.bankAccountNo || "-"}
                      </td>
                      <td style={c}>Loss of Pay / சம்பளமில்லா நாட்கள்</td>
                      <td style={num}>{lopDays}</td>
                    </tr>
                    <tr>
                      <td style={c}><strong>Bank Name / வங்கிபெயர்</strong></td>
                      <td style={{ ...c, textAlign: "center" }} colSpan={2}>
                        {emp.bankName || st.bankName || "-"}
                      </td>
                      <td style={c}>Date of Payment / சம்பளம் வழங்கும் நாள்</td>
                      <td style={num}>{payDed.dateOfPayment || "-"}</td>
                    </tr>
                    <tr>
                      <td style={{ ...shaded, textAlign: "center" }}>Salary Details</td>
                      <td style={{ ...shaded, textAlign: "center" }}>Fixtures</td>
                      <td style={{ ...shaded, textAlign: "center" }}>Earnings</td>
                      <td style={c}><strong>Pay Mode</strong></td>
                      <td style={{ ...c, textAlign: "center", fontWeight: 700 }}>{payDed.payMode || p.paymentMode || "BANK"}</td>
                    </tr>
                    <tr>
                      <td style={c}>Basic / அடிப்படை சம்பளம்</td>
                      <td style={num}>{basic.toLocaleString("en-IN")}</td>
                      <td style={num}>{Math.round(basic * ratio).toLocaleString("en-IN")}</td>
                      <td style={c}>Provident Fund / வருங்கால வைப்பு நிதி</td>
                      <td style={num}>{pf.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={c}>Dearness Allowance / பஞ்சபடி</td>
                      <td style={num}>{da.toLocaleString("en-IN")}</td>
                      <td style={num}>{Math.round(da * ratio).toLocaleString("en-IN")}</td>
                      <td style={c}>ESI / பணியாளர் காப்பீடு</td>
                      <td style={num}>{esi.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={c}>HRA / வாடகைப்படி</td>
                      <td style={num}>{hra.toLocaleString("en-IN")}</td>
                      <td style={num}>{Math.round(hra * ratio).toLocaleString("en-IN")}</td>
                      <td style={c}>Transport / போக்குவரத்துப்படி</td>
                      <td style={num}>{transport.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={c}>Conveyance / பயணப்படி</td>
                      <td style={num}>{conveyance.toLocaleString("en-IN")}</td>
                      <td style={num}>{Math.round(conveyance * ratio).toLocaleString("en-IN")}</td>
                      <td style={c}>Lunch / உணவகம்</td>
                      <td style={num}>{lunch.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={c}>Others / நிலுவைத்தொகை</td>
                      <td style={num}>{others.toLocaleString("en-IN")}</td>
                      <td style={num}>{Math.round(others * ratio).toLocaleString("en-IN")}</td>
                      <td style={c}>Advance / முன்பணம்</td>
                      <td style={num}>{advance.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={c}>Attendance Bonus / வருகை பதிவு ஊக்கத்தொகை</td>
                      <td style={num}>{attnBonus.toLocaleString("en-IN")}</td>
                      <td style={num}>{Math.round(attnBonus * ratio).toLocaleString("en-IN")}</td>
                      <td style={c}>LWF / தொழிலாளர் நல நிதி</td>
                      <td style={num}>{lwf}</td>
                    </tr>
                    <tr>
                      <td style={c}>Bonus &amp; Extra Allowance / போனஸ் &amp; கூடுதல் படி</td>
                      <td style={num}>{(bonus + extraAll).toLocaleString("en-IN")}</td>
                      <td style={num}>{(bonus + extraAll).toLocaleString("en-IN")}</td>
                      <td style={c}>TDS / Professional Tax</td>
                      <td style={num}>{tdsPt.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={c}>OT Hrs &amp; Amount / மிகை நேரம் மற்றும் தொகை</td>
                      <td style={num}>{p.overtimeHours || 0}</td>
                      <td style={num}>{otAmt.toLocaleString("en-IN")}</td>
                      <td style={shaded}>Total Deductions / மொத்தம் பிடித்தம்</td>
                      <td style={{ ...shaded, textAlign: "right" }}>{totalDed.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={shaded}>Gross Pay / மொத்த சம்பளம்</td>
                      <td style={{ ...shaded, textAlign: "right" }}>{grossFixtures.toLocaleString("en-IN")}</td>
                      <td style={{ ...shaded, textAlign: "right" }}>{earnedGross.toLocaleString("en-IN")}</td>
                      <td style={{ ...c, textAlign: "center", verticalAlign: "bottom", fontWeight: 700 }} colSpan={2} rowSpan={4}>
                        Signature of the Manager / மேலாளர் கையொப்பம்
                      </td>
                    </tr>
                    <tr>
                      <td style={c}><strong>Net Pay(Rounded Off) / நிகர சம்பளம்</strong></td>
                      <td style={{ ...num, textAlign: "center", fontWeight: 800 }} colSpan={2}>{netPay.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={c}><strong>TRAVEL / BUS FARE</strong></td>
                      <td style={{ ...num, textAlign: "center" }} colSpan={2}>{busFare.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={shaded}>Net Pay(Rounded Off) / நிகர சம்பளம்</td>
                      <td style={{ ...shaded, textAlign: "center", fontSize: 13 }} colSpan={2}>₹{netPay.toLocaleString("en-IN")}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })()
        ) : (
          /* CLIENT BILINGUAL EMPLOYEE PAYSLIP LAYOUT */
          (() => {
            const p = currentPayslip?.payroll || {};
            const st = currentPayslip?.staff || {};
            const emp = snapshot.employeeDetails || {};
            const att = snapshot.attendance || {};
            const calcDays = Number(p.totalSalaryDays || att.attendanceCalculationDays || 30);
            const presentDays = Number(p.attendedDays ?? att.presentDays ?? 0);
            const leaveWages = Number(p.leaveWithWages ?? att.leaveWithWages ?? 0);
            const elLeave = Number(att.elLeave ?? p.leaveWithWages ?? 0);
            const paidDays = Number(p.paidDays ?? att.totalPaidDays ?? calcDays);
            const lopDays = Number(p.lopDays ?? att.lopDays ?? 0);
            const ratio = calcDays > 0 ? paidDays / calcDays : 1;

            const basicDa = Number(p.basicSalary || 0) + Number(p.da || 0);
            const hra = Number(p.hra || 0);
            const medical = Number(p.medicalAllowance || 0);
            const conveyance = Number(p.conveyanceAllowance || 0);
            const eb = parseEarningsBreakdown(p.earningsBreakdown);
            const extraAll = Number(eb?.EXTRA_ALLOWANCE || 0);
            const others = Number(p.foodAllowance || 0) + Math.max(0, Number(p.otherAllowances || 0) - extraAll);
            const attnBonus = Number(p.attendanceBonus || 0);
            const bonus = Number(p.approvedBonus || 0);
            const otAmt = Number(p.overtimeAmount || 0);
            const busFare = Number(p.busFareAllowance || 0);
            const grossBase = basicDa + hra + medical + conveyance + others + attnBonus + bonus + extraAll;
            const earnedGross = Math.round(grossBase * ratio);

            const pf = Number(p.pfDeduction || 0);
            const esi = Number(p.esiDeduction || 0);
            const loan = Number(p.loanEMIDeduction || 0);
            const otherDed =
              Number(p.otherDeductions || 0) +
              Number(p.tdsDeduction || 0) +
              Number(p.ptDeduction || 0) +
              Number(p.transportDeduction || 0) +
              Number(p.lunchDeduction || 0);
            const adv = Number(p.advanceDeduction || 0);
            const totalDed = Number(p.totalDeductions ?? regularTotalDeductions ?? 0);
            const bankCredit = Number(p.netPayRounded || p.netSalary || regularNetPay || 0);

            const cellStyle = {
              border: "1px solid #334155",
              padding: "4px 6px",
              fontSize: 11,
              verticalAlign: "middle",
            };
            const shadedCell = { ...cellStyle, background: "#e2e8f0", fontWeight: 700 };
            const numCell = { ...cellStyle, textAlign: "right", fontWeight: 600 };

            return (
              <div style={{ marginTop: 4 }}>
                <div
                  style={{
                    background: "#cbd5e1",
                    border: "1px solid #334155",
                    borderBottom: "none",
                    textAlign: "center",
                    padding: "4px 8px",
                    fontWeight: 800,
                    fontSize: 12,
                  }}
                >
                  PAY SLIP &nbsp; சம்பள சீட்டு &nbsp; {dayjs(currentPayslip.month).format("MMM-YYYY").toUpperCase()}
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
                  <colgroup>
                    <col style={{ width: "16%" }} />
                    <col style={{ width: "18%" }} />
                    <col style={{ width: "14%" }} />
                    <col style={{ width: "14%" }} />
                    <col style={{ width: "15%" }} />
                    <col style={{ width: "15%" }} />
                    <col style={{ width: "8%" }} />
                  </colgroup>
                  <tbody>
                    <tr>
                      <td style={cellStyle}><strong>ID NUMBER</strong></td>
                      <td style={cellStyle}>பணியாளர் எண்</td>
                      <td style={{ ...cellStyle, textAlign: "center", fontWeight: 700 }} colSpan={2}>
                        {emp.employeeId || st.employeeId || "-"}
                      </td>
                      <td style={shadedCell}>ATTENDANCE DETAILS</td>
                      <td style={shadedCell} colSpan={2}>வருகை விவரங்கள்</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>Employee Name</strong></td>
                      <td style={cellStyle}>பணியாளர் பெயர்</td>
                      <td style={{ ...cellStyle, textAlign: "center", fontWeight: 700 }} colSpan={2}>
                        {emp.employeeName || st.name || "-"}
                      </td>
                      <td style={cellStyle}><strong>CALCULATION DAYS</strong></td>
                      <td style={cellStyle}>கணக்கிடும் நாட்கள்</td>
                      <td style={numCell}>{calcDays}</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>Department / Designation</strong></td>
                      <td style={cellStyle}>துறை / பதவி</td>
                      <td style={{ ...cellStyle, textAlign: "center", fontWeight: 600 }}>
                        {emp.department || st.department || "-"}
                      </td>
                      <td style={{ ...cellStyle, textAlign: "center", fontWeight: 600 }}>
                        {emp.designation || st.designation || "-"}
                      </td>
                      <td style={cellStyle}><strong>PRESENT DAYS</strong></td>
                      <td style={cellStyle}>வருகை நாட்கள்</td>
                      <td style={numCell}>{presentDays}</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>UAN / ESI NO</strong></td>
                      <td style={cellStyle}></td>
                      <td style={{ ...cellStyle, textAlign: "center" }}>{emp.uanNumber || "-"}</td>
                      <td style={{ ...cellStyle, textAlign: "center" }}>{emp.esiNumber || "-"}</td>
                      <td style={cellStyle}><strong>LEAVE WITH WAGES</strong></td>
                      <td style={cellStyle}>சம்பளத்துடன் கூடிய விடுப்பு</td>
                      <td style={numCell}>{leaveWages}</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>Account Holder Name / BANK</strong></td>
                      <td style={cellStyle}>கணக்கு வைத்திருப்பவரின்</td>
                      <td style={{ ...cellStyle, textAlign: "center" }}>{emp.employeeName || st.name || "-"}</td>
                      <td style={{ ...cellStyle, textAlign: "center" }}>{emp.bankName || st.bankName || "-"}</td>
                      <td style={cellStyle}><strong>EL LEAVE</strong></td>
                      <td style={cellStyle}>இ.எல்.விடுப்பு</td>
                      <td style={numCell}>{elLeave}</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>Account Number / Branch</strong></td>
                      <td style={cellStyle}>கணக்கு எண் / கிளை</td>
                      <td style={{ ...cellStyle, textAlign: "center" }}>{emp.accountNumber || st.bankAccountNo || "-"}</td>
                      <td style={{ ...cellStyle, textAlign: "center" }}>{st.bankBranch || emp.ifscCode || "-"}</td>
                      <td style={cellStyle}><strong>TOTAL DAYS</strong></td>
                      <td style={cellStyle}>மொத்த நாட்கள்</td>
                      <td style={numCell}>{paidDays}</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>Pay Mode</strong></td>
                      <td style={cellStyle}>சம்பள முறை ({p.paymentMode || st.paymentMode || "BT"})</td>
                      <td style={{ ...shadedCell, textAlign: "center" }}>GROSS (சம்பளம்)</td>
                      <td style={{ ...shadedCell, textAlign: "center" }}>EARNED (சம்பாதித்தது)</td>
                      <td style={cellStyle}><strong>LOSS OF PAY</strong></td>
                      <td style={cellStyle}>விடுப்பு நாட்கள்</td>
                      <td style={numCell}>{lopDays}</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>Basic+Da</strong></td>
                      <td style={cellStyle}>அடிப்படைசம்பளம் மற்றும் பஞ்சப்படி</td>
                      <td style={numCell}>{basicDa.toLocaleString("en-IN")}</td>
                      <td style={numCell}>{Math.round(basicDa * ratio).toLocaleString("en-IN")}</td>
                      <td style={cellStyle}><strong>LINE</strong></td>
                      <td style={{ ...cellStyle, textAlign: "center", fontWeight: 700 }} colSpan={2}>
                        {emp.department || st.department || "-"}
                      </td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>HRA</strong></td>
                      <td style={cellStyle}>வாடகைப்படி</td>
                      <td style={numCell}>{hra.toLocaleString("en-IN")}</td>
                      <td style={numCell}>{Math.round(hra * ratio).toLocaleString("en-IN")}</td>
                      <td style={shadedCell}>DEDUCTIONS</td>
                      <td style={shadedCell} colSpan={2}>பிடித்தம்</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>MEDICAL</strong></td>
                      <td style={cellStyle}>மெடிக்கல்</td>
                      <td style={numCell}>{medical.toLocaleString("en-IN")}</td>
                      <td style={numCell}>{Math.round(medical * ratio).toLocaleString("en-IN")}</td>
                      <td style={cellStyle}><strong>PROVIDENT FUND</strong></td>
                      <td style={cellStyle}>வருங்கால வைப்பு நிதி</td>
                      <td style={numCell}>{pf.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>Conveyance</strong></td>
                      <td style={cellStyle}>பயணப்படி</td>
                      <td style={numCell}>{conveyance.toLocaleString("en-IN")}</td>
                      <td style={numCell}>{Math.round(conveyance * ratio).toLocaleString("en-IN")}</td>
                      <td style={cellStyle}><strong>ESI</strong></td>
                      <td style={cellStyle}>காப்பீடு</td>
                      <td style={numCell}>{esi.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>Others</strong></td>
                      <td style={cellStyle}>நிலுவைத்தொகை</td>
                      <td style={numCell}>{others.toLocaleString("en-IN")}</td>
                      <td style={numCell}>{Math.round(others * ratio).toLocaleString("en-IN")}</td>
                      <td style={cellStyle}><strong>LOAN</strong></td>
                      <td style={cellStyle}>கடனுதவி</td>
                      <td style={numCell}>{loan.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>Attendance Bonus</strong></td>
                      <td style={cellStyle}>வருகைப்பதிவு ஊக்கத் தொகை</td>
                      <td style={numCell}>{attnBonus.toLocaleString("en-IN")}</td>
                      <td style={numCell}>{Math.round(attnBonus * ratio).toLocaleString("en-IN")}</td>
                      <td style={cellStyle}><strong>OTHER DEDUCTION / TDS</strong></td>
                      <td style={cellStyle}>இதர பிடித்தம் - வரிபடி</td>
                      <td style={numCell}>{otherDed.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>Bonus / Extra Allowance</strong></td>
                      <td style={cellStyle}>போனஸ் / கூடுதல் படி</td>
                      <td style={numCell}>{(bonus + extraAll).toLocaleString("en-IN")}</td>
                      <td style={numCell}>{(bonus + extraAll).toLocaleString("en-IN")}</td>
                      <td style={cellStyle}><strong>ADVANCE</strong></td>
                      <td style={cellStyle}>முன்பணம்</td>
                      <td style={numCell}>{adv.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={shadedCell}>Gross Pay</td>
                      <td style={shadedCell}>மொத்த சம்பளம்</td>
                      <td style={{ ...shadedCell, textAlign: "right" }}>{grossBase.toLocaleString("en-IN")}</td>
                      <td style={{ ...shadedCell, textAlign: "right" }}>{earnedGross.toLocaleString("en-IN")}</td>
                      <td style={shadedCell}>TOTAL DEDUCTION</td>
                      <td style={shadedCell}>மொத்த பிடித்தம்</td>
                      <td style={{ ...shadedCell, textAlign: "right" }}>{totalDed.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>OT AMOUNT</strong></td>
                      <td style={cellStyle}>கூடுதல் நேர தொகை</td>
                      <td style={{ ...numCell, textAlign: "center" }} colSpan={2}>{otAmt.toLocaleString("en-IN")}</td>
                      <td style={{ ...cellStyle, textAlign: "center", verticalAlign: "bottom", fontWeight: 700 }} colSpan={3} rowSpan={4}>
                        SIGNATURE OF THE MANAGER / மேலாளர் கையொப்பம்
                      </td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>BUS FARE</strong></td>
                      <td style={cellStyle}>பயணப்படி</td>
                      <td style={{ ...numCell, textAlign: "center" }} colSpan={2}>{busFare.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={cellStyle}><strong>TOTAL DEDUCTION</strong></td>
                      <td style={cellStyle}>மொத்த பிடித்தம்</td>
                      <td style={{ ...numCell, textAlign: "center" }} colSpan={2}>{totalDed.toLocaleString("en-IN")}</td>
                    </tr>
                    <tr>
                      <td style={shadedCell}>BANK CREDIT AMOUNT</td>
                      <td style={shadedCell}>வங்கியில் செலுத்தப்பட்ட ஊதியம்</td>
                      <td style={{ ...shadedCell, textAlign: "center", fontSize: 13 }} colSpan={2}>
                        ₹{bankCredit.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })()
        )}
      </>
    );
  };

  if (showSkeleton) {
    return <TablePageSkeleton kpiCount={0} rows={6} />;
  }

  return (
    <div className="kodex-content-enter" style={{ padding: 24, maxWidth: 1400, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, margin: 0, color: "var(--primary, #0f172a)" }}>
            Payslip & Form 25B Generation
          </h2>
          <p style={{ color: "#64748b", margin: "4px 0 0" }}>
            Official Tamil Nadu Factories Act Form 25B-cum-Payslip and Textile Mill Monthly Payslips with Bilingual Tamil/English Layout.
          </p>
        </div>
        <Space size="middle" wrap>
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExportCSV}
            disabled={payslips.length === 0}
            size="large"
            style={{ borderRadius: 10 }}
          >
            Export CSV
          </Button>
          <Button
            type="primary"
            icon={<FilePdfOutlined />}
            onClick={handleExportListPDF}
            loading={exportingBulkPdf}
            disabled={payslips.length === 0}
            size="large"
            style={{ borderRadius: 10 }}
          >
            Export PDF
          </Button>
        </Space>
      </div>

      {/* Filter Card */}
      <Card style={{ borderRadius: 16, marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
              SALARY MONTH
            </label>
            <DatePicker.MonthPicker
              value={dayjs(selectedMonth)}
              onChange={(d) => setSelectedMonth(d ? d.format("YYYY-MM") : dayjs().format("YYYY-MM"))}
              style={{ width: 180 }}
            />
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
              DOCUMENT FORMAT
            </label>
            <Select
              value={selectedType}
              onChange={setSelectedType}
              style={{ width: 240 }}
            >
              <Option value="FORM_25B">Form 25B-cum-Payslip (படிவம் 25B)</Option>
              <Option value="REGULAR_PAYSLIP">Monthly Employee Payslip</Option>
            </Select>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
              DEPARTMENT
            </label>
            <Select
              allowClear
              placeholder="All Departments"
              value={selectedDept}
              onChange={setSelectedDept}
              style={{ width: 200 }}
            >
              {departments.map((d) => (
                <Option key={d.id} value={d.name}>
                  {d.name}
                </Option>
              ))}
            </Select>
          </div>

          <div style={{ marginTop: 20 }}>
            <Button type="primary" icon={<SearchOutlined />} onClick={fetchPayslipData}>
              Filter
            </Button>
          </div>
        </div>
      </Card>

      {/* Table */}
      <Card style={{ borderRadius: 16 }}>
        <Table
          dataSource={payslips}
          columns={columns}
          rowKey="id"
          loading={loading}
          scroll={{ x: "max-content" }}
          pagination={{ pageSize: 15 }}
        />
      </Card>

      {/* Regenerate Confirmation Modal */}
      <Modal
        open={Boolean(confirmRecord)}
        onCancel={() => {
          if (!regeneratingId) setConfirmRecord(null);
        }}
        closable={!regeneratingId}
        maskClosable={!regeneratingId}
        width={480}
        centered
        title={
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <ExclamationCircleOutlined style={{ color: "#d97706", fontSize: 20 }} />
            <span style={{ fontWeight: 700, fontSize: 16, color: "#0f172a" }}>
              Confirm Payslip Regeneration
            </span>
          </div>
        }
        footer={[
          <Button
            key="cancel"
            onClick={() => setConfirmRecord(null)}
            disabled={Boolean(regeneratingId)}
            style={{ borderRadius: 8, fontWeight: 600 }}
          >
            Cancel
          </Button>,
          <Button
            key="confirm"
            type="primary"
            icon={<SyncOutlined />}
            loading={Boolean(regeneratingId && confirmRecord?.payrollId === regeneratingId)}
            disabled={Boolean(regeneratingId)}
            onClick={() => handleRegenerate(confirmRecord?.payrollId)}
            style={{
              borderRadius: 8,
              fontWeight: 600,
              background: "#0f172a",
              borderColor: "#0f172a",
            }}
          >
            {regeneratingId ? "Regenerating..." : "Confirm & Regenerate"}
          </Button>,
        ]}
      >
        {confirmRecord && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 8 }}>
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: 10,
                padding: "12px 16px",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>EMPLOYEE</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>
                  {confirmRecord.staff?.name || "-"}
                </div>
                <div style={{ fontSize: 12, color: "#475569" }}>
                  {confirmRecord.staff?.employeeId || "-"}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>PAYSLIP MONTH</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>
                  {confirmRecord.month}
                </div>
                <div style={{ fontSize: 12, color: "#475569" }}>
                  {confirmRecord.type === "FORM_25B"
                    ? "Form 25B-cum-Payslip"
                    : "Employee Payslip"}
                </div>
              </div>
            </div>
            <div
              style={{
                background: "#fffbeb",
                border: "1px solid #fde68a",
                borderRadius: 8,
                padding: "10px 14px",
                fontSize: 13,
                color: "#92400e",
                lineHeight: 1.5,
              }}
            >
              Regenerating will refresh this payslip snapshot using the latest saved payroll,
              bonus, and extra allowance figures for <strong>{confirmRecord.month}</strong> and
              update the generated timestamp.
            </div>
          </div>
        )}
      </Modal>

      {/* View & Print Right-Docked Drawer */}
      <Drawer
        title={isForm25B ? "Form 25B-cum-Payslip / ஊதிய இரசீது மற்றும் படிவம் 25B" : "Employee Payslip / ஊழியர் ஊதிய இரசீது"}
        placement="right"
        open={previewModalVisible}
        onClose={() => setPreviewModalVisible(false)}
        width={900}
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <Button key="close" onClick={() => setPreviewModalVisible(false)}>
              Close
            </Button>
            <Button
              key="regen"
              icon={<SyncOutlined spin={regeneratingId === currentPayslip?.payrollId} />}
              loading={regeneratingId === currentPayslip?.payrollId}
              disabled={Boolean(regeneratingId)}
              onClick={() => setConfirmRecord(currentPayslip)}
              style={{
                borderRadius: 8,
                fontWeight: 600,
                background: "#EAF3FF",
                borderColor: "#D4E6FF",
                color: "#123B70",
              }}
            >
              {regeneratingId === currentPayslip?.payrollId ? "Regenerating..." : "Regenerate"}
            </Button>
            <Button
              key="pdf"
              type="primary"
              icon={<DownloadOutlined />}
              loading={downloadingPdf}
              onClick={handleDownloadPDF}
            >
              Download PDF
            </Button>
            <Button key="print" icon={<PrinterOutlined />} onClick={handlePrint}>
              Print
            </Button>
          </div>
        }
      >
        {currentPayslip && (
          <div
            ref={payslipRef}
            id="print-container"
            style={{
              padding: 24,
              background: "#ffffff",
              color: "#000000",
              fontFamily: "'Segoe UI', Arial, sans-serif",
              fontSize: 12,
              lineHeight: 1.4,
              border: "1px solid #000000",
              borderRadius: 4,
            }}
          >
            {/* Header */}
            <div style={{ textAlign: "center", borderBottom: "2px solid #000000", paddingBottom: 10, marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#000000", textTransform: "uppercase" }}>
                {adminSettings?.schoolName || "TEXTILE MANUFACTURING MILLS PRIVATE LIMITED"}
              </h2>
              <div style={{ fontSize: 11, color: "#222222" }}>
                {adminSettings?.address || "SF No. 124/2, Mill Road, Avinashi, Tirupur, Tamil Nadu - 641602"}
              </div>
              <div style={{ fontSize: 13, fontWeight: 800, marginTop: 6, color: "#000000" }}>
                {isForm25B
                  ? "FORM 25B-CUM-PAYSLIP / ஊதிய இரசீது மற்றும் படிவம் 25B"
                  : "EMPLOYEE PAYSLIP / ஊழியர் ஊதிய இரசீது"}
              </div>
              <div style={{ fontSize: 11, color: "#333333" }}>
                {isForm25B && "[Rule 103-B of Tamil Nadu Factories Rules, 1950] • "}
                For the Month of: <strong>{currentPayslip.month}</strong>
              </div>
            </div>

            {isForm25B ? (
              /* CLIENT FORM 25B-CUM-PAYSLIP LAYOUT */
              (() => {
                const p = currentPayslip?.payroll || {};
                const st = currentPayslip?.staff || {};
                const emp = snapshot.employeeInfo || {};
                const att = snapshot.attendanceDetails || {};
                const payDed = snapshot.paymentAndDeductions || {};

                const totalSalaryDays = Number(p.totalSalaryDays || att.totalSalaryDays || 30);
                const attendedDays = Number(p.attendedDays ?? att.attendedDays ?? 0);
                const leaveWithWages = Number(p.leaveWithWages ?? att.leaveWithWages ?? 0);
                const holidays = Number(p.holidays ?? att.holidays ?? 0);
                const paidDays = Number(p.paidDays ?? att.paidDays ?? totalSalaryDays);
                const lopDays = Number(p.lopDays ?? att.lossOfPay ?? 0);
                const ratio = totalSalaryDays > 0 ? paidDays / totalSalaryDays : 1;

                const basic = Number(p.basicSalary || 0);
                const da = Number(p.da || 0);
                const hra = Number(p.hra || 0);
                const conveyance = Number(p.conveyanceAllowance || 0);
                const extraAll = Number(p.earningsBreakdown?.EXTRA_ALLOWANCE || 0);
                const others = Number(p.foodAllowance || 0) + Number(p.medicalAllowance || 0) + Math.max(0, Number(p.otherAllowances || 0) - extraAll);
                const attnBonus = Number(p.attendanceBonus || 0);
                const bonus = Number(p.approvedBonus || 0);
                const otAmt = Number(p.overtimeAmount || 0);
                const busFare = Number(p.busFareAllowance || 0);
                const grossFixtures = basic + da + hra + conveyance + others + attnBonus + bonus + extraAll;
                const earnedGross = Math.round(grossFixtures * ratio);

                const pf = Number(p.pfDeduction || 0);
                const esi = Number(p.esiDeduction || 0);
                const transport = Number(p.transportDeduction || 0);
                const lunch = Number(p.lunchDeduction || 0);
                const advance = Number(p.advanceDeduction || 0);
                const lwf = 0;
                const tdsPt = Number(p.tdsDeduction || 0) + Number(p.ptDeduction || 0) + Number(p.otherDeductions || 0);
                const totalDed = Number(p.totalDeductions ?? form25BTotalDeductions ?? 0);
                const netPay = Number(p.netPayRounded || p.netSalary || form25BNetPay || 0);

                const c = {
                  border: "1px solid #334155",
                  padding: "3px 6px",
                  fontSize: 11,
                  verticalAlign: "middle",
                };
                const shaded = { ...c, background: "#e2e8f0", fontWeight: 700 };
                const num = { ...c, textAlign: "right", fontWeight: 600 };

                return (
                  <div style={{ marginTop: 4 }}>
                    <div
                      style={{
                        background: "#cbd5e1",
                        border: "1px solid #334155",
                        borderBottom: "none",
                        textAlign: "center",
                        padding: "4px 8px",
                        fontSize: 11,
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: 12 }}>
                        Form 25B-Cum-PaySlip for the month of {dayjs(currentPayslip.month).format("MMMM - YYYY")}
                      </div>
                      <div>(Prescribed Under Rule 103-B of the Factories Rules 1956)</div>
                    </div>
                    <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
                      <colgroup>
                        <col style={{ width: "26%" }} />
                        <col style={{ width: "12%" }} />
                        <col style={{ width: "12%" }} />
                        <col style={{ width: "36%" }} />
                        <col style={{ width: "14%" }} />
                      </colgroup>
                      <tbody>
                        <tr>
                          <td style={c}><strong>Reg.No / பதிவு எண்.</strong></td>
                          <td style={{ ...c, textAlign: "center", fontWeight: 700 }} colSpan={2}>
                            {emp.registrationNumber || st.registrationNumber || "-"}
                          </td>
                          <td style={c}><strong>Uan Number /</strong> {emp.uanNumber || "-"}</td>
                          <td style={c}><strong>ESI No /</strong> {emp.esiNumber || "-"}</td>
                        </tr>
                        <tr>
                          <td style={c}><strong>Emp.No / பணியாளர் எண்</strong></td>
                          <td style={{ ...c, textAlign: "center", fontWeight: 700 }} colSpan={2}>
                            {emp.employeeNumber || st.employeeId || "-"}
                          </td>
                          <td style={c}>Total Salary Days / மொத்த சம்பள நாட்கள்</td>
                          <td style={num}>{totalSalaryDays}</td>
                        </tr>
                        <tr>
                          <td style={c}><strong>Employee Name / தொழிலாளியின்பெயர்</strong></td>
                          <td style={{ ...c, textAlign: "center", fontWeight: 700 }} colSpan={2}>
                            {emp.employeeName || st.name || "-"}
                          </td>
                          <td style={c}>Attended Days / பணிக்கு வந்த நாட்கள்</td>
                          <td style={num}>{attendedDays}</td>
                        </tr>
                        <tr>
                          <td style={c}><strong>Department / துறை</strong></td>
                          <td style={{ ...c, textAlign: "center" }} colSpan={2}>
                            {emp.department || st.department || "-"}
                          </td>
                          <td style={c}>Leave With Wages / சம்பளமுடன் விடுப்பு</td>
                          <td style={num}>{leaveWithWages}</td>
                        </tr>
                        <tr>
                          <td style={c}><strong>Designation / பதவி</strong></td>
                          <td style={{ ...c, textAlign: "center" }} colSpan={2}>
                            {emp.designation || st.designation || "-"}
                          </td>
                          <td style={c}>Holidays / விடுமுறை நாட்கள்</td>
                          <td style={num}>{holidays}</td>
                        </tr>
                        <tr>
                          <td style={c}><strong>Date Of Joining / பணியில் சேர்ந்த தேதி</strong></td>
                          <td style={{ ...c, textAlign: "center" }} colSpan={2}>
                            {emp.dateOfJoining || "-"}
                          </td>
                          <td style={c}>Paid Days / சம்பளம் பெற்ற நாட்கள்</td>
                          <td style={num}>{paidDays}</td>
                        </tr>
                        <tr>
                          <td style={c}><strong>Account Number / வங்கி கணக்கு எண்.</strong></td>
                          <td style={{ ...c, textAlign: "center" }} colSpan={2}>
                            {emp.accountNumber || st.bankAccountNo || "-"}
                          </td>
                          <td style={c}>Loss of Pay / சம்பளமில்லா நாட்கள்</td>
                          <td style={num}>{lopDays}</td>
                        </tr>
                        <tr>
                          <td style={c}><strong>Bank Name / வங்கிபெயர்</strong></td>
                          <td style={{ ...c, textAlign: "center" }} colSpan={2}>
                            {emp.bankName || st.bankName || "-"}
                          </td>
                          <td style={c}>Date of Payment / சம்பளம் வழங்கும் நாள்</td>
                          <td style={num}>{payDed.dateOfPayment || "-"}</td>
                        </tr>
                        <tr>
                          <td style={{ ...shaded, textAlign: "center" }}>Salary Details</td>
                          <td style={{ ...shaded, textAlign: "center" }}>Fixtures</td>
                          <td style={{ ...shaded, textAlign: "center" }}>Earnings</td>
                          <td style={c}><strong>Pay Mode</strong></td>
                          <td style={{ ...c, textAlign: "center", fontWeight: 700 }}>{payDed.payMode || p.paymentMode || "BANK"}</td>
                        </tr>
                        <tr>
                          <td style={c}>Basic / அடிப்படை சம்பளம்</td>
                          <td style={num}>{basic.toLocaleString("en-IN")}</td>
                          <td style={num}>{Math.round(basic * ratio).toLocaleString("en-IN")}</td>
                          <td style={c}>Provident Fund / வருங்கால வைப்பு நிதி</td>
                          <td style={num}>{pf.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={c}>Dearness Allowance / பஞ்சபடி</td>
                          <td style={num}>{da.toLocaleString("en-IN")}</td>
                          <td style={num}>{Math.round(da * ratio).toLocaleString("en-IN")}</td>
                          <td style={c}>ESI / பணியாளர் காப்பீடு</td>
                          <td style={num}>{esi.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={c}>HRA / வாடகைப்படி</td>
                          <td style={num}>{hra.toLocaleString("en-IN")}</td>
                          <td style={num}>{Math.round(hra * ratio).toLocaleString("en-IN")}</td>
                          <td style={c}>Transport / போக்குவரத்துப்படி</td>
                          <td style={num}>{transport.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={c}>Conveyance / பயணப்படி</td>
                          <td style={num}>{conveyance.toLocaleString("en-IN")}</td>
                          <td style={num}>{Math.round(conveyance * ratio).toLocaleString("en-IN")}</td>
                          <td style={c}>Lunch / உணவகம்</td>
                          <td style={num}>{lunch.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={c}>Others / நிலுவைத்தொகை</td>
                          <td style={num}>{others.toLocaleString("en-IN")}</td>
                          <td style={num}>{Math.round(others * ratio).toLocaleString("en-IN")}</td>
                          <td style={c}>Advance / முன்பணம்</td>
                          <td style={num}>{advance.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={c}>Attendance Bonus / வருகை பதிவு ஊக்கத்தொகை</td>
                          <td style={num}>{attnBonus.toLocaleString("en-IN")}</td>
                          <td style={num}>{Math.round(attnBonus * ratio).toLocaleString("en-IN")}</td>
                          <td style={c}>LWF / தொழிலாளர் நல நிதி</td>
                          <td style={num}>{lwf}</td>
                        </tr>
                        <tr>
                          <td style={c}>Bonus &amp; Extra Allowance / போனஸ் &amp; கூடுதல் படி</td>
                          <td style={num}>{(bonus + extraAll).toLocaleString("en-IN")}</td>
                          <td style={num}>{(bonus + extraAll).toLocaleString("en-IN")}</td>
                          <td style={c}>TDS / Professional Tax</td>
                          <td style={num}>{tdsPt.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={c}>OT Hrs &amp; Amount / மிகை நேரம் மற்றும் தொகை</td>
                          <td style={num}>{p.overtimeHours || 0}</td>
                          <td style={num}>{otAmt.toLocaleString("en-IN")}</td>
                          <td style={shaded}>Total Deductions / மொத்தம் பிடித்தம்</td>
                          <td style={{ ...shaded, textAlign: "right" }}>{totalDed.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={shaded}>Gross Pay / மொத்த சம்பளம்</td>
                          <td style={{ ...shaded, textAlign: "right" }}>{grossFixtures.toLocaleString("en-IN")}</td>
                          <td style={{ ...shaded, textAlign: "right" }}>{earnedGross.toLocaleString("en-IN")}</td>
                          <td style={{ ...c, textAlign: "center", verticalAlign: "bottom", fontWeight: 700 }} colSpan={2} rowSpan={4}>
                            Signature of the Manager / மேலாளர் கையொப்பம்
                          </td>
                        </tr>
                        <tr>
                          <td style={c}><strong>Net Pay(Rounded Off) / நிகர சம்பளம்</strong></td>
                          <td style={{ ...num, textAlign: "center", fontWeight: 800 }} colSpan={2}>{netPay.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={c}><strong>TRAVEL / BUS FARE</strong></td>
                          <td style={{ ...num, textAlign: "center" }} colSpan={2}>{busFare.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={shaded}>Net Pay(Rounded Off) / நிகர சம்பளம்</td>
                          <td style={{ ...shaded, textAlign: "center", fontSize: 13 }} colSpan={2}>₹{netPay.toLocaleString("en-IN")}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                );
              })()
            ) : (
              /* CLIENT BILINGUAL EMPLOYEE PAYSLIP LAYOUT */
              (() => {
                const p = currentPayslip?.payroll || {};
                const st = currentPayslip?.staff || {};
                const emp = snapshot.employeeDetails || {};
                const att = snapshot.attendance || {};
                const calcDays = Number(p.totalSalaryDays || att.attendanceCalculationDays || 30);
                const presentDays = Number(p.attendedDays ?? att.presentDays ?? 0);
                const leaveWages = Number(p.leaveWithWages ?? att.leaveWithWages ?? 0);
                const elLeave = Number(att.elLeave ?? p.leaveWithWages ?? 0);
                const paidDays = Number(p.paidDays ?? att.totalDays ?? calcDays);
                const lopDays = Number(p.lopDays ?? att.lossOfPay ?? 0);
                const ratio = calcDays > 0 ? paidDays / calcDays : 1;

                const basicDa = Number(p.basicSalary || 0) + Number(p.da || 0);
                const hra = Number(p.hra || 0);
                const medical = Number(p.medicalAllowance || 0);
                const conveyance = Number(p.conveyanceAllowance || 0);
                const extraAll = Number(p.earningsBreakdown?.EXTRA_ALLOWANCE || 0);
                const others = Number(p.foodAllowance || 0) + Math.max(0, Number(p.otherAllowances || 0) - extraAll);
                const attnBonus = Number(p.attendanceBonus || 0);
                const bonus = Number(p.approvedBonus || 0);
                const otAmt = Number(p.overtimeAmount || 0);
                const busFare = Number(p.busFareAllowance || 0);
                const grossBase = basicDa + hra + medical + conveyance + others + attnBonus + bonus + extraAll;
                const earnedGross = Math.round(grossBase * ratio);

                const pf = Number(p.pfDeduction || 0);
                const esi = Number(p.esiDeduction || 0);
                const loan = Number(p.loanEMIDeduction || 0);
                const otherDed =
                  Number(p.otherDeductions || 0) +
                  Number(p.tdsDeduction || 0) +
                  Number(p.ptDeduction || 0) +
                  Number(p.transportDeduction || 0) +
                  Number(p.lunchDeduction || 0);
                const adv = Number(p.advanceDeduction || 0);
                const totalDed = Number(p.totalDeductions ?? regularTotalDeductions ?? 0);
                const bankCredit = Number(p.netPayRounded || p.netSalary || regularNetPay || 0);

                const cellStyle = {
                  border: "1px solid #334155",
                  padding: "4px 6px",
                  fontSize: 11,
                  verticalAlign: "middle",
                };
                const shadedCell = { ...cellStyle, background: "#e2e8f0", fontWeight: 700 };
                const numCell = { ...cellStyle, textAlign: "right", fontWeight: 600 };

                return (
                  <div style={{ marginTop: 4 }}>
                    <div
                      style={{
                        background: "#cbd5e1",
                        border: "1px solid #334155",
                        borderBottom: "none",
                        textAlign: "center",
                        padding: "4px 8px",
                        fontWeight: 800,
                        fontSize: 12,
                      }}
                    >
                      PAY SLIP &nbsp; சம்பள சீட்டு &nbsp; {dayjs(currentPayslip.month).format("MMM-YYYY").toUpperCase()}
                    </div>
                    <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
                      <colgroup>
                        <col style={{ width: "16%" }} />
                        <col style={{ width: "18%" }} />
                        <col style={{ width: "14%" }} />
                        <col style={{ width: "14%" }} />
                        <col style={{ width: "15%" }} />
                        <col style={{ width: "15%" }} />
                        <col style={{ width: "8%" }} />
                      </colgroup>
                      <tbody>
                        <tr>
                          <td style={cellStyle}><strong>ID NUMBER</strong></td>
                          <td style={cellStyle}>பணியாளர் எண்</td>
                          <td style={{ ...cellStyle, textAlign: "center", fontWeight: 700 }} colSpan={2}>
                            {emp.employeeId || st.employeeId || "-"}
                          </td>
                          <td style={shadedCell}>ATTENDANCE DETAILS</td>
                          <td style={shadedCell} colSpan={2}>வருகை விவரங்கள்</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>Employee Name</strong></td>
                          <td style={cellStyle}>பணியாளர் பெயர்</td>
                          <td style={{ ...cellStyle, textAlign: "center", fontWeight: 700 }} colSpan={2}>
                            {emp.employeeName || st.name || "-"}
                          </td>
                          <td style={cellStyle}><strong>CALCULATION DAYS</strong></td>
                          <td style={cellStyle}>கணக்கிடும் நாட்கள்</td>
                          <td style={numCell}>{calcDays}</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>Department / Designation</strong></td>
                          <td style={cellStyle}>துறை / பதவி</td>
                          <td style={{ ...cellStyle, textAlign: "center", fontWeight: 600 }}>
                            {emp.department || st.department || "-"}
                          </td>
                          <td style={{ ...cellStyle, textAlign: "center", fontWeight: 600 }}>
                            {emp.designation || st.designation || "-"}
                          </td>
                          <td style={cellStyle}><strong>PRESENT DAYS</strong></td>
                          <td style={cellStyle}>வருகை நாட்கள்</td>
                          <td style={numCell}>{presentDays}</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>UAN / ESI NO</strong></td>
                          <td style={cellStyle}></td>
                          <td style={{ ...cellStyle, textAlign: "center" }}>{emp.uanNumber || "-"}</td>
                          <td style={{ ...cellStyle, textAlign: "center" }}>{emp.esiNumber || "-"}</td>
                          <td style={cellStyle}><strong>LEAVE WITH WAGES</strong></td>
                          <td style={cellStyle}>சம்பளத்துடன் கூடிய விடுப்பு</td>
                          <td style={numCell}>{leaveWages}</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>Account Holder Name / BANK</strong></td>
                          <td style={cellStyle}>கணக்கு வைத்திருப்பவரின்</td>
                          <td style={{ ...cellStyle, textAlign: "center" }}>{emp.employeeName || st.name || "-"}</td>
                          <td style={{ ...cellStyle, textAlign: "center" }}>{emp.bankName || st.bankName || "-"}</td>
                          <td style={cellStyle}><strong>EL LEAVE</strong></td>
                          <td style={cellStyle}>இ.எல்.விடுப்பு</td>
                          <td style={numCell}>{elLeave}</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>Account Number / Branch</strong></td>
                          <td style={cellStyle}>கணக்கு எண் / கிளை</td>
                          <td style={{ ...cellStyle, textAlign: "center" }}>{emp.accountNumber || st.bankAccountNo || "-"}</td>
                          <td style={{ ...cellStyle, textAlign: "center" }}>{st.bankBranch || emp.ifscCode || "-"}</td>
                          <td style={cellStyle}><strong>TOTAL DAYS</strong></td>
                          <td style={cellStyle}>மொத்த நாட்கள்</td>
                          <td style={numCell}>{paidDays}</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>Pay Mode</strong></td>
                          <td style={cellStyle}>சம்பள முறை ({p.paymentMode || st.paymentMode || "BT"})</td>
                          <td style={{ ...shadedCell, textAlign: "center" }}>GROSS (சம்பளம்)</td>
                          <td style={{ ...shadedCell, textAlign: "center" }}>EARNED (சம்பாதித்தது)</td>
                          <td style={cellStyle}><strong>LOSS OF PAY</strong></td>
                          <td style={cellStyle}>விடுப்பு நாட்கள்</td>
                          <td style={numCell}>{lopDays}</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>Basic+Da</strong></td>
                          <td style={cellStyle}>அடிப்படைசம்பளம் மற்றும் பஞ்சப்படி</td>
                          <td style={numCell}>{basicDa.toLocaleString("en-IN")}</td>
                          <td style={numCell}>{Math.round(basicDa * ratio).toLocaleString("en-IN")}</td>
                          <td style={cellStyle}><strong>LINE</strong></td>
                          <td style={{ ...cellStyle, textAlign: "center", fontWeight: 700 }} colSpan={2}>
                            {emp.department || st.department || "-"}
                          </td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>HRA</strong></td>
                          <td style={cellStyle}>வாடகைப்படி</td>
                          <td style={numCell}>{hra.toLocaleString("en-IN")}</td>
                          <td style={numCell}>{Math.round(hra * ratio).toLocaleString("en-IN")}</td>
                          <td style={shadedCell}>DEDUCTIONS</td>
                          <td style={shadedCell} colSpan={2}>பிடித்தம்</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>MEDICAL</strong></td>
                          <td style={cellStyle}>மெடிக்கல்</td>
                          <td style={numCell}>{medical.toLocaleString("en-IN")}</td>
                          <td style={numCell}>{Math.round(medical * ratio).toLocaleString("en-IN")}</td>
                          <td style={cellStyle}><strong>PROVIDENT FUND</strong></td>
                          <td style={cellStyle}>வருங்கால வைப்பு நிதி</td>
                          <td style={numCell}>{pf.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>Conveyance</strong></td>
                          <td style={cellStyle}>பயணப்படி</td>
                          <td style={numCell}>{conveyance.toLocaleString("en-IN")}</td>
                          <td style={numCell}>{Math.round(conveyance * ratio).toLocaleString("en-IN")}</td>
                          <td style={cellStyle}><strong>ESI</strong></td>
                          <td style={cellStyle}>காப்பீடு</td>
                          <td style={numCell}>{esi.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>Others</strong></td>
                          <td style={cellStyle}>நிலுவைத்தொகை</td>
                          <td style={numCell}>{others.toLocaleString("en-IN")}</td>
                          <td style={numCell}>{Math.round(others * ratio).toLocaleString("en-IN")}</td>
                          <td style={cellStyle}><strong>LOAN</strong></td>
                          <td style={cellStyle}>கடனுதவி</td>
                          <td style={numCell}>{loan.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>Attendance Bonus</strong></td>
                          <td style={cellStyle}>வருகைப்பதிவு ஊக்கத் தொகை</td>
                          <td style={numCell}>{attnBonus.toLocaleString("en-IN")}</td>
                          <td style={numCell}>{Math.round(attnBonus * ratio).toLocaleString("en-IN")}</td>
                          <td style={cellStyle}><strong>OTHER DEDUCTION / TDS</strong></td>
                          <td style={cellStyle}>இதர பிடித்தம் - வரிபடி</td>
                          <td style={numCell}>{otherDed.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>Bonus / Extra Allowance</strong></td>
                          <td style={cellStyle}>போனஸ் / கூடுதல் படி</td>
                          <td style={numCell}>{(bonus + extraAll).toLocaleString("en-IN")}</td>
                          <td style={numCell}>{(bonus + extraAll).toLocaleString("en-IN")}</td>
                          <td style={cellStyle}><strong>ADVANCE</strong></td>
                          <td style={cellStyle}>முன்பணம்</td>
                          <td style={numCell}>{adv.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={shadedCell}>Gross Pay</td>
                          <td style={shadedCell}>மொத்த சம்பளம்</td>
                          <td style={{ ...shadedCell, textAlign: "right" }}>{grossBase.toLocaleString("en-IN")}</td>
                          <td style={{ ...shadedCell, textAlign: "right" }}>{earnedGross.toLocaleString("en-IN")}</td>
                          <td style={shadedCell}>TOTAL DEDUCTION</td>
                          <td style={shadedCell}>மொத்த பிடித்தம்</td>
                          <td style={{ ...shadedCell, textAlign: "right" }}>{totalDed.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>OT AMOUNT</strong></td>
                          <td style={cellStyle}>கூடுதல் நேர தொகை</td>
                          <td style={{ ...numCell, textAlign: "center" }} colSpan={2}>{otAmt.toLocaleString("en-IN")}</td>
                          <td style={{ ...cellStyle, textAlign: "center", verticalAlign: "bottom", fontWeight: 700 }} colSpan={3} rowSpan={4}>
                            SIGNATURE OF THE MANAGER / மேலாளர் கையொப்பம்
                          </td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>BUS FARE</strong></td>
                          <td style={cellStyle}>பயணப்படி</td>
                          <td style={{ ...numCell, textAlign: "center" }} colSpan={2}>{busFare.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={cellStyle}><strong>TOTAL DEDUCTION</strong></td>
                          <td style={cellStyle}>மொத்த பிடித்தம்</td>
                          <td style={{ ...numCell, textAlign: "center" }} colSpan={2}>{totalDed.toLocaleString("en-IN")}</td>
                        </tr>
                        <tr>
                          <td style={shadedCell}>BANK CREDIT AMOUNT</td>
                          <td style={shadedCell}>வங்கியில் செலுத்தப்பட்ட ஊதியம்</td>
                          <td style={{ ...shadedCell, textAlign: "center", fontSize: 13 }} colSpan={2}>
                            ₹{bankCredit.toLocaleString("en-IN")}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                );
              })()
            )}
          </div>
        )}
      </Drawer>

      {/* Hidden off-screen container for bulk PDF export of all generated slips */}
      {exportingBulkPdf && (
        <div
          ref={bulkExportRef}
          style={{
            position: "fixed",
            left: "-10000px",
            top: 0,
            width: "820px",
            background: "#ffffff",
            zIndex: -1,
          }}
        >
          {payslips.map((slip) => (
            <div
              key={slip.id || slip.payslipNumber}
              className="bulk-slip-page"
              style={{
                padding: 24,
                background: "#ffffff",
                color: "#000000",
                fontFamily: "'Segoe UI', Arial, sans-serif",
                fontSize: 12,
                lineHeight: 1.4,
                border: "1px solid #000000",
                borderRadius: 4,
                marginBottom: 16,
              }}
            >
              {renderSlipDocument(slip)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PayslipPage;

