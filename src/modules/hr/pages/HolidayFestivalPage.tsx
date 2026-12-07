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
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import { CalendarOutlined, DeleteOutlined, GiftOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hrRulesApi } from '../api/hrRulesApi';
import { useFestivalAdjustments, useHolidays } from '../hooks/useHrRules';
import { getAllStaff, getDepartments } from '../../staff/staff.service';

const { Title, Text } = Typography;

const HolidayFestivalPage: React.FC = () => {
  const qc = useQueryClient();
  const [holidayModal, setHolidayModal] = useState(false);
  const [festivalModal, setFestivalModal] = useState(false);
  const [holidayForm] = Form.useForm();
  const [festivalForm] = Form.useForm();

  const { data: holidays = [], isLoading: holidaysLoading } = useHolidays();
  const { data: adjustments = [], isLoading: adjustmentsLoading } = useFestivalAdjustments();

  const { data: staffList = [] } = useQuery({
    queryKey: ['staff-list-active'],
    queryFn: () => getAllStaff({ status: 'active' }),
  });
  const { data: departments = [] } = useQuery({
    queryKey: ['departments-list'],
    queryFn: getDepartments,
  });

  const createHolidayMut = useMutation({
    mutationFn: hrRulesApi.createHoliday,
    onSuccess: () => {
      message.success('Holiday added');
      setHolidayModal(false);
      holidayForm.resetFields();
      qc.invalidateQueries({ queryKey: ['hr-rules', 'holidays'] });
    },
    onError: (err: any) => message.error(err?.response?.data?.message || 'Failed to add holiday'),
  });

  const deleteHolidayMut = useMutation({
    mutationFn: hrRulesApi.deleteHoliday,
    onSuccess: () => {
      message.success('Holiday deleted');
      qc.invalidateQueries({ queryKey: ['hr-rules', 'holidays'] });
    },
  });

  const createFestivalMut = useMutation({
    mutationFn: hrRulesApi.createFestivalAdjustment,
    onSuccess: () => {
      message.success('Festival early departure adjustment created & applied');
      setFestivalModal(false);
      festivalForm.resetFields();
      qc.invalidateQueries({ queryKey: ['hr-rules', 'festival-adjustments'] });
    },
    onError: (err: any) =>
      message.error(err?.response?.data?.message || 'Failed to create festival adjustment'),
  });

  return (
    <div style={{ padding: 4 }}>
      <Card
        title={
          <Space>
            <CalendarOutlined />
            <Title level={4} style={{ margin: 0 }}>
              Holiday Calendar & Festival Early Departure Adjustments
            </Title>
          </Space>
        }
      >
        <Tabs
          items={[
            {
              key: 'holidays',
              label: (
                <span>
                  <CalendarOutlined /> Holiday Calendar
                </span>
              ),
              children: (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                    <Alert
                      type="info"
                      showIcon
                      message="Paid holidays receive regular salary without deduction. Holiday OT is paid only per configured Holiday Overtime Policy."
                    />
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => setHolidayModal(true)}
                      style={{ marginLeft: 12 }}
                    >
                      Add Holiday
                    </Button>
                  </div>

                  <Table
                    rowKey="id"
                    loading={holidaysLoading}
                    dataSource={holidays}
                    pagination={{ pageSize: 10 }}
                    columns={[
                      {
                        title: 'Date',
                        dataIndex: 'date',
                        render: (d: string) => dayjs(d).format('DD MMM YYYY (ddd)'),
                      },
                      { title: 'Holiday Name', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
                      {
                        title: 'Type',
                        dataIndex: 'type',
                        render: (t: string) => <Tag color="blue">{t}</Tag>,
                      },
                      {
                        title: 'Paid Holiday',
                        dataIndex: 'isPaid',
                        render: (v: boolean) => (v ? <Tag color="green">Paid</Tag> : <Tag>Unpaid</Tag>),
                      },
                      {
                        title: 'Optional Working',
                        dataIndex: 'isOptionalWorking',
                        render: (v: boolean) => (v ? <Tag color="gold">Optional</Tag> : 'No'),
                      },
                      {
                        title: 'Holiday OT Multiplier',
                        dataIndex: 'overtimeMultiplier',
                        render: (v: number, r: any) => (r.allowOvertime ? `${v}x` : 'Not Allowed'),
                      },
                      {
                        title: 'Action',
                        key: 'act',
                        render: (_: any, r: any) => (
                          <Popconfirm
                            title="Delete holiday?"
                            onConfirm={() => deleteHolidayMut.mutate(r.id)}
                          >
                            <Button size="small" danger icon={<DeleteOutlined />} />
                          </Popconfirm>
                        ),
                      },
                    ]}
                  />
                </>
              ),
            },
            {
              key: 'festival',
              label: (
                <span>
                  <GiftOutlined /> Festival Early Departure Adjustments
                </span>
              ),
              children: (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                    <Alert
                      type="success"
                      showIcon
                      message="Example (Karthigai Deepam): 1h early departure → Festival day = 7h (no deduction), Next working day = 9h (included in regular pay, NOT paid OT)."
                    />
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => setFestivalModal(true)}
                      style={{ marginLeft: 12 }}
                    >
                      Create Festival Adjustment
                    </Button>
                  </div>

                  <Table
                    rowKey="id"
                    loading={adjustmentsLoading}
                    dataSource={adjustments}
                    pagination={{ pageSize: 10 }}
                    columns={[
                      { title: 'Festival', dataIndex: 'festivalName', render: (v: string) => <strong>{v}</strong> },
                      {
                        title: 'Festival Date (Required Hrs)',
                        render: (_: any, r: any) =>
                          `${dayjs(r.festivalDate).format('DD MMM YYYY')} (${r.festivalDayRequiredHours}h)`,
                      },
                      {
                        title: 'Next Working Day (Required Hrs)',
                        render: (_: any, r: any) =>
                          `${dayjs(r.nextWorkingDate).format('DD MMM YYYY')} (${r.nextDayRequiredHours}h)`,
                      },
                      {
                        title: 'Early Departure',
                        dataIndex: 'earlyDepartureHours',
                        render: (v: number) => `${v} hr(s)`,
                      },
                      {
                        title: 'Affected Staff',
                        render: (_: any, r: any) =>
                          r.appliesToAll ? (
                            <Tag color="blue">All Active Staff</Tag>
                          ) : r.department ? (
                            <Tag color="purple">Dept: {r.department}</Tag>
                          ) : (
                            <Text>{r.employees?.length || 0} employee(s)</Text>
                          ),
                      },
                      {
                        title: 'Status',
                        dataIndex: 'isApplied',
                        render: (v: boolean) =>
                          v ? <Tag color="green">Applied (Locked)</Tag> : <Tag color="gold">Pending</Tag>,
                      },
                    ]}
                  />
                </>
              ),
            },
          ]}
        />
      </Card>

      {/* Add Holiday Modal */}
      <Modal
        title="Add Holiday"
        open={holidayModal}
        onCancel={() => setHolidayModal(false)}
        onOk={async () => {
          const v = await holidayForm.validateFields();
          createHolidayMut.mutate({
            ...v,
            date: v.date.format('YYYY-MM-DD'),
          });
        }}
        confirmLoading={createHolidayMut.isPending}
      >
        <Form
          form={holidayForm}
          layout="vertical"
          initialValues={{ type: 'FESTIVAL', isPaid: true, allowOvertime: true, overtimeMultiplier: 1 }}
        >
          <Form.Item name="name" label="Holiday Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Karthigai Deepam / Republic Day" />
          </Form.Item>
          <Form.Item name="date" label="Date" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="type" label="Holiday Type">
            <Select
              options={[
                { value: 'NATIONAL', label: 'National Holiday' },
                { value: 'FESTIVAL', label: 'Festival Holiday' },
                { value: 'COMPANY', label: 'Company Holiday' },
                { value: 'WEEKLY', label: 'Weekly Holiday' },
                { value: 'OPTIONAL', label: 'Optional Working Holiday' },
              ]}
            />
          </Form.Item>
          <Form.Item name="isPaid" label="Paid Holiday" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="isOptionalWorking" label="Optional Working Holiday" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="allowOvertime" label="Allow Holiday Overtime" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="overtimeMultiplier" label="Holiday OT Multiplier">
            <InputNumber min={0} step={0.5} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Festival Early Departure Modal */}
      <Modal
        title="Create Festival Early Departure Adjustment"
        open={festivalModal}
        onCancel={() => setFestivalModal(false)}
        onOk={async () => {
          const v = await festivalForm.validateFields();
          createFestivalMut.mutate({
            ...v,
            festivalDate: v.festivalDate.format('YYYY-MM-DD'),
            nextWorkingDate: v.nextWorkingDate.format('YYYY-MM-DD'),
          });
        }}
        confirmLoading={createFestivalMut.isPending}
      >
        <Form
          form={festivalForm}
          layout="vertical"
          initialValues={{ normalHours: 8, earlyDepartureHours: 1, appliesToAll: true }}
        >
          <Form.Item name="festivalName" label="Festival Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Karthigai Deepam" />
          </Form.Item>
          <Form.Item name="festivalDate" label="Festival Date" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="nextWorkingDate" label="Next Working Day (Carry-Forward)" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="normalHours" label="Normal Working Hours">
            <InputNumber min={1} max={12} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="earlyDepartureHours" label="Permitted Early Departure Hours">
            <InputNumber min={0.5} max={4} step={0.5} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="appliesToAll" label="Apply to All Active Employees" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="department" label="Or Filter by Department">
            <Select
              allowClear
              options={(Array.isArray(departments) ? departments : []).map((d: any) => ({
                value: d.name,
                label: d.name,
              }))}
            />
          </Form.Item>
          <Form.Item name="staffIds" label="Or Select Specific Employees">
            <Select
              mode="multiple"
              showSearch
              optionFilterProp="label"
              options={(Array.isArray(staffList) ? staffList : []).map((s: any) => ({
                value: s.id,
                label: `${s.name} (${s.employeeId})`,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default HolidayFestivalPage;
