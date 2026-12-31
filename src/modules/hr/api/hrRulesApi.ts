import axios from '../../../utils/axios';

export interface WorkingDaysConfig {
  weeklyOffDays: string[];
  monthlyOverrides: Record<string, number>;
  updatedBy?: string | null;
  updatedAt?: string | null;
}

export interface HrSettingsConfig {
  id?: string;
  key: string;
  gracePeriodMinutes: number;
  graceBonusAmount: number;
  regularShiftHours: number;
  regularOvertimeEnabled: boolean;
  regularOvertimeRateMultiplier: number;
  sundayOtThresholdHours: number;
  sundayOtPayableHours: number;
  sundayOtExtraHoursPolicy: 'CAP_AT_PAYABLE' | 'ADD_EXTRA' | 'CAP_AT_MAX';
  sundayOtMaxPayableHours: number | null;
  festivalCarryForwardEnabled: boolean;
  holidayOtMultiplier: number;
  paidHolidayRegularPay: boolean;
  timezone: string;
  workingDaysPerMonth: number;
  specialEmployeeIds: string[];
}

export interface HolidayRecord {
  id: string;
  name: string;
  date: string;
  type: 'NATIONAL' | 'FESTIVAL' | 'COMPANY' | 'WEEKLY' | 'OPTIONAL';
  isPaid: boolean;
  isOptionalWorking: boolean;
  allowOvertime: boolean;
  overtimeMultiplier: number;
  description?: string;
}

export interface FestivalAdjustmentRecord {
  id: string;
  festivalName: string;
  festivalDate: string;
  nextWorkingDate: string;
  normalHours: number;
  earlyDepartureHours: number;
  festivalDayRequiredHours: number;
  nextDayRequiredHours: number;
  appliesToAll: boolean;
  department?: string;
  isApplied: boolean;
  appliedAt?: string;
  notes?: string;
  employees?: Array<{ id: string; staffId: string; staff?: { employeeId: string; name: string; department?: string } }>;
}

export interface OvertimeRecord {
  id: string;
  staffId: string;
  date: string;
  month: string;
  type: 'REGULAR' | 'SUNDAY' | 'HOLIDAY';
  actualHours: number;
  payableHours: number;
  hourlyRate: number;
  amount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';
  isPaid: boolean;
  notes?: string;
  staff?: { id: string; employeeId: string; name: string; department?: string; designation?: string };
}

export interface SalaryCalculationResponse {
  transaction: any;
  calculation: {
    staffId: string;
    employeeId: string;
    policyApplied: 'STANDARD' | 'SPECIAL_8H_CAP';
    perDaySalary: number;
    perHourSalary: number;
    totalRegularHours: number;
    regularSalary: number;
    totalQualifyingDeviationMinutes: number;
    graceBonusEligible: boolean;
    graceBonus: number;
    festivalAdjustmentHours: number;
    regularOvertimeHours: number;
    regularOvertimeAmount: number;
    sundayOvertimeHours: number;
    sundayOvertimeAmount: number;
    holidayOvertimeHours: number;
    holidaySalary: number;
    leaveDeductions: number;
    otherDeductions: number;
    totalSalary: number;
    totalDeductions: number;
    netPayableSalary: number;
    explanationBreakdown: Array<{ component: string; formula: string; amount: number }>;
  };
  staff: { id: string; employeeId: string; name: string; department?: string; designation?: string };
  approvedLeavesCount: number;
}

export const hrRulesApi = {
  getSettings: async (): Promise<HrSettingsConfig> => {
    const res = await axios.get('/hr/rules/settings');
    return res.data;
  },
  updateSettings: async (payload: Partial<HrSettingsConfig>): Promise<HrSettingsConfig> => {
    const res = await axios.put('/hr/rules/settings', payload);
    return res.data;
  },
  getEmployeePolicies: async () => {
    const res = await axios.get('/hr/rules/employee-policies');
    return res.data;
  },
  toggleSpecialSundayOt: async (staffId: string, sundayOtExplicitlyEnabled: boolean) => {
    const res = await axios.put(`/hr/rules/special-policy/${staffId}/sunday-ot`, {
      sundayOtExplicitlyEnabled,
    });
    return res.data;
  },
  getHolidays: async (month?: string): Promise<HolidayRecord[]> => {
    const res = await axios.get('/hr/rules/holidays', { params: month ? { month } : undefined });
    return res.data;
  },
  createHoliday: async (payload: Partial<HolidayRecord>) => {
    const res = await axios.post('/hr/rules/holidays', payload);
    return res.data;
  },
  updateHoliday: async (id: string, payload: Partial<HolidayRecord>) => {
    const res = await axios.put(`/hr/rules/holidays/${id}`, payload);
    return res.data;
  },
  deleteHoliday: async (id: string) => {
    const res = await axios.delete(`/hr/rules/holidays/${id}`);
    return res.data;
  },
  getFestivalAdjustments: async (): Promise<FestivalAdjustmentRecord[]> => {
    const res = await axios.get('/hr/rules/festival-adjustments');
    return res.data;
  },
  createFestivalAdjustment: async (payload: any) => {
    const res = await axios.post('/hr/rules/festival-adjustments', payload);
    return res.data;
  },
  getOvertimeRecords: async (params?: { month?: string; staffId?: string; type?: string; status?: string }): Promise<OvertimeRecord[]> => {
    const res = await axios.get('/hr/rules/overtime', { params });
    return res.data;
  },
  syncOvertimeFromEssl: async (month?: string, staffId?: string) => {
    const res = await axios.post('/hr/rules/overtime/sync-essl', null, {
      params: { ...(month && { month }), ...(staffId && { staffId }) },
    });
    return res.data;
  },
  createOvertimeRecord: async (payload: any) => {
    const res = await axios.post('/hr/rules/overtime', payload);
    return res.data;
  },
  approveOvertime: async (id: string) => {
    const res = await axios.put(`/hr/rules/overtime/${id}/approve`);
    return res.data;
  },
  rejectOvertime: async (id: string, reason: string) => {
    const res = await axios.put(`/hr/rules/overtime/${id}/reject`, { reason });
    return res.data;
  },
  calculateEmployeeSalary: async (staffId: string, month: string): Promise<SalaryCalculationResponse> => {
    const res = await axios.get(`/hr/rules/salary-calculation/${staffId}/${month}`);
    return res.data;
  },
  getSalaryLogs: async (month?: string, staffId?: string) => {
    const res = await axios.get('/hr/rules/salary-calculation/logs', {
      params: { ...(month && { month }), ...(staffId && { staffId }) },
    });
    return res.data;
  },
  getDashboardMetrics: async (month?: string) => {
    const res = await axios.get('/hr/rules/dashboard-metrics', {
      params: month ? { month } : undefined,
    });
    return res.data;
  },
};
