import React, { useState, useEffect, Suspense, lazy } from "react";
import Sidebar from "../components/Sidebar";
import { Avatar, Dropdown, Modal, Spin } from "antd";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  UserOutlined,
  LogoutOutlined,
  SettingOutlined,
} from "@ant-design/icons";

const StaffManagementPage = lazy(() => import("../modules/staff/pages/StaffManagementPage"));
const AdminSettings = lazy(() => import("./AdminSettings"));

const HRDashboardPage = lazy(() => import("../modules/hr/pages/HRDashboardPage"));
const AttendancePage = lazy(() => import("../modules/hr/pages/AttendancePage"));
const LeaveManagementPage = lazy(() => import("../modules/hr/pages/LeaveManagementPage"));
const PermissionPage = lazy(() => import("../modules/hr/pages/PermissionPage"));
const PFESIPage = lazy(() => import("../modules/hr/pages/PFESIPage"));
const ESSLSyncPage = lazy(() => import("../modules/hr/pages/ESSLSyncPage"));
const PayrollPage = lazy(() => import("../modules/hr/pages/PayrollPage"));
const PayslipPage = lazy(() => import("../modules/hr/pages/PayslipPage"));
const BonusManagementPage = lazy(() => import("../modules/hr/pages/BonusManagementPage"));
const ShiftManagementPage = lazy(() => import("../modules/hr/pages/ShiftManagementPage"));
const AdvanceRequestPage = lazy(() => import("../modules/hr/pages/AdvanceRequestPage"));
const SalaryAbstractPage = lazy(() => import("../modules/hr/pages/SalaryAbstractPage"));
const IncrementManagementPage = lazy(() => import("../modules/hr/pages/IncrementManagementPage"));
const OvertimeManagementPage = lazy(() => import("../modules/hr/pages/OvertimeManagementPage"));
const HolidayFestivalPage = lazy(() => import("../modules/hr/pages/HolidayFestivalPage"));
const SalaryCalculationPage = lazy(() => import("../modules/hr/pages/SalaryCalculationPage"));
const HrRulesSettingsPage = lazy(() => import("../modules/hr/pages/HrRulesSettingsPage"));
const AttendanceRulesReportPage = lazy(() => import("../modules/hr/pages/AttendanceRulesReportPage"));
const ExpenseManagementPage = lazy(() => import("../modules/hr/pages/ExpenseManagementPage"));

import { getAdminSettings } from "../modules/settings/settings.service";
import { hasPermission, PERMISSIONS, getCurrentUser } from "../utils/permissions";
import { PageSuspenseSkeleton } from "../components/Skeletons";

