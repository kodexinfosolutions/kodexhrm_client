import React, { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { CheckOutlined, CloseOutlined, ClockCircleOutlined, SyncOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { hrRulesApi, OvertimeRecord } from '../api/hrRulesApi';
import { useOvertimeRecords } from '../hooks/useHrRules';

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
          <Button
            type="primary"
            icon={<SyncOutlined spin={syncEsslMutation.isPending} />}
            loading={syncEsslMutation.isPending}
            onClick={() => syncEsslMutation.mutate()}
          >
            Fetch Overtime from ESSL
          </Button>
        }
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Overtime is automatically fetched from ESSL biometric punch logs and synced attendance — manual overtime entry is disabled."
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
    </div>
  );
};

export default OvertimeManagementPage;
