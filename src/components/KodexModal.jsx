import React from "react";
import { Modal } from "antd";

/**
 * Standardized Kodex HRM Modal with fixed header/footer and scrollable body.
 */
export const KodexModal = ({
  title,
  subtitle,
  children,
  width = 680,
  centered = true,
  confirmLoading = false,
  ...props
}) => (
  <Modal
    title={
      <div>
        <div className="text-base font-extrabold text-[#123B70]">{title}</div>
        {subtitle && (
          <div className="mt-0.5 text-xs font-normal text-slate-500">{subtitle}</div>
        )}
      </div>
    }
    width={width}
    centered={centered}
    confirmLoading={confirmLoading}
    maskClosable={!confirmLoading}
    closable={!confirmLoading}
    {...props}
  >
    {children}
  </Modal>
);

export const ModalSection = ({ title, children, className = "" }) => (
  <div className={`mb-4 rounded-xl border border-[#E6ECF5] bg-[#F7F9FC] p-4 ${className}`}>
    {title && (
      <h4 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#123B70]">
        {title}
      </h4>
    )}
    {children}
  </div>
);

export const ModalInfoBanner = ({ title, children, className = "" }) => (
  <div className={`mb-4 rounded-xl border border-[#D4E6FF] bg-[#EAF3FF] p-3.5 text-xs text-[#123B70] ${className}`}>
    {title && <div className="mb-1 font-bold">{title}</div>}
    {children}
  </div>
);

export default KodexModal;
