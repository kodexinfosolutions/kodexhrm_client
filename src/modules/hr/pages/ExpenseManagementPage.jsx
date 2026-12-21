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
  DatePicker,
  Tag,
  Space,
  message,
  Popconfirm,
  Tabs,
  Row,
  Col,
  Statistic,
  Upload,
  Descriptions,
  Progress,
} from "antd";
import {
  PlusOutlined,
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  UploadOutlined,
  SearchOutlined,
  WalletOutlined,
  BarChartOutlined,
  PaperClipOutlined,
} from "@ant-design/icons";
import axios from "../../../utils/axios";
import { hasPermission, PERMISSIONS } from "../../../utils/permissions";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { TablePageSkeleton, useDelayedLoading } from "../../../components/Skeletons";

const { Option } = Select;
const { RangePicker } = DatePicker;

const EXPENSE_CATEGORIES = [
  "Travel",
  "Food",
  "Accommodation",
  "Fuel",
  "Office Supplies",
  "Utilities",
  "Salary",
  "Maintenance",
  "Others",
];

const PAYMENT_METHODS = [
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "UPI", label: "UPI" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "CARD", label: "Card" },
];

const STATUS_COLORS = {
  PENDING: "gold",
  APPROVED: "green",
  REJECTED: "red",
};

