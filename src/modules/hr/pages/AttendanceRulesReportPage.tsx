import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { CheckOutlined, DownloadOutlined, EditOutlined, FilePdfOutlined, SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAttendance } from '../hr.service';
import { getDepartments } from '../../staff/staff.service';
import { useHrSettings } from '../hooks/useHrRules';
import axios from '../../../utils/axios';

const { Title } = Typography;

const AttendanceRulesReportPage: React.FC = () => {
  const [date, setDate] = useState<string>(dayjs().format('YYYY-MM-DD'));
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<string | undefined>();
  const [shiftFilter, setShiftFilter] = useState<string | undefined>();
  const [staffFilter, setStaffFilter] = useState<string | undefined>();
  const [correctionRecord, setCorrectionRecord] = useState<any>(null);
  const [correctionForm] = Form.useForm();
  const qc = useQueryClient();

  const correctionMut = useMutation({
    mutationFn: async (payload: { id: string; checkIn?: string; checkOut?: string; reason: string }) => {
      await axios.post(`/hr/rules/attendance/${payload.id}/correction`, {
        checkIn: payload.checkIn,
        checkOut: payload.checkOut,
        reason: payload.reason,
      });
    },
    onSuccess: () => {
      message.success('Attendance correction requested');
      setCorrectionRecord(null);
      correctionForm.resetFields();
      qc.invalidateQueries({ queryKey: ['hr-attendance-report'] });
    },
    onError: (err: any) => message.error(err?.response?.data?.message || 'Correction request failed'),
  });

  const approveCorrectionMut = useMutation({
    mutationFn: async (id: string) => {
      await axios.put(`/hr/rules/attendance/${id}/approve-correction`, {});
    },
    onSuccess: () => {
      message.success('Attendance correction approved & recalculated');
      qc.invalidateQueries({ queryKey: ['hr-attendance-report'] });
    },
    onError: (err: any) => message.error(err?.response?.data?.message || 'Approval failed'),
  });

  const { data: settings } = useHrSettings();
  const { data: attendance = [], isLoading } = useQuery({
    queryKey: ['hr-attendance-report', date],
    queryFn: () => getAttendance({ date }),
  });
  const { data: departments = [] } = useQuery({
    queryKey: ['departments-list'],
    queryFn: getDepartments,
  });

  const rows = useMemo(() => {
    const list = Array.isArray(attendance) ? attendance : [];
    const graceLimit = settings?.gracePeriodMinutes ?? 60;
    return list
      .map((a: any) => {
        const graceUsed = a.graceUsedMinutes ?? (a.lateMinutes || 0) + (a.earlyMinutes || 0);
        return {
          ...a,
          graceUsed,
          graceBonusEligible: graceUsed <= graceLimit,
        };
      })
      .filter((a: any) => {
        if (deptFilter && a.staff?.department !== deptFilter) return false;
        if (shiftFilter && a.shiftCode !== shiftFilter) return false;
        if (staffFilter && a.staffId !== staffFilter) return false;
        if (search) {
          const q = search.toLowerCase();
          const matchName = a.staff?.name?.toLowerCase().includes(q);
          const matchId = a.staff?.employeeId?.toLowerCase().includes(q);
          if (!matchName && !matchId) return false;
        }
        return true;
      });
  }, [attendance, deptFilter, shiftFilter, staffFilter, search, settings]);

  const exportExcel = () => {
    const sheetData = rows.map((r: any) => ({
      'Employee Name': r.staff?.name || '',
      'Employee ID': r.staff?.employeeId || '',
      Department: r.staff?.department || '',
      Shift: r.shiftCode || 'GS',
      'Check-in': r.checkIn || '-',
      'Check-out': r.checkOut || '-',
      'Working Hours': r.workingHours ?? 0,
      'Late Minutes': r.lateMinutes ?? 0,
      'Early Departure Minutes': r.earlyMinutes ?? 0,
      'Grace Period Used (m)': r.graceUsed ?? 0,
      'Grace Bonus Eligible': r.graceBonusEligible ? 'Eligible' : 'Not Eligible',
      'Overtime Hours': r.overtimeHours ?? 0,
      'Attendance Status': r.status,
      'Salary Status': r.salaryStatus || 'PENDING',
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sheetData);
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
    XLSX.writeFile(wb, `Attendance_Report_${date}.xlsx`);
  };

  const exportPdf = () => {
    const doc = new jsPDF('landscape');
    doc.text(`Attendance & Grace Report — ${date}`, 14, 14);
    autoTable(doc, {
      startY: 20,
      head: [
        [
          'Employee',
          'ID',
          'Dept',
          'Shift',
          'In',
          'Out',
          'Hrs',
          'Late(m)',
          'Early(m)',
          'Grace(m)',
          'Bonus',
          'OT(h)',
          'Status',
          'Salary',
        ],
      ],
      body: rows.map((r: any) => [
        r.staff?.name || '',
        r.staff?.employeeId || '',
        r.staff?.department || '',
        r.shiftCode || 'GS',
        r.checkIn || '-',
        r.checkOut || '-',
        r.workingHours ?? 0,
        r.lateMinutes ?? 0,
        r.earlyMinutes ?? 0,
        r.graceUsed ?? 0,
        r.graceBonusEligible ? 'Yes' : 'No',
        r.overtimeHours ?? 0,
        r.status,
        r.salaryStatus || 'PENDING',
      ]),
    });
    doc.save(`Attendance_Report_${date}.pdf`);
  };

  const shiftOptions = Array.from(
    new Set((Array.isArray(attendance) ? attendance : []).map((a: any) => a.shiftCode).filter(Boolean)),
  ).map((code) => ({ value: code, label: code }));

  const staffOptions = Array.from(
    new Map(
      (Array.isArray(attendance) ? attendance : [])
        .filter((a: any) => a.staff)
        .map((a: any) => [a.staffId, { value: a.staffId, label: `${a.staff.name} (${a.staff.employeeId})` }]),
    ).values(),
  );

  return (
    <div style={{ padding: 4 }}>
      <Card
        title={<Title level={4} style={{ margin: 0 }}>Detailed Attendance, Grace & Overtime Register</Title>}
        extra={
          <Space>
            <Button icon={<DownloadOutlined />} onClick={exportExcel}>
              Export Excel
            </Button>
            <Button icon={<FilePdfOutlined />} onClick={exportPdf}>
              Export PDF
            </Button>
          </Space>
        }
      >
        <Space wrap style={{ marginBottom: 16 }}>
          <DatePicker
            value={dayjs(date)}
            onChange={(d) => d && setDate(d.format('YYYY-MM-DD'))}
            allowClear={false}
          />
          <Input
            prefix={<SearchOutlined />}
            placeholder="Search name or ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 200 }}
          />
          <Select
            allowClear
            placeholder="Filter Department"
            style={{ width: 170 }}
            value={deptFilter}
            onChange={setDeptFilter}
            options={(Array.isArray(departments) ? departments : []).map((d: any) => ({
              value: d.name,
              label: d.name,
            }))}
          />
          <Select
            allowClear
            placeholder="Filter Shift"
            style={{ width: 130 }}
            value={shiftFilter}
            onChange={setShiftFilter}
            options={shiftOptions}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Filter Employee"
            style={{ width: 210 }}
            value={staffFilter}
            onChange={setStaffFilter}
            options={staffOptions}
          />
        </Space>

        <Table
          rowKey="id"
          loading={isLoading}
          dataSource={rows}
          pagination={{ pageSize: 15, showSizeChanger: true }}
          scroll={{ x: 1300 }}
          columns={[
            { title: 'Employee Name', render: (_: any, r: any) => r.staff?.name || 'N/A' },
            { title: 'Employee ID', render: (_: any, r: any) => r.staff?.employeeId || 'N/A' },
            { title: 'Department', render: (_: any, r: any) => r.staff?.department || '-' },
            { title: 'Shift', dataIndex: 'shiftCode', render: (v: string) => v || 'GS' },
            { title: 'Check-in', dataIndex: 'checkIn', render: (v: string) => v || '-' },
            { title: 'Check-out', dataIndex: 'checkOut', render: (v: string) => v || '-' },
            { title: 'Regular Hrs', dataIndex: 'workingHours', render: (v: number) => `${v ?? 0}h` },
            { title: 'Late (m)', dataIndex: 'lateMinutes', render: (v: number) => v ?? 0 },
            { title: 'Early (m)', dataIndex: 'earlyMinutes', render: (v: number) => v ?? 0 },
            { title: 'Grace Used (m)', dataIndex: 'graceUsed' },
            {
              title: 'Grace Bonus',
              dataIndex: 'graceBonusEligible',
              render: (v: boolean) => (v ? <Tag color="green">Eligible</Tag> : <Tag color="red">Cancelled</Tag>),
            },
            { title: 'OT Hours', dataIndex: 'overtimeHours', render: (v: number) => `${v ?? 0}h` },
            { title: 'Attendance Status', dataIndex: 'status', render: (s: string) => <Tag>{s}</Tag> },
            { title: 'Salary Status', dataIndex: 'salaryStatus', render: (s: string) => <Tag color="blue">{s || 'PENDING'}</Tag> },
            {
              title: 'Correction',
              key: 'correction',
              render: (_: any, r: any) => (
                <Space>
                  <Button
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => {
                      setCorrectionRecord(r);
                      correctionForm.setFieldsValue({ checkIn: r.checkIn, checkOut: r.checkOut, reason: '' });
                    }}
                  >
                    Correct
                  </Button>
                  {r.correctionRequested && (
                    <Button
                      size="small"
                      type="primary"
                      icon={<CheckOutlined />}
                      onClick={() => approveCorrectionMut.mutate(r.id)}
                    >
                      Approve
                    </Button>
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={`Request Attendance Correction — ${correctionRecord?.staff?.name || ''}`}
        open={Boolean(correctionRecord)}
        onCancel={() => setCorrectionRecord(null)}
        onOk={async () => {
          const v = await correctionForm.validateFields();
          correctionMut.mutate({ id: correctionRecord.id, ...v });
        }}
        confirmLoading={correctionMut.isPending}
      >
        <Form form={correctionForm} layout="vertical">
          <Form.Item name="checkIn" label="Corrected Check-in (HH:mm)">
            <Input placeholder="09:00" />
          </Form.Item>
          <Form.Item name="checkOut" label="Corrected Check-out (HH:mm)">
            <Input placeholder="17:00" />
          </Form.Item>
          <Form.Item name="reason" label="Reason" rules={[{ required: true }]}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default AttendanceRulesReportPage;
