import React, { useState } from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Empty,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import { CalculatorOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useQuery } from '@tanstack/react-query';
import { useEmployeeSalaryCalculation } from '../hooks/useHrRules';
import { hrRulesApi } from '../api/hrRulesApi';
import { getAllStaff } from '../../staff/staff.service';

const { Title, Text } = Typography;

const SalaryCalculationPage: React.FC = () => {
  const [staffId, setStaffId] = useState<string | undefined>();
  const [month, setMonth] = useState<string>(dayjs().format('YYYY-MM'));

  const { data: staffList = [] } = useQuery({
    queryKey: ['staff-list-active'],
    queryFn: () => getAllStaff({ status: 'active' }),
  });

  const { data, isLoading, refetch } = useEmployeeSalaryCalculation(staffId, month);

  const { data: logs = [], isLoading: logsLoading } = useQuery({
    queryKey: ['hr-rules', 'salary-logs', month, staffId],
    queryFn: () => hrRulesApi.getSalaryLogs(month, staffId),
    enabled: Boolean(month),
  });

  const calc = data?.calculation;

  return (
    <div style={{ padding: 4 }}>
      <Card
        title={
          <Space>
            <CalculatorOutlined />
            <Title level={4} style={{ margin: 0 }}>
              Employee Salary Calculation & Rule Breakdown
            </Title>
          </Space>
        }
        extra={
          staffId && (
            <Button icon={<ReloadOutlined />} onClick={() => refetch()} loading={isLoading}>
              Recalculate
            </Button>
          )
        }
      >
        <Space wrap style={{ marginBottom: 20 }}>
          <Select
            showSearch
            placeholder="Select Employee"
            style={{ width: 300 }}
            optionFilterProp="label"
            value={staffId}
            onChange={setStaffId}
            options={(Array.isArray(staffList) ? staffList : []).map((s: any) => ({
              value: s.id,
              label: `${s.name} (${s.employeeId})`,
            }))}
          />
          <DatePicker.MonthPicker
            value={dayjs(month)}
            onChange={(d) => d && setMonth(d.format('YYYY-MM'))}
            allowClear={false}
          />
        </Space>

        {!staffId ? (
          <Empty description="Select an employee to view their detailed salary calculation" />
        ) : isLoading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin size="large" />
          </div>
        ) : !calc ? (
          <Empty description="No salary calculation data available" />
        ) : (
          <>
            <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
              <Col xs={24} sm={12} md={6}>
                <Card size="small">
                  <Statistic title="Per-Day Salary" value={calc.perDaySalary} prefix="₹" />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card size="small">
                  <Statistic title="Per-Hour Salary" value={calc.perHourSalary} prefix="₹" />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card size="small">
                  <Statistic title="Total Salary (Gross)" value={calc.totalSalary} prefix="₹" />
                </Card>
              </Col>
              <Col xs={24} sm={12} md={6}>
                <Card size="small">
                  <Statistic
                    title="Net Payable Salary"
                    value={calc.netPayableSalary}
                    prefix="₹"
                    valueStyle={{ color: '#059669', fontWeight: 700 }}
                  />
                </Card>
              </Col>
            </Row>

            <Descriptions bordered size="small" column={{ xs: 1, sm: 2, md: 3 }} style={{ marginBottom: 20 }}>
              <Descriptions.Item label="Employee">
                {data.staff.name} ({data.staff.employeeId})
              </Descriptions.Item>
              <Descriptions.Item label="Applied Policy">
                <Tag color={calc.policyApplied === 'SPECIAL_8H_CAP' ? 'purple' : 'blue'}>
                  {calc.policyApplied}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Total Regular Hours">{calc.totalRegularHours} hrs</Descriptions.Item>
              <Descriptions.Item label="Grace Period Used (Month)">
                <strong>{calc.totalQualifyingDeviationMinutes || 0} / 60 mins</strong>{' '}
                <Tag color={calc.graceBonusEligible ? 'green' : 'red'}>
                  {calc.graceBonusEligible
                    ? `${Math.max(0, 60 - Number(calc.totalQualifyingDeviationMinutes || 0))} mins left`
                    : 'Limit Exceeded'}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Festival Carry-Forward">{calc.festivalAdjustmentHours} hrs</Descriptions.Item>
              <Descriptions.Item label="Regular Overtime">
                {calc.regularOvertimeHours} hrs (₹{calc.regularOvertimeAmount})
              </Descriptions.Item>
              <Descriptions.Item label="Sunday Overtime">
                {calc.sundayOvertimeHours} hrs (₹{calc.sundayOvertimeAmount})
              </Descriptions.Item>
              <Descriptions.Item label="Holiday Salary / OT">
                ₹{calc.holidaySalary} ({calc.holidayOvertimeHours} OT hrs)
              </Descriptions.Item>
              <Descriptions.Item label="Leave Deductions">₹{calc.leaveDeductions}</Descriptions.Item>
              <Descriptions.Item label="Total Deductions">₹{calc.totalDeductions}</Descriptions.Item>
            </Descriptions>

            <Title level={5}>Detailed Calculation Breakdown</Title>
            <Table
              rowKey="component"
              dataSource={calc.explanationBreakdown}
              pagination={false}
              size="small"
              style={{ marginBottom: 24 }}
              columns={[
                { title: 'Component', dataIndex: 'component', render: (v: string) => <strong>{v}</strong> },
                { title: 'Calculation Formula / Rule', dataIndex: 'formula' },
                {
                  title: 'Amount',
                  dataIndex: 'amount',
                  align: 'right' as const,
                  render: (v: number) => (
                    <Text strong style={{ color: v < 0 ? '#dc2626' : '#059669' }}>
                      {v < 0 ? `-₹${Math.abs(v).toLocaleString('en-IN')}` : `₹${v.toLocaleString('en-IN')}`}
                    </Text>
                  ),
                },
              ]}
            />

            <Title level={5}>Audit & Calculation Logs</Title>
            <Table
              rowKey="id"
              loading={logsLoading}
              dataSource={logs}
              size="small"
              pagination={{ pageSize: 5 }}
              columns={[
                { title: 'Timestamp', dataIndex: 'createdAt', render: (d: string) => dayjs(d).format('DD MMM YYYY HH:mm') },
                { title: 'Action', dataIndex: 'action', render: (a: string) => <Tag>{a}</Tag> },
                { title: 'Policy', dataIndex: 'policyType' },
                { title: 'Performed By', dataIndex: 'performedBy', render: (v: string) => v || 'system' },
              ]}
            />
          </>
        )}
      </Card>
    </div>
  );
};

export default SalaryCalculationPage;
