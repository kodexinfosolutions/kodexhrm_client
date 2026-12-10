import React, { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  CheckOutlined,
  CloseOutlined,
  ClockCircleOutlined,
  PlusOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hrRulesApi, OvertimeRecord } from '../api/hrRulesApi';
import { useOvertimeRecords } from '../hooks/useHrRules';
import { getAdminSettings } from '../../settings/settings.service';
import { getAllStaff } from '../../staff/staff.service';

const { Title, Text } = Typography;

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'gold',
  APPROVED: 'green',
  REJECTED: 'red',
  PAID: 'blue',
};

const TYPE_COLORS: Record<string, string> = {
  REGULAR: 'geekblue',
  SUNDAY: 'purple',
  HOLIDAY: 'cyan',
};

const OvertimeManagementPage: React.FC = () => {
  const qc = useQueryClient();
  const [month, setMonth] = useState<string>(dayjs().format('YYYY-MM'));
  const [typeFilter, setTypeFilter] = useState<string | undefined>();
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualForm] = Form.useForm();

  const { data: hrSettings } = useQuery({
    queryKey: ['hr-rules', 'settings'],
    queryFn: hrRulesApi.getSettings,
  });

  const { data: staffList = [] } = useQuery({
    queryKey: ['staff', 'all-for-overtime'],
    queryFn: () => getAllStaff(),
  });

  const getSuggestedHourlyRate = (staffId: string) => {
    const s: any = (Array.isArray(staffList) ? staffList : []).find((x: any) => x.id === staffId);
    const gross = Number(s?.staffStatutory?.grossSalary ?? s?.salary ?? 0);
    const workingDays = Number(hrSettings?.workingDaysPerMonth || 26);
    const shiftHours = Number(hrSettings?.regularShiftHours || 8);
    if (gross <= 0 || workingDays <= 0 || shiftHours <= 0) return 0;
    return Number((gross / workingDays / shiftHours).toFixed(2));
  };

  const { data: records = [], isLoading } = useOvertimeRecords({
    month,
    type: typeFilter,
    status: statusFilter,
  });

  const syncEsslMutation = useMutation({
    mutationFn: () => hrRulesApi.syncOvertimeFromEssl(month),
    onSuccess: (res: any) => {
      message.success(res?.message || 'Overtime fetched from ESSL');
      qc.invalidateQueries({ queryKey: ['hr-rules', 'overtime'] });
      qc.invalidateQueries({ queryKey: ['hr-rules', 'dashboard-metrics'] });
    },
    onError: (err: any) => {
      message.error(err?.response?.data?.message || 'Failed to sync overtime from ESSL');
    },
  });

  const approveMutation = useMutation({
    mutationFn: hrRulesApi.approveOvertime,
    onSuccess: () => {
      message.success('Overtime approved');
      qc.invalidateQueries({ queryKey: ['hr-rules', 'overtime'] });
      qc.invalidateQueries({ queryKey: ['hr-rules', 'dashboard-metrics'] });
    },
    onError: (err: any) => message.error(err?.response?.data?.message || 'Approval failed'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      hrRulesApi.rejectOvertime(id, reason),
    onSuccess: () => {
      message.success('Overtime rejected');
      setRejectId(null);
      setRejectReason('');
      qc.invalidateQueries({ queryKey: ['hr-rules', 'overtime'] });
    },
    onError: (err: any) => message.error(err?.response?.data?.message || 'Rejection failed'),
  });

  const createManualMutation = useMutation({
    mutationFn: (payload: any) => hrRulesApi.createOvertimeRecord(payload),
    onSuccess: () => {
      message.success('Manual overtime entry saved');
      setManualModalOpen(false);
      manualForm.resetFields();
      qc.invalidateQueries({ queryKey: ['hr-rules', 'overtime'] });
      qc.invalidateQueries({ queryKey: ['hr-rules', 'dashboard-metrics'] });
    },
    onError: (err: any) =>
      message.error(err?.response?.data?.message || 'Failed to save manual overtime'),
  });

  const columns = [
    {
      title: 'Employee',
      key: 'staff',
      render: (_: any, r: OvertimeRecord) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.staff?.name || 'N/A'}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {r.staff?.employeeId} · {r.staff?.department || 'General'}
          </Text>
        </div>
      ),
    },
    {
      title: 'Date',
      dataIndex: 'date',
      render: (d: string) => dayjs(d).format('DD MMM YYYY'),
    },
    {
      title: 'OT Type',
      dataIndex: 'type',
      render: (t: string) => <Tag color={TYPE_COLORS[t] || 'default'}>{t}</Tag>,
    },
    {
      title: 'ESSL Actual Hrs',
      dataIndex: 'actualHours',
      render: (v: number) => `${v} hrs`,
    },
    {
      title: 'Payable Hrs',
      dataIndex: 'payableHours',
      render: (v: number) => <Text strong>{v} hrs</Text>,
    },
    {
      title: 'Hourly Rate',
      dataIndex: 'hourlyRate',
      render: (v: number) => `₹${Number(v || 0).toLocaleString('en-IN')}`,
    },
    {
      title: 'OT Amount',
      dataIndex: 'amount',
      render: (v: number) => <Text strong>₹{Number(v || 0).toLocaleString('en-IN')}</Text>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (s: string, r: OvertimeRecord) => (
        <Space>
          <Tag color={STATUS_COLORS[s] || 'default'}>{s}</Tag>
          {r.isPaid && <Tag color="blue">PAID</Tag>}
        </Space>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: any, r: OvertimeRecord) =>
        r.status === 'PENDING' && !r.isPaid ? (
          <Space>
            <Popconfirm
              title="Approve this ESSL overtime record?"
              onConfirm={() => approveMutation.mutate(r.id)}
            >
              <Button size="small" type="primary" icon={<CheckOutlined />}>
                Approve
              </Button>
            </Popconfirm>
            <Button
              size="small"
              danger
              icon={<CloseOutlined />}
              onClick={() => setRejectId(r.id)}
            >
              Reject
            </Button>
          </Space>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {r.isPaid ? 'Locked (Paid)' : 'Processed'}
          </Text>
        ),
    },
  ];

  return (
    <div style={{ padding: 4 }}>
      <Card
        title={
          <Space>
            <ClockCircleOutlined />
            <Title level={4} style={{ margin: 0 }}>
              Overtime Management (Fetched from ESSL Biometric)
            </Title>
          </Space>
        }
        extra={
          <Space>
            <Button
              icon={<PlusOutlined />}
              onClick={() => {
                const today = dayjs();
                manualForm.setFieldsValue({
                  date: today,
                  type: today.day() === 0 ? 'SUNDAY' : 'REGULAR',
                  actualHours: 1,
                  hourlyRate: 0,
                  autoApprove: false,
                });
                setManualModalOpen(true);
              }}
            >
              Add Daily Overtime
            </Button>
            <Button
              type="primary"
              icon={<SyncOutlined spin={syncEsslMutation.isPending} />}
              loading={syncEsslMutation.isPending}
              onClick={() => syncEsslMutation.mutate()}
            >
              Fetch Overtime from ESSL
            </Button>
          </Space>
        }
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Overtime can be fetched automatically from ESSL biometric logs or logged daily with configurable per-hour OT pay (including post-shift OT)."
        />

        <Space wrap style={{ marginBottom: 16 }}>
          <DatePicker.MonthPicker
            value={dayjs(month)}
            onChange={(d) => d && setMonth(d.format('YYYY-MM'))}
            allowClear={false}
          />
          <Select
            placeholder="All OT Types"
            allowClear
            style={{ width: 160 }}
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'REGULAR', label: 'Regular OT' },
              { value: 'SUNDAY', label: 'Sunday OT' },
              { value: 'HOLIDAY', label: 'Holiday OT' },
            ]}
          />
          <Select
            placeholder="All Statuses"
            allowClear
            style={{ width: 160 }}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'PENDING', label: 'Pending' },
              { value: 'APPROVED', label: 'Approved' },
              { value: 'REJECTED', label: 'Rejected' },
              { value: 'PAID', label: 'Paid' },
            ]}
          />
        </Space>

        <Table
          rowKey="id"
          loading={isLoading}
          dataSource={records}
          columns={columns}
          pagination={{ pageSize: 12 }}
          scroll={{ x: 900 }}
        />
      </Card>

      <Modal
        title="Reject Overtime"
        open={Boolean(rejectId)}
        onCancel={() => setRejectId(null)}
        onOk={() => {
          if (!rejectReason.trim()) {
            message.error('Please enter a rejection reason');
            return;
          }
          rejectMutation.mutate({ id: rejectId!, reason: rejectReason });
        }}
        confirmLoading={rejectMutation.isPending}
      >
        <Input.TextArea
          rows={3}
          placeholder="Enter rejection reason"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
        />
      </Modal>

      <Modal
        title="Add Daily Overtime Entry (Per-Hour Pay)"
        open={manualModalOpen}
        onCancel={() => setManualModalOpen(false)}
        confirmLoading={createManualMutation.isPending}
        okText="Save Overtime"
        onOk={async () => {
          try {
            const values = await manualForm.validateFields();
            createManualMutation.mutate({
              staffId: values.staffId,
              date: values.date.format('YYYY-MM-DD'),
              type: values.type,
              actualHours: Number(values.actualHours),
              hourlyRate: values.hourlyRate !== undefined ? Number(values.hourlyRate) : undefined,
              notes: values.notes || undefined,
              autoApprove: Boolean(values.autoApprove),
            });
          } catch {
            // validation handled by Form
          }
        }}
      >
        <Form form={manualForm} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            name="staffId"
            label="Employee"
            rules={[{ required: true, message: 'Please select an employee' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Select employee"
              onChange={(staffId) => {
                const suggested = getSuggestedHourlyRate(staffId);
                if (suggested > 0) {
                  manualForm.setFieldsValue({ hourlyRate: suggested });
                }
              }}
              options={(Array.isArray(staffList) ? staffList : []).map((s: any) => ({
                value: s.id,
                label: `${s.name} (${s.employeeId})`,
              }))}
            />
          </Form.Item>
          <Space style={{ width: '100%' }} size={12} align="start">
            <Form.Item
              name="date"
              label="Date"
              rules={[{ required: true, message: 'Please select a date' }]}
              style={{ flex: 1 }}
            >
              <DatePicker
                style={{ width: '100%' }}
                onChange={(d) => {
                  if (d) {
                    manualForm.setFieldsValue({
                      type: d.day() === 0 ? 'SUNDAY' : 'REGULAR',
                    });
                  }
                }}
              />
            </Form.Item>
            <Form.Item
              name="type"
              label="OT Type"
              rules={[{ required: true, message: 'Select OT type' }]}
              style={{ flex: 1 }}
            >
              <Select
                options={[
                  { value: 'REGULAR', label: 'Regular OT' },
                  { value: 'SUNDAY', label: 'Sunday OT' },
                  { value: 'HOLIDAY', label: 'Holiday OT' },
                ]}
              />
            </Form.Item>
          </Space>
          <Space style={{ width: '100%' }} size={12} align="start">
            <Form.Item
              name="actualHours"
              label="Actual Overtime Hours"
              rules={[{ required: true, message: 'Enter overtime hours' }]}
              style={{ flex: 1 }}
            >
              <InputNumber min={0.25} max={24} step={0.5} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="hourlyRate"
              label="Per-Hour OT Pay (₹ / hr)"
              rules={[{ required: true, message: 'Enter per-hour OT pay' }]}
              style={{ flex: 1 }}
            >
              <InputNumber min={0} prefix="₹" style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item name="notes" label="Notes / Reason">
            <Input.TextArea rows={2} placeholder="Optional remarks" />
          </Form.Item>
          <Form.Item
            name="autoApprove"
            label="Auto-Approve Immediately"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default OvertimeManagementPage;
