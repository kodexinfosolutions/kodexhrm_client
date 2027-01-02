import React, { useEffect, useState, useMemo } from "react";
import {
  Card,
  Table,
  Button,
  Modal,
  Form,
  Select,
  Input,
  InputNumber,
  Tag,
  Space,
  message,
  Statistic,
  Row,
  Col,
  Descriptions,
  Switch,
  Tabs,
  DatePicker,
  Divider,
  Alert,
} from "antd";
import {
  EditOutlined,
  SettingOutlined,
  DownloadOutlined,
  EyeOutlined,
} from "@ant-design/icons";
import {
  getPFESISettings,
  updatePFESISettings,
  getAllStaffPFESI,
  updateStaffPFESI,
  calculatePFESI,
  generatePFReport,
  generateESIReport,
  getNonPFStaffReport,
  getNonESIStaffReport,
} from "../hr.service";
import { getAllStaff } from "../../staff/staff.service";
import { exportToCSV } from "../../../utils/exportCsv";
import dayjs from "dayjs";
import { hasPermission, PERMISSIONS } from "../../../utils/permissions";

// Default PF & ESI rates as per Indian statutory norms
const DEFAULT_SETTINGS = {
  pf: {
    enabled: true,
    employeeRate: 12, // % of basic
    employerRate: 12,
    wageLimit: 15000,  // PF applicable if basic <= 15000 (mandatory), optional above
    adminCharges: 0.5,
    edliCharges: 0.5,
  },
  esi: {
    enabled: true,
    employeeRate: 0.75, // %
    employerRate: 3.25,  // %
    wageLimit: 21000,    // ESI applicable if gross <= 21000
    dailyWageThreshold: 176,
  },
  psf: {
    enabled: false,
    employeeRate: 0,
    wageLimit: 0,
  },
  pt: {
    enabled: false, // Professional Tax
    amount: 200,
  },
  salaryStructure: {
    basicRate: 50,
    hraRate: 30,
    travelAllowanceRate: 0,
    otherAllowanceRate: 0,
  },
  clLapseMonths: 3,
};