const Dashboard = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedKey = searchParams.get("page") || "hr-dashboard";

  const setSelectedKey = (key) => {
    setSearchParams({ page: key });
  };

  const [expandedGroups, setExpandedGroups] = useState({
    "time-group": true,
    "payroll-group": true,
    "statutory-group": true,
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminSettings, setAdminSettings] = useState(null);
  const currentUser = getCurrentUser();
  const displayName = currentUser?.name || currentUser?.email || "HR Administrator";
  const userRole = currentUser?.role || "ADMIN";
  const isTeacherOrStaffSelf = userRole === "STAFF";

  const normalizeAssetSrc = (value) => {
    if (!value) return "";
    let src = String(value).trim();
    if (!src) return "";
    if (
      src.startsWith("data:image") ||
      src.startsWith("http://") ||
      src.startsWith("https://") ||
      src.startsWith("blob:") ||
      src.startsWith("/erp/api/")
    ) {
      return src;
    }
    src = src.replace(/\\/g, "/");
    if (src.includes("uploads/")) {
      return `/erp/api/uploads/${src.split("uploads/")[1]}`;
    }
    const normalized = src.replace(/^\/+/, "");
    return `/erp/api/${normalized}`;
  };

  const companyLogo = normalizeAssetSrc(
    adminSettings?.documentAssets?.companyLogo ||
    adminSettings?.documentAssets?.schoolLogo ||
    adminSettings?.companyLogo ||
    adminSettings?.schoolLogo
  );

  const companyName =
    adminSettings?.companyName ||
    adminSettings?.schoolName ||
    "TEXTILE MANUFACTURING MILLS";

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const settings = await getAdminSettings();
        setAdminSettings(settings);
      } catch (err) {
        console.error("Failed to load settings:", err);
      }
    };
    loadSettings();

    const handleSettingsUpdated = (e) => {
      if (e?.detail) {
        setAdminSettings((prev) => ({ ...prev, ...e.detail }));
      } else {
        loadSettings();
      }
    };
    window.addEventListener("admin-settings-updated", handleSettingsUpdated);
    return () => window.removeEventListener("admin-settings-updated", handleSettingsUpdated);
  }, []);

  useEffect(() => {
    if (companyName) {
      document.title = `${companyName} | Kodex HRM`;
    }
    if (companyLogo) {
      const link = document.getElementById("app-favicon") || document.querySelector("link[rel*='icon']");
      if (link) {
        link.href = companyLogo;
      }
    }
  }, [companyName, companyLogo]);

  const canStaffAccess = hasPermission(PERMISSIONS.STAFF_READ) || userRole === "ADMIN";
  const canReadSettings = hasPermission(PERMISSIONS.SETTINGS_READ) || userRole === "ADMIN";
  const canHRAttendance = hasPermission(PERMISSIONS.HR_ATTENDANCE_READ) || isTeacherOrStaffSelf || userRole === "ADMIN";
  const canHRLeave = hasPermission(PERMISSIONS.HR_LEAVE_READ) || isTeacherOrStaffSelf || userRole === "ADMIN";
  const canHRPermission = hasPermission(PERMISSIONS.HR_PERMISSION_READ) || isTeacherOrStaffSelf || userRole === "ADMIN";
  const canHRStatutory = hasPermission(PERMISSIONS.HR_STATUTORY_READ) || userRole === "ADMIN";
  const canHRESSL = hasPermission(PERMISSIONS.HR_ESSL_READ) || userRole === "ADMIN";
  const canHRPayroll = hasPermission(PERMISSIONS.HR_PAYROLL_READ) || userRole === "ADMIN";
  const canHRAdvanceSelf = isTeacherOrStaffSelf;

  const onLogout = () => {
    Modal.confirm({
      title: "Confirm Logout",
      content: "Are you sure you want to log out of the HRMS?",
      okText: "Logout",
      okButtonProps: { danger: true },
      onOk: () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/");
      },
    });
  };

  const onUserMenuClick = ({ key }) => {
    if (key === "settings") setSelectedKey("admin-settings");
    else if (key === "logout") onLogout();
  };

  const userMenu = [
    { key: "settings", label: "Settings", icon: <SettingOutlined /> },
    { type: "divider" },
    { key: "logout", label: "Logout", icon: <LogoutOutlined />, danger: true },
  ];

  const sidebarLinks = [
    { key: "hr-dashboard", label: "HR Dashboard", icon: "space_dashboard", permission: true },
    { key: "hr-expenses", label: "Expense Management", icon: "receipt", permission: canHRPayroll },
    { key: "staff-management", label: "Staff Management", icon: "badge", permission: canStaffAccess },
    { key: "shift-management", label: "Shift Management", icon: "schedule", permission: canStaffAccess },
    {
      key: "time-group",
      label: "Time & Attendance",
      icon: "timelapse",
      permission: true,
      children: [
        { key: "hr-attendance", label: "Attendance Marking", icon: "fact_check", permission: canHRAttendance },
        { key: "hr-attendance-register", label: "Attendance & Grace Register", icon: "table_chart", permission: canHRAttendance },
        { key: "hr-leaves", label: "Leave Management", icon: "event_busy", permission: canHRLeave },
        { key: "hr-permission", label: "Permission Slips", icon: "timer", permission: canHRPermission },
        { key: "hr-holidays", label: "Holidays & Festivals", icon: "celebration", permission: canHRAttendance },
        { key: "hr-essl", label: "Biometric / ESSL", icon: "fingerprint", permission: canHRESSL },
      ],
    },
    {
      key: "payroll-group",
      label: "Payroll & Compensation",
      icon: "payments",
      permission: true,
      children: [
        { key: "hr-payroll", label: "Monthly Payroll", icon: "point_of_sale", permission: canHRPayroll },
        { key: "hr-salary-calc", label: "Salary Calculation Rules", icon: "calculate", permission: canHRPayroll },
        { key: "hr-overtime", label: "Overtime Management", icon: "more_time", permission: canHRPayroll },
        { key: "hr-payslip", label: "Payslip & Form 25B", icon: "receipt_long", permission: canHRPayroll },
        { key: "bonus-management", label: "Bonus Management", icon: "redeem", permission: canHRPayroll },
        { key: "hr-salary-abstract", label: "Salary Abstract", icon: "summarize", permission: canHRPayroll },
        { key: "hr-increment", label: "Salary Increments", icon: "trending_up", permission: canHRPayroll },
      ],
    },
    {
      key: "statutory-group",
      label: "Statutory & Benefits",
      icon: "account_balance",
      permission: true,
      children: [
        { key: "hr-pf-esi", label: "PF & ESI Management", icon: "verified_user", permission: canHRStatutory },
        { key: "hr-advance", label: "Advance Requests", icon: "request_quote", permission: canHRPayroll || canHRAdvanceSelf },
        { key: "hr-rules-settings", label: "HR Rules & Policies", icon: "tune", permission: canReadSettings },
      ],
    },
  ];

  const toggleGroup = (groupKey) => {
    setExpandedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const isChildSelected = (children) => children?.some((c) => c.key === selectedKey);

  const renderSidebarItem = (link, collapsed) => {
    if (!link.permission) return null;

    if (link.children) {
      const isExpanded = expandedGroups[link.key] || isChildSelected(link.children);
      const groupActive = isChildSelected(link.children);

      return (
        <div key={link.key} className="mb-1">
          <button
            onClick={() => toggleGroup(link.key)}
            className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 transition-all text-sm ${
              groupActive
                ? "bg-[#EAF3FF] text-[#123B70] font-semibold"
                : "text-slate-600 hover:text-[#123B70] hover:bg-[#EAF3FF]/60"
            }`}
          >
            <span className={`material-symbols-outlined text-lg ${groupActive ? "text-[#2878D0]" : "text-slate-500"}`}>
              {link.icon}
            </span>
            {!collapsed && (
              <>
                <span className="tracking-tight font-medium flex-1 text-sm">{link.label}</span>
                <span className="material-symbols-outlined text-sm text-slate-400">
                  {isExpanded ? "expand_less" : "expand_more"}
                </span>
              </>
            )}
          </button>

          {isExpanded && (
            <div className={`mt-1 space-y-0.5 border-l-2 border-[#D4E6FF] pl-2 ${collapsed ? "ml-1" : "ml-4"}`}>
              {link.children.map((child) => {
                if (!child.permission) return null;
                const isActive = selectedKey === child.key;
                return (
                  <button
                    key={child.key}
                    onClick={() => {
                      setSelectedKey(child.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg flex items-center gap-2.5 transition-all text-xs font-medium ${
                      isActive
                        ? "bg-[#123B70] text-white font-semibold"
                        : "text-slate-600 hover:text-[#123B70] hover:bg-[#EAF3FF]"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">{child.icon}</span>
                    {!collapsed && <span>{child.label}</span>}
                    {isActive && !collapsed && (
                      <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#44ddc1] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    const isActive = selectedKey === link.key;
    return (
      <button
        key={link.key}
        onClick={() => {
          setSelectedKey(link.key);
          setMobileMenuOpen(false);
        }}
        className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 transition-all text-sm mb-1 ${
          isActive
            ? "bg-[#123B70] text-white font-semibold"
            : "text-slate-600 hover:text-[#123B70] hover:bg-[#EAF3FF]"
        }`}
      >
        <span className={`text-lg material-symbols-outlined ${isActive ? "text-white" : "text-slate-500"}`}>{link.icon}</span>
        {!collapsed && <span className="font-medium">{link.label}</span>}
      </button>
    );
  };

  const renderContent = () => {
    switch (selectedKey) {
      case "dashboard":
      case "hr-dashboard":
        return <HRDashboardPage onNavigate={(key) => setSelectedKey(key)} />;
      case "staff-management":
        return <StaffManagementPage />;
      case "shift-management":
        return <ShiftManagementPage />;
      case "hr-attendance":
        return <AttendancePage selfOnly={isTeacherOrStaffSelf} />;
      case "hr-attendance-register":
        return <AttendanceRulesReportPage />;
      case "hr-leaves":
        return <LeaveManagementPage selfOnly={isTeacherOrStaffSelf} />;
      case "hr-permission":
        return <PermissionPage selfOnly={isTeacherOrStaffSelf} />;
      case "hr-holidays":
        return <HolidayFestivalPage />;
      case "hr-payroll":
        return <PayrollPage selfOnly={isTeacherOrStaffSelf} />;
      case "hr-salary-calc":
        return <SalaryCalculationPage />;
      case "hr-overtime":
        return <OvertimeManagementPage />;
      case "hr-payslip":
        return <PayslipPage />;
      case "bonus-management":
        return <BonusManagementPage />;
      case "hr-pf-esi":
        return <PFESIPage />;
      case "hr-advance":
        return <AdvanceRequestPage selfOnly={isTeacherOrStaffSelf} />;
      case "hr-rules-settings":
        return <HrRulesSettingsPage />;
      case "hr-increment":
        return <IncrementManagementPage />;
      case "hr-expenses":
        return <ExpenseManagementPage />;
      case "hr-salary-abstract":
        return <SalaryAbstractPage />;
      case "hr-essl":
        return <ESSLSyncPage />;
      case "admin-settings":
        return <AdminSettings />;
      default:
        return <HRDashboardPage onNavigate={(key) => setSelectedKey(key)} />;
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F7F9FC]">
      <Sidebar
        sidebarLinks={sidebarLinks}
        renderSidebarItem={renderSidebarItem}
        canReadSettings={canReadSettings}
        selectedKey={selectedKey}
        setSelectedKey={setSelectedKey}
        onLogout={onLogout}
        userRole={userRole}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        setMobileOpen={setMobileMenuOpen}
        companyLogo={companyLogo}
        companyName={companyName}
      />

      <div className={`flex-1 min-w-0 flex flex-col min-h-screen transition-all duration-200 ml-0 ${sidebarCollapsed ? "md:ml-16" : "md:ml-64"}`}>
        {/* Top Header */}
        <header className={`fixed top-0 right-0 left-0 ${sidebarCollapsed ? "md:left-16" : "md:left-64"} h-16 z-30 bg-white/95 backdrop-blur-md border-b border-[#E6ECF5] flex items-center justify-between px-4 md:px-8 transition-all duration-200`}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="md:hidden p-2 rounded-lg text-[#123B70] hover:bg-[#EAF3FF] transition-colors"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <span className="material-symbols-outlined text-xl">menu</span>
            </button>
            {companyLogo && (
              <img
                src={companyLogo}
                alt="Company Logo"
                className="w-9 h-9 rounded-lg object-contain bg-slate-50 border border-slate-200 p-0.5 shadow-xs"
              />
            )}
            <div>
              <span className="text-[11px] uppercase tracking-wider font-extrabold text-[#2878D0]">
                {companyName}
              </span>
              <div className="text-sm font-bold text-[#123B70] truncate">
                {sidebarLinks.flatMap(l => l.children ? l.children : [l]).find(l => l.key === selectedKey)?.label || "HR Management"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-[#123B70]">{displayName}</div>
              <div className="text-[10px] uppercase font-bold text-[#2878D0] tracking-wider">{userRole}</div>
            </div>

            <Dropdown menu={{ items: userMenu, onClick: onUserMenuClick }} trigger={["click"]} placement="bottomRight">
              <Avatar
                size={38}
                style={{ backgroundColor: "#123B70", color: "#ffffff", fontWeight: 700, cursor: "pointer" }}
                icon={<UserOutlined />}
              >
                {displayName.charAt(0).toUpperCase()}
              </Avatar>
            </Dropdown>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-3 md:p-5 mt-16 max-w-[1600px] mx-auto w-full flex flex-col justify-between">
          <div className="kodex-content-enter">
            <Suspense fallback={<PageSuspenseSkeleton />}>
              {renderContent()}
            </Suspense>
          </div>
          <footer className="mt-6 pt-4 pb-2 border-t border-[#E6ECF5] text-center text-xs text-slate-500">
            <p className="font-semibold text-[#123B70]">Kodex HRM — Developed by Kodex Infosolutions</p>
            <p className="text-[11px] text-slate-400 mt-1">© 2026 Kodex Infosolutions. All Rights Reserved.</p>
          </footer>
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
