import React, { useEffect, useState } from "react";

/**
 * Delays showing skeleton UI to prevent flashing on very fast (<150ms) responses.
 */
export const useDelayedLoading = (isLoading, delayMs = 150) => {
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setShowSkeleton(false);
      return;
    }
    const timer = setTimeout(() => setShowSkeleton(true), delayMs);
    return () => clearTimeout(timer);
  }, [isLoading, delayMs]);

  return showSkeleton;
};

export const SkeletonBox = ({ className = "", style = {} }) => (
  <div className={`kodex-skeleton ${className}`} style={style} aria-hidden="true" />
);

export const SkeletonCard = ({ children, className = "" }) => (
  <div
    className={`bg-white rounded-2xl border border-[#E6ECF5] p-5 ${className}`}
    style={{ boxShadow: "0 4px 16px rgba(18, 59, 112, 0.04)" }}
  >
    {children}
  </div>
);

export const DashboardSkeleton = () => (
  <div className="space-y-6">
    {/* Header */}
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="space-y-2">
        <SkeletonBox className="h-7 w-64 rounded-lg" />
        <SkeletonBox className="h-4 w-80 rounded-md" />
      </div>
      <div className="flex gap-3">
        <SkeletonBox className="h-10 w-36 rounded-xl" />
        <SkeletonBox className="h-10 w-32 rounded-xl" />
      </div>
    </div>

    {/* KPI Cards */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[0, 1, 2, 3].map((i) => (
        <SkeletonCard key={i}>
          <div className="flex items-center justify-between mb-3">
            <SkeletonBox className="h-4 w-28 rounded-md" />
            <SkeletonBox className="h-9 w-9 rounded-xl" />
          </div>
          <SkeletonBox className="h-8 w-24 rounded-lg mb-2" />
          <SkeletonBox className="h-3 w-32 rounded-md" />
        </SkeletonCard>
      ))}
    </div>

    {/* Charts & Activity */}
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <SkeletonCard className="lg:col-span-2">
        <div className="flex items-center justify-between mb-5">
          <SkeletonBox className="h-5 w-44 rounded-md" />
          <SkeletonBox className="h-8 w-28 rounded-lg" />
        </div>
        <SkeletonBox className="h-56 w-full rounded-xl" />
      </SkeletonCard>
      <SkeletonCard>
        <SkeletonBox className="h-5 w-36 rounded-md mb-4" />
        <div className="space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <SkeletonBox className="h-9 w-9 rounded-full shrink-0" />
              <div className="flex-1 space-y-1.5">
                <SkeletonBox className="h-3.5 w-3/4 rounded-md" />
                <SkeletonBox className="h-3 w-1/2 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </SkeletonCard>
    </div>
  </div>
);

export const TablePageSkeleton = ({ kpiCount = 4, rows = 6 }) => (
  <div className="space-y-5">
    {/* Page Header */}
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="space-y-2">
        <SkeletonBox className="h-7 w-60 rounded-lg" />
        <SkeletonBox className="h-4 w-72 rounded-md" />
      </div>
      <div className="flex gap-3">
        <SkeletonBox className="h-10 w-36 rounded-xl" />
        <SkeletonBox className="h-10 w-36 rounded-xl" />
      </div>
    </div>

    {/* KPI Strip */}
    {kpiCount > 0 && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: kpiCount }).map((_, i) => (
          <SkeletonCard key={i}>
            <div className="flex items-center gap-3">
              <SkeletonBox className="h-11 w-11 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2">
                <SkeletonBox className="h-3.5 w-24 rounded-md" />
                <SkeletonBox className="h-6 w-16 rounded-md" />
              </div>
            </div>
          </SkeletonCard>
        ))}
      </div>
    )}

    {/* Filter Bar */}
    <SkeletonCard className="p-4">
      <div className="flex flex-wrap gap-3">
        <SkeletonBox className="h-9 w-56 rounded-xl" />
        <SkeletonBox className="h-9 w-36 rounded-xl" />
        <SkeletonBox className="h-9 w-36 rounded-xl" />
        <SkeletonBox className="h-9 w-28 rounded-xl" />
      </div>
    </SkeletonCard>

    {/* Table */}
    <SkeletonCard>
      <div className="space-y-3">
        <div className="grid grid-cols-6 gap-4 pb-3 border-b border-[#E6ECF5]">
          {[0, 1, 2, 3, 4, 5].map((c) => (
            <SkeletonBox key={c} className="h-4 w-full rounded-md" />
          ))}
        </div>
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="grid grid-cols-6 gap-4 py-2.5 border-b border-[#F1F5F9] last:border-b-0 items-center">
            <div className="flex items-center gap-2.5">
              <SkeletonBox className="h-8 w-8 rounded-full shrink-0" />
              <SkeletonBox className="h-4 w-24 rounded-md" />
            </div>
            <SkeletonBox className="h-4 w-20 rounded-md" />
            <SkeletonBox className="h-4 w-24 rounded-md" />
            <SkeletonBox className="h-6 w-16 rounded-full" />
            <SkeletonBox className="h-4 w-20 rounded-md" />
            <SkeletonBox className="h-8 w-20 rounded-lg" />
          </div>
        ))}
      </div>
    </SkeletonCard>
  </div>
);

export const FormModalSkeleton = () => (
  <div className="space-y-4 py-2">
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="space-y-1.5">
          <SkeletonBox className="h-3.5 w-24 rounded-md" />
          <SkeletonBox className="h-10 w-full rounded-xl" />
        </div>
      ))}
    </div>
    <div className="space-y-1.5">
      <SkeletonBox className="h-3.5 w-32 rounded-md" />
      <SkeletonBox className="h-20 w-full rounded-xl" />
    </div>
  </div>
);

export const PageSuspenseSkeleton = () => <TablePageSkeleton kpiCount={4} rows={5} />;
