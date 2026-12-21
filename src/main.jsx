
import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import 'antd/dist/reset.css';
import './index.css';
import { PermissionsProvider } from './context/PermissionsContext';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 120_000,
      gcTime: 300_000,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#123B70',
          colorInfo: '#2878D0',
          colorLink: '#2878D0',
          colorBgLayout: '#F7F9FC',
          colorBgContainer: '#FFFFFF',
          colorBorderSecondary: '#E6ECF5',
          borderRadius: 10,
          borderRadiusLG: 16,
          fontFamily: "'Public Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        },
        components: {
          Card: {
            borderRadiusLG: 16,
            boxShadowTertiary: '0 4px 16px rgba(18, 59, 112, 0.05)',
          },
          Table: {
            headerBg: '#F4F7FB',
            headerColor: '#123B70',
            rowHoverBg: '#F5F9FF',
            borderColor: '#E6ECF5',
          },
          Button: {
            borderRadius: 10,
            controlHeight: 38,
          },
          Input: {
            borderRadius: 10,
          },
          Select: {
            borderRadius: 10,
          },
          Modal: {
            borderRadiusLG: 16,
          },
        },
      }}
    >
      <QueryClientProvider client={queryClient}>
        <PermissionsProvider>
          <App />
        </PermissionsProvider>
      </QueryClientProvider>
    </ConfigProvider>
  </React.StrictMode>,
)