import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hrRulesApi, HrSettingsConfig } from '../api/hrRulesApi';

export const useHrSettings = () =>
  useQuery({
    queryKey: ['hr-rules', 'settings'],
    queryFn: hrRulesApi.getSettings,
  });

export const useUpdateHrSettings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<HrSettingsConfig>) => hrRulesApi.updateSettings(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr-rules', 'settings'] });
      qc.invalidateQueries({ queryKey: ['hr-rules', 'employee-policies'] });
    },
  });
};

export const useEmployeePolicies = () =>
  useQuery({
    queryKey: ['hr-rules', 'employee-policies'],
    queryFn: hrRulesApi.getEmployeePolicies,
  });

export const useHolidays = (month?: string) =>
  useQuery({
    queryKey: ['hr-rules', 'holidays', month || 'all'],
    queryFn: () => hrRulesApi.getHolidays(month),
  });

export const useFestivalAdjustments = () =>
  useQuery({
    queryKey: ['hr-rules', 'festival-adjustments'],
    queryFn: hrRulesApi.getFestivalAdjustments,
  });

export const useOvertimeRecords = (params?: { month?: string; staffId?: string; type?: string; status?: string }) =>
  useQuery({
    queryKey: ['hr-rules', 'overtime', params],
    queryFn: () => hrRulesApi.getOvertimeRecords(params),
  });

export const useHrDashboardMetrics = (month?: string) =>
  useQuery({
    queryKey: ['hr-rules', 'dashboard-metrics', month],
    queryFn: () => hrRulesApi.getDashboardMetrics(month),
  });

export const useEmployeeSalaryCalculation = (staffId?: string, month?: string) =>
  useQuery({
    queryKey: ['hr-rules', 'salary-calculation', staffId, month],
    queryFn: () => hrRulesApi.calculateEmployeeSalary(staffId!, month!),
    enabled: Boolean(staffId && month),
  });