const PFESIPage = () => {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [staffPFESI, setStaffPFESI] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(false);
  const [settingsModal, setSettingsModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [detailModal, setDetailModal] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [activeTab, setActiveTab] = useState("staff");
  const [reportMonth, setReportMonth] = useState(dayjs());
  const [pfFilter, setPfFilter] = useState("all");
  const [esiFilter, setEsiFilter] = useState("all");
  const [pfReport, setPfReport] = useState([]);
  const [nonPfReport, setNonPfReport] = useState([]);
  const [esiReport, setEsiReport] = useState([]);
  const [nonEsiReport, setNonEsiReport] = useState([]);
  const [settingsForm] = Form.useForm();
  const [editForm] = Form.useForm();

  const canManage = hasPermission(PERMISSIONS.HR_STATUTORY_MANAGE);

  const fetchSettings = async () => {
    try {
      const data = await getPFESISettings();
      if (data) {
        // Normalize flat API response to nested structure
        setSettings({
          pf: {
            enabled: data.pf?.enabled ?? data.pfEnabled ?? DEFAULT_SETTINGS.pf.enabled,
            employeeRate: data.pf?.employeeRate ?? data.pfEmployeeRate ?? DEFAULT_SETTINGS.pf.employeeRate,
            employerRate: data.pf?.employerRate ?? data.pfEmployerRate ?? DEFAULT_SETTINGS.pf.employerRate,
            wageLimit: data.pf?.wageLimit ?? data.pfWageLimit ?? DEFAULT_SETTINGS.pf.wageLimit,
            adminCharges: data.pf?.adminCharges ?? data.pfAdminCharges ?? DEFAULT_SETTINGS.pf.adminCharges,
            edliCharges: data.pf?.edliCharges ?? data.pfEdliCharges ?? DEFAULT_SETTINGS.pf.edliCharges,
          },
          esi: {
            enabled: data.esi?.enabled ?? data.esiEnabled ?? DEFAULT_SETTINGS.esi.enabled,
            employeeRate: data.esi?.employeeRate ?? data.esiEmployeeRate ?? DEFAULT_SETTINGS.esi.employeeRate,
            employerRate: data.esi?.employerRate ?? data.esiEmployerRate ?? DEFAULT_SETTINGS.esi.employerRate,
            wageLimit: data.esi?.wageLimit ?? data.esiWageLimit ?? DEFAULT_SETTINGS.esi.wageLimit,
            dailyWageThreshold: data.esi?.dailyWageThreshold
              ?? data.esiDailyWageThreshold
              ?? DEFAULT_SETTINGS.esi.dailyWageThreshold,
          },
          psf: {
            enabled: data.psf?.enabled ?? data.psfEnabled ?? DEFAULT_SETTINGS.psf.enabled,
            employeeRate: data.psf?.employeeRate ?? data.psfEmployeeRate ?? DEFAULT_SETTINGS.psf.employeeRate,
            wageLimit: data.psf?.wageLimit ?? data.psfWageLimit ?? DEFAULT_SETTINGS.psf.wageLimit,
          },
          pt: {
            enabled: data.pt?.enabled ?? data.ptEnabled ?? DEFAULT_SETTINGS.pt.enabled,
            amount: data.pt?.amount ?? data.ptAmount ?? DEFAULT_SETTINGS.pt.amount,
          },
          salaryStructure: {
            basicRate: data.salaryStructure?.basicRate ?? data.basicRate ?? DEFAULT_SETTINGS.salaryStructure.basicRate,
            hraRate: data.salaryStructure?.hraRate ?? data.hraRate ?? DEFAULT_SETTINGS.salaryStructure.hraRate,
            travelAllowanceRate: data.salaryStructure?.travelAllowanceRate
              ?? data.travelAllowanceRate
              ?? DEFAULT_SETTINGS.salaryStructure.travelAllowanceRate,
            otherAllowanceRate: data.salaryStructure?.otherAllowanceRate
              ?? data.otherAllowanceRate
              ?? DEFAULT_SETTINGS.salaryStructure.otherAllowanceRate,
          },
          clLapseMonths: data.clLapseMonths ?? DEFAULT_SETTINGS.clLapseMonths,
        });
      }
    } catch (err) {
      message.error("Failed to load PF & ESI settings from server");
    }
  };

  const fetchStaffPFESI = async () => {
    setLoading(true);
    try {
      const data = await getAllStaffPFESI();
      // Normalize: flatten nested staff relation into top-level fields
      const normalized = (data || []).map((item) => ({
        ...item,
        staffId: item.staffId || item.staff?.id,
        staffName: item.staffName || item.staff?.name,
        employeeId: item.employeeId || item.staff?.employeeId,
        department: item.department || item.staff?.department,
        basicSalary: item.basicSalary ?? item.staff?.salary,
        grossSalary: item.grossSalary ?? item.basicSalary ?? item.staff?.salary,
        pfJoiningDate: item.staff?.pfJoiningDate,
        joiningDate: item.staff?.joiningDate,
      }));
      setStaffPFESI(normalized);
    } catch {
      setStaffPFESI([]);
    }
    setLoading(false);
  };

  const fetchStaff = async () => {
    try {
      const data = await getAllStaff();
      setStaff(data.filter((s) => s.isActive));
    } catch { /* ignore */ }
  };

  const fetchPFReport = async () => {
    setLoading(true);
    try {
      const data = await generatePFReport({ month: reportMonth.format("YYYY-MM") });
      setPfReport(data);
    } catch {
      setPfReport([]);
    }
    setLoading(false);
  };

  const fetchESIReport = async () => {
    setLoading(true);
    try {
      const data = await generateESIReport({ month: reportMonth.format("YYYY-MM") });
      setEsiReport(data);
    } catch {
      setEsiReport([]);
    }
    setLoading(false);
  };

  const fetchNonPFReport = async () => {
    setLoading(true);
    try {
      const data = await getNonPFStaffReport(reportMonth.format("YYYY-MM"));
      setNonPfReport(data || []);
    } catch {
      setNonPfReport([]);
    }
    setLoading(false);
  };

  const fetchNonESIReport = async () => {
    setLoading(true);
    try {
      const data = await getNonESIStaffReport(reportMonth.format("YYYY-MM"));
      setNonEsiReport(data || []);
    } catch {
      setNonEsiReport([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSettings();
    fetchStaff();
    fetchStaffPFESI();
  }, []);

  useEffect(() => {
    if (activeTab === "pf-report") fetchPFReport();
    if (activeTab === "non-pf-report") fetchNonPFReport();
    if (activeTab === "esi-report") fetchESIReport();
    if (activeTab === "non-esi-report") fetchNonESIReport();
  }, [activeTab, reportMonth]);

  const handleSettingsSave = async () => {
    try {
      const values = await settingsForm.validateFields();
      const saved = await updatePFESISettings({
        pfEnabled: values.pfEnabled,
        pfEmployeeRate: values.pfEmployeeRate,
        pfEmployerRate: values.pfEmployerRate,
        pfWageLimit: values.pfWageLimit,
        pfAdminCharges: values.pfAdminCharges,
        pfEdliCharges: values.pfEdliCharges,
        esiEnabled: values.esiEnabled,
        esiEmployeeRate: values.esiEmployeeRate,
        esiEmployerRate: values.esiEmployerRate,
        esiWageLimit: values.esiWageLimit,
        esiDailyWageThreshold: values.esiDailyWageThreshold,
        psfEnabled: values.psfEnabled,
        psfEmployeeRate: values.psfEmployeeRate,
        psfWageLimit: values.psfWageLimit,
        ptEnabled: values.ptEnabled,
        ptAmount: values.ptAmount,
        basicRate: values.basicRate,
        hraRate: values.hraRate,
        travelAllowanceRate: values.travelAllowanceRate,
        otherAllowanceRate: values.otherAllowanceRate,
        clLapseMonths: values.clLapseMonths,
      });
      await fetchSettings();
      if (saved) {
        message.success("PF & ESI settings saved to database");
      }
      setSettings({
        pf: {
          enabled: values.pfEnabled,
          employeeRate: values.pfEmployeeRate,
          employerRate: values.pfEmployerRate,
          wageLimit: values.pfWageLimit,
          adminCharges: values.pfAdminCharges,
          edliCharges: values.pfEdliCharges,
        },
        esi: {
          enabled: values.esiEnabled,
          employeeRate: values.esiEmployeeRate,
          employerRate: values.esiEmployerRate,
          wageLimit: values.esiWageLimit,
          dailyWageThreshold: values.esiDailyWageThreshold,
        },
        psf: {
          enabled: values.psfEnabled,
          employeeRate: values.psfEmployeeRate,
          wageLimit: values.psfWageLimit,
        },
        pt: {
          enabled: values.ptEnabled,
          amount: values.ptAmount,
        },
        salaryStructure: {
          basicRate: values.basicRate,
          hraRate: values.hraRate,
          travelAllowanceRate: values.travelAllowanceRate,
          otherAllowanceRate: values.otherAllowanceRate,
        },
        clLapseMonths: values.clLapseMonths,
      });
      setSettingsModal(false);
    } catch (err) {
      message.error(err?.response?.data?.message || "Failed to update settings");
    }
  };

  const openSettings = () => {
    setSettingsModal(true);
  };

  useEffect(() => {
    if (settingsModal) {
      settingsForm.setFieldsValue({
        pfEnabled: settings.pf.enabled,
        pfEmployeeRate: settings.pf.employeeRate,
        pfEmployerRate: settings.pf.employerRate,
        pfWageLimit: settings.pf.wageLimit,
        pfAdminCharges: settings.pf.adminCharges,
        pfEdliCharges: settings.pf.edliCharges,
        esiEnabled: settings.esi.enabled,
        esiEmployeeRate: settings.esi.employeeRate,
        esiEmployerRate: settings.esi.employerRate,
        esiWageLimit: settings.esi.wageLimit,
        esiDailyWageThreshold: settings.esi.dailyWageThreshold ?? 176,
        psfEnabled: settings.psf?.enabled ?? false,
        psfEmployeeRate: settings.psf?.employeeRate ?? 0,
        psfWageLimit: settings.psf?.wageLimit ?? 0,
        ptEnabled: settings.pt?.enabled,
        ptAmount: settings.pt?.amount,
        basicRate: settings.salaryStructure?.basicRate ?? 50,
        hraRate: settings.salaryStructure?.hraRate ?? 30,
        travelAllowanceRate: settings.salaryStructure?.travelAllowanceRate ?? 0,
        otherAllowanceRate: settings.salaryStructure?.otherAllowanceRate ?? 0,
        clLapseMonths: settings.clLapseMonths ?? 3,
      });
    }
  }, [settingsModal, settings, settingsForm]);

  const openEdit = (record) => {
    setEditingStaff(record);
    editForm.setFieldsValue({
      pfNumber: record.pfNumber,
      esiNumber: record.esiNumber,
      uanNumber: record.uanNumber,
      pfEnabled: record.pfEnabled !== false,
      esiEnabled: record.esiEnabled !== false,
      psfEnabled: record.psfEnabled !== false,
      basicSalary: record.basicSalary,
      grossSalary: record.grossSalary,
      isStipend: record.isStipend || false,
      dailyRate: record.dailyRate,
      pfJoiningDate: record.pfJoiningDate ? dayjs(record.pfJoiningDate) : null,
    });
    setEditModal(true);
  };

  const handleEditSave = async () => {
    try {
      const values = await editForm.validateFields();
      await updateStaffPFESI(editingStaff.staffId, values);
      message.success("Staff statutory info updated");
      setEditModal(false);
      fetchStaffPFESI();
    } catch (err) {
      message.error(err?.response?.data?.message || "Failed to update");
    }
  };

  // Client-side PF/ESI calculation helpers using new rules
  const basicRate = settings.salaryStructure?.basicRate ?? 50;
  const hraRate = settings.salaryStructure?.hraRate ?? 30;
  const esiDailyThreshold = settings.esi?.dailyWageThreshold ?? 176;

  const calcPF = (gross, isStipend = false) => {
    if (!settings.pf.enabled || !gross || isStipend) return { employee: 0, employer: 0, total: 0, base: 0 };
    const base = Math.round(gross * basicRate / 100); // 50% of gross
    const wage = Math.min(base, settings.pf.wageLimit);
    const employee = Math.round((wage * settings.pf.employeeRate) / 100);
    const employer = Math.round((wage * settings.pf.employerRate) / 100);
    return { employee, employer, total: employee + employer, base };
  };

  const calcESI = (gross) => {
    if (!settings.esi.enabled || !gross) return { employee: 0, employer: 0, total: 0, base: 0, dailyWage: 0, applicable: false };
    const base = Math.round(gross * (basicRate + hraRate) / 100); // ~80% of gross
    const dailyWage = Math.round(base / 30);
    if (dailyWage < esiDailyThreshold || base > settings.esi.wageLimit) {
      return { employee: 0, employer: 0, total: 0, base, dailyWage, applicable: false };
    }
    const employee = Math.round((base * settings.esi.employeeRate) / 100);
    const employer = Math.round((base * settings.esi.employerRate) / 100);
    return { employee, employer, total: employee + employer, base, dailyWage, applicable: true };
  };

  const staffColumns = [
    { title: "Emp ID", dataIndex: "employeeId", width: 100 },
    { title: "Name", dataIndex: "staffName", sorter: (a, b) => (a.staffName || "").localeCompare(b.staffName || "") },
    { title: "Gross", dataIndex: "grossSalary", render: (v) => v ? `₹${v.toLocaleString()}` : "-" },
    {
      title: "Basic (50%)",
      dataIndex: "grossSalary",
      key: "basicCalc",
      render: (v) => v ? `₹${Math.round(v * basicRate / 100).toLocaleString()}` : "-",
    },
    { title: "PF No", dataIndex: "pfNumber", render: (v) => v || "-" },
    { title: "UAN", dataIndex: "uanNumber", render: (v) => v || "-" },
    { title: "ESI No", dataIndex: "esiNumber", render: (v) => v || "-" },
    { title: "PF Joining", dataIndex: "pfJoiningDate", render: (v) => v ? dayjs(v).format("DD MMM YYYY") : "-" },
    {
      title: "Type",
      key: "type",
      render: (_, r) => r.isStipend ? <Tag color="orange">Stipend</Tag> : <Tag color="blue">Regular</Tag>,
    },
    {
      title: "PF (Emp + Employer)",
      key: "pfCalc",
      render: (_, r) => {
        if (r.isStipend || !r.pfEnabled) return <Tag color="default">N/A (Stipend/Disabled)</Tag>;
        const pf = calcPF(r.grossSalary, r.isStipend);
        return <Tag color="blue">₹{pf.employee} + ₹{pf.employer}<br /><small>on Basic ₹{pf.base?.toLocaleString()}</small></Tag>;
      },
    },
    {
      title: "ESI (Emp + Employer)",
      key: "esiCalc",
      render: (_, r) => {
        if (!r.esiEnabled) return <Tag color="default">N/A</Tag>;
        const esi = calcESI(r.grossSalary);
        if (!esi.applicable) return <Tag color="red">Below threshold (daily ₹{esi.dailyWage} &lt; ₹{esiDailyThreshold})</Tag>;
        return <Tag color="cyan">₹{esi.employee} + ₹{esi.employer}<br /><small>on ₹{esi.base?.toLocaleString()} (daily ₹{esi.dailyWage})</small></Tag>;
      },
    },
    {
      title: "Daily Rate",
      key: "dailyRate",
      render: (_, r) => r.dailyRate ? <Tag color="purple">₹{r.dailyRate}/day</Tag> : "-",
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, record) => (
        <Space>
          <Button icon={<EyeOutlined />} size="small" onClick={() => { setSelectedRecord(record); setDetailModal(true); }} />
          {canManage && (
            <Button icon={<EditOutlined />} size="small" onClick={() => openEdit(record)} />
          )}
        </Space>
      ),
    },
  ];

  const pfReportColumns = [
    { title: "Emp ID", dataIndex: "employeeId", width: 100 },
    { title: "Name", dataIndex: "staffName" },
    { title: "UAN", dataIndex: "uanNumber" },
    { title: "PF No", dataIndex: "pfNumber" },
    { title: "Basic", dataIndex: "basicSalary", render: (v) => `₹${(v || 0).toLocaleString()}` },
    { title: "PF Base (50%)", dataIndex: "pfBase", render: (v) => v ? `₹${v.toLocaleString()}` : "-" },
    { title: "Employee PF", dataIndex: "employeePF", render: (v) => `₹${(v || 0).toLocaleString()}` },
    { title: "Employer PF", dataIndex: "employerPF", render: (v) => `₹${(v || 0).toLocaleString()}` },
    { title: "Admin", dataIndex: "adminCharges", render: (v) => `₹${(v || 0).toLocaleString()}` },
    { title: "EDLI", dataIndex: "edliCharges", render: (v) => `₹${(v || 0).toLocaleString()}` },
    { title: "Total", dataIndex: "totalPF", render: (v) => <Tag color="blue">₹{(v || 0).toLocaleString()}</Tag> },
  ];

  const esiReportColumns = [
    { title: "Emp ID", dataIndex: "employeeId", width: 100 },
    { title: "Name", dataIndex: "staffName" },
    { title: "ESI No", dataIndex: "esiNumber" },
    { title: "Gross", dataIndex: "grossSalary", render: (v) => `₹${(v || 0).toLocaleString()}` },
    { title: "ESI Base (80%)", dataIndex: "esiBase", render: (v) => v ? `₹${v.toLocaleString()}` : "-" },
    {
      title: "Daily Wage",
      dataIndex: "dailyEsiWage",
      render: (v) => v ? (v < (settings.esi?.dailyWageThreshold ?? 176)
        ? <Tag color="red">₹{v} (below ₹{settings.esi?.dailyWageThreshold ?? 176})</Tag>
        : <Tag color="green">₹{v}</Tag>) : "-",
    },
    { title: "Employee ESI", dataIndex: "employeeESI", render: (v) => `₹${(v || 0).toLocaleString()}` },
    { title: "Employer ESI", dataIndex: "employerESI", render: (v) => `₹${(v || 0).toLocaleString()}` },
    { title: "Total", dataIndex: "totalESI", render: (v) => <Tag color="cyan">₹{(v || 0).toLocaleString()}</Tag> },
  ];

  const nonPfReportColumns = [
    { title: "Emp ID", dataIndex: "employeeId", width: 100 },
    { title: "Name", dataIndex: "name" },
    { title: "Department", dataIndex: "department" },
    { title: "Designation", dataIndex: "designation" },
    { title: "Month", dataIndex: "month", width: 100 },
    { title: "Gross Salary", dataIndex: "grossSalary", render: (v) => `₹${(v || 0).toLocaleString()}` },
    { title: "Exemption Reason", dataIndex: "reason", render: (v) => <Tag color="orange">{v || "Non-PF Exempt"}</Tag> },
    { title: "PF Deduction", render: () => <Tag color="green">₹0 (Exempt)</Tag> },
  ];

  const nonEsiReportColumns = [
    { title: "Emp ID", dataIndex: "employeeId", width: 100 },
    { title: "Name", dataIndex: "name" },
    { title: "Department", dataIndex: "department" },
    { title: "Designation", dataIndex: "designation" },
    { title: "Month", dataIndex: "month", width: 100 },
    { title: "Gross Salary", dataIndex: "grossSalary", render: (v) => `₹${(v || 0).toLocaleString()}` },
    { title: "Exemption Reason", dataIndex: "reason", render: (v) => <Tag color="orange">{v || "Non-ESI Exempt"}</Tag> },
    { title: "ESI Deduction", render: () => <Tag color="green">₹0 (Exempt)</Tag> },
  ];

  const filteredStaffPFESI = useMemo(() => {
    return staffPFESI.filter((r) => {
      const isPf = r.pfEnabled !== false && !r.isStipend;
      const matchPf = pfFilter === "all" || (pfFilter === "applicable" ? isPf : !isPf);
      const isEsi = r.esiEnabled !== false && !r.isStipend;
      const matchEsi = esiFilter === "all" || (esiFilter === "applicable" ? isEsi : !isEsi);
      return matchPf && matchEsi;
    });
  }, [staffPFESI, pfFilter, esiFilter]);

  const shellStyle = {
    background: "var(--surface-container-low, #f8fafc)",
    borderRadius: 24,
    padding: 20,
    border: "1px solid var(--surface-container-high, #e2e8f0)",
  };

  const cardStyle = {
    borderRadius: 16,
    border: "1px solid var(--surface-container-high, #e2e8f0)",
    boxShadow: "none",
  };

  const tableContainerStyle = {
    background: "#fff",
    borderRadius: 18,
    padding: 18,
    border: "1px solid var(--surface-container-high, #e2e8f0)",
    boxShadow: "var(--shadow-ambient-sm)",
  };

  const handleExportCsv = () => {
    if (activeTab === "staff") {
      if (!filteredStaffPFESI.length) {
        message.warning("No staff PF/ESI records to export");
        return;
      }

      const rows = filteredStaffPFESI.map((row) => {
        const pf = calcPF(row.grossSalary, row.isStipend);
        const esi = calcESI(row.grossSalary);
        return {
          ...row,
          pfEmployee: pf.employee,
          pfEmployer: pf.employer,
          pfBase: pf.base,
          esiEmployee: esi.employee,
          esiEmployer: esi.employer,
          esiBase: esi.base,
          esiDailyWage: esi.dailyWage,
          esiApplicable: esi.applicable ? "Yes" : "No",
          type: row.isStipend ? "Stipend" : "Regular",
        };
      });

      exportToCSV(
        rows,
        [
          { key: "employeeId", label: "Emp ID" },
          { key: "staffName", label: "Name" },
          { key: "department", label: "Department" },
          { key: "grossSalary", label: "Gross Salary" },
          { key: (r) => Math.round((Number(r.grossSalary || 0) * basicRate) / 100), label: "Basic (50%)" },
          { key: "pfNumber", label: "PF No" },
          { key: "uanNumber", label: "UAN" },
          { key: "esiNumber", label: "ESI No" },
          { key: "type", label: "Type" },
          { key: "pfBase", label: "PF Base" },
          { key: "pfEmployee", label: "PF Employee" },
          { key: "pfEmployer", label: "PF Employer" },
          { key: "esiBase", label: "ESI Base" },
          { key: "esiDailyWage", label: "ESI Daily Wage" },
          { key: "esiApplicable", label: "ESI Applicable" },
          { key: "esiEmployee", label: "ESI Employee" },
          { key: "esiEmployer", label: "ESI Employer" },
          { key: "dailyRate", label: "Daily Rate" },
          { key: (r) => (r.pfEnabled !== false ? "Yes" : "No"), label: "PF Enabled" },
          { key: (r) => (r.esiEnabled !== false ? "Yes" : "No"), label: "ESI Enabled" },
        ],
        "staff_pf_esi",
      );
      return;
    }

    if (activeTab === "pf-report") {
      if (!pfReport.length) {
        message.warning("No PF report records to export");
        return;
      }

      exportToCSV(
        pfReport,
        [
          { key: "employeeId", label: "Emp ID" },
          { key: "staffName", label: "Name" },
          { key: "uanNumber", label: "UAN" },
          { key: "pfNumber", label: "PF No" },
          { key: "basicSalary", label: "Basic" },
          { key: "pfBase", label: "PF Base (50%)" },
          { key: "employeePF", label: "Employee PF" },
          { key: "employerPF", label: "Employer PF" },
          { key: "adminCharges", label: "Admin" },
          { key: "edliCharges", label: "EDLI" },
          { key: "totalPF", label: "Total PF" },
        ],
        `pf_report_${reportMonth.format("YYYY_MM")}`,
      );
      return;
    }

    if (activeTab === "non-pf-report") {
      if (!nonPfReport.length) {
        message.warning("No non-PF report records to export");
        return;
      }

      exportToCSV(
        nonPfReport,
        [
          { key: "employeeId", label: "Emp ID" },
          { key: "name", label: "Name" },
          { key: "department", label: "Department" },
          { key: "designation", label: "Designation" },
          { key: "month", label: "Month" },
          { key: "grossSalary", label: "Gross Salary" },
          { key: "reason", label: "Exemption Reason" },
        ],
        `non_pf_staff_${reportMonth.format("YYYY_MM")}`,
      );
      return;
    }

    if (activeTab === "esi-report") {
      if (!esiReport.length) {
        message.warning("No ESI report records to export");
        return;
      }

      exportToCSV(
        esiReport,
        [
          { key: "employeeId", label: "Emp ID" },
          { key: "staffName", label: "Name" },
          { key: "esiNumber", label: "ESI No" },
          { key: "grossSalary", label: "Gross" },
          { key: "esiBase", label: "ESI Base (80%)" },
          { key: "dailyEsiWage", label: "Daily Wage" },
          { key: "employeeESI", label: "Employee ESI" },
          { key: "employerESI", label: "Employer ESI" },
          { key: "totalESI", label: "Total ESI" },
        ],
        `esi_report_${reportMonth.format("YYYY_MM")}`,
      );
      return;
    }

    if (activeTab === "non-esi-report") {
      if (!nonEsiReport.length) {
        message.warning("No non-ESI report records to export");
        return;
      }

      exportToCSV(
        nonEsiReport,
        [
          { key: "employeeId", label: "Emp ID" },
          { key: "name", label: "Name" },
          { key: "department", label: "Department" },
          { key: "designation", label: "Designation" },
          { key: "month", label: "Month" },
          { key: "grossSalary", label: "Gross Salary" },
          { key: "reason", label: "Exemption Reason" },
        ],
        `non_esi_staff_${reportMonth.format("YYYY_MM")}`,
      );
      return;
    }
  };

  return (
    <div style={{ padding: 2 }}>
      <div
        style={{
          background: "linear-gradient(135deg, rgba(0,21,42,0.96), rgba(18,52,86,0.95))",
          borderRadius: 24,
          padding: 16,
          marginBottom: 18,
          color: "#fff",
          border: "1px solid rgba(255,255,255,0.1)",
          boxShadow: "var(--shadow-ambient-sm)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 10, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 12, opacity: 0.75, fontWeight: 600, letterSpacing: 0.4, marginBottom: 6 }}>
              HR  /  STATUTORY COMPLIANCE
            </div>
            <h2 style={{ fontFamily: "'Manrope', sans-serif", fontSize: 30, fontWeight: 800, margin: "0 0 6px", color: "white", letterSpacing: "-0.02em" }}>
              PF & ESI Management
            </h2>
            <p style={{ fontSize: 13, margin: 0, opacity: 0.85, fontFamily: "'Public Sans', sans-serif" }}>
              Provident Fund and ESI setup, per-staff applicability, and monthly statutory reporting.
            </p>
          </div>
          {canManage && (
            <Button
              icon={<SettingOutlined />}
              onClick={openSettings}
              size="large"
              style={{
                borderRadius: 12,
                background: "#fff",
                color: "#00152a",
                border: "none",
                fontWeight: 700,
              }}
            >
              Configure Rates
            </Button>
          )}
        </div>
      </div>

      {/* Rate Summary */}
      <div className="rounded-2xl border border-[#E6ECF5] bg-white p-5 shadow-[0_4px_16px_rgba(18,59,112,0.05)]">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="text-sm font-extrabold text-[#123B70]">Current Statutory Rates</div>
          <Tag color="blue" style={{ borderRadius: 999, paddingInline: 12, fontWeight: 600 }}>
            Live Configuration
          </Tag>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { label: "PF Employee", value: `${settings.pf.employeeRate}%`, isPct: true },
            { label: "PF Employer", value: `${settings.pf.employerRate}%`, isPct: true },
            { label: "PF Wage Limit", value: `₹${Number(settings.pf.wageLimit || 0).toLocaleString("en-IN")}`, isPct: false },
            { label: "ESI Employee", value: `${settings.esi.employeeRate}%`, isPct: true },
            { label: "ESI Employer", value: `${settings.esi.employerRate}%`, isPct: true },
            { label: "ESI Wage Limit", value: `₹${Number(settings.esi.wageLimit || 0).toLocaleString("en-IN")}`, isPct: false },
            { label: "Basic Rate", value: `${settings.salaryStructure?.basicRate ?? 50}%`, isPct: true },
            { label: "HRA Rate", value: `${settings.salaryStructure?.hraRate ?? 30}%`, isPct: true },
            { label: "ESI Daily Threshold", value: `₹${Number(settings.esi?.dailyWageThreshold ?? 176).toLocaleString("en-IN")}`, isPct: false },
          ].map((item) => (
            <div
              key={item.label}
              className="flex h-full flex-col justify-between rounded-xl border border-[#E6ECF5] bg-[#F7F9FC] p-4 transition-colors hover:border-[#2878D0]/40"
            >
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {item.label}
              </span>
              <div
                className={`mt-2 text-2xl font-extrabold ${
                  item.isPct ? "text-[#2878D0]" : "text-[#123B70]"
                }`}
              >
                {item.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ ...shellStyle, marginTop: 14 }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          style={{ marginBottom: 12 }}
          items={[
            { key: "staff", label: "Staff PF/ESI Directory" },
            { key: "pf-report", label: "PF Applicable Report" },
            { key: "non-pf-report", label: "Non-PF Staff Report" },
            { key: "esi-report", label: "ESI Applicable Report" },
            { key: "non-esi-report", label: "Non-ESI Staff Report" },
          ]}
        />

        <div style={{ display: "flex", gap: 12, marginBottom: 14, alignItems: "center", flexWrap: "wrap" }}>
          {activeTab === "staff" && (
            <>
              <Select
                style={{ width: 170 }}
                value={pfFilter}
                onChange={setPfFilter}
                placeholder="PF Applicability"
                size="large"
              >
                <Select.Option value="all">All PF Status</Select.Option>
                <Select.Option value="applicable">PF Applicable</Select.Option>
                <Select.Option value="non_pf">Non-PF Only</Select.Option>
              </Select>
              <Select
                style={{ width: 170 }}
                value={esiFilter}
                onChange={setEsiFilter}
                placeholder="ESI Applicability"
                size="large"
              >
                <Select.Option value="all">All ESI Status</Select.Option>
                <Select.Option value="applicable">ESI Applicable</Select.Option>
                <Select.Option value="non_esi">Non-ESI Only</Select.Option>
              </Select>
            </>
          )}

          {activeTab !== "staff" && (
            <DatePicker
              picker="month"
              value={reportMonth}
              onChange={(d) => d && setReportMonth(d)}
              allowClear={false}
              size="large"
            />
          )}

          <Button icon={<DownloadOutlined />} size="large" style={{ borderRadius: 10 }} onClick={handleExportCsv}>
            Export CSV
          </Button>
        </div>

        <div style={tableContainerStyle}>
          {activeTab === "staff" && (
            <Table columns={staffColumns} dataSource={filteredStaffPFESI} rowKey="staffId" loading={loading} scroll={{ x: 1200 }} pagination={{ pageSize: 50 }} />
          )}
          {activeTab === "pf-report" && (
            <Table columns={pfReportColumns} dataSource={pfReport} rowKey="staffId" loading={loading} scroll={{ x: 1100 }} pagination={{ pageSize: 50 }} />
          )}
          {activeTab === "non-pf-report" && (
            <Table columns={nonPfReportColumns} dataSource={nonPfReport} rowKey="staffId" loading={loading} scroll={{ x: 1000 }} pagination={{ pageSize: 50 }} />
          )}
          {activeTab === "esi-report" && (
            <Table columns={esiReportColumns} dataSource={esiReport} rowKey="staffId" loading={loading} scroll={{ x: 900 }} pagination={{ pageSize: 50 }} />
          )}
          {activeTab === "non-esi-report" && (
            <Table columns={nonEsiReportColumns} dataSource={nonEsiReport} rowKey="staffId" loading={loading} scroll={{ x: 1000 }} pagination={{ pageSize: 50 }} />
          )}
        </div>
      </div>

      {/* Settings Modal */}
      <Modal
        title={<span className="text-lg font-extrabold text-[#123B70]">PF &amp; ESI Rate Configuration</span>}
        open={settingsModal}
        onCancel={() => setSettingsModal(false)}
        onOk={handleSettingsSave}
        width={820}
        centered
        okText="Save Settings"
        cancelText="Cancel"
        styles={{ body: { maxHeight: "72vh", overflowY: "auto", paddingRight: 8 } }}
      >
        <Form form={settingsForm} layout="vertical" style={{ marginTop: 8 }}>
          {/* Provident Fund (PF) */}
          <div className="mb-4 rounded-xl border border-[#E6ECF5] bg-[#F7F9FC] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="m-0 text-sm font-extrabold text-[#123B70]">Provident Fund (PF)</h4>
              <Form.Item name="pfEnabled" valuePropName="checked" style={{ marginBottom: 0 }}>
                <Switch checkedChildren="Enabled" unCheckedChildren="Disabled" />
              </Form.Item>
            </div>
            <div className="mb-4 rounded-lg border border-[#D4E6FF] bg-[#EAF3FF] px-3 py-2 text-xs font-medium text-[#123B70]">
              <b>PF Formula:</b> PF Base = <b>Basic Salary + DA</b> | Employee: 12% &amp; Employer: 12% (Capped at Wage Limit)
            </div>
            <Row gutter={[16, 8]}>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="pfEmployeeRate" label="Employee Rate (%)" rules={[{ required: true, message: "Enter PF employee rate" }]}>
                  <InputNumber min={0} max={100} step={0.5} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="pfEmployerRate" label="Employer Rate (%)" rules={[{ required: true, message: "Enter PF employer rate" }]}>
                  <InputNumber min={0} max={100} step={0.5} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="pfWageLimit" label="Wage Limit (₹)">
                  <InputNumber min={0} step={1000} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="pfAdminCharges" label="Admin Charges (%)">
                  <InputNumber min={0} max={10} step={0.1} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={8}>
                <Form.Item name="pfEdliCharges" label="EDLI Charges (%)">
                  <InputNumber min={0} max={10} step={0.1} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
            </Row>
          </div>

          {/* ESI */}
          <div className="mb-4 rounded-xl border border-[#E6ECF5] bg-[#F7F9FC] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="m-0 text-sm font-extrabold text-[#123B70]">ESI (Employee State Insurance)</h4>
              <Form.Item name="esiEnabled" valuePropName="checked" style={{ marginBottom: 0 }}>
                <Switch checkedChildren="Enabled" unCheckedChildren="Disabled" />
              </Form.Item>
            </div>
            <div className="mb-4 rounded-lg border border-[#D4E6FF] bg-[#EAF3FF] px-3 py-2 text-xs font-medium text-[#123B70]">
              <b>ESI Formula:</b> ESI Base = <b>Basic + DA + HRA</b> | Employee: 0.75% &amp; Employer: 3.25% (Applicable if Gross/Base ≤ Wage Limit)
            </div>
            <Row gutter={[16, 8]}>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="esiEmployeeRate" label="Employee Rate (%)" rules={[{ required: true, message: "Enter ESI employee rate" }]}>
                  <InputNumber min={0} max={100} step={0.25} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="esiEmployerRate" label="Employer Rate (%)" rules={[{ required: true, message: "Enter ESI employer rate" }]}>
                  <InputNumber min={0} max={100} step={0.25} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="esiWageLimit" label="Wage Limit (₹)">
                  <InputNumber min={0} step={1000} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="esiDailyWageThreshold" label="Daily Threshold (₹)">
                  <InputNumber min={0} step={1} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
            </Row>
          </div>

          {/* Professional Tax (PT) */}
          <div className="mb-4 rounded-xl border border-[#E6ECF5] bg-[#F7F9FC] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="m-0 text-sm font-extrabold text-[#123B70]">Professional Tax (PT)</h4>
              <Form.Item name="ptEnabled" valuePropName="checked" style={{ marginBottom: 0 }}>
                <Switch checkedChildren="Enabled" unCheckedChildren="Disabled" />
              </Form.Item>
            </div>
            <div className="mb-4 rounded-lg border border-[#D4E6FF] bg-[#EAF3FF] px-3 py-2 text-xs font-medium text-[#123B70]">
              <b>PT Formula:</b> PT = <b>Deducted from Gross Salary</b> (Monthly flat tax deducted directly from employee Gross Salary)
            </div>
            <Row gutter={[16, 8]}>
              <Col xs={24} sm={12}>
                <Form.Item name="ptAmount" label="PT Amount (₹/month) - Deducted from Gross" style={{ marginBottom: 0 }}>
                  <InputNumber min={0} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
            </Row>
          </div>

          {/* Salary Structure & Formulas Summary */}
          <div className="mb-4 rounded-xl border border-[#E6ECF5] bg-[#F7F9FC] p-4">
            <h4 className="mb-3 text-sm font-extrabold text-[#123B70]">Salary Structure &amp; Formulas Summary</h4>
            <div className="mb-4 rounded-lg border border-[#D4E6FF] bg-[#EAF3FF] p-3 text-xs leading-5 text-[#123B70]">
              <div className="mb-1 font-bold">Overall Salary &amp; Statutory Calculation Structure</div>
              <div>• <b>Gross Salary:</b> Basic + DA + HRA + Conveyance + Medical + Food + Other Allowances + Bonus</div>
              <div>• <b>PF (Provident Fund):</b> 12% calculated on <b>Basic Salary + DA</b> (capped at Wage Limit)</div>
              <div>• <b>ESI (State Insurance):</b> 0.75% calculated on <b>Basic + DA + HRA</b> (applicable if ≤ Wage Limit)</div>
              <div>• <b>PT (Professional Tax):</b> Flat amount <b>deducted directly from Gross Salary</b></div>
              <div>• <b>Net Salary (Take Home):</b> Gross Salary - (PF + ESI + PT + TDS + Advances + LOP)</div>
            </div>
            <Row gutter={[16, 8]}>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="basicRate" label="Basic Rate (%)" rules={[{ required: true, message: "Enter Basic rate" }]}>
                  <InputNumber min={0} max={100} step={0.5} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="hraRate" label="HRA Rate (%)" rules={[{ required: true, message: "Enter HRA rate" }]}>
                  <InputNumber min={0} max={100} step={0.5} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="travelAllowanceRate" label="Travel Rate (%)">
                  <InputNumber min={0} max={100} step={0.5} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Form.Item name="otherAllowanceRate" label="Other Rate (%)">
                  <InputNumber min={0} max={100} step={0.5} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
            </Row>
          </div>

          {/* Casual Leave */}
          <div className="rounded-xl border border-[#E6ECF5] bg-[#F7F9FC] p-4">
            <h4 className="mb-3 text-sm font-extrabold text-[#123B70]">Casual Leave (CL) Settings</h4>
            <Row gutter={[16, 8]}>
              <Col xs={24} sm={12}>
                <Form.Item name="clLapseMonths" label="CL Lapse Months" style={{ marginBottom: 0 }}>
                  <InputNumber min={0} step={1} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
            </Row>
          </div>
        </Form>
      </Modal>

      {/* Edit Staff PF/ESI Modal */}
      <Modal title="Edit Staff Statutory Info" open={editModal} onCancel={() => setEditModal(false)} onOk={handleEditSave} width={500}>
        <Form form={editForm} layout="vertical">
          <Space size="large" wrap style={{ width: "100%" }}>
            <Form.Item name="pfNumber" label="PF Account Number">
              <Input placeholder="e.g. TN/CHE/12345/678" />
            </Form.Item>
            <Form.Item name="uanNumber" label="UAN Number">
              <Input placeholder="12-digit UAN" />
            </Form.Item>
            <Form.Item name="esiNumber" label="ESI Number">
              <Input placeholder="ESI IP number" />
            </Form.Item>
            <Form.Item name="basicSalary" label="Basic Salary (₹)">
              <InputNumber min={0} style={{ width: 180 }} />
            </Form.Item>
            <Form.Item name="grossSalary" label="Gross Salary (₹)">
              <InputNumber min={0} style={{ width: 180 }} />
            </Form.Item>
            <Form.Item name="pfEnabled" label="PF Applicable" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="esiEnabled" label="ESI Applicable" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="isStipend" label="Stipend (No PF)" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="dailyRate" label="Daily Rate (₹)">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="pfJoiningDate" label="PF Joining Date">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      {/* Detail Modal */}
      <Modal title="PF & ESI Details" open={detailModal} onCancel={() => setDetailModal(false)} footer={null} width={550}>
        {selectedRecord && (() => {
          const pf = calcPF(selectedRecord.grossSalary, selectedRecord.isStipend);
          const esi = calcESI(selectedRecord.grossSalary);
          return (
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Name">{selectedRecord.staffName}</Descriptions.Item>
              <Descriptions.Item label="Emp ID">{selectedRecord.employeeId}</Descriptions.Item>
              <Descriptions.Item label="Type">{selectedRecord.isStipend ? <Tag color="orange">Stipend</Tag> : <Tag color="blue">Regular</Tag>}</Descriptions.Item>
              <Descriptions.Item label="Daily Rate">{selectedRecord.dailyRate ? `₹${selectedRecord.dailyRate}/day` : "-"}</Descriptions.Item>
              <Descriptions.Item label="Basic Salary">₹{(selectedRecord.basicSalary || 0).toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="Gross Salary">₹{(selectedRecord.grossSalary || 0).toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="PF Number">{selectedRecord.pfNumber || "-"}</Descriptions.Item>
              <Descriptions.Item label="UAN">{selectedRecord.uanNumber || "-"}</Descriptions.Item>
              <Descriptions.Item label="ESI Number">{selectedRecord.esiNumber || "-"}</Descriptions.Item>
              <Descriptions.Item label="PF Status">
                <Tag color={selectedRecord.pfEnabled ? "green" : "red"}>{selectedRecord.pfEnabled ? "Active" : "Disabled"}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="PF (Employee)">₹{pf.employee.toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="PF (Employer)">₹{pf.employer.toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="ESI (Employee)">₹{esi.employee.toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="ESI (Employer)">₹{esi.employer.toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="PF Base">₹{(pf.base || 0).toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="ESI Daily Wage">₹{(esi.dailyWage || 0).toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="Total Deductions" span={2}>
                <Tag color="red">₹{(pf.employee + esi.employee + (settings.pt?.enabled ? settings.pt.amount : 0)).toLocaleString()}</Tag>
              </Descriptions.Item>
            </Descriptions>
          );
        })()}
      </Modal>
    </div>
  );
};

export default PFESIPage;
