import React, { useEffect } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { SaveOutlined, SettingOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEmployeePolicies, useHrSettings, useUpdateHrSettings } from '../hooks/useHrRules';
import { hrRulesApi } from '../api/hrRulesApi';
import { getAllStaff } from '../../staff/staff.service';

const { Title, Text } = Typography;

const HrRulesSettingsPage: React.FC = () => {
  const qc = useQueryClient();
  const [form] = Form.useForm();
  const { data: settings, isLoading } = useHrSettings();
  const { data: employeePolicies = [] } = useEmployeePolicies();
  const updateMut = useUpdateHrSettings();

  const { data: staffList = [] } = useQuery({
    queryKey: ['staff-list-active'],
    queryFn: () => getAllStaff({ status: 'active' }),
  });

  const toggleSundayOtMut = useMutation({
    mutationFn: ({ staffId, enabled }: { staffId: string; enabled: boolean }) =>
      hrRulesApi.toggleSpecialSundayOt(staffId, enabled),
    onSuccess: () => {
      message.success('Updated Sunday OT setting for special employee');
      qc.invalidateQueries({ queryKey: ['hr-rules', 'employee-policies'] });
    },
    onError: (err: any) => message.error(err?.response?.data?.message || 'Update failed'),
  });

  useEffect(() => {
    if (settings) {
      form.setFieldsValue(settings);
    }
  }, [settings, form]);

  const onFinish = (values: any) => {
    if (Array.isArray(values.specialEmployeeIds) && values.specialEmployeeIds.length > 4) {
      message.error('You can select at most 4 employees for the Special 8-Hour Cap Policy');
      return;
    }
    updateMut.mutate(values, {
      onSuccess: () => message.success('HR Rules & Settings saved to database'),
      onError: (err: any) => message.error(err?.response?.data?.message || 'Failed to save HR settings'),
    });
  };

  return (
    <div style={{ padding: 4 }}>
      <Card
        title={
          <Space>
            <SettingOutlined />
            <Title level={4} style={{ margin: 0 }}>
              Centralized HR Rules & Policy Configuration
            </Title>
          </Space>
        }
      >
        <Spin spinning={isLoading}>
          <Form form={form} layout="vertical" onFinish={onFinish}>
            <Divider orientation="left">Grace Period & Attendance Bonus</Divider>
            <Row gutter={16}>
              <Col xs={24} md={8}>
                <Form.Item name="gracePeriodMinutes" label="Grace Period Allowance (Minutes)" rules={[{ required: true }]}>
                  <InputNumber min={0} max={240} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="graceBonusAmount" label="Grace Bonus Amount (₹)" rules={[{ required: true }]}>
                  <InputNumber min={0} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item name="regularShiftHours" label="Regular Shift Hours" rules={[{ required: true }]}>
                  <InputNumber min={1} max={16} step={0.5} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>

            <Divider orientation="left">Regular & Sunday Overtime Rules</Divider>
            <Row gutter={16}>
              <Col xs={24} md={6}>
                <Form.Item name="regularOvertimeEnabled" label="Regular Overtime Enabled" valuePropName="checked">
                  <Switch />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="regularOvertimeRateMultiplier" label="Regular OT Multiplier">
                  <InputNumber min={0.5} max={3} step={0.25} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="sundayOtThresholdHours" label="Sunday OT Threshold (Hours)">
                  <InputNumber min={1} max={12} step={0.5} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="sundayOtPayableHours" label="Sunday OT Payable at Threshold">
                  <InputNumber min={1} max={16} step={0.5} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="sundayOtExtraHoursPolicy" label="Sunday > Threshold Additional Hours Policy">
                  <Select
                    options={[
                      { value: 'ADD_EXTRA', label: 'Add extra hours above threshold (8h + extra)' },
                      { value: 'CAP_AT_PAYABLE', label: 'Cap strictly at configured payable hours (8h)' },
                      { value: 'CAP_AT_MAX', label: 'Add extra up to Max Payable Hours cap' },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="sundayOtMaxPayableHours" label="Sunday OT Max Cap (Optional)">
                  <InputNumber min={1} max={24} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="workingDaysPerMonth" label="Working Days / Month">
                  <InputNumber min={1} max={31} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>

            <Divider orientation="left">Festival & Holiday Policies</Divider>
            <Row gutter={16}>
              <Col xs={24} md={6}>
                <Form.Item name="festivalCarryForwardEnabled" label="Festival Carry-Forward Enabled" valuePropName="checked">
                  <Switch />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="paidHolidayRegularPay" label="Paid Holiday Regular Pay" valuePropName="checked">
                  <Switch />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="holidayOtMultiplier" label="Holiday OT Multiplier">
                  <InputNumber min={0} step={0.5} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={6}>
                <Form.Item name="timezone" label="Timezone">
                  <Input />
                </Form.Item>
              </Col>
            </Row>

            <Divider orientation="left">Special 8-Hour Cap Policy (Only 4 Selected Employees)</Divider>
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 12 }}
              message="Only the explicitly selected employees (maximum 4) receive actual-hours pay capped at 8h/day with no overtime."
            />
            <Form.Item
              name="specialEmployeeIds"
              label="Assigned Special Employee IDs (Max 4)"
            >
              <Select
                mode="multiple"
                maxCount={4}
                showSearch
                optionFilterProp="label"
                placeholder="Select up to 4 employees"
                options={(Array.isArray(staffList) ? staffList : []).map((s: any) => ({
                  value: s.id,
                  label: `${s.name} (${s.employeeId}) — ${s.designation}`,
                }))}
              />
            </Form.Item>

            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={updateMut.isPending}
            >
              Save HR Rules Configuration
            </Button>
          </Form>
        </Spin>

        {employeePolicies.length > 0 && (
          <>
            <Divider orientation="left">Assigned Special Policy Employees — Sunday OT Override</Divider>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={employeePolicies}
              columns={[
                {
                  title: 'Employee',
                  render: (_: any, r: any) => `${r.staff?.name} (${r.staff?.employeeId})`,
                },
                {
                  title: 'Policy',
                  render: (_: any, r: any) => <Tag color="purple">{r.policy?.code}</Tag>,
                },
                {
                  title: 'Explicit Sunday OT Enabled',
                  render: (_: any, r: any) => (
                    <Switch
                      checked={Boolean(r.sundayOtExplicitlyEnabled)}
                      onChange={(checked) =>
                        toggleSundayOtMut.mutate({ staffId: r.staffId, enabled: checked })
                      }
                    />
                  ),
                },
              ]}
            />
          </>
        )}
      </Card>
    </div>
  );
};

export default HrRulesSettingsPage;
