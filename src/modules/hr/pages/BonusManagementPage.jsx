import React, { useEffect, useState, useMemo } from "react";
import {
  Card,
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Tag,
  Space,
  message,
  Popconfirm,
  Tabs,
  Row,
  Col,
  Statistic,
  Badge,
  Typography,
} from "antd";
import {
  GiftOutlined,
  PlusOutlined,
  CheckOutlined,
  CloseOutlined,
  DollarOutlined,
  FileDoneOutlined,
  BarChartOutlined,
  TeamOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import { exportToCSV } from "../../../utils/exportCsv";
import { TablePageSkeleton, useDelayedLoading } from "../../../components/Skeletons";
import {
  getBonuses,
  getBonusReports,
  createBonus,
  approveBonus,
  rejectBonus,
  markPaidBonus,
  bulkPayBonus,
  deleteBonus,
} from "../hr.service";
import { getAllStaff, getDepartments } from "../../staff/staff.service";
import dayjs from "dayjs";

const { Option } = Select;
const { Text, Title } = Typography;

const BONUS_TYPES = [
  { value: "ATTENDANCE_BONUS", label: "Attendance Bonus / வருகை ஊக்கத்தொகை" },
  { value: "PERFORMANCE_BONUS", label: "Performance Bonus / செயல் திறன் போனஸ்" },
  { value: "FESTIVAL_BONUS", label: "Festival Bonus (Diwali/Pongal) / பண்டிகை போனஸ்" },
  { value: "PRODUCTION_BONUS", label: "Production Bonus / உற்பத்தி போனஸ்" },
  { value: "SPECIAL_BONUS", label: "Special Incentive / சிறப்பு ஊக்கத்தொகை" },
  { value: "OTHER_BONUS", label: "Other Bonus / இதர போனஸ்" },
];

const APPROVAL_COLORS = {
  PENDING: "gold",
  APPROVED: "green",
  REJECTED: "red",
};

const PAYMENT_COLORS = {
  PENDING: "orange",
  PAID: "blue",
  CANCELLED: "default",
};

const isExtraAllowanceRecord = (record) =>
  typeof record?.description === "string" &&
  record.description.startsWith("[EXTRA_ALLOWANCE]");

const cleanAllowanceDescription = (desc) =>
  typeof desc === "string" ? desc.replace(/^\[EXTRA_ALLOWANCE\]\s*/, "") : desc || "";

const BonusManagementPage = () => {
  const [bonuses, setBonuses] = useState([]);
  const [reports, setReports] = useState(null);
  const [staffList, setStaffList] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);
  const showSkeleton = useDelayedLoading(loading && bonuses.length === 0);
  const [activeTab, setActiveTab] = useState("bonuses");

  // Filters
  const [selectedMonth, setSelectedMonth] = useState(dayjs().format("YYYY-MM"));
  const [filterDept, setFilterDept] = useState(null);
  const [filterApproval, setFilterApproval] = useState(null);
  const [filterPayment, setFilterPayment] = useState(null);

  // Bulk selection
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [bulkPayLoading, setBulkPayLoading] = useState(false);
  const [bulkApproveLoading, setBulkApproveLoading] = useState(false);

  // Modals
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [extraModalVisible, setExtraModalVisible] = useState(false);
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [selectedBonusId, setSelectedBonusId] = useState(null);
  const [selectedIsExtra, setSelectedIsExtra] = useState(false);

  const bonusOnlyRecords = useMemo(
    () => bonuses.filter((r) => !isExtraAllowanceRecord(r)),
    [bonuses]
  );
  const extraAllowanceRecords = useMemo(
    () => bonuses.filter(isExtraAllowanceRecord),
    [bonuses]
  );

  const bonusSummaryStats = useMemo(() => {
    const approved = bonusOnlyRecords.filter((r) => r.approvalStatus === "APPROVED");
    const paid = bonusOnlyRecords.filter((r) => r.paymentStatus === "PAID");
    const totalCreated = bonusOnlyRecords.reduce((s, r) => s + Number(r.amount || 0), 0);
    const totalApproved = approved.reduce((s, r) => s + Number(r.amount || 0), 0);
    const totalPaid = paid.reduce((s, r) => s + Number(r.amount || 0), 0);
    return {
      totalCreated,
      totalApproved,
      totalPaid,
      pendingAmount: totalApproved - totalPaid,
      totalCount: bonusOnlyRecords.length,
      approvedCount: approved.length,
      paidCount: paid.length,
    };
  }, [bonusOnlyRecords]);
  const [createDeptFilter, setCreateDeptFilter] = useState(null);
  const [extraDeptFilter, setExtraDeptFilter] = useState(null);

  const [createForm] = Form.useForm();
  const [extraForm] = Form.useForm();
  const [rejectForm] = Form.useForm();
  const extraCalcType = Form.useWatch("calculationType", extraForm);

  const filteredCreateStaff = useMemo(() => {
    if (!createDeptFilter || createDeptFilter === "ALL") return staffList;
    return staffList.filter((s) => s.department === createDeptFilter);
  }, [staffList, createDeptFilter]);

  const filteredExtraStaff = useMemo(() => {
    if (!extraDeptFilter || extraDeptFilter === "ALL") return staffList;
    return staffList.filter((s) => s.department === extraDeptFilter);
  }, [staffList, extraDeptFilter]);

  // Client-side fallback for Allowance Reports & Type Breakdown
  const allowanceReportData = useMemo(() => {
    if (reports?.allowanceSummary) {
      return {
        summary: reports.allowanceSummary,
        departmentWise: reports.allowanceDepartmentWise || [],
        breakdown: reports.allowanceBreakdown || [],
      };
    }

    const allowanceRows = bonuses.filter(isExtraAllowanceRecord);
    const approvedRows = allowanceRows.filter((r) => r.approvalStatus === "APPROVED");
    const paidRows = allowanceRows.filter((r) => r.paymentStatus === "PAID");
    const totalAllowanceCreated = allowanceRows.reduce((s, r) => s + Number(r.amount || 0), 0);
    const totalApprovedAmount = approvedRows.reduce((s, r) => s + Number(r.amount || 0), 0);
    const totalPaidAmount = paidRows.reduce((s, r) => s + Number(r.amount || 0), 0);

    const deptMap = {};
    const typeMap = {};
    allowanceRows.forEach((r) => {
      const dept = r.staff?.department || "Unassigned";
      if (!deptMap[dept]) deptMap[dept] = { totalAmount: 0, count: 0, paidAmount: 0 };
      deptMap[dept].totalAmount += Number(r.amount || 0);
      deptMap[dept].count += 1;
      if (r.paymentStatus === "PAID") deptMap[dept].paidAmount += Number(r.amount || 0);

      const label = cleanAllowanceDescription(r.description) || "Extra Allowance";
      if (!typeMap[label]) typeMap[label] = { amount: 0, count: 0 };
      typeMap[label].amount += Number(r.amount || 0);
      typeMap[label].count += 1;
    });

    return {
      summary: {
        totalAllowanceCreated,
        totalApprovedAmount,
        totalPaidAmount,
        pendingAmount: totalApprovedAmount - totalPaidAmount,
        totalCount: allowanceRows.length,
        approvedCount: approvedRows.length,
        paidCount: paidRows.length,
      },
      departmentWise: Object.entries(deptMap).map(([department, d]) => ({ department, ...d })),
      breakdown: Object.entries(typeMap).map(([label, d]) => ({ label, ...d })),
    };
  }, [reports, bonuses]);

  // Bonus-only Reports & Type Breakdown (excluding Extra Allowance entries)
  const bonusReportData = useMemo(() => {
    const bonusRows = bonuses.filter((r) => !isExtraAllowanceRecord(r));
    const deptMap = {};
    const typeMap = {};
    bonusRows.forEach((r) => {
      const dept = r.staff?.department || "Unassigned";
      if (!deptMap[dept]) deptMap[dept] = { totalAmount: 0, count: 0, paidAmount: 0 };
      deptMap[dept].totalAmount += Number(r.amount || 0);
      deptMap[dept].count += 1;
      if (r.paymentStatus === "PAID") deptMap[dept].paidAmount += Number(r.amount || 0);

      const key = r.bonusType || "OTHER_BONUS";
      if (!typeMap[key]) typeMap[key] = { amount: 0, count: 0 };
      typeMap[key].amount += Number(r.amount || 0);
      typeMap[key].count += 1;
    });

    return {
      departmentWise: Object.entries(deptMap).map(([department, d]) => ({ department, ...d })),
      typeBreakdown: Object.entries(typeMap).map(([bonusType, d]) => ({ bonusType, ...d })),
    };
  }, [bonuses]);

  const fetchBonusData = async () => {
    try {
      setLoading(true);
      const params = { month: selectedMonth };
      if (filterDept) params.department = filterDept;
      if (filterApproval) params.approvalStatus = filterApproval;
      if (filterPayment) params.paymentStatus = filterPayment;

      const [bonusData, reportData] = await Promise.all([
        getBonuses(params),
        getBonusReports(selectedMonth),
      ]);

      setBonuses(Array.isArray(bonusData) ? bonusData : []);
      setReports(reportData);
    } catch (err) {
      console.error(err);
      message.error("Failed to load bonus records");
    } finally {
      setLoading(false);
    }
  };

  const fetchStaffAndDepts = async () => {
    try {
      const [staff, depts] = await Promise.all([getAllStaff(), getDepartments()]);
      setStaffList(Array.isArray(staff) ? staff : []);
      setDepartments(Array.isArray(depts) ? depts : []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchBonusData();
  }, [selectedMonth, filterDept, filterApproval, filterPayment]);

  useEffect(() => {
    fetchStaffAndDepts();
  }, []);

  const handleOpenCreateModal = () => {
    createForm.resetFields();
    setCreateDeptFilter(null);
    createForm.setFieldsValue({
      bonusType: "FESTIVAL_BONUS",
      calculationType: "FIXED",
      bonusMonth: dayjs(selectedMonth),
      amount: 1000,
      paymentMode: "BANK_TRANSFER",
    });
    setCreateModalVisible(true);
  };

  const handleDepartmentSelectInCreate = (deptName) => {
    setCreateDeptFilter(deptName || null);
    if (!deptName || deptName === "ALL") {
      createForm.setFieldsValue({ staffIds: staffList.map((s) => s.id) });
      return;
    }
    const matchingStaff = staffList
      .filter((s) => s.department === deptName)
      .map((s) => s.id);
    createForm.setFieldsValue({ staffIds: matchingStaff });
  };

  const handleSaveBonus = async () => {
    try {
      const values = await createForm.validateFields();
      const payload = {
        staffIds: values.staffIds,
        bonusType: values.bonusType,
        calculationType: values.calculationType,
        amount: values.amount,
        percentage: values.percentage,
        bonusMonth: values.bonusMonth.format("YYYY-MM"),
        paymentDate: values.paymentDate ? values.paymentDate.format("YYYY-MM-DD") : undefined,
        description: values.description,
        paymentMode: values.paymentMode,
      };

      const res = await createBonus(payload);
      message.success(res?.message || "Bonuses created successfully");
      setCreateModalVisible(false);
      fetchBonusData();
    } catch (err) {
      console.error(err);
      message.error(err?.response?.data?.message || "Failed to create bonus");
    }
  };

  const handleOpenExtraModal = () => {
    extraForm.resetFields();
    setExtraDeptFilter(null);
    extraForm.setFieldsValue({
      calculationType: "FIXED",
      bonusMonth: dayjs(selectedMonth),
      amount: 500,
      paymentMode: "BANK_TRANSFER",
    });
    setExtraModalVisible(true);
  };

  const handleDepartmentSelectInExtra = (deptName) => {
    setExtraDeptFilter(deptName || null);
    if (!deptName || deptName === "ALL") {
      extraForm.setFieldsValue({ staffIds: staffList.map((s) => s.id) });
      return;
    }
    const matchingStaff = staffList
      .filter((s) => s.department === deptName)
      .map((s) => s.id);
    extraForm.setFieldsValue({ staffIds: matchingStaff });
  };

  const handleSaveExtraAllowance = async () => {
    try {
      const values = await extraForm.validateFields();
      const remarks = (values.description || "Extra Allowance").trim();
      const payload = {
        staffIds: values.staffIds,
        bonusType: "OTHER_BONUS",
        calculationType: values.calculationType,
        amount: values.calculationType === "FIXED" ? Number(values.amount || 0) : 0,
        percentage: values.calculationType !== "FIXED" ? Number(values.percentage || 0) : undefined,
        bonusMonth: values.bonusMonth.format("YYYY-MM"),
        paymentDate: values.paymentDate ? values.paymentDate.format("YYYY-MM-DD") : undefined,
        description: `[EXTRA_ALLOWANCE] ${remarks}`,
        paymentMode: values.paymentMode,
      };

      const res = await createBonus(payload);
      message.success(
        res?.records?.length
          ? `${res.records.length} extra allowance record(s) created successfully`
          : res?.message || "Extra allowance created successfully"
      );
      setExtraModalVisible(false);
      fetchBonusData();
    } catch (err) {
      console.error(err);
      message.error(err?.response?.data?.message || "Failed to create extra allowance");
    }
  };

  const handleExportCsv = () => {
    if (!bonuses || bonuses.length === 0) {
      message.warning("No bonus or extra allowance records to export");
      return;
    }

    const exportRows = bonuses.map((r) => {
      const isExtra = isExtraAllowanceRecord(r);
      const bonusTypeObj = BONUS_TYPES.find((b) => b.value === r.bonusType);
      const typeLabel = isExtra
        ? "Extra Allowance"
        : bonusTypeObj
          ? bonusTypeObj.label.split("/")[0].trim()
          : r.bonusType || "";

      return {
        "Employee ID": r.staff?.employeeId || "",
        "Employee Name": r.staff?.name || "",
        Department: r.staff?.department || "",
        Designation: r.staff?.designation || "",
        Category: isExtra ? "Extra Allowance" : "Bonus / Incentive",
        Type: typeLabel,
        Month: r.bonusMonth || "",
        "Calculation Type": r.calculationType || "FIXED",
        "Amount (INR)": Number(r.amount || 0),
        "Approval Status": r.approvalStatus || "",
        "Payment Status": r.paymentStatus || "",
        "Payment Mode": r.paymentMode || "",
        Remarks: cleanAllowanceDescription(r.description),
      };
    });

    exportToCSV(exportRows, `bonus-and-allowance-${selectedMonth || "all"}.csv`);
    message.success("Bonus & Extra Allowance CSV exported");
  };

  const handleApprove = async (record) => {
    const isExtra = isExtraAllowanceRecord(record);
    try {
      await approveBonus(record.id);
      message.success(
        isExtra ? "Extra allowance approved successfully" : "Bonus approved successfully"
      );
      fetchBonusData();
    } catch (err) {
      message.error(
        err?.response?.data?.message ||
        (isExtra ? "Failed to approve extra allowance" : "Failed to approve bonus")
      );
    }
  };

  const handleOpenReject = (record) => {
    setSelectedBonusId(record.id);
    setSelectedIsExtra(isExtraAllowanceRecord(record));
    rejectForm.resetFields();
    setRejectModalVisible(true);
  };

  const handleConfirmReject = async () => {
    try {
      const values = await rejectForm.validateFields();
      await rejectBonus(selectedBonusId, values.reason);
      message.success(selectedIsExtra ? "Extra allowance rejected" : "Bonus rejected");
      setRejectModalVisible(false);
      fetchBonusData();
    } catch (err) {
      message.error(
        err?.response?.data?.message ||
        (selectedIsExtra ? "Failed to reject extra allowance" : "Failed to reject bonus")
      );
    }
  };

  const handlePay = async (record) => {
    const isExtra = isExtraAllowanceRecord(record);
    try {
      await markPaidBonus(record.id, { paymentMode: "BANK_TRANSFER" });
      message.success(
        isExtra
          ? "Extra allowance marked as paid successfully"
          : "Bonus marked as paid successfully"
      );
      fetchBonusData();
    } catch (err) {
      message.error(
        err?.response?.data?.message ||
        (isExtra ? "Failed to mark extra allowance as paid" : "Failed to mark bonus as paid")
      );
    }
  };

  const handleBulkPay = async (isExtraTab = false) => {
    if (selectedRowKeys.length === 0) return;
    try {
      setBulkPayLoading(true);
      await bulkPayBonus({ ids: selectedRowKeys, paymentMode: "BANK_TRANSFER" });
      message.success(
        `Successfully marked ${selectedRowKeys.length} ${isExtraTab ? "extra allowance" : "bonus"
        } record(s) as paid!`
      );
      setSelectedRowKeys([]);
      fetchBonusData();
    } catch (err) {
      message.error(err?.response?.data?.message || "Failed to process bulk payment");
    } finally {
      setBulkPayLoading(false);
    }
  };

  const handleApproveAll = async (records, isExtraTab = false) => {
    const pendingList = (records || []).filter((r) => r.approvalStatus === "PENDING");
    if (pendingList.length === 0) return;
    try {
      setBulkApproveLoading(true);
      await Promise.all(pendingList.map((r) => approveBonus(r.id)));
      message.success(
        `Approved all ${pendingList.length} ${isExtraTab ? "extra allowance" : "bonus"
        } record(s) successfully!`
      );
      fetchBonusData();
    } catch (err) {
      message.error(err?.response?.data?.message || "Failed to approve all records");
    } finally {
      setBulkApproveLoading(false);
    }
  };

  const handlePayAll = async (records, isExtraTab = false) => {
    const unpaidApprovedIds = (records || [])
      .filter((r) => r.approvalStatus === "APPROVED" && r.paymentStatus === "PENDING")
      .map((r) => r.id);
    if (unpaidApprovedIds.length === 0) return;
    try {
      setBulkPayLoading(true);
      await bulkPayBonus({ ids: unpaidApprovedIds, paymentMode: "BANK_TRANSFER" });
      message.success(
        `Paid all ${unpaidApprovedIds.length} ${isExtraTab ? "extra allowance" : "bonus"
        } record(s) successfully!`
      );
      setSelectedRowKeys([]);
      fetchBonusData();
    } catch (err) {
      message.error(err?.response?.data?.message || "Failed to pay all records");
    } finally {
      setBulkPayLoading(false);
    }
  };

  const handleDelete = async (record) => {
    const isExtra = isExtraAllowanceRecord(record);
    try {
      await deleteBonus(record.id);
      message.success(isExtra ? "Extra allowance entry deleted" : "Bonus entry deleted");
      fetchBonusData();
    } catch (err) {
      message.error(
        err?.response?.data?.message ||
        (isExtra ? "Failed to delete extra allowance" : "Failed to delete bonus")
      );
    }
  };

  const columns = [
    {
      title: "Employee",
      key: "employee",
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 700 }}>{r.staff?.name}</div>
          <div style={{ fontSize: 11, color: "#64748b" }}>
            <Tag color="blue">{r.staff?.employeeId}</Tag> {r.staff?.department}
          </div>
        </div>
      ),
    },
    {
      title: "Bonus / Allowance Type",
      dataIndex: "bonusType",
      key: "bonusType",
      render: (type, r) => {
        const isExtra = isExtraAllowanceRecord(r);
        const item = BONUS_TYPES.find((b) => b.value === type);
        const remark = cleanAllowanceDescription(r.description);
        return (
          <div>
            {isExtra ? (
              <Tag color="cyan" style={{ whiteSpace: "normal", height: "auto", lineHeight: 1.4 }}>
                Extra Allowance
              </Tag>
            ) : (
              <Tag color="purple" style={{ whiteSpace: "normal", height: "auto", lineHeight: 1.4 }}>
                {item ? item.label.split(" / ")[0].trim() : type}
              </Tag>
            )}
            {remark ? (
              <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{remark}</div>
            ) : null}
          </div>
        );
      },
    },
    {
      title: "Month",
      dataIndex: "bonusMonth",
      key: "bonusMonth",
      render: (m) => <Tag color="default">{m}</Tag>,
    },
    {
      title: "Amount (₹)",
      dataIndex: "amount",
      key: "amount",
      render: (amt) => (
        <span style={{ fontWeight: 800, color: "#0f172a" }}>
          ₹{Number(amt || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      title: "Approval Status",
      dataIndex: "approvalStatus",
      key: "approvalStatus",
      render: (status) => <Tag color={APPROVAL_COLORS[status] || "default"}>{status}</Tag>,
    },
    {
      title: "Payment Status",
      dataIndex: "paymentStatus",
      key: "paymentStatus",
      render: (status) => <Tag color={PAYMENT_COLORS[status] || "default"}>{status}</Tag>,
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, r) => {
        const isExtra = isExtraAllowanceRecord(r);
        const entityLabel = isExtra ? "Extra Allowance" : "Bonus";
        const entityLower = isExtra ? "extra allowance" : "bonus";
        return (
          <Space size="small">
            {r.approvalStatus === "PENDING" && (
              <>
                <Button
                  size="small"
                  type="primary"
                  icon={<CheckOutlined />}
                  onClick={() => handleApprove(r)}
                >
                  Approve
                </Button>
                <Button
                  size="small"
                  danger
                  icon={<CloseOutlined />}
                  onClick={() => handleOpenReject(r)}
                >
                  Reject
                </Button>
              </>
            )}

            {r.approvalStatus === "APPROVED" && r.paymentStatus === "PENDING" && (
              <Popconfirm
                title={`Confirm ${entityLabel} Payment`}
                description={`Mark ${entityLower} of ₹${Number(r.amount || 0).toLocaleString()} for ${r.staff?.name} as Paid?`}
                onConfirm={() => handlePay(r)}
                okText="Yes, Pay"
                cancelText="Cancel"
                okButtonProps={{ style: { background: "#10b981", borderColor: "#10b981" } }}
              >
                <Button
                  size="small"
                  style={{ background: "#10b981", borderColor: "#10b981", color: "#fff", fontWeight: 600 }}
                  icon={<DollarOutlined />}
                >
                  Pay
                </Button>
              </Popconfirm>
            )}

            {r.paymentStatus !== "PAID" && (
              <Popconfirm
                title={`Delete ${entityLabel}?`}
                description={`Are you sure you want to delete this ${entityLower} entry?`}
                onConfirm={() => handleDelete(r)}
              >
                <Button size="small" type="text" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  if (showSkeleton) {
    return <TablePageSkeleton kpiCount={4} rows={6} />;
  }

  return (
    <div className="kodex-content-enter" style={{ padding: 24, maxWidth: 1400, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, margin: 0, color: "var(--primary, #0f172a)" }}>
            Bonus & Incentive Management
          </h2>
          <p style={{ color: "#64748b", margin: "4px 0 0" }}>
            Create, approve, and track textile production, festival, and performance bonuses with seamless payroll integration.
          </p>
        </div>
        <Space size="middle" wrap>
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExportCsv}
            size="large"
            disabled={bonuses.length === 0}
            style={{ borderRadius: 10 }}
          >
            Export CSV
          </Button>
          <Button
            icon={<PlusOutlined />}
            onClick={handleOpenExtraModal}
            size="large"
            style={{
              borderRadius: 10,
              borderColor: "#0891b2",
              color: "#0891b2",
              fontWeight: 600,
            }}
          >
            Add Extra Allowance
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleOpenCreateModal}
            size="large"
            style={{ borderRadius: 10 }}
          >
            Add New Bonus Entry
          </Button>
        </Space>
      </div>

      {/* Metric Cards (switches cleanly between Bonus and Extra Allowance tabs) */}
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={6}>
          <Card style={{ borderRadius: 16 }}>
            <Statistic
              title={
                activeTab === "extra-allowances" || activeTab === "allowance-reports"
                  ? "Total Extra Allowance"
                  : "Total Bonus Created"
              }
              value={
                activeTab === "extra-allowances" || activeTab === "allowance-reports"
                  ? allowanceReportData.summary.totalAllowanceCreated || 0
                  : bonusSummaryStats.totalCreated
              }
              prefix="₹"
              valueStyle={{
                color:
                  activeTab === "extra-allowances" || activeTab === "allowance-reports"
                    ? "#0891b2"
                    : "#3b82f6",
                fontWeight: 800,
              }}
            />
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
              Total records:{" "}
              {activeTab === "extra-allowances" || activeTab === "allowance-reports"
                ? allowanceReportData.summary.totalCount || 0
                : bonusSummaryStats.totalCount}
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card style={{ borderRadius: 16 }}>
            <Statistic
              title={
                activeTab === "extra-allowances" || activeTab === "allowance-reports"
                  ? "Approved Extra Allowance"
                  : "Approved Bonus"
              }
              value={
                activeTab === "extra-allowances" || activeTab === "allowance-reports"
                  ? allowanceReportData.summary.totalApprovedAmount || 0
                  : bonusSummaryStats.totalApproved
              }
              prefix="₹"
              valueStyle={{ color: "#10b981", fontWeight: 800 }}
            />
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
              Approved count:{" "}
              {activeTab === "extra-allowances" || activeTab === "allowance-reports"
                ? allowanceReportData.summary.approvedCount || 0
                : bonusSummaryStats.approvedCount}
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card style={{ borderRadius: 16 }}>
            <Statistic
              title={
                activeTab === "extra-allowances" || activeTab === "allowance-reports"
                  ? "Paid Extra Allowance"
                  : "Paid Bonus"
              }
              value={
                activeTab === "extra-allowances" || activeTab === "allowance-reports"
                  ? allowanceReportData.summary.totalPaidAmount || 0
                  : bonusSummaryStats.totalPaid
              }
              prefix="₹"
              valueStyle={{ color: "#0284c7", fontWeight: 800 }}
            />
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
              Paid count:{" "}
              {activeTab === "extra-allowances" || activeTab === "allowance-reports"
                ? allowanceReportData.summary.paidCount || 0
                : bonusSummaryStats.paidCount}
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card style={{ borderRadius: 16 }}>
            <Statistic
              title="Pending Payment"
              value={
                activeTab === "extra-allowances" || activeTab === "allowance-reports"
                  ? allowanceReportData.summary.pendingAmount || 0
                  : bonusSummaryStats.pendingAmount
              }
              prefix="₹"
              valueStyle={{ color: "#f59e0b", fontWeight: 800 }}
            />
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
              Awaiting disbursement
            </div>
          </Card>
        </Col>
      </Row>

      <Tabs
        activeKey={activeTab}
        onChange={(k) => {
          setSelectedRowKeys([]);
          setActiveTab(k);
        }}
        type="card"
        items={[
          {
            key: "bonuses",
            label: (
              <span>
                <GiftOutlined /> Bonus Transactions ({bonusOnlyRecords.length})
              </span>
            ),
            children: (
              <Card style={{ borderRadius: 16 }}>
                {/* Filters & Bulk Quick Action */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
                  <Space wrap size="middle">
                    <DatePicker.MonthPicker
                      value={dayjs(selectedMonth)}
                      onChange={(d) => setSelectedMonth(d ? d.format("YYYY-MM") : dayjs().format("YYYY-MM"))}
                      placeholder="Select Month"
                    />
                    <Select
                      allowClear
                      placeholder="Filter by Department"
                      style={{ width: 180 }}
                      value={filterDept}
                      onChange={setFilterDept}
                    >
                      {departments.map((d) => (
                        <Option key={d.id} value={d.name}>
                          {d.name}
                        </Option>
                      ))}
                    </Select>
                    <Select
                      allowClear
                      placeholder="Approval Status"
                      style={{ width: 150 }}
                      value={filterApproval}
                      onChange={setFilterApproval}
                    >
                      <Option value="PENDING">Pending</Option>
                      <Option value="APPROVED">Approved</Option>
                      <Option value="REJECTED">Rejected</Option>
                    </Select>
                    <Select
                      allowClear
                      placeholder="Payment Status"
                      style={{ width: 150 }}
                      value={filterPayment}
                      onChange={setFilterPayment}
                    >
                      <Option value="PENDING">Pending</Option>
                      <Option value="PAID">Paid</Option>
                    </Select>
                  </Space>

                  {/* Approve All / Pay All (shown only after all pending are approved) / Select Unpaid */}
                  <Space wrap>
                    {bonusOnlyRecords.some((b) => b.approvalStatus === "PENDING") ? (
                      <Popconfirm
                        title="Approve All Bonuses"
                        description={`Approve all ${bonusOnlyRecords.filter((b) => b.approvalStatus === "PENDING").length
                          } pending bonus record(s)?`}
                        onConfirm={() => handleApproveAll(bonusOnlyRecords, false)}
                        okText="Yes, Approve All"
                        cancelText="Cancel"
                      >
                        <Button
                          type="primary"
                          icon={<CheckOutlined />}
                          loading={bulkApproveLoading}
                          style={{ borderRadius: 8, fontWeight: 600 }}
                        >
                          Approve All ({bonusOnlyRecords.filter((b) => b.approvalStatus === "PENDING").length})
                        </Button>
                      </Popconfirm>
                    ) : (
                      bonusOnlyRecords.some(
                        (b) => b.approvalStatus === "APPROVED" && b.paymentStatus === "PENDING"
                      ) && (
                        <Popconfirm
                          title="Pay All Bonuses"
                          description={`Mark all ${bonusOnlyRecords.filter(
                            (b) => b.approvalStatus === "APPROVED" && b.paymentStatus === "PENDING"
                          ).length
                            } approved bonus record(s) as Paid?`}
                          onConfirm={() => handlePayAll(bonusOnlyRecords, false)}
                          okText="Yes, Pay All"
                          cancelText="Cancel"
                          okButtonProps={{ style: { background: "#10b981", borderColor: "#10b981" } }}
                        >
                          <Button
                            type="primary"
                            icon={<DollarOutlined />}
                            loading={bulkPayLoading}
                            style={{
                              borderRadius: 8,
                              background: "#10b981",
                              borderColor: "#10b981",
                              fontWeight: 600,
                            }}
                          >
                            Pay All (
                            {
                              bonusOnlyRecords.filter(
                                (b) => b.approvalStatus === "APPROVED" && b.paymentStatus === "PENDING"
                              ).length
                            }
                            )
                          </Button>
                        </Popconfirm>
                      )
                    )}
                    {bonusOnlyRecords.some((b) => b.paymentStatus !== "PAID") && (
                      <Button
                        size="middle"
                        style={{ borderRadius: 8 }}
                        onClick={() => {
                          const unpaidIds = bonusOnlyRecords
                            .filter((b) => b.paymentStatus !== "PAID")
                            .map((b) => b.id);
                          setSelectedRowKeys(unpaidIds);
                        }}
                      >
                        Select All Unpaid ({bonusOnlyRecords.filter((b) => b.paymentStatus !== "PAID").length})
                      </Button>
                    )}
                  </Space>
                </div>

                {/* Bulk Actions Banner */}
                {selectedRowKeys.length > 0 && (
                  <div
                    style={{
                      marginBottom: 16,
                      padding: "12px 18px",
                      background: "#f0fdf4",
                      border: "1px solid #86efac",
                      borderRadius: 10,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <Space size="middle">
                      <span style={{ fontWeight: 700, color: "#166534", fontSize: 14 }}>
                        ✓ {selectedRowKeys.length} bonus record(s) selected
                      </span>
                      <Button size="small" onClick={() => setSelectedRowKeys([])}>
                        Clear Selection
                      </Button>
                    </Space>
                    <Popconfirm
                      title="Bulk Pay Confirmation"
                      description={`Are you sure you want to mark all ${selectedRowKeys.length} selected bonus(es) as Paid?`}
                      onConfirm={() => handleBulkPay(false)}
                      okText="Yes, Mark All as Paid"
                      cancelText="Cancel"
                      okButtonProps={{ style: { background: "#10b981", borderColor: "#10b981" } }}
                    >
                      <Button
                        type="primary"
                        icon={<DollarOutlined />}
                        style={{ background: "#10b981", borderColor: "#10b981", fontWeight: 700 }}
                        loading={bulkPayLoading}
                      >
                        Bulk Pay Selected ({selectedRowKeys.length})
                      </Button>
                    </Popconfirm>
                  </div>
                )}

                <Table
                  rowSelection={{
                    selectedRowKeys,
                    onChange: (keys) => setSelectedRowKeys(keys),
                    getCheckboxProps: (record) => ({
                      disabled: record.paymentStatus === "PAID",
                    }),
                  }}
                  dataSource={bonusOnlyRecords}
                  columns={columns}
                  rowKey="id"
                  loading={loading}
                  pagination={{ pageSize: 10 }}
                />
              </Card>
            ),
          },
          {
            key: "extra-allowances",
            label: (
              <span>
                <DollarOutlined /> Extra Allowance Transactions ({extraAllowanceRecords.length})
              </span>
            ),
            children: (
              <Card style={{ borderRadius: 16 }}>
                {/* Filters & Bulk Quick Action */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
                  <Space wrap size="middle">
                    <DatePicker.MonthPicker
                      value={dayjs(selectedMonth)}
                      onChange={(d) => setSelectedMonth(d ? d.format("YYYY-MM") : dayjs().format("YYYY-MM"))}
                      placeholder="Select Month"
                    />
                    <Select
                      allowClear
                      placeholder="Filter by Department"
                      style={{ width: 180 }}
                      value={filterDept}
                      onChange={setFilterDept}
                    >
                      {departments.map((d) => (
                        <Option key={d.id} value={d.name}>
                          {d.name}
                        </Option>
                      ))}
                    </Select>
                    <Select
                      allowClear
                      placeholder="Approval Status"
                      style={{ width: 150 }}
                      value={filterApproval}
                      onChange={setFilterApproval}
                    >
                      <Option value="PENDING">Pending</Option>
                      <Option value="APPROVED">Approved</Option>
                      <Option value="REJECTED">Rejected</Option>
                    </Select>
                    <Select
                      allowClear
                      placeholder="Payment Status"
                      style={{ width: 150 }}
                      value={filterPayment}
                      onChange={setFilterPayment}
                    >
                      <Option value="PENDING">Pending</Option>
                      <Option value="PAID">Paid</Option>
                    </Select>
                  </Space>

                  {/* Approve All / Pay All (shown only after all pending are approved) / Select Unpaid */}
                  <Space wrap>
                    {extraAllowanceRecords.some((b) => b.approvalStatus === "PENDING") ? (
                      <Popconfirm
                        title="Approve All Extra Allowances"
                        description={`Approve all ${extraAllowanceRecords.filter((b) => b.approvalStatus === "PENDING").length
                          } pending extra allowance record(s)?`}
                        onConfirm={() => handleApproveAll(extraAllowanceRecords, true)}
                        okText="Yes, Approve All"
                        cancelText="Cancel"
                      >
                        <Button
                          type="primary"
                          icon={<CheckOutlined />}
                          loading={bulkApproveLoading}
                          style={{ borderRadius: 8, fontWeight: 600 }}
                        >
                          Approve All ({extraAllowanceRecords.filter((b) => b.approvalStatus === "PENDING").length})
                        </Button>
                      </Popconfirm>
                    ) : (
                      extraAllowanceRecords.some(
                        (b) => b.approvalStatus === "APPROVED" && b.paymentStatus === "PENDING"
                      ) && (
                        <Popconfirm
                          title="Pay All Extra Allowances"
                          description={`Mark all ${extraAllowanceRecords.filter(
                            (b) => b.approvalStatus === "APPROVED" && b.paymentStatus === "PENDING"
                          ).length
                            } approved extra allowance record(s) as Paid?`}
                          onConfirm={() => handlePayAll(extraAllowanceRecords, true)}
                          okText="Yes, Pay All"
                          cancelText="Cancel"
                          okButtonProps={{ style: { background: "#0891b2", borderColor: "#0891b2" } }}
                        >
                          <Button
                            type="primary"
                            icon={<DollarOutlined />}
                            loading={bulkPayLoading}
                            style={{
                              borderRadius: 8,
                              background: "#0891b2",
                              borderColor: "#0891b2",
                              fontWeight: 600,
                            }}
                          >
                            Pay All (
                            {
                              extraAllowanceRecords.filter(
                                (b) => b.approvalStatus === "APPROVED" && b.paymentStatus === "PENDING"
                              ).length
                            }
                            )
                          </Button>
                        </Popconfirm>
                      )
                    )}
                    {extraAllowanceRecords.some((b) => b.paymentStatus !== "PAID") && (
                      <Button
                        size="middle"
                        style={{ borderRadius: 8 }}
                        onClick={() => {
                          const unpaidIds = extraAllowanceRecords
                            .filter((b) => b.paymentStatus !== "PAID")
                            .map((b) => b.id);
                          setSelectedRowKeys(unpaidIds);
                        }}
                      >
                        Select All Unpaid ({extraAllowanceRecords.filter((b) => b.paymentStatus !== "PAID").length})
                      </Button>
                    )}
                  </Space>
                </div>

                {/* Bulk Actions Banner */}
                {selectedRowKeys.length > 0 && (
                  <div
                    style={{
                      marginBottom: 16,
                      padding: "12px 18px",
                      background: "#ecfeff",
                      border: "1px solid #67e8f9",
                      borderRadius: 10,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <Space size="middle">
                      <span style={{ fontWeight: 700, color: "#155e75", fontSize: 14 }}>
                        ✓ {selectedRowKeys.length} extra allowance record(s) selected
                      </span>
                      <Button size="small" onClick={() => setSelectedRowKeys([])}>
                        Clear Selection
                      </Button>
                    </Space>
                    <Popconfirm
                      title="Bulk Extra Allowance Payment"
                      description={`Are you sure you want to mark all ${selectedRowKeys.length} selected extra allowance(s) as Paid?`}
                      onConfirm={() => handleBulkPay(true)}
                      okText="Yes, Mark All as Paid"
                      cancelText="Cancel"
                      okButtonProps={{ style: { background: "#0891b2", borderColor: "#0891b2" } }}
                    >
                      <Button
                        type="primary"
                        icon={<DollarOutlined />}
                        style={{ background: "#0891b2", borderColor: "#0891b2", fontWeight: 700 }}
                        loading={bulkPayLoading}
                      >
                        Bulk Pay Selected ({selectedRowKeys.length})
                      </Button>
                    </Popconfirm>
                  </div>
                )}

                <Table
                  rowSelection={{
                    selectedRowKeys,
                    onChange: (keys) => setSelectedRowKeys(keys),
                    getCheckboxProps: (record) => ({
                      disabled: record.paymentStatus === "PAID",
                    }),
                  }}
                  dataSource={extraAllowanceRecords}
                  columns={columns}
                  rowKey="id"
                  loading={loading}
                  locale={{ emptyText: "No extra allowance transactions for this month" }}
                  pagination={{ pageSize: 10 }}
                />
              </Card>
            ),
          },
          {
            key: "reports",
            label: (
              <span>
                <BarChartOutlined /> Bonus Reports & Department Summary
              </span>
            ),
            children: (
              <Row gutter={[16, 16]}>
                <Col xs={24} lg={13}>
                  <Card title="Department-wise Bonus Summary" style={{ borderRadius: 16 }}>
                    <Table
                      dataSource={bonusReportData.departmentWise}
                      rowKey="department"
                      pagination={false}
                      locale={{ emptyText: "No bonus entries for this month" }}
                      columns={[
                        { title: "Department", dataIndex: "department", key: "dept" },
                        { title: "Staff Count", dataIndex: "count", key: "count" },
                        {
                          title: "Total Amount",
                          dataIndex: "totalAmount",
                          key: "amt",
                          render: (a) => `₹${Number(a || 0).toLocaleString("en-IN")}`,
                        },
                        {
                          title: "Paid Amount",
                          dataIndex: "paidAmount",
                          key: "paid",
                          render: (a) => `₹${Number(a || 0).toLocaleString("en-IN")}`,
                        },
                      ]}
                    />
                  </Card>
                </Col>
                <Col xs={24} lg={11}>
                  <Card title="Bonus Type Breakdown" style={{ borderRadius: 16 }}>
                    <Table
                      dataSource={bonusReportData.typeBreakdown}
                      rowKey="bonusType"
                      pagination={false}
                      locale={{ emptyText: "No bonus entries for this month" }}
                      columns={[
                        {
                          title: "Type",
                          dataIndex: "bonusType",
                          key: "type",
                          render: (t) => {
                            const b = BONUS_TYPES.find((x) => x.value === t);
                            return (
                              <span style={{ whiteSpace: "normal", wordBreak: "break-word", fontWeight: 500 }}>
                                {b ? b.label.split(" / ")[0].trim() : t}
                              </span>
                            );
                          },
                        },
                        {
                          title: "Count",
                          dataIndex: "count",
                          key: "count",
                          width: 75,
                          render: (c) => c ?? "-",
                        },
                        {
                          title: "Total Amount",
                          dataIndex: "amount",
                          key: "amt",
                          width: 130,
                          render: (a) => `₹${Number(a || 0).toLocaleString("en-IN")}`,
                        },
                      ]}
                    />
                  </Card>
                </Col>
              </Row>
            ),
          },
          {
            key: "allowance-reports",
            label: (
              <span>
                <FileDoneOutlined /> Extra Allowance Reports & Breakdown ({allowanceReportData.summary.totalCount || 0})
              </span>
            ),
            children: (
              <Space direction="vertical" size="large" style={{ width: "100%" }}>
                <Row gutter={16}>
                  <Col xs={12} sm={6}>
                    <Card style={{ borderRadius: 16 }}>
                      <Statistic
                        title="Total Allowance"
                        value={allowanceReportData.summary.totalAllowanceCreated || 0}
                        prefix="₹"
                        valueStyle={{ color: "#0891b2", fontWeight: 800 }}
                      />
                      <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                        Total entries: {allowanceReportData.summary.totalCount || 0}
                      </div>
                    </Card>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Card style={{ borderRadius: 16 }}>
                      <Statistic
                        title="Approved Allowance"
                        value={allowanceReportData.summary.totalApprovedAmount || 0}
                        prefix="₹"
                        valueStyle={{ color: "#10b981", fontWeight: 800 }}
                      />
                      <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                        Approved count: {allowanceReportData.summary.approvedCount || 0}
                      </div>
                    </Card>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Card style={{ borderRadius: 16 }}>
                      <Statistic
                        title="Paid Allowance"
                        value={allowanceReportData.summary.totalPaidAmount || 0}
                        prefix="₹"
                        valueStyle={{ color: "#0284c7", fontWeight: 800 }}
                      />
                      <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                        Paid count: {allowanceReportData.summary.paidCount || 0}
                      </div>
                    </Card>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Card style={{ borderRadius: 16 }}>
                      <Statistic
                        title="Pending Allowance"
                        value={allowanceReportData.summary.pendingAmount || 0}
                        prefix="₹"
                        valueStyle={{ color: "#f59e0b", fontWeight: 800 }}
                      />
                      <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                        Awaiting disbursement
                      </div>
                    </Card>
                  </Col>
                </Row>

                <Row gutter={[16, 16]}>
                  <Col xs={24} lg={13}>
                    <Card title="Department-wise Extra Allowance Summary" style={{ borderRadius: 16 }}>
                      <Table
                        dataSource={allowanceReportData.departmentWise}
                        rowKey="department"
                        pagination={false}
                        locale={{ emptyText: "No extra allowance entries for this month" }}
                        columns={[
                          { title: "Department", dataIndex: "department", key: "dept" },
                          { title: "Entries", dataIndex: "count", key: "count" },
                          {
                            title: "Total Allowance",
                            dataIndex: "totalAmount",
                            key: "amt",
                            render: (a) => `₹${Number(a || 0).toLocaleString("en-IN")}`,
                          },
                          {
                            title: "Paid Amount",
                            dataIndex: "paidAmount",
                            key: "paid",
                            render: (a) => `₹${Number(a || 0).toLocaleString("en-IN")}`,
                          },
                        ]}
                      />
                    </Card>
                  </Col>
                  <Col xs={24} lg={11}>
                    <Card title="Allowance Type / Reason Breakdown" style={{ borderRadius: 16 }}>
                      <Table
                        dataSource={allowanceReportData.breakdown}
                        rowKey="label"
                        pagination={false}
                        locale={{ emptyText: "No extra allowance entries for this month" }}
                        columns={[
                          {
                            title: "Allowance Reason / Type",
                            dataIndex: "label",
                            key: "label",
                            render: (text) => (
                              <span style={{ whiteSpace: "normal", wordBreak: "break-word", fontWeight: 500 }}>
                                {text}
                              </span>
                            ),
                          },
                          {
                            title: "Count",
                            dataIndex: "count",
                            key: "count",
                            width: 75,
                          },
                          {
                            title: "Total Amount",
                            dataIndex: "amount",
                            key: "amt",
                            width: 130,
                            render: (a) => `₹${Number(a || 0).toLocaleString("en-IN")}`,
                          },
                        ]}
                      />
                    </Card>
                  </Col>
                </Row>
              </Space>
            ),
          },
        ]}
      />

      {/* Create Bonus Modal */}
      <Modal
        title="Create Bonus / Incentive Entry"
        open={createModalVisible}
        onCancel={() => setCreateModalVisible(false)}
        onOk={handleSaveBonus}
        destroyOnClose
        width={700}
      >
        <Form form={createForm} layout="vertical" style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Select Department (Quick Fill Employees)">
                <Select
                  placeholder="Select Department or All"
                  allowClear
                  onChange={handleDepartmentSelectInCreate}
                >
                  <Option value="ALL" style={{ fontWeight: 600, color: "#059669" }}>
                    ★ All Departments ({staffList.length} Staff)
                  </Option>
                  {departments.map((d) => {
                    const count = staffList.filter((s) => s.department === d.name).length;
                    return (
                      <Option key={d.id} value={d.name}>
                        {d.name} ({count} staff)
                      </Option>
                    );
                  })}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="bonusMonth"
                label="Bonus Month"
                rules={[{ required: true, message: "Select month" }]}
              >
                <DatePicker.MonthPicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontWeight: 600 }}>Select Employees (Bulk or Single)</span>
              <Space size="small">
                <Button
                  size="small"
                  type="link"
                  onClick={() => {
                    createForm.setFieldsValue({
                      staffIds: filteredCreateStaff.map((s) => s.id),
                    });
                  }}
                  style={{ padding: 0, fontWeight: 700, color: "#059669" }}
                >
                  ✓ Select All ({filteredCreateStaff.length})
                </Button>
                <span style={{ color: "#cbd5e1" }}>|</span>
                <Button
                  size="small"
                  type="link"
                  danger
                  onClick={() => {
                    createForm.setFieldsValue({ staffIds: [] });
                  }}
                  style={{ padding: 0 }}
                >
                  Clear Selection
                </Button>
              </Space>
            </div>
            <Form.Item
              name="staffIds"
              rules={[{ required: true, message: "Select at least one employee" }]}
            >
              <Select
                mode="multiple"
                placeholder="Select employees or click 'Select All'"
                showSearch
                maxTagCount="responsive"
                optionFilterProp="label"
                options={filteredCreateStaff.map((s) => ({
                  value: s.id,
                  label: `${s.name} (${s.employeeId}) — ${s.department || "No Dept"}`,
                }))}
              />
            </Form.Item>
          </div>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="bonusType"
                label="Bonus Type"
                rules={[{ required: true, message: "Select bonus type" }]}
              >
                <Select placeholder="Select Bonus Type">
                  {BONUS_TYPES.map((b) => (
                    <Option key={b.value} value={b.value}>
                      {b.label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="calculationType"
                label="Calculation Type"
                rules={[{ required: true }]}
              >
                <Select>
                  <Option value="FIXED">Fixed Amount (₹)</Option>
                  <Option value="PERCENTAGE_OF_BASIC">% of Basic Salary</Option>
                  <Option value="PERCENTAGE_OF_GROSS">% of Gross Salary</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="amount"
                label="Bonus Amount (₹)"
                rules={[{ required: true, message: "Enter amount" }]}
              >
                <InputNumber min={0} prefix="₹" style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="paymentDate" label="Target Payment Date">
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="paymentMode" label="Payment Mode">
                <Select>
                  <Option value="BANK_TRANSFER">Bank Direct / Transfer</Option>
                  <Option value="CASH">Cash</Option>
                  <Option value="CHEQUE">Cheque</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="description" label="Remarks / Description">
                <Input placeholder="e.g. Diwali Festival Bonus" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Extra Allowance Modal */}
      <Modal
        title="Add Extra Allowance"
        open={extraModalVisible}
        onCancel={() => setExtraModalVisible(false)}
        onOk={handleSaveExtraAllowance}
        okText="Create Extra Allowance"
        width={650}
      >
        <Form form={extraForm} layout="vertical" style={{ marginTop: 12 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Quick-Fill by Department (Optional)">
                <Select
                  placeholder="Filter / Select entire department"
                  allowClear
                  value={extraDeptFilter}
                  onChange={handleDepartmentSelectInExtra}
                >
                  <Option value="ALL">All Employees ({staffList.length})</Option>
                  {departments.map((d) => (
                    <Option key={d.id} value={d.name}>
                      {d.name} ({staffList.filter((s) => s.department === d.name).length})
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="bonusMonth"
                label="Allowance Month"
                rules={[{ required: true, message: "Select month" }]}
              >
                <DatePicker picker="month" style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>

          <div style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span style={{ fontWeight: 500 }}>
                <span style={{ color: "#ff4d4f", marginRight: 4 }}>*</span>
                Staff Members ({filteredExtraStaff.length} available)
              </span>
              <Space size="small">
                <Button
                  type="link"
                  size="small"
                  onClick={() => {
                    extraForm.setFieldsValue({
                      staffIds: filteredExtraStaff.map((s) => s.id),
                    });
                  }}
                  style={{ padding: 0 }}
                >
                  Select All ({filteredExtraStaff.length})
                </Button>
                <span style={{ color: "#d9d9d9" }}>|</span>
                <Button
                  type="link"
                  size="small"
                  danger
                  onClick={() => {
                    extraForm.setFieldsValue({ staffIds: [] });
                  }}
                  style={{ padding: 0 }}
                >
                  Clear Selection
                </Button>
              </Space>
            </div>
            <Form.Item
              name="staffIds"
              rules={[{ required: true, message: "Select at least one employee" }]}
            >
              <Select
                mode="multiple"
                placeholder="Select employees or click 'Select All'"
                showSearch
                maxTagCount="responsive"
                optionFilterProp="label"
                options={filteredExtraStaff.map((s) => ({
                  value: s.id,
                  label: `${s.name} (${s.employeeId}) — ${s.department || "No Dept"}`,
                }))}
              />
            </Form.Item>
          </div>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="calculationType"
                label="Calculation Type"
                rules={[{ required: true }]}
              >
                <Select>
                  <Option value="FIXED">Fixed Amount (₹)</Option>
                  <Option value="PERCENTAGE_OF_BASIC">% of Basic Salary</Option>
                  <Option value="PERCENTAGE_OF_GROSS">% of Gross Salary</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              {extraCalcType && extraCalcType !== "FIXED" ? (
                <Form.Item
                  name="percentage"
                  label="Percentage (%)"
                  rules={[{ required: true, message: "Enter percentage" }]}
                >
                  <InputNumber min={0} max={100} suffix="%" style={{ width: "100%" }} />
                </Form.Item>
              ) : (
                <Form.Item
                  name="amount"
                  label="Extra Allowance Amount (₹)"
                  rules={[{ required: true, message: "Enter amount" }]}
                >
                  <InputNumber min={0} prefix="₹" style={{ width: "100%" }} />
                </Form.Item>
              )}
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="paymentDate" label="Target Payment Date">
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="paymentMode" label="Payment Mode">
                <Select>
                  <Option value="BANK_TRANSFER">Bank Direct / Transfer</Option>
                  <Option value="CASH">Cash</Option>
                  <Option value="CHEQUE">Cheque</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="description" label="Allowance Reason / Remarks">
            <Input placeholder="e.g. Travel Allowance, Night Shift, Special Duty" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Reject Modal */}
      <Modal
        title={selectedIsExtra ? "Reject Extra Allowance Request" : "Reject Bonus Request"}
        open={rejectModalVisible}
        onCancel={() => setRejectModalVisible(false)}
        onOk={handleConfirmReject}
      >
        <Form form={rejectForm} layout="vertical">
          <Form.Item
            name="reason"
            label="Rejection Reason"
            rules={[{ required: true, message: "Please specify reason" }]}
          >
            <Input.TextArea
              rows={3}
              placeholder={
                selectedIsExtra
                  ? "State reason for rejecting extra allowance"
                  : "State reason for rejecting bonus"
              }
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default BonusManagementPage;

