import React, { useEffect, useState } from "react";
import {
  Card,
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  TimePicker,
  DatePicker,
  Tag,
  Space,
  message,
  Popconfirm,
  Tabs,
  Row,
  Col,
  Switch,
  Tooltip,
  Badge,
  Typography,
  Alert,
} from "antd";
import {
  ScheduleOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  SwapOutlined,
  ClockCircleOutlined,
  DollarOutlined,
} from "@ant-design/icons";
import {
  getShifts,
  getShift,
  createShift,
  updateShift,
  deleteShift,
} from "../hr.service";
import { hrRulesApi } from "../api/hrRulesApi";
import { getAllStaff } from "../../staff/staff.service";
import dayjs from "dayjs";

const { Option } = Select;
const { Text, Title } = Typography;

const DAYS_OF_WEEK = [
  "NONE",
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

const isSundayShiftRecord = (record) => {
  const code = String(record?.code || "").toUpperCase();
  const name = String(record?.name || "").toLowerCase();
  return code === "SUN" || code.startsWith("SUN") || name.includes("sunday");
};

const ShiftManagementPage = () => {
  const [shifts, setShifts] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [otRecords, setOtRecords] = useState([]);
  const [hrSettings, setHrSettings] = useState(null);
  const [loading, setLoading] = useState(false);
  const [otLoading, setOtLoading] = useState(false);

  // Modal states
  const [shiftModalVisible, setShiftModalVisible] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [otModalVisible, setOtModalVisible] = useState(false);
  const [otSubmitting, setOtSubmitting] = useState(false);
  const [selectedOtShiftDetail, setSelectedOtShiftDetail] = useState(null);
  const [loadingOtShift, setLoadingOtShift] = useState(false);

  const [shiftForm] = Form.useForm();
  const [otForm] = Form.useForm();

  const shiftCategoryWatch = Form.useWatch("shiftCategory", shiftForm);
  const shiftNameWatch = Form.useWatch("name", shiftForm);
  const otShiftIdWatch = Form.useWatch("shiftId", otForm);
  const otDateWatch = Form.useWatch("date", otForm);
  const otTypeWatch = Form.useWatch("type", otForm);
  const otHoursWatch = Form.useWatch("actualHours", otForm);
  const otRateWatch = Form.useWatch("hourlyRate", otForm);
  const [otRateManuallyEdited, setOtRateManuallyEdited] = useState(false);

  const fetchShifts = async () => {
    try {
      setLoading(true);
      const data = await getShifts();
      setShifts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      message.error("Failed to load shifts");
    } finally {
      setLoading(false);
    }
  };

  const fetchHrSettings = async () => {
    try {
      const data = await hrRulesApi.getSettings();
      setHrSettings(data);
    } catch (err) {
      console.error("Failed to load HR policy settings:", err);
    }
  };

  const fetchStaff = async () => {
    try {
      const data = await getAllStaff();
      setStaffList(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchOtRecords = async () => {
    try {
      setOtLoading(true);
      const data = await hrRulesApi.getOvertimeRecords({
        month: dayjs().format("YYYY-MM"),
      });
      setOtRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load ongoing OT records:", err);
    } finally {
      setOtLoading(false);
    }
  };

  useEffect(() => {
    fetchShifts();
    fetchStaff();
    fetchHrSettings();
    fetchOtRecords();
  }, []);

  const handleOpenCreateShift = (preset = "REGULAR") => {
    setEditingShift(null);
    shiftForm.resetFields();
    const isSundayPreset = preset === "SUNDAY";
    const sundayHours = hrSettings?.sundayOtThresholdHours ?? 7;
    shiftForm.setFieldsValue({
      shiftCategory: isSundayPreset ? "SUNDAY" : "REGULAR",
      name: isSundayPreset ? "Sunday Shift" : undefined,
      code: isSundayPreset ? "SUN" : undefined,
      startTime: isSundayPreset ? dayjs("08:30", "HH:mm") : undefined,
      endTime: isSundayPreset ? dayjs("15:30", "HH:mm") : undefined,
      totalWorkingHours: isSundayPreset ? sundayHours : (hrSettings?.regularShiftHours ?? 8),
      breakDuration: isSundayPreset ? 0 : 60,
      logDailyOt: false,
      weeklyOff: isSundayPreset ? "NONE" : "SUNDAY",
      isActive: true,
    });
    setShiftModalVisible(true);
  };

  const handleOpenEditShift = (record) => {
    setEditingShift(record);
    shiftForm.setFieldsValue({
      shiftCategory: isSundayShiftRecord(record) ? "SUNDAY" : "REGULAR",
      name: record.name,
      code: record.code,
      startTime: record.startTime ? dayjs(record.startTime, "HH:mm") : null,
      endTime: record.endTime ? dayjs(record.endTime, "HH:mm") : null,
      totalWorkingHours: record.totalWorkingHours ?? 8,
      breakDuration: record.breakDuration,
      logDailyOt: false,
      weeklyOff: record.weeklyOff || "SUNDAY",
      isActive: record.isActive,
    });
    setShiftModalVisible(true);
  };

  const handleSaveShift = async () => {
    try {
      const values = await shiftForm.validateFields();
      const globalGrace = hrSettings?.gracePeriodMinutes ?? 60;
      const payload = {
        name: values.name,
        code: values.code,
        startTime: values.startTime ? values.startTime.format("HH:mm") : "09:00",
        endTime: values.endTime ? values.endTime.format("HH:mm") : "17:00",
        totalWorkingHours: values.totalWorkingHours ?? 8,
        breakDuration: values.breakDuration ?? 0,
        gracePeriod: globalGrace,
        overtimeEligible: editingShift?.overtimeEligible ?? true,
        overtimeHours: 0,
        weeklyOff: values.weeklyOff || (values.shiftCategory === "SUNDAY" ? "NONE" : "SUNDAY"),
        isNightShift: false,
        isActive: values.isActive ?? true,
      };

      if (editingShift) {
        await updateShift(editingShift.id, payload);
        message.success("Shift updated successfully");
      } else {
        await createShift(payload);
        message.success("Shift created successfully");
      }

      setShiftModalVisible(false);
      fetchShifts();
    } catch (err) {
      console.error(err);
      message.error(err?.response?.data?.message || "Failed to save shift");
    }
  };

  const handleDeleteShift = async (id) => {
    try {
      await deleteShift(id);
      message.success("Shift deleted successfully");
      fetchShifts();
    } catch (err) {
      message.error(err?.response?.data?.message || "Failed to delete shift");
    }
  };

  const getSuggestedHourlyRate = (staffId, shiftObj = null) => {
    const s = staffList.find((item) => item.id === staffId) || {};
    const assignedStaff =
      shiftObj?.assignments?.find((a) => a.staff?.id === staffId)?.staff || {};
    const gross = Number(
      assignedStaff?.staffStatutory?.grossSalary ??
        s?.staffStatutory?.grossSalary ??
        assignedStaff?.salary ??
        s?.salary ??
        assignedStaff?.staffStatutory?.basicSalary ??
        s?.staffStatutory?.basicSalary ??
        0
    );
    const workingDays = Number(hrSettings?.workingDaysPerMonth || 26);
    const shiftHours = Number(
      shiftObj?.totalWorkingHours || hrSettings?.regularShiftHours || 8
    );
    if (gross <= 0 || workingDays <= 0 || shiftHours <= 0) return 0;
    return Number((gross / workingDays / shiftHours).toFixed(2));
  };

  const selectedOtShift =
    selectedOtShiftDetail && selectedOtShiftDetail.id === otShiftIdWatch
      ? selectedOtShiftDetail
      : shifts.find((s) => s.id === otShiftIdWatch) || null;
  const selectedOtShiftStaff = (selectedOtShift?.assignments || [])
    .map((a) => a.staff)
    .filter(Boolean);

  const computePreviewSundayPayableHours = (actualHours) => {
    const actual = Math.max(0, Number(actualHours || 0));
    const threshold = Number(hrSettings?.sundayOtThresholdHours ?? 7);
    const payableAtThreshold = Number(hrSettings?.sundayOtPayableHours ?? 8);
    const policy = hrSettings?.sundayOtExtraHoursPolicy || "ADD_EXTRA";
    const maxCap = hrSettings?.sundayOtMaxPayableHours;
    if (actual <= 0) return 0;
    if (actual < threshold) return Number(actual.toFixed(2));
    if (actual === threshold) return Number(payableAtThreshold.toFixed(2));
    if (policy === "CAP_AT_PAYABLE") return Number(payableAtThreshold.toFixed(2));
    if (policy === "CAP_AT_MAX") {
      const cap = maxCap ?? payableAtThreshold;
      return Number(Math.min(actual + (payableAtThreshold - threshold), cap).toFixed(2));
    }
    const computed = payableAtThreshold + (actual - threshold);
    return maxCap !== null && maxCap !== undefined
      ? Number(Math.min(computed, maxCap).toFixed(2))
      : Number(computed.toFixed(2));
  };

  const handleOpenDailyOtModal = (preselectedShiftId = null) => {
    const today = dayjs();
    setOtRateManuallyEdited(false);
    setSelectedOtShiftDetail(null);
    otForm.resetFields();
    otForm.setFieldsValue({
      shiftId: preselectedShiftId || undefined,
      date: today,
      type: today.day() === 0 ? "SUNDAY" : "REGULAR",
      actualHours: 1,
      hourlyRate: 0,
      autoApprove: true,
    });
    setOtModalVisible(true);
    if (preselectedShiftId) {
      handleOtShiftChange(preselectedShiftId);
    }
  };

  const handleOtShiftChange = async (shiftId) => {
    let shiftObj = shifts.find((s) => s.id === shiftId);
    if (!shiftObj) return;
    setOtRateManuallyEdited(false);

    if (!Array.isArray(shiftObj.assignments) || shiftObj.assignments.length === 0) {
      try {
        setLoadingOtShift(true);
        const fullShift = await getShift(shiftId);
        if (fullShift) {
          shiftObj = { ...shiftObj, ...fullShift };
          setSelectedOtShiftDetail(shiftObj);
        }
      } catch (err) {
        console.error("Failed to load shift assignments:", err);
      } finally {
        setLoadingOtShift(false);
      }
    } else {
      setSelectedOtShiftDetail(shiftObj);
    }

    const assigned = (shiftObj.assignments || []).map((a) => a.staff).filter(Boolean);
    const rates = assigned
      .map((st) => getSuggestedHourlyRate(st.id, shiftObj))
      .filter((r) => r > 0);
    const avgOrFirstRate =
      rates.length > 0
        ? Number((rates.reduce((sum, r) => sum + r, 0) / rates.length).toFixed(2))
        : 0;

    const currentDate = otForm.getFieldValue("date") || dayjs();
    const isSunday = isSundayShiftRecord(shiftObj) || currentDate.day() === 0;

    otForm.setFieldsValue({
      type: isSunday ? "SUNDAY" : "REGULAR",
      hourlyRate: avgOrFirstRate,
    });
  };

  const handleSaveDailyOt = async () => {
    try {
      const values = await otForm.validateFields();
      const shiftObj =
        selectedOtShift && selectedOtShift.id === values.shiftId
          ? selectedOtShift
          : shifts.find((s) => s.id === values.shiftId);
      const assignedStaff = (shiftObj?.assignments || [])
        .map((a) => a.staff)
        .filter(Boolean);

      if (assignedStaff.length === 0) {
        message.warning(
          `No staff members are currently assigned to ${shiftObj?.name || "this shift"}. Please assign staff during Staff Creation/Edit first.`
        );
        return;
      }

      setOtSubmitting(true);
      const dateStr = values.date.format("YYYY-MM-DD");

      for (const st of assignedStaff) {
        const fetchedPerHrRate = getSuggestedHourlyRate(st.id, shiftObj);
        const finalRate =
          otRateManuallyEdited && Number(values.hourlyRate) > 0
            ? Number(values.hourlyRate)
            : fetchedPerHrRate > 0
            ? fetchedPerHrRate
            : Number(values.hourlyRate || 0);

        await hrRulesApi.createOvertimeRecord({
          staffId: st.id,
          date: dateStr,
          type: values.type,
          actualHours: Number(values.actualHours),
          hourlyRate: finalRate,
          notes:
            values.notes ||
            `Daily OT (${shiftObj?.code || "SHIFT"}: ${shiftObj?.name || ""})`,
          autoApprove: Boolean(values.autoApprove),
        });
      }

      message.success(
        `Daily OT saved for ${assignedStaff.length} employee(s) in ${shiftObj?.name}`
      );
      setOtModalVisible(false);
      setShiftModalVisible(false);
      shiftForm.setFieldsValue({ logDailyOt: false });
      fetchOtRecords();
    } catch (err) {
      console.error(err);
      message.error(err?.response?.data?.message || "Failed to save daily OT");
    } finally {
      setOtSubmitting(false);
    }
  };

  const shiftColumns = [
    {
      title: "Shift Code",
      dataIndex: "code",
      key: "code",
      render: (code) => <Tag color="blue" style={{ fontWeight: 700 }}>{code}</Tag>,
    },
    {
      title: "Shift Name",
      dataIndex: "name",
      key: "name",
      render: (name, record) => (
        <div>
          <div style={{ fontWeight: 600 }}>{name}</div>
          {isSundayShiftRecord(record) && <Tag color="purple">Sunday Shift</Tag>}
        </div>
      ),
    },
    {
      title: "Timings",
      key: "timings",
      render: (_, r) => (
        <span style={{ fontFamily: "monospace", fontSize: 13, fontWeight: 600 }}>
          {r.startTime} — {r.endTime}
        </span>
      ),
    },
    {
      title: "Working Hrs",
      dataIndex: "totalWorkingHours",
      key: "totalWorkingHours",
      render: (h) => `${h ?? 8} hrs`,
    },
    {
      title: "Break Duration",
      dataIndex: "breakDuration",
      key: "breakDuration",
      render: (b) => `${b || 0} mins`,
    },
    {
      title: "Daily OT",
      key: "overtimeEligible",
      render: (_, r) =>
        r.overtimeEligible !== false ? (
          isSundayShiftRecord(r) ? (
            <Tag color="purple">
              Sunday OT ({hrSettings?.sundayOtThresholdHours ?? 7}h → {hrSettings?.sundayOtPayableHours ?? 8}h)
            </Tag>
          ) : (
            <Tag color="green">Eligible (Daily Per-Hour)</Tag>
          )
        ) : (
          <Tag>No</Tag>
        ),
    },
    {
      title: "Weekly Off",
      dataIndex: "weeklyOff",
      key: "weeklyOff",
      render: (w, r) =>
        isSundayShiftRecord(r) || w === "NONE" ? (
          <Tag color="cyan">Sunday Working</Tag>
        ) : (
          <Tag color="orange">{w || "SUNDAY"}</Tag>
        ),
    },
    {
      title: "Active Staff",
      key: "staffCount",
      render: (_, r) => <Badge count={r._count?.assignments || 0} showZero color="#10b981" />,
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, record) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined style={{ color: "#3b82f6" }} />}
            onClick={() => handleOpenEditShift(record)}
          />
          <Popconfirm
            title="Delete Shift?"
            description="Are you sure you want to delete this shift?"
            onConfirm={() => handleDeleteShift(record.id)}
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const previewPayableOtHours =
    otTypeWatch === "SUNDAY"
      ? computePreviewSundayPayableHours(otHoursWatch)
      : Number(otHoursWatch || 0);
  const previewOtAmount = Number((previewPayableOtHours * Number(otRateWatch || 0)).toFixed(2));

  const groupedOtRecords = Object.values(
    (otRecords || []).reduce((acc, r) => {
      const dateKey = r.date ? dayjs(r.date).format("YYYY-MM-DD") : "";
      const noteKey = r.notes || "Daily OT";
      const key = `${dateKey}__${r.type}__${noteKey}`;
      if (!acc[key]) {
        acc[key] = {
          key,
          date: r.date,
          type: r.type,
          notes: noteKey,
          staffCount: 0,
          actualHours: Number(r.actualHours || 0),
          payableHours: Number(r.payableHours || 0),
          totalHourlyRate: 0,
          totalAmount: 0,
          status: r.status,
          isPaid: Boolean(r.isPaid),
        };
      }
      acc[key].staffCount += 1;
      acc[key].totalHourlyRate += Number(r.hourlyRate || 0);
      acc[key].totalAmount = Number((acc[key].totalAmount + Number(r.amount || 0)).toFixed(2));
      if (!r.isPaid) acc[key].isPaid = false;
      return acc;
    }, {})
  ).map((g) => ({
    ...g,
    avgHourlyRate: g.staffCount > 0 ? Number((g.totalHourlyRate / g.staffCount).toFixed(2)) : 0,
  }));

  return (
    <div style={{ padding: 24, maxWidth: 1400, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, margin: 0, color: "var(--primary, #0f172a)" }}>
            Shift Management
          </h2>
          <p style={{ color: "#64748b", margin: "4px 0 0" }}>
            Configure regular & Sunday shifts with global HR Policy grace period and daily per-hour OT logging.
          </p>
        </div>
        <Space wrap>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => handleOpenCreateShift("REGULAR")}
            size="large"
            style={{ borderRadius: 10 }}
          >
            Create New Shift
          </Button>
          <Button
            icon={<ScheduleOutlined />}
            onClick={() => handleOpenCreateShift("SUNDAY")}
            size="large"
            style={{ borderRadius: 10, borderColor: "#7c3aed", color: "#7c3aed", fontWeight: 600 }}
          >
            Add Sunday Shift
          </Button>
          <Button
            icon={<DollarOutlined />}
            onClick={() => handleOpenDailyOtModal()}
            size="large"
            style={{ borderRadius: 10, borderColor: "#0891b2", color: "#0891b2", fontWeight: 600 }}
          >
            Log Daily OT
          </Button>
        </Space>
      </div>

      {/* HR Policy Rules Summary */}
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16, borderRadius: 12 }}
        message="Global HR Policy & Regular / Sunday Overtime Rules (Applied Across All Shifts)"
        description={
          <Space wrap size="large" style={{ marginTop: 4 }}>
            <span>
              <strong>Regular OT:</strong> {hrSettings?.regularOvertimeEnabled !== false ? "Enabled" : "Disabled"} • Daily entry with configurable per-hour pay (Multiplier: {hrSettings?.regularOvertimeRateMultiplier ?? 1}x)
            </span>
            <span>
              <strong>Sunday OT Rule:</strong> &lt; {hrSettings?.sundayOtThresholdHours ?? 7}h = actual hrs •{" "}
              {hrSettings?.sundayOtThresholdHours ?? 7}h = {hrSettings?.sundayOtPayableHours ?? 8}h payable • &gt;{" "}
              {hrSettings?.sundayOtThresholdHours ?? 7}h = {hrSettings?.sundayOtExtraHoursPolicy || "ADD_EXTRA"}
            </span>
          </Space>
        }
      />

      <Card title={<Space><ClockCircleOutlined /> Shift Configurations ({shifts.length})</Space>} style={{ borderRadius: 16, marginBottom: 20 }}>
        <Table
          dataSource={shifts}
          columns={shiftColumns}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      {/* Ongoing / Configured Daily OT Table (Grouped by Shift / Date, no employee names) */}
      <Card
        title={
          <Space>
            <DollarOutlined />
            <span>Ongoing / Configured Daily OT — {dayjs().format("MMMM YYYY")} ({groupedOtRecords.length})</span>
          </Space>
        }
        style={{ borderRadius: 16 }}
      >
        <Table
          dataSource={groupedOtRecords}
          rowKey="key"
          loading={otLoading}
          pagination={{ pageSize: 8 }}
          locale={{ emptyText: "No Daily OT configured yet for this month" }}
          columns={[
            {
              title: "Date",
              dataIndex: "date",
              key: "date",
              render: (d) => dayjs(d).format("DD MMM YYYY"),
            },
            {
              title: "Shift / Notes",
              dataIndex: "notes",
              key: "notes",
              render: (n) => <strong>{n || "-"}</strong>,
            },
            {
              title: "OT Type",
              dataIndex: "type",
              key: "type",
              render: (t) => (
                <Tag color={t === "SUNDAY" ? "purple" : t === "HOLIDAY" ? "cyan" : "geekblue"}>
                  {t}
                </Tag>
              ),
            },
            {
              title: "Staff Count",
              dataIndex: "staffCount",
              key: "staffCount",
              render: (c) => <Badge count={c} showZero color="#3b82f6" />,
            },
            {
              title: "Worked Hrs",
              dataIndex: "actualHours",
              key: "actualHours",
              render: (h) => `${h} hrs`,
            },
            {
              title: "Payable Hrs",
              dataIndex: "payableHours",
              key: "payableHours",
              render: (h) => <strong>{h} hrs</strong>,
            },
            {
              title: "Status",
              dataIndex: "status",
              key: "status",
              render: (s, r) => (
                <Space size={4}>
                  <Tag color={s === "APPROVED" ? "green" : s === "REJECTED" ? "red" : "gold"}>
                    {s}
                  </Tag>
                  {r.isPaid && <Tag color="blue">PAID</Tag>}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* Create / Edit Shift Modal */}
      <Modal
        title={editingShift ? "Edit Shift" : "Create New Shift"}
        open={shiftModalVisible}
        onCancel={() => setShiftModalVisible(false)}
        onOk={handleSaveShift}
        destroyOnClose
        width={620}
      >
        <Form form={shiftForm} layout="vertical" style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col span={14}>
              <Form.Item
                name="name"
                label="Shift Name"
                rules={[{ required: true, message: "Please enter shift name" }]}
              >
                <Input placeholder="e.g. Morning Shift (Shift 1) or Sunday Shift" />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item
                name="code"
                label="Shift Code"
                rules={[{ required: true, message: "Please enter unique code" }]}
              >
                <Input placeholder="e.g. MS1, GS, SUN" style={{ textTransform: "uppercase" }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="shiftCategory" label="Shift Category">
            <Select
              onChange={(val) => {
                if (val === "SUNDAY" && !editingShift) {
                  shiftForm.setFieldsValue({
                    name: "Sunday Shift",
                    code: "SUN",
                    startTime: dayjs("08:30", "HH:mm"),
                    endTime: dayjs("15:30", "HH:mm"),
                    totalWorkingHours: hrSettings?.sundayOtThresholdHours ?? 7,
                    breakDuration: 0,
                    weeklyOff: "NONE",
                    overtimeEligible: true,
                  });
                } else if (val === "REGULAR" && !editingShift) {
                  shiftForm.setFieldsValue({
                    totalWorkingHours: hrSettings?.regularShiftHours ?? 8,
                    breakDuration: 60,
                    weeklyOff: "SUNDAY",
                  });
                }
              }}
              options={[
                {
                  value: "REGULAR",
                  label: shiftNameWatch ? shiftNameWatch : "Standard Shift (Enter Shift Name above)",
                },
                {
                  value: "SUNDAY",
                  label: "Sunday Shift (Follows HR Sunday OT Rules)",
                },
              ]}
            />
          </Form.Item>

          {shiftCategoryWatch === "SUNDAY" && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message="Sunday Shift Overtime Rules (from HR Policy)"
              description={`Worked < ${hrSettings?.sundayOtThresholdHours ?? 7}h pays actual hours • Worked ${hrSettings?.sundayOtThresholdHours ?? 7}h pays ${hrSettings?.sundayOtPayableHours ?? 8}h • Worked > ${hrSettings?.sundayOtThresholdHours ?? 7}h follows "${hrSettings?.sundayOtExtraHoursPolicy || "ADD_EXTRA"}".`}
            />
          )}

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="startTime"
                label="Start Time"
                rules={[{ required: true, message: "Please select start time" }]}
              >
                <TimePicker format="HH:mm" style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="endTime"
                label="End Time"
                rules={[{ required: true, message: "Please select end time" }]}
              >
                <TimePicker format="HH:mm" style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="totalWorkingHours" label="Total Working Hours">
                <InputNumber min={1} max={16} step={0.5} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="breakDuration" label="Break Duration (minutes)">
                <InputNumber min={0} max={180} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={10}>
              <Form.Item name="weeklyOff" label="Weekly Off Day">
                <Select placeholder="Select Day">
                  {DAYS_OF_WEEK.map((d) => (
                    <Option key={d} value={d}>
                      {d === "NONE" ? "None (Working Shift)" : d}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="logDailyOt" label="Log Daily OT" valuePropName="checked">
                <Switch
                  onChange={(checked) => {
                    if (checked) {
                      handleOpenDailyOtModal(editingShift?.id || null);
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="isActive" label="Is Active?" valuePropName="checked">
                <Switch defaultChecked />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Daily OT Modal (Select Shift -> Shows Config & Salary Breakdown Per-Hr OT Pay) */}
      <Modal
        title="Log Daily Overtime (Per-Hour Pay)"
        open={otModalVisible}
        onCancel={() => {
          setOtModalVisible(false);
          shiftForm.setFieldsValue({ logDailyOt: false });
        }}
        onOk={handleSaveDailyOt}
        confirmLoading={otSubmitting}
        okText="Save Daily OT"
        destroyOnClose
        width={660}
      >
        <Form form={otForm} layout="vertical" style={{ marginTop: 12 }}>
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 14 }}
            message="Select a shift to view its configuration and auto-fetch each assigned employee's Per-Hour OT Pay from their salary breakdown."
          />

          <Form.Item
            name="shiftId"
            label="Select Created Shift"
            rules={[{ required: true, message: "Please select a shift" }]}
          >
            <Select
              placeholder="Select shift"
              showSearch
              optionFilterProp="label"
              onChange={handleOtShiftChange}
              options={shifts.map((s) => ({
                value: s.id,
                label: `${s.code} — ${s.name} (${s.startTime} - ${s.endTime}) • ${
                  s._count?.assignments ?? s.assignments?.length ?? 0
                } Staff`,
              }))}
            />
          </Form.Item>

          {selectedOtShift && (
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #cbd5e1",
                borderRadius: 10,
                padding: 12,
                marginBottom: 16,
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: 6, color: "#0f172a" }}>
                Shift Configuration: {selectedOtShift.code} — {selectedOtShift.name}
                {isSundayShiftRecord(selectedOtShift) && (
                  <Tag color="purple" style={{ marginLeft: 8 }}>
                    Sunday Shift
                  </Tag>
                )}
              </div>
              <Space wrap size="middle" style={{ fontSize: 12, color: "#334155" }}>
                <span>
                  <strong>Timings:</strong> {selectedOtShift.startTime} — {selectedOtShift.endTime}
                </span>
                <span>
                  <strong>Working Hrs:</strong> {selectedOtShift.totalWorkingHours ?? 8} hrs
                </span>
                <span>
                  <strong>Break:</strong> {selectedOtShift.breakDuration ?? 0} mins
                </span>
                <span>
                  <strong>Grace (HR Policy):</strong> {hrSettings?.gracePeriodMinutes ?? 60} mins
                </span>
                <span>
                  <strong>Weekly Off:</strong>{" "}
                  {isSundayShiftRecord(selectedOtShift) || selectedOtShift.weeklyOff === "NONE"
                    ? "Sunday Working"
                    : selectedOtShift.weeklyOff || "SUNDAY"}
                </span>
              </Space>

              <div style={{ marginTop: 10, paddingTop: 8, borderTop: "1px dashed #cbd5e1" }}>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                  Assigned Staff &amp; Salary Breakdown Per-Hour Rate ({selectedOtShiftStaff.length}):
                </div>
                {loadingOtShift ? (
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Loading assigned staff...
                  </Text>
                ) : selectedOtShiftStaff.length === 0 ? (
                  <Text type="warning" style={{ fontSize: 12 }}>
                    No staff assigned to this shift yet. Assign staff during Staff Creation/Edit.
                  </Text>
                ) : (
                  <Space wrap size={[6, 6]}>
                    {selectedOtShiftStaff.map((st) => {
                      const rate = getSuggestedHourlyRate(st.id, selectedOtShift);
                      return (
                        <Tag key={st.id} color="blue">
                          {st.name} ({st.employeeId}): ₹{rate.toLocaleString("en-IN")}/hr
                        </Tag>
                      );
                    })}
                  </Space>
                )}
              </div>
            </div>
          )}

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="date"
                label="OT Date (Daily)"
                rules={[{ required: true, message: "Please select date" }]}
              >
                <DatePicker
                  style={{ width: "100%" }}
                  onChange={(d) => {
                    if (d) {
                      otForm.setFieldsValue({
                        type:
                          d.day() === 0 || (selectedOtShift && isSundayShiftRecord(selectedOtShift))
                            ? "SUNDAY"
                            : "REGULAR",
                      });
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="type"
                label="OT Type"
                rules={[{ required: true, message: "Select OT type" }]}
              >
                <Select
                  options={[
                    { value: "REGULAR", label: "Regular Daily OT" },
                    { value: "SUNDAY", label: "Sunday OT (HR Sunday Rules)" },
                    { value: "HOLIDAY", label: "Holiday OT" },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="actualHours"
                label="Worked OT Hours"
                rules={[{ required: true, message: "Enter OT hours" }]}
              >
                <InputNumber min={0.25} max={24} step={0.5} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="hourlyRate"
                label="Per-Hour OT Pay (₹ / hr)"
                extra={
                  otRateManuallyEdited
                    ? "Custom rate override active"
                    : "Auto-fetched from staff salary breakdown (Gross ÷ Working Days ÷ Shift Hrs)"
                }
                rules={[{ required: true, message: "Per-hour OT pay is required" }]}
              >
                <InputNumber
                  min={0}
                  prefix="₹"
                  style={{ width: "100%" }}
                  onChange={() => setOtRateManuallyEdited(true)}
                />
              </Form.Item>
            </Col>
          </Row>

          <Alert
            type="success"
            showIcon
            style={{ marginBottom: 14 }}
            message={`Payable OT Hours: ${previewPayableOtHours} hrs × ₹${Number(otRateWatch || 0).toLocaleString("en-IN")}/hr = ₹${previewOtAmount.toLocaleString("en-IN")}${selectedOtShiftStaff.length > 1 && !otRateManuallyEdited ? " (average rate shown; each employee uses their own salary breakdown ₹/hr)" : ""}`}
          />

          <Row gutter={16}>
            <Col span={16}>
              <Form.Item name="notes" label="Notes / Shift End Remarks">
                <Input placeholder="e.g. Post-shift extra production OT" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="autoApprove" label="Auto-Approve?" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
};

export default ShiftManagementPage;

