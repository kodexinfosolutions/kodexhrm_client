import React from "react";

const Sidebar = ({
  sidebarLinks = [],
  renderSidebarItem,
  canReadSettings,
  selectedKey,
  setSelectedKey,
  onLogout,
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
  companyLogo,
  companyName,
}) => {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-[#123B70]/25 backdrop-blur-xs z-40 md:hidden"
          onClick={() => setMobileOpen?.(false)}
        />
      )}
      <aside
        className={`h-screen ${collapsed ? "w-16" : "w-64"} fixed left-0 top-0 overflow-y-auto bg-white text-[#0F172A] flex flex-col py-5 z-50 border-r border-[#E6ECF5] transition-all duration-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
        style={{ boxShadow: "4px 0 20px rgba(18, 59, 112, 0.04)" }}
      >
        <div className={`mb-6 flex items-center justify-between ${collapsed ? "px-2" : "px-4"}`}>
          <div className={collapsed ? "hidden" : "block min-w-0 flex-1 pr-2"}>
            <div className="flex items-center gap-2.5">
              {companyLogo ? (
                <img
                  src={companyLogo}
                  alt={companyName || "Logo"}
                  className="w-9 h-9 rounded-xl object-contain bg-[#EAF3FF] p-1 border border-[#D4E6FF] shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-xl bg-[#EAF3FF] border border-[#D4E6FF] flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[#123B70] text-2xl">precision_manufacturing</span>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h1 className="text-sm font-extrabold tracking-tight text-[#123B70] font-headline truncate" title={companyName}>
                  {companyName || "Kodex HRM"}
                </h1>
                <p className="text-[10px] font-bold tracking-wider text-[#2878D0] uppercase truncate">
                  Kodex HRM
                </p>
              </div>
            </div>
          </div>
          <button
            className="hidden md:flex p-1.5 rounded-lg text-slate-400 hover:text-[#123B70] hover:bg-[#EAF3FF] transition-colors ml-auto shrink-0"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((v) => !v)}
          >
            <span className="material-symbols-outlined text-lg">{collapsed ? "chevron_right" : "chevron_left"}</span>
          </button>
          <button
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-[#123B70] hover:bg-[#EAF3FF] transition-colors ml-auto shrink-0"
            title="Close menu"
            onClick={() => setMobileOpen?.(false)}
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {collapsed && (
          <div className="flex justify-center mb-4">
            {companyLogo ? (
              <img
                src={companyLogo}
                alt="Logo"
                className="w-8 h-8 rounded-xl object-contain bg-[#EAF3FF] p-1 border border-[#D4E6FF]"
              />
            ) : (
              <span className="material-symbols-outlined text-[#123B70] text-2xl">precision_manufacturing</span>
            )}
          </div>
        )}

        <nav className="flex-1 space-y-1 px-3">
          {sidebarLinks.map((link) => renderSidebarItem(link, collapsed))}
        </nav>

        <div className={`mt-auto pt-4 border-t border-[#E6ECF5] ${collapsed ? "mx-1" : "mx-3"} space-y-1`}>
          {canReadSettings && (
            <button
              onClick={() => {
                setSelectedKey("admin-settings");
                setMobileOpen?.(false);
              }}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl flex items-center gap-3 transition-all ${
                selectedKey === "admin-settings"
                  ? "bg-[#123B70] text-white font-semibold"
                  : "text-slate-600 hover:text-[#123B70] hover:bg-[#EAF3FF]"
              }`}
            >
              <span className="material-symbols-outlined text-xl">settings</span>
              {!collapsed && <span className="text-sm font-medium">Settings</span>}
            </button>
          )}
          <button
            onClick={onLogout}
            className="w-full text-left text-rose-600 hover:bg-rose-50 px-3.5 py-2.5 rounded-xl flex items-center gap-3 transition-all font-medium text-sm"
          >
            <span className="material-symbols-outlined text-xl">logout</span>
            {!collapsed && <span>Logout</span>}
          </button>

          {!collapsed && (
            <div className="pt-3 pb-1 text-center border-t border-[#E6ECF5] mt-2">
              <p className="text-[11px] font-medium text-slate-500 leading-tight">
                Developed by Kodex Infosolutions
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                © 2026 Kodex Infosolutions. All Rights Reserved.
              </p>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