const ExpenseManagementPage = () => {
  const [expenses, setExpenses] = useState([]);
  const [summaryData, setSummaryData] = useState(null);
  const [loading, setLoading] = useState(false);
  const showSkeleton = useDelayedLoading(loading && expenses.length === 0);
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState("list");

  // Filters
  const [selectedMonth, setSelectedMonth] = useState(dayjs().format("YYYY-MM"));
  const [searchText, setSearchText] = useState("");
  const [filterCategory, setFilterCategory] = useState(null);
  const [filterStatus, setFilterStatus] = useState(null);
  const [dateRange, setDateRange] = useState(null);

  // Modals
  const [formModalVisible, setFormModalVisible] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [rejectTargetId, setRejectTargetId] = useState(null);
  const [receiptFileList, setReceiptFileList] = useState([]);

  const [form] = Form.useForm();
  const [rejectForm] = Form.useForm();

  const canManage = hasPermission(PERMISSIONS.HR_PAYROLL_MANAGE);
  const canApprove = hasPermission(PERMISSIONS.HR_PAYROLL_APPROVE);

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      const params = {};
      if (!dateRange && selectedMonth) params.month = selectedMonth;
      if (filterCategory) params.category = filterCategory;
      if (filterStatus) params.status = filterStatus;
      if (searchText.trim()) params.search = searchText.trim();
      if (dateRange && dateRange[0] && dateRange[1]) {
        params.fromDate = dateRange[0].format("YYYY-MM-DD");
        params.toDate = dateRange[1].format("YYYY-MM-DD");
      }

      const [listRes, summaryRes] = await Promise.all([
        axios.get("/expenses", { params }),
        axios.get("/expenses/summary", { params: selectedMonth ? { month: selectedMonth } : {} }),
      ]);
      setExpenses(Array.isArray(listRes.data) ? listRes.data : []);
      setSummaryData(summaryRes.data || null);
    } catch (err) {
      console.error(err);
      message.error(err?.response?.data?.message || "Failed to load expenses");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, [selectedMonth, filterCategory, filterStatus, dateRange]);

  const handleOpenCreate = () => {
    setEditingExpense(null);
    setReceiptFileList([]);
    form.resetFields();
    form.setFieldsValue({
      expenseDate: dayjs(),
      paymentMethod: "CASH",
      category: "Travel",
    });
    setFormModalVisible(true);
  };

  const handleOpenEdit = (record) => {
    setEditingExpense(record);
    setReceiptFileList([]);
    form.setFieldsValue({
      title: record.title,
      category: record.category,
      amount: record.amount,
      expenseDate: record.expenseDate ? dayjs(record.expenseDate) : dayjs(),
      paymentMethod: record.paymentMethod || "CASH",
      paidTo: record.paidTo,
      description: record.description,
    });
    setFormModalVisible(true);
  };

  const handleSaveExpense = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      const formData = new FormData();
      formData.append("title", values.title);
      formData.append("category", values.category);
      formData.append("amount", String(values.amount));
      formData.append("expenseDate", values.expenseDate.format("YYYY-MM-DD"));
      formData.append("paymentMethod", values.paymentMethod || "CASH");
      formData.append("paidTo", values.paidTo);
      if (values.description) formData.append("description", values.description);

      const fileObj = receiptFileList[0]?.originFileObj || receiptFileList[0];
      if (fileObj instanceof File) {
        formData.append("receipt", fileObj);
      }

      if (editingExpense) {
        await axios.put(`/expenses/${editingExpense.id}`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        message.success("Expense updated successfully");
      } else {
        await axios.post("/expenses", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        message.success("Expense added successfully");
      }

      setFormModalVisible(false);
      fetchExpenses();
    } catch (err) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || "Failed to save expense");
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (id) => {
    try {
      await axios.put(`/expenses/${id}/approve`);
      message.success("Expense approved");
      fetchExpenses();
    } catch (err) {
      message.error(err?.response?.data?.message || "Failed to approve expense");
    }
  };

  const handleConfirmReject = async () => {
    try {
      const values = await rejectForm.validateFields();
      await axios.put(`/expenses/${rejectTargetId}/reject`, { reason: values.reason });
      message.success("Expense rejected");
      setRejectModalVisible(false);
      rejectForm.resetFields();
      fetchExpenses();
    } catch (err) {
      if (err?.errorFields) return;
      message.error(err?.response?.data?.message || "Failed to reject expense");
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`/expenses/${id}`);
      message.success("Expense deleted");
      fetchExpenses();
    } catch (err) {
      message.error(err?.response?.data?.message || "Failed to delete expense");
    }
  };

  const handleExportExcel = () => {
    if (!expenses.length) {
      message.warning("No expense records to export");
      return;
    }
    const rows = expenses.map((e) => ({
      "Expense No": e.expenseNo,
      Title: e.title,
      Category: e.category,
      "Amount (INR)": Number(e.amount || 0),
      Date: e.expenseDate ? dayjs(e.expenseDate).format("DD-MMM-YYYY") : "",
      "Payment Method": e.paymentMethod,
      "Paid To": e.paidTo,
      Status: e.status,
      Description: e.description || "",
      "Approved By": e.approvedBy || "",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Expenses");
    XLSX.writeFile(wb, `expenses-${selectedMonth || "all"}.xlsx`);
    message.success("Expense report exported to Excel");
  };

  const handleExportPDF = () => {
    if (!expenses.length) {
      message.warning("No expense records to export");
      return;
    }
    const doc = new jsPDF("l", "pt", "a4");
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(`Expense Management Report (${selectedMonth || "All"})`, 40, 36);

    autoTable(doc, {
      startY: 54,
      margin: { left: 30, right: 30 },
      head: [["Expense No", "Title", "Category", "Date", "Paid To", "Method", "Amount", "Status"]],
      body: expenses.map((e) => [
        e.expenseNo,
        e.title,
        e.category,
        e.expenseDate ? dayjs(e.expenseDate).format("DD MMM YYYY") : "-",
        e.paidTo,
        e.paymentMethod,
        `Rs. ${Number(e.amount || 0).toLocaleString("en-IN")}`,
        e.status,
      ]),
      theme: "grid",
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 9 },
      styles: { fontSize: 8, cellPadding: 4 },
    });

    doc.save(`expenses-${selectedMonth || "all"}.pdf`);
    message.success("Expense report exported to PDF");
  };

  const getReceiptFullUrl = (url) => {
    if (!url) return "";
    if (url.startsWith("http")) return url;
    return `/erp/api${url.startsWith("/") ? url : `/${url}`}`;
  };

  const summary = summaryData?.summary || {
    totalAmount: 0,
    pendingAmount: 0,
    approvedAmount: 0,
    rejectedAmount: 0,
    totalCount: 0,
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
  };

  const columns = [
    {
      title: "Expense No",
      dataIndex: "expenseNo",
      key: "expenseNo",
      render: (v) => <Tag color="blue" style={{ fontWeight: 700 }}>{v}</Tag>,
    },
    {
      title: "Title & Paid To",
      key: "title",
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 700, color: "#0f172a" }}>{r.title}</div>
          <div style={{ fontSize: 11, color: "#64748b" }}>Paid to: {r.paidTo}</div>
        </div>
      ),
    },
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      render: (c) => <Tag color="purple">{c}</Tag>,
    },
    {
      title: "Date",
      dataIndex: "expenseDate",
      key: "expenseDate",
      render: (d) => (d ? dayjs(d).format("DD MMM YYYY") : "-"),
    },
    {
      title: "Method",
      dataIndex: "paymentMethod",
      key: "paymentMethod",
      render: (m) => <Tag>{m}</Tag>,
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      render: (amt) => (
        <span style={{ fontWeight: 800, color: "#0f172a" }}>
          ₹{Number(amt || 0).toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      title: "Receipt",
      key: "receipt",
      render: (_, r) =>
        r.receiptUrl ? (
          <Tag color="cyan" icon={<PaperClipOutlined />}>
            Attached
          </Tag>
        ) : (
          <span style={{ color: "#94a3b8", fontSize: 12 }}>—</span>
        ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (s) => <Tag color={STATUS_COLORS[s] || "default"}>{s}</Tag>,
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, r) => (
        <Space size="small">
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => {
              setSelectedExpense(r);
              setDetailModalVisible(true);
            }}
            title="View Details"
          />
          {canManage && r.status === "PENDING" && (
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleOpenEdit(r)}
              title="Edit"
            />
          )}
          {canApprove && r.status === "PENDING" && (
            <>
              <Popconfirm
                title="Approve this expense?"
                onConfirm={() => handleApprove(r.id)}
              >
                <Button size="small" type="primary" icon={<CheckOutlined />} title="Approve" />
              </Popconfirm>
              <Button
                size="small"
                danger
                icon={<CloseOutlined />}
                onClick={() => {
                  setRejectTargetId(r.id);
                  setRejectModalVisible(true);
                }}
                title="Reject"
              />
            </>
          )}
          {canManage && (
            <Popconfirm
              title="Delete this expense?"
              onConfirm={() => handleDelete(r.id)}
            >
              <Button size="small" type="text" danger icon={<DeleteOutlined />} title="Delete" />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  if (showSkeleton) {
    return <TablePageSkeleton kpiCount={4} rows={6} />;
  }

  return (
    <div className="kodex-content-enter" style={{ padding: 24, maxWidth: 1400, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, margin: 0, color: "var(--primary, #0f172a)" }}>
            Expense Management
          </h2>
          <p style={{ color: "#64748b", margin: "4px 0 0" }}>
            Track company expenses, attach receipts, manage approvals, and export monthly reports.
          </p>
        </div>
        <Space wrap>
          <Button icon={<FileExcelOutlined />} onClick={handleExportExcel} disabled={!expenses.length} size="large" style={{ borderRadius: 10 }}>
            Export Excel
          </Button>
          <Button icon={<FilePdfOutlined />} onClick={handleExportPDF} disabled={!expenses.length} size="large" style={{ borderRadius: 10 }}>
            Export PDF
          </Button>
          {canManage && (
            <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreate} size="large" style={{ borderRadius: 10 }}>
              Add Expense
            </Button>
          )}
        </Space>
      </div>

      {/* Dashboard Metric Cards */}
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 16 }}>
            <Statistic
              title="Total Expenses"
              value={summary.totalAmount}
              prefix="₹"
              valueStyle={{ color: "#3b82f6", fontWeight: 800 }}
            />
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
              Records: {summary.totalCount}
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 16 }}>
            <Statistic
              title="Pending Approval"
              value={summary.pendingAmount}
              prefix="₹"
              valueStyle={{ color: "#f59e0b", fontWeight: 800 }}
            />
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
              Pending count: {summary.pendingCount}
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 16 }}>
            <Statistic
              title="Approved"
              value={summary.approvedAmount}
              prefix="₹"
              valueStyle={{ color: "#10b981", fontWeight: 800 }}
            />
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
              Approved count: {summary.approvedCount}
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 16 }}>
            <Statistic
              title="Rejected"
              value={summary.rejectedAmount}
              prefix="₹"
              valueStyle={{ color: "#ef4444", fontWeight: 800 }}
            />
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
              Rejected count: {summary.rejectedCount}
            </div>
          </Card>
        </Col>
      </Row>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        type="card"
        items={[
          {
            key: "list",
            label: (
              <span>
                <WalletOutlined /> Expense Transactions ({expenses.length})
              </span>
            ),
            children: (
              <Card style={{ borderRadius: 16 }}>
                <Space wrap size="middle" style={{ marginBottom: 16 }}>
                  <Input
                    placeholder="Search title, paid to, expense no..."
                    prefix={<SearchOutlined />}
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onPressEnter={fetchExpenses}
                    style={{ width: 240 }}
                    allowClear
                  />
                  <DatePicker.MonthPicker
                    value={selectedMonth ? dayjs(selectedMonth) : null}
                    onChange={(d) => {
                      setDateRange(null);
                      setSelectedMonth(d ? d.format("YYYY-MM") : "");
                    }}
                    placeholder="Select Month"
                  />
                  <RangePicker
                    value={dateRange}
                    onChange={(dates) => setDateRange(dates)}
                  />
                  <Select
                    allowClear
                    placeholder="Category"
                    style={{ width: 160 }}
                    value={filterCategory}
                    onChange={setFilterCategory}
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <Option key={c} value={c}>
                        {c}
                      </Option>
                    ))}
                  </Select>
                  <Select
                    allowClear
                    placeholder="Status"
                    style={{ width: 140 }}
                    value={filterStatus}
                    onChange={setFilterStatus}
                  >
                    <Option value="PENDING">Pending</Option>
                    <Option value="APPROVED">Approved</Option>
                    <Option value="REJECTED">Rejected</Option>
                  </Select>
                  <Button type="primary" icon={<SearchOutlined />} onClick={fetchExpenses}>
                    Search
                  </Button>
                </Space>

                <Table
                  rowKey="id"
                  loading={loading}
                  dataSource={expenses}
                  columns={columns}
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 950 }}
                />
              </Card>
            ),
          },
          {
            key: "summary",
            label: (
              <span>
                <BarChartOutlined /> Monthly Summary &amp; Category Breakdown
              </span>
            ),
            children: (
              <Row gutter={[16, 16]}>
                <Col xs={24} lg={12}>
                  <Card title="Category-wise Expense Breakdown" style={{ borderRadius: 16 }}>
                    <Table
                      rowKey="category"
                      pagination={false}
                      dataSource={summaryData?.categoryBreakdown || []}
                      columns={[
                        { title: "Category", dataIndex: "category", render: (c) => <Tag color="purple">{c}</Tag> },
                        { title: "Count", dataIndex: "count" },
                        {
                          title: "Total Amount",
                          dataIndex: "totalAmount",
                          render: (v) => <strong>₹{Number(v || 0).toLocaleString("en-IN")}</strong>,
                        },
                        {
                          title: "Share",
                          key: "share",
                          width: 140,
                          render: (_, r) => {
                            const pct = summary.totalAmount > 0 ? Math.round((r.totalAmount / summary.totalAmount) * 100) : 0;
                            return <Progress percent={pct} size="small" />;
                          },
                        },
                      ]}
                    />
                  </Card>
                </Col>
                <Col xs={24} lg={12}>
                  <Card title="Monthly Expense Summary" style={{ borderRadius: 16 }}>
                    <Table
                      rowKey="month"
                      pagination={false}
                      dataSource={summaryData?.monthlyBreakdown || []}
                      columns={[
                        { title: "Month", dataIndex: "month", render: (m) => <Tag color="blue">{m}</Tag> },
                        { title: "Count", dataIndex: "count" },
                        {
                          title: "Total",
                          dataIndex: "totalAmount",
                          render: (v) => <strong>₹{Number(v || 0).toLocaleString("en-IN")}</strong>,
                        },
                        {
                          title: "Approved",
                          dataIndex: "approvedAmount",
                          render: (v) => <span style={{ color: "#10b981" }}>₹{Number(v || 0).toLocaleString("en-IN")}</span>,
                        },
                        {
                          title: "Pending",
                          dataIndex: "pendingAmount",
                          render: (v) => <span style={{ color: "#f59e0b" }}>₹{Number(v || 0).toLocaleString("en-IN")}</span>,
                        },
                      ]}
                    />
                  </Card>
                </Col>
              </Row>
            ),
          },
        ]}
      />

      {/* Add / Edit Expense Modal */}
      <Modal
        title={editingExpense ? `Edit Expense — ${editingExpense.expenseNo}` : "Add New Expense"}
        open={formModalVisible}
        onCancel={() => setFormModalVisible(false)}
        onOk={handleSaveExpense}
        confirmLoading={submitting}
        okText={editingExpense ? "Save Changes" : "Submit Expense"}
        destroyOnClose
        width={620}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Row gutter={16}>
            <Col span={14}>
              <Form.Item name="title" label="Expense Title" rules={[{ required: true, message: "Enter expense title" }]}>
                <Input placeholder="e.g. Client Travel / Generator Fuel" />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item name="category" label="Category" rules={[{ required: true, message: "Select category" }]}>
                <Select placeholder="Select category">
                  {EXPENSE_CATEGORIES.map((c) => (
                    <Option key={c} value={c}>
                      {c}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="amount" label="Amount (₹)" rules={[{ required: true, message: "Enter amount" }]}>
                <InputNumber min={1} prefix="₹" style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="expenseDate" label="Expense Date" rules={[{ required: true, message: "Select date" }]}>
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="paymentMethod" label="Payment Method" rules={[{ required: true }]}>
                <Select options={PAYMENT_METHODS} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="paidTo" label="Paid To" rules={[{ required: true, message: "Enter payee name / vendor" }]}>
            <Input placeholder="e.g. Indian Oil Pump / Vendor Name" />
          </Form.Item>

          <Form.Item name="description" label="Description">
            <Input.TextArea rows={2} placeholder="Optional notes or bill reference" />
          </Form.Item>

          <Form.Item label="Receipt Attachment (Image or PDF)">
            <Upload
              beforeUpload={() => false}
              maxCount={1}
              fileList={receiptFileList}
              onChange={({ fileList }) => setReceiptFileList(fileList)}
              accept="image/*,.pdf"
            >
              <Button icon={<UploadOutlined />}>Select Receipt File</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>

      {/* Expense Details & Receipt Preview Modal */}
      <Modal
        title={`Expense Details — ${selectedExpense?.expenseNo || ""}`}
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            Close
          </Button>,
        ]}
        width={650}
      >
        {selectedExpense && (
          <Space direction="vertical" size="middle" style={{ width: "100%" }}>
            <Descriptions bordered column={2} size="small">
              <Descriptions.Item label="Expense No">{selectedExpense.expenseNo}</Descriptions.Item>
              <Descriptions.Item label="Status">
                <Tag color={STATUS_COLORS[selectedExpense.status] || "default"}>
                  {selectedExpense.status}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Title">{selectedExpense.title}</Descriptions.Item>
              <Descriptions.Item label="Category">{selectedExpense.category}</Descriptions.Item>
              <Descriptions.Item label="Amount">
                <strong>₹{Number(selectedExpense.amount || 0).toLocaleString("en-IN")}</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Expense Date">
                {selectedExpense.expenseDate ? dayjs(selectedExpense.expenseDate).format("DD MMM YYYY") : "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Payment Method">{selectedExpense.paymentMethod}</Descriptions.Item>
              <Descriptions.Item label="Paid To">{selectedExpense.paidTo}</Descriptions.Item>
              <Descriptions.Item label="Description" span={2}>
                {selectedExpense.description || "-"}
              </Descriptions.Item>
              {selectedExpense.rejectionReason && (
                <Descriptions.Item label="Rejection Reason" span={2}>
                  <span style={{ color: "#ef4444" }}>{selectedExpense.rejectionReason}</span>
                </Descriptions.Item>
              )}
            </Descriptions>

            {selectedExpense.receiptUrl && (
              <Card size="small" title={`Receipt Attachment (${selectedExpense.receiptName || "Receipt"})`}>
                {String(selectedExpense.receiptUrl).toLowerCase().endsWith(".pdf") ? (
                  <a href={getReceiptFullUrl(selectedExpense.receiptUrl)} target="_blank" rel="noreferrer">
                    Open Receipt PDF
                  </a>
                ) : (
                  <img
                    src={getReceiptFullUrl(selectedExpense.receiptUrl)}
                    alt="Expense Receipt"
                    style={{ maxWidth: "100%", maxHeight: 360, borderRadius: 8, objectFit: "contain" }}
                  />
                )}
              </Card>
            )}
          </Space>
        )}
      </Modal>

      {/* Reject Modal */}
      <Modal
        title="Reject Expense"
        open={rejectModalVisible}
        onCancel={() => setRejectModalVisible(false)}
        onOk={handleConfirmReject}
      >
        <Form form={rejectForm} layout="vertical">
          <Form.Item name="reason" label="Rejection Reason" rules={[{ required: true, message: "Enter reason" }]}>
            <Input.TextArea rows={3} placeholder="State reason for rejecting expense" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ExpenseManagementPage;
