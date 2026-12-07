import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, InputNumber, DatePicker, Select, Tabs, Spin, message, Popconfirm } from 'antd';
import { EditOutlined, CheckCircleOutlined, CloseCircleOutlined, FileTextOutlined, DownloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import axios from '../../../utils/axios';
import { exportToCSV } from '../../../utils/exportCsv';

const IncrementManagementPage = () => {
  const [increments, setIncrements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [selectedIncrement, setSelectedIncrement] = useState(null);
  const [form] = Form.useForm();
  const [rejectForm] = Form.useForm();
  const [staffList, setStaffList] = useState([]);
  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    fetchIncrements();
    fetchStaff();
  }, []);

  const fetchIncrements = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/hr/increment/all');
      setIncrements(response.data);
    } catch (error) {
      message.error('Failed to fetch increments');
    } finally {
      setLoading(false);
    }
  };

  const fetchStaff = async () => {
    try {
      const response = await axios.get('/hr/staff-list');
      setStaffList(response.data);
    } catch (error) {
      console.error('Failed to fetch staff list');
    }
  };

  const handleStaffChange = (staffId) => {
    const selectedStaff = staffList.find((staff) => staff.id === staffId);
    form.setFieldsValue({ fromSalary: Number(selectedStaff?.salary || 0) });
  };

  const handleCreateIncrement = async (values) => {
    setActionLoading(true);
    try {
      const res = await axios.post('/hr/increment', {
        staffId: values.staffId,
        fromSalary: values.fromSalary,
        toSalary: values.toSalary,
        incrementDate: values.incrementDate.format('YYYY-MM-DD'),
        effectiveDate: values.effectiveDate.format('YYYY-MM-DD'),
        reason: values.reason,
      });
      if (res.data) {
        setIncrements((prev) => [res.data, ...prev]);
        setStaffList((prev) =>
          prev.map((s) => (s.id === values.staffId ? { ...s, salary: values.toSalary } : s)),
        );
      }
      message.success('Salary increment approved successfully');
      setModalVisible(false);
      form.resetFields();
    } catch (error) {
      message.error(error.response?.data?.message || 'Failed to create increment');
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = async (record) => {
    setActionLoading(true);
    try {
      const res = await axios.put(`/hr/increment/${record.id}/approve`, {
        notes: record.reason || '',
      });
      setIncrements((prev) =>
        prev.map((item) =>
          item.id === record.id
            ? { ...item, ...(res.data || {}), status: 'APPROVED' }
            : item,
        ),
      );
      setStaffList((prev) =>
        prev.map((s) =>
          s.id === record.staffId
            ? { ...s, salary: record.toSalary }
            : s,
        ),
      );
      message.success('Increment approved successfully');
    } catch (error) {
      message.error(error.response?.data?.message || 'Failed to approve increment');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (values) => {
    setActionLoading(true);
    try {
      const res = await axios.put(`/hr/increment/${selectedIncrement.id}/reject`, {
        rejectionReason: values.rejectionReason,
      });
      setIncrements((prev) =>
        prev.map((item) =>
          item.id === selectedIncrement.id
            ? { ...item, ...(res.data || {}), status: 'REJECTED' }
            : item,
        ),
      );
      message.success('Increment rejected successfully');
      setRejectModalVisible(false);
      rejectForm.resetFields();
    } catch (error) {
      message.error(error.response?.data?.message || 'Failed to reject increment');
    } finally {
      setActionLoading(false);
    }
  };

  const getFilteredIncrements = () => {
    if (activeTab === 'all') return increments;
    if (activeTab === 'approved') {
      return increments.filter((inc) => inc.status === 'APPROVED' || inc.status === 'APPLIED');
    }
    return increments.filter((inc) => inc.status === activeTab.toUpperCase());
  };

  const handleExportCsv = () => {
    const filtered = getFilteredIncrements();
    if (!filtered.length) {
      message.warning('No increment records available to export');
      return;
    }

    const exportRows = filtered.map((row) => ({
      'Employee ID': row.staff?.employeeId || '',
      'Staff Name': row.staff?.name || '',
      'Department': row.staff?.department || '',
      'From Salary': row.fromSalary ?? 0,
      'To Salary': row.toSalary ?? 0,
      'Increment Amount': row.incrementAmount ?? 0,
      'Increment Date': row.incrementDate ? dayjs(row.incrementDate).format('YYYY-MM-DD') : '',
      'Effective Date': row.effectiveDate ? dayjs(row.effectiveDate).format('YYYY-MM-DD') : '',
      'Reason': row.reason || '',
      'Status': row.status === 'APPLIED' ? 'APPROVED' : (row.status || ''),
    }));

    exportToCSV(exportRows, `increment_${activeTab}.csv`);
    message.success('Salary increments exported to CSV');
  };

  const columns = [
    {
      title: 'Employee ID',
      dataIndex: ['staff', 'employeeId'],
      key: 'employeeId',
      width: 120,
    },
    {
      title: 'Staff Name',
      dataIndex: ['staff', 'name'],
      key: 'name',
      width: 150,
    },
    {
      title: 'Department',
      dataIndex: ['staff', 'department'],
      key: 'department',
      width: 130,
    },
    {
      title: 'From Salary',
      dataIndex: 'fromSalary',
      key: 'fromSalary',
      render: (val) => `₹${val?.toLocaleString('en-IN') || 0}`,
      width: 120,
    },
    {
      title: 'To Salary',
      dataIndex: 'toSalary',
      key: 'toSalary',
      render: (val) => `₹${val?.toLocaleString('en-IN') || 0}`,
      width: 120,
    },
    {
      title: 'Increment Amount',
      dataIndex: 'incrementAmount',
      key: 'incrementAmount',
      render: (val) => `₹${val?.toLocaleString('en-IN') || 0}`,
      width: 130,
    },
    {
      title: 'Effective Date',
      dataIndex: 'effectiveDate',
      key: 'effectiveDate',
      render: (val) => dayjs(val).format('DD-MMM-YYYY'),
      width: 130,
    },
    {
      title: 'Reason',
      dataIndex: 'reason',
      key: 'reason',
      render: (val) => val || '-',
      width: 180,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const displayStatus = status === 'APPLIED' ? 'APPROVED' : status;
        const colors = { PENDING: 'blue', APPROVED: 'green', REJECTED: 'red' };
        return <span style={{ color: colors[displayStatus] || 'black', fontWeight: 600 }}>{displayStatus}</span>;
      },
      width: 100,
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <div style={{ display: 'flex', gap: '8px' }}>
          {record.status === 'PENDING' && (
            <>
              <Popconfirm
                title="Approve this increment?"
                onConfirm={() => handleApprove(record)}
                okText="Approve"
                cancelText="Cancel"
              >
                <Button
                  type="primary"
                  size="small"
                  loading={actionLoading}
                  icon={<CheckCircleOutlined />}
                >
                  Approve
                </Button>
              </Popconfirm>
              <Button
                danger
                size="small"
                onClick={() => {
                  setSelectedIncrement(record);
                  setRejectModalVisible(true);
                }}
                icon={<CloseCircleOutlined />}
              >
                Reject
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <h2>Salary Increment Management</h2>
      <div style={{ display: 'flex', gap: 8, marginBottom: '16px' }}>
        <Button
          type="primary"
          onClick={() => setModalVisible(true)}
          icon={<EditOutlined />}
        >
          Create New Increment
        </Button>
        <Button
          onClick={handleExportCsv}
          icon={<DownloadOutlined />}
        >
          Export CSV
        </Button>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { label: 'All', key: 'all' },
          { label: 'Approved', key: 'approved' },
        ]}
      />

      <Spin spinning={loading}>
        <Table
          columns={columns}
          dataSource={getFilteredIncrements()}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          style={{ marginTop: '16px' }}
        />
      </Spin>

      {/* Create Increment Modal */}
      <Modal
        title="Create Salary Increment"
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          form.resetFields();
        }}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleCreateIncrement}>
          <Form.Item
            label="Staff Member"
            name="staffId"
            rules={[{ required: true, message: 'Please select a staff member' }]}
          >
            <Select placeholder="Select staff" onChange={handleStaffChange}>
              {staffList.map((staff) => (
                <Select.Option key={staff.id} value={staff.id}>
                  {staff.name} ({staff.employeeId})
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label="Current Salary"
            name="fromSalary"
            rules={[{ required: true, message: 'Please enter current salary' }]}
          >
            <InputNumber
              readOnly
              prefix="₹"
              style={{
                width: '100%',
                backgroundColor: '#f8fafc',
                border: '1px solid #d1d5db',
                borderRadius: 6,
                color: '#111827',
                fontWeight: 600,
                fontSize: 15,
                cursor: 'default',
              }}
              formatter={(v) => v ? `${Number(v).toLocaleString('en-IN')}` : ''}
              controls={false}
              tabIndex={-1}
            />
          </Form.Item>

          <Form.Item
            label="New Salary"
            name="toSalary"
            rules={[{ required: true, message: 'Please enter new salary' }]}
          >
            <InputNumber
              prefix="₹"
              style={{ width: '100%' }}
              min={0}
              controls={false}
              placeholder="0"
              formatter={(v) => v ? `${Number(v).toLocaleString('en-IN')}` : ''}
              parser={(v) => v?.replace(/[^\d]/g, '') || 0}
            />
          </Form.Item>

          <Form.Item
            label="Increment Date"
            name="incrementDate"
            rules={[{ required: true, message: 'Please select increment date' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            label="Effective From"
            name="effectiveDate"
            rules={[{ required: true, message: 'Please select effective date' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item label="Reason" name="reason">
            <Input.TextArea rows={3} placeholder="Reason for increment" />
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" block loading={actionLoading}>
              Apply Salary Increment
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      {/* Reject Modal */}
      <Modal
        title="Reject Increment"
        open={rejectModalVisible}
        onCancel={() => {
          setRejectModalVisible(false);
          rejectForm.resetFields();
        }}
        footer={null}
      >
        <Form form={rejectForm} layout="vertical" onFinish={handleReject}>
          <Form.Item
            label="Rejection Reason"
            name="rejectionReason"
            rules={[{ required: true, message: 'Please provide rejection reason' }]}
          >
            <Input.TextArea rows={3} placeholder="Reason for rejection" />
          </Form.Item>

          <Form.Item>
            <Button danger htmlType="submit" block loading={actionLoading}>
              Reject Increment
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default IncrementManagementPage;
