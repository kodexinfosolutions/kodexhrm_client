import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Calendar,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Statistic,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  CalendarOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { hrRulesApi, HolidayRecord } from '../api/hrRulesApi';
import { useHolidays } from '../hooks/useHrRules';

const { Title } = Typography;

interface PresetHoliday {
  date: string;
  name: string;
  type: 'NATIONAL' | 'FESTIVAL';
  description: string;
}

const REGIONAL_FESTIVALS_BY_YEAR: Record<number, Array<{ date: string; name: string; description: string }>> = {
  2026: [
    { date: '2026-01-14', name: 'Pongal', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2026-01-15', name: 'Thiruvalluvar Day', description: 'Tamil Nadu Govt Regional Holiday (Paid Leave)' },
    { date: '2026-01-16', name: 'Uzhavar Thirunal', description: 'Tamil Nadu Govt Regional Holiday (Paid Leave)' },
    { date: '2026-02-01', name: 'Thaipusam', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2026-03-19', name: 'Ugadi / Telugu New Year', description: 'Regional Festival Holiday (Paid Leave)' },
    { date: '2026-03-21', name: 'Ramzan (Id-ul-Fitr)', description: 'Government & Regional Holiday (Paid Leave)' },
    { date: '2026-04-14', name: 'Tamil New Year & Dr. Ambedkar Jayanti', description: 'Tamil Nadu Govt & Regional Holiday (Paid Leave)' },
    { date: '2026-05-27', name: 'Bakrid (Id-ul-Azha)', description: 'Government & Regional Holiday (Paid Leave)' },
    { date: '2026-06-26', name: 'Muharram', description: 'Government & Regional Holiday (Paid Leave)' },
    { date: '2026-09-04', name: 'Krishna Jayanthi', description: 'Regional Festival Holiday (Paid Leave)' },
    { date: '2026-09-14', name: 'Vinayagar Chathurthi', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2026-10-19', name: 'Ayudha Pooja', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2026-10-20', name: 'Vijayadashami', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2026-11-08', name: 'Deepavali', description: 'National & Regional Festival (Paid Leave)' },
    { date: '2026-11-24', name: 'Karthigai Deepam', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
  ],
  2027: [
    { date: '2027-01-14', name: 'Pongal', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2027-01-15', name: 'Thiruvalluvar Day', description: 'Tamil Nadu Govt Regional Holiday (Paid Leave)' },
    { date: '2027-01-16', name: 'Uzhavar Thirunal', description: 'Tamil Nadu Govt Regional Holiday (Paid Leave)' },
    { date: '2027-01-22', name: 'Thaipusam', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2027-03-10', name: 'Ramzan (Id-ul-Fitr)', description: 'Government & Regional Holiday (Paid Leave)' },
    { date: '2027-04-07', name: 'Ugadi / Telugu New Year', description: 'Regional Festival Holiday (Paid Leave)' },
    { date: '2027-04-14', name: 'Tamil New Year & Dr. Ambedkar Jayanti', description: 'Tamil Nadu Govt & Regional Holiday (Paid Leave)' },
    { date: '2027-05-17', name: 'Bakrid (Id-ul-Azha)', description: 'Government & Regional Holiday (Paid Leave)' },
    { date: '2027-06-15', name: 'Muharram', description: 'Government & Regional Holiday (Paid Leave)' },
    { date: '2027-08-25', name: 'Krishna Jayanthi', description: 'Regional Festival Holiday (Paid Leave)' },
    { date: '2027-09-04', name: 'Vinayagar Chathurthi', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2027-10-09', name: 'Ayudha Pooja', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2027-10-10', name: 'Vijayadashami', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2027-10-29', name: 'Deepavali', description: 'National & Regional Festival (Paid Leave)' },
    { date: '2027-11-13', name: 'Karthigai Deepam', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
  ],
  2028: [
    { date: '2028-01-15', name: 'Pongal', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2028-01-16', name: 'Thiruvalluvar Day', description: 'Tamil Nadu Govt Regional Holiday (Paid Leave)' },
    { date: '2028-01-17', name: 'Uzhavar Thirunal', description: 'Tamil Nadu Govt Regional Holiday (Paid Leave)' },
    { date: '2028-02-09', name: 'Thaipusam', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2028-02-27', name: 'Ramzan (Id-ul-Fitr)', description: 'Government & Regional Holiday (Paid Leave)' },
    { date: '2028-03-27', name: 'Ugadi / Telugu New Year', description: 'Regional Festival Holiday (Paid Leave)' },
    { date: '2028-04-14', name: 'Tamil New Year & Dr. Ambedkar Jayanti', description: 'Tamil Nadu Govt & Regional Holiday (Paid Leave)' },
    { date: '2028-05-05', name: 'Bakrid (Id-ul-Azha)', description: 'Government & Regional Holiday (Paid Leave)' },
    { date: '2028-05-25', name: 'Muharram', description: 'Government & Regional Holiday (Paid Leave)' },
    { date: '2028-08-13', name: 'Krishna Jayanthi', description: 'Regional Festival Holiday (Paid Leave)' },
    { date: '2028-08-23', name: 'Vinayagar Chathurthi', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2028-09-27', name: 'Ayudha Pooja', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2028-09-28', name: 'Vijayadashami', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: '2028-10-17', name: 'Deepavali', description: 'National & Regional Festival (Paid Leave)' },
    { date: '2028-12-01', name: 'Karthigai Deepam', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
  ],
};

const getGovtAndRegionalHolidaysForYear = (year: number): PresetHoliday[] => {
  const fixedNational: PresetHoliday[] = [
    { date: `${year}-01-26`, name: 'Republic Day', type: 'NATIONAL', description: 'National Government Holiday (Paid Leave)' },
    { date: `${year}-05-01`, name: 'May Day (Labour Day)', type: 'NATIONAL', description: 'Government Statutory Paid Holiday' },
    { date: `${year}-08-15`, name: 'Independence Day', type: 'NATIONAL', description: 'National Government Holiday (Paid Leave)' },
    { date: `${year}-10-02`, name: 'Gandhi Jayanti', type: 'NATIONAL', description: 'National Government Holiday (Paid Leave)' },
    { date: `${year}-12-25`, name: 'Christmas', type: 'NATIONAL', description: 'Government Public Holiday (Paid Leave)' },
  ];

  const regional = (REGIONAL_FESTIVALS_BY_YEAR[year] || [
    { date: `${year}-01-14`, name: 'Pongal', description: 'Tamil Nadu Regional Festival (Paid Leave)' },
    { date: `${year}-01-15`, name: 'Thiruvalluvar Day', description: 'Tamil Nadu Govt Regional Holiday (Paid Leave)' },
    { date: `${year}-01-16`, name: 'Uzhavar Thirunal', description: 'Tamil Nadu Govt Regional Holiday (Paid Leave)' },
    { date: `${year}-04-14`, name: 'Tamil New Year & Dr. Ambedkar Jayanti', description: 'Tamil Nadu Govt & Regional Holiday (Paid Leave)' },
  ]).map((r) => ({ ...r, type: 'FESTIVAL' as const }));

  return [...fixedNational, ...regional].sort((a, b) => a.date.localeCompare(b.date));
};

const TYPE_COLOR: Record<string, string> = {
  NATIONAL: 'blue',
  FESTIVAL: 'purple',
  COMPANY: 'cyan',
  WEEKLY: 'orange',
  OPTIONAL: 'gold',
};

const HolidayFestivalPage: React.FC = () => {
  const qc = useQueryClient();
  const currentYear = dayjs().year();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [calendarValue, setCalendarValue] = useState<Dayjs>(dayjs());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(dayjs().format('YYYY-MM-DD'));
  const [holidayModal, setHolidayModal] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<HolidayRecord | null>(null);
  const [syncingCalendar, setSyncingCalendar] = useState(false);
  const [holidayForm] = Form.useForm();

  const { data: holidays = [], isLoading: holidaysLoading } = useHolidays();

  const createHolidayMut = useMutation({
    mutationFn: hrRulesApi.createHoliday,
    onSuccess: () => {
      message.success('Paid holiday / leave added to calendar');
      setHolidayModal(false);
      setEditingHoliday(null);
      holidayForm.resetFields();
      qc.invalidateQueries({ queryKey: ['hr-rules', 'holidays'] });
    },
    onError: (err: any) => message.error(err?.response?.data?.message || 'Failed to add holiday'),
  });

  const updateHolidayMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<HolidayRecord> }) =>
      hrRulesApi.updateHoliday(id, payload),
    onSuccess: () => {
      message.success('Holiday / paid leave updated');
      setHolidayModal(false);
      setEditingHoliday(null);
      holidayForm.resetFields();
      qc.invalidateQueries({ queryKey: ['hr-rules', 'holidays'] });
    },
    onError: (err: any) => message.error(err?.response?.data?.message || 'Failed to update holiday'),
  });

  const deleteHolidayMut = useMutation({
    mutationFn: hrRulesApi.deleteHoliday,
    onSuccess: () => {
      message.success('Holiday removed from calendar');
      qc.invalidateQueries({ queryKey: ['hr-rules', 'holidays'] });
    },
  });

  const yearHolidays = useMemo(
    () =>
      (Array.isArray(holidays) ? holidays : []).filter(
        (h: HolidayRecord) => dayjs(h.date).year() === selectedYear
      ),
    [holidays, selectedYear]
  );

  const holidaysByDate = useMemo(() => {
    const map = new Map<string, HolidayRecord[]>();
    for (const h of holidays || []) {
      const key = dayjs(h.date).format('YYYY-MM-DD');
      const list = map.get(key) || [];
      list.push(h);
      map.set(key, list);
    }
    return map;
  }, [holidays]);

  const paidHolidaysCount = yearHolidays.filter((h) => h.isPaid !== false).length;
  const nationalCount = yearHolidays.filter((h) => h.type === 'NATIONAL').length;
  const regionalCount = yearHolidays.filter((h) => h.type === 'FESTIVAL').length;
  const selectedDateHolidays = holidaysByDate.get(selectedDateStr) || [];

  const openCreateModal = (dateStr = selectedDateStr) => {
    setEditingHoliday(null);
    holidayForm.resetFields();
    holidayForm.setFieldsValue({
      date: dayjs(dateStr),
      type: 'FESTIVAL',
      isPaid: true,
      isOptionalWorking: false,
      allowOvertime: true,
      overtimeMultiplier: 1,
    });
    setHolidayModal(true);
  };

  const openEditModal = (record: HolidayRecord) => {
    setEditingHoliday(record);
    holidayForm.setFieldsValue({
      name: record.name,
      date: dayjs(record.date),
      type: record.type,
      description: record.description,
      isPaid: record.isPaid,
      isOptionalWorking: record.isOptionalWorking,
      allowOvertime: record.allowOvertime,
      overtimeMultiplier: record.overtimeMultiplier,
    });
    setHolidayModal(true);
  };

  const handleSyncGovtRegionalCalendar = async (targetYear: number) => {
    try {
      setSyncingCalendar(true);
      const presets = getGovtAndRegionalHolidaysForYear(targetYear);
      let addedCount = 0;

      for (const item of presets) {
        const existingOnDate = holidaysByDate.get(item.date) || [];
        const alreadyExists = existingOnDate.some(
          (h) => h.name.toLowerCase() === item.name.toLowerCase()
        );
        if (alreadyExists) continue;

        try {
          await hrRulesApi.createHoliday({
            name: item.name,
            date: item.date,
            type: item.type,
            isPaid: true,
            isOptionalWorking: false,
            allowOvertime: true,
            overtimeMultiplier: 1,
            description: item.description,
          });
          addedCount += 1;
        } catch {
          // skip duplicate conflicts
        }
      }

      qc.invalidateQueries({ queryKey: ['hr-rules', 'holidays'] });
      if (addedCount > 0) {
        message.success(`Loaded ${addedCount} Govt & Regional paid holiday(s) for ${targetYear}`);
      } else {
        message.info(`All Govt & Regional paid holidays for ${targetYear} are already in the calendar`);
      }
    } finally {
      setSyncingCalendar(false);
    }
  };

  const handleYearChange = (year: number) => {
    setSelectedYear(year);
    const updated = calendarValue.year(year);
    setCalendarValue(updated);
    setSelectedDateStr(updated.format('YYYY-MM-DD'));
  };

  const compactDateCellRender = (value: Dayjs) => {
    const key = value.format('YYYY-MM-DD');
    const list = holidaysByDate.get(key) || [];
    const isSelected = key === selectedDateStr;
    const isCurrentMonth = value.month() === calendarValue.month();

    if (list.length === 0) {
      return (
        <div
          style={{
            height: 28,
            lineHeight: '28px',
            borderRadius: 6,
            fontWeight: isSelected ? 700 : 400,
            background: isSelected ? '#1e293b' : 'transparent',
            color: isSelected ? '#fff' : isCurrentMonth ? '#0f172a' : '#cbd5e1',
          }}
        >
          {value.date()}
        </div>
      );
    }

    const first = list[0];
    const hasPaid = list.some((h) => h.isPaid);
    const bg = isSelected
      ? '#1e293b'
      : first.type === 'NATIONAL'
      ? '#dbeafe'
      : '#ede9fe';
    const textColor = isSelected
      ? '#fff'
      : first.type === 'NATIONAL'
      ? '#1d4ed8'
      : '#6d28d9';

    return (
      <Tooltip title={list.map((h) => `${h.name} (${h.isPaid ? 'Paid' : 'Unpaid'})`).join(', ')}>
        <div
          style={{
            height: 28,
            lineHeight: '28px',
            borderRadius: 6,
            fontWeight: 700,
            background: bg,
            color: textColor,
            position: 'relative',
          }}
        >
          {value.date()}
          <span
            style={{
              position: 'absolute',
              bottom: 2,
              right: 4,
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: hasPaid ? '#16a34a' : '#d97706',
            }}
          />
        </div>
      </Tooltip>
    );
  };

  const yearOptions = Array.from({ length: 5 }, (_, idx) => currentYear + idx).map((y) => ({
    value: y,
    label: `${y} ${y === currentYear ? '(Current Year)' : '(Upcoming)'}`,
  }));

  return (
    <div style={{ padding: 4 }}>
      <Card
        title={
          <Space>
            <CalendarOutlined />
            <Title level={4} style={{ margin: 0 }}>
              Government &amp; Regional Paid Leave Calendar
            </Title>
          </Space>
        }
        extra={
          <Space wrap>
            <Select
              value={selectedYear}
              onChange={handleYearChange}
              style={{ width: 190 }}
              options={yearOptions}
            />
            <Button
              icon={<SyncOutlined spin={syncingCalendar} />}
              loading={syncingCalendar}
              onClick={() => handleSyncGovtRegionalCalendar(selectedYear)}
              style={{ borderColor: '#7c3aed', color: '#7c3aed', fontWeight: 600 }}
            >
              Load Govt &amp; Regional ({selectedYear})
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => openCreateModal(selectedDateStr)}
            >
              Add Holiday
            </Button>
          </Space>
        }
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={`Paid Leaves under Government & Regional Calendar (${selectedYear})`}
          description="Paid holidays marked on this calendar automatically grant paid leave (no LOP deduction) across payroll and salary calculations for the current and upcoming years."
        />

        {/* Paid Leave Summary Metrics */}
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col xs={12} sm={6}>
            <Card size="small" style={{ borderRadius: 12, background: '#f0fdf4' }}>
              <Statistic
                title={`Paid Leaves (${selectedYear})`}
                value={paidHolidaysCount}
                valueStyle={{ color: '#15803d', fontWeight: 800 }}
                prefix={<CheckCircleOutlined />}
              />
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card size="small" style={{ borderRadius: 12, background: '#eff6ff' }}>
              <Statistic
                title="National Govt Holidays"
                value={nationalCount}
                valueStyle={{ color: '#1d4ed8', fontWeight: 800 }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card size="small" style={{ borderRadius: 12, background: '#faf5ff' }}>
              <Statistic
                title="Regional / Festival Leaves"
                value={regionalCount}
                valueStyle={{ color: '#7c3aed', fontWeight: 800 }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card size="small" style={{ borderRadius: 12, background: '#f8fafc' }}>
              <Statistic
                title="Total Marked Holidays"
                value={yearHolidays.length}
                valueStyle={{ color: '#0f172a', fontWeight: 800 }}
              />
            </Card>
          </Col>
        </Row>

        {/* Compact Calendar + Selected Date Leave Manipulation */}
        <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
          <Col xs={24} md={11} lg={9}>
            <Card
              size="small"
              title={`Leave Calendar — ${calendarValue.format('MMMM YYYY')}`}
              style={{ borderRadius: 12 }}
              extra={
                <Space size={6} style={{ fontSize: 11 }}>
                  <Tag color="blue" style={{ margin: 0 }}>National</Tag>
                  <Tag color="purple" style={{ margin: 0 }}>Regional</Tag>
                </Space>
              }
            >
              <Calendar
                fullscreen={false}
                value={calendarValue}
                onSelect={(date) => {
                  setCalendarValue(date);
                  setSelectedYear(date.year());
                  setSelectedDateStr(date.format('YYYY-MM-DD'));
                }}
                onPanelChange={(date) => {
                  setCalendarValue(date);
                  setSelectedYear(date.year());
                }}
                fullCellRender={(current, info) => {
                  if (info.type === 'date') return compactDateCellRender(current);
                  return info.originNode;
                }}
              />
            </Card>
          </Col>

          <Col xs={24} md={13} lg={15}>
            <Card
              size="small"
              title={`Marked Leave Details — ${dayjs(selectedDateStr).format('DD MMM YYYY (dddd)')}`}
              style={{ borderRadius: 12, height: '100%' }}
            >
              {selectedDateHolidays.length === 0 ? (
                <div style={{ padding: '36px 8px', textAlign: 'center', color: '#64748b' }}>
                  <CalendarOutlined style={{ fontSize: 28, marginBottom: 8, opacity: 0.4 }} />
                  <div>No Govt / Regional paid leave marked on {dayjs(selectedDateStr).format('DD MMM YYYY')}.</div>
                  <div style={{ fontSize: 12, marginTop: 4 }}>
                    {dayjs(selectedDateStr).day() === 0
                      ? 'Sunday (Weekly Off / Sunday OT rules apply)'
                      : 'Regular working day — click "Add Holiday" above to mark a holiday or paid leave.'}
                  </div>
                </div>
              ) : (
                <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                  {selectedDateHolidays.map((h) => (
                    <Card
                      key={h.id}
                      size="small"
                      style={{ borderRadius: 10, borderColor: h.isPaid ? '#86efac' : '#cbd5e1', background: '#f8fafc' }}
                      extra={
                        <Space>
                          <Switch
                            size="small"
                            checked={h.isPaid}
                            checkedChildren="Paid"
                            unCheckedChildren="Unpaid"
                            onChange={(checked) =>
                              updateHolidayMut.mutate({ id: h.id, payload: { isPaid: checked } })
                            }
                          />
                          <Button
                            size="small"
                            icon={<EditOutlined />}
                            onClick={() => openEditModal(h)}
                          >
                            Edit
                          </Button>
                          <Popconfirm
                            title="Delete this holiday?"
                            onConfirm={() => deleteHolidayMut.mutate(h.id)}
                          >
                            <Button size="small" danger icon={<DeleteOutlined />} />
                          </Popconfirm>
                        </Space>
                      }
                      title={<strong>{h.name}</strong>}
                    >
                      <Descriptions column={2} size="small">
                        <Descriptions.Item label="Category">
                          <Tag color={TYPE_COLOR[h.type] || 'blue'}>
                            {h.type === 'NATIONAL'
                              ? 'National Govt Holiday'
                              : h.type === 'FESTIVAL'
                              ? 'Regional / Festival'
                              : h.type}
                          </Tag>
                        </Descriptions.Item>
                        <Descriptions.Item label="Leave Pay Status">
                          {h.isPaid ? (
                            <Tag color="green">Paid Leave (Govt / Regional Rule)</Tag>
                          ) : (
                            <Tag color="default">Unpaid</Tag>
                          )}
                        </Descriptions.Item>
                        <Descriptions.Item label="Optional Working">
                          {h.isOptionalWorking ? <Tag color="gold">Optional</Tag> : 'No'}
                        </Descriptions.Item>
                        <Descriptions.Item label="Holiday OT">
                          {h.allowOvertime ? `${h.overtimeMultiplier}x Multiplier` : 'Not Allowed'}
                        </Descriptions.Item>
                        {h.description && (
                          <Descriptions.Item label="Details" span={2}>
                            {h.description}
                          </Descriptions.Item>
                        )}
                      </Descriptions>
                    </Card>
                  ))}
                </Space>
              )}
            </Card>
          </Col>
        </Row>

        {/* Holiday & Paid Leave Table */}
        <Table
          rowKey="id"
          loading={holidaysLoading}
          dataSource={yearHolidays}
          pagination={{ pageSize: 12 }}
          columns={[
            {
              title: 'Date',
              dataIndex: 'date',
              render: (d: string) => dayjs(d).format('DD MMM YYYY (ddd)'),
            },
            {
              title: 'Holiday / Paid Leave Name',
              dataIndex: 'name',
              render: (n: string, r: HolidayRecord) => (
                <div>
                  <strong>{n}</strong>
                  {r.description && (
                    <div style={{ fontSize: 11, color: '#64748b' }}>{r.description}</div>
                  )}
                </div>
              ),
            },
            {
              title: 'Category',
              dataIndex: 'type',
              render: (t: string) => (
                <Tag color={TYPE_COLOR[t] || 'blue'}>
                  {t === 'NATIONAL'
                    ? 'National Govt'
                    : t === 'FESTIVAL'
                    ? 'Regional Festival'
                    : t}
                </Tag>
              ),
            },
            {
              title: 'Paid Leave',
              dataIndex: 'isPaid',
              render: (v: boolean, r: HolidayRecord) => (
                <Switch
                  size="small"
                  checked={v}
                  checkedChildren="Paid"
                  unCheckedChildren="Unpaid"
                  onChange={(checked) =>
                    updateHolidayMut.mutate({ id: r.id, payload: { isPaid: checked } })
                  }
                />
              ),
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
              render: (_: any, r: HolidayRecord) => (
                <Space>
                  <Button
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => openEditModal(r)}
                  />
                  <Popconfirm
                    title="Delete holiday?"
                    onConfirm={() => deleteHolidayMut.mutate(r.id)}
                  >
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* Add / Edit Holiday Modal */}
      <Modal
        title={editingHoliday ? 'Edit Government / Regional Holiday' : 'Add Government / Regional Paid Holiday'}
        open={holidayModal}
        onCancel={() => {
          setHolidayModal(false);
          setEditingHoliday(null);
        }}
        onOk={async () => {
          const v = await holidayForm.validateFields();
          const payload = {
            ...v,
            date: v.date.format('YYYY-MM-DD'),
          };
          if (editingHoliday) {
            updateHolidayMut.mutate({ id: editingHoliday.id, payload });
          } else {
            createHolidayMut.mutate(payload);
          }
        }}
        confirmLoading={createHolidayMut.isPending || updateHolidayMut.isPending}
      >
        <Form
          form={holidayForm}
          layout="vertical"
          initialValues={{ type: 'FESTIVAL', isPaid: true, allowOvertime: true, overtimeMultiplier: 1 }}
        >
          <Form.Item name="name" label="Holiday / Paid Leave Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Pongal / Republic Day / Deepavali" />
          </Form.Item>
          <Form.Item name="date" label="Date" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="type" label="Holiday Category">
            <Select
              options={[
                { value: 'NATIONAL', label: 'National Government Holiday' },
                { value: 'FESTIVAL', label: 'Regional / Festival Holiday' },
                { value: 'COMPANY', label: 'Company Holiday' },
                { value: 'WEEKLY', label: 'Weekly Holiday' },
                { value: 'OPTIONAL', label: 'Optional Working Holiday' },
              ]}
            />
          </Form.Item>
          <Form.Item name="description" label="Details / Rule Notes">
            <Input placeholder="e.g. Tamil Nadu Regional Paid Holiday" />
          </Form.Item>
          <Form.Item name="isPaid" label="Paid Leave (No Salary Deduction)" valuePropName="checked">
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
    </div>
  );
};

export default HolidayFestivalPage;
