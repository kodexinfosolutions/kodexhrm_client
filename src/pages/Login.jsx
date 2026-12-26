import { useEffect, useState } from 'react'
import { Form, Input, Button, message } from 'antd'
import { EyeInvisibleOutlined, EyeTwoTone, LockOutlined, MailOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import logo from '../assets/kodex-logo.png'
import instance from '../utils/axios'
import { usePermissions } from '../context/PermissionsContext'

const normalizeLoginAssetSrc = (value) => {
  if (!value) return ''
  let src = String(value).trim()
  if (!src) return ''
  if (
    src.startsWith('data:image') ||
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('blob:')
  ) {
    return src
  }
  const apiBase = (instance.defaults.baseURL || '/erp/api').replace(/\/erp\/api\/?$/, '')
  src = src.replace(/\\/g, '/')
  if (src.startsWith('/erp/api/')) {
    return `${apiBase}${src}`
  }
  if (src.includes('uploads/')) {
    return `${apiBase}/erp/api/uploads/${src.split('uploads/')[1]}`
  }
  const normalized = src.replace(/^\/+/, '')
  return `${apiBase}/erp/api/${normalized}`
}

const Login = () => {
  const navigate = useNavigate()
  const { refresh } = usePermissions()
  const [brandingLogo, setBrandingLogo] = useState('')
  const [brandingName, setBrandingName] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const exitFs = () => {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {})
      }
    }
    exitFs()
    document.addEventListener('fullscreenchange', exitFs)
    return () => document.removeEventListener('fullscreenchange', exitFs)
  }, [])

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token) {
      navigate('/dashboard', { replace: true })
    }
  }, [navigate])

  useEffect(() => {
    let active = true
    const loadPublicBranding = async () => {
      try {
        const res = await instance.get('/settings/public-branding')
        if (!active || !res?.data) return
        const resolvedLogo = normalizeLoginAssetSrc(
          res.data.companyLogo || res.data.schoolLogo
        )
        if (resolvedLogo) setBrandingLogo(resolvedLogo)
        const resolvedName = (res.data.companyName || res.data.schoolName || '').trim()
        if (resolvedName) setBrandingName(resolvedName)
      } catch {
        // Silent fallback to default Kodex Infosolutions branding
      }
    }
    loadPublicBranding()
    return () => {
      active = false
    }
  }, [])

  const onFinish = async (values) => {
    try {
      setSubmitting(true)
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {})
      }
      const res = await instance.post('/auth/login', values)
      const user = res.data.user
      localStorage.setItem('token', res.data.access_token)

      // Staff-linked users should carry staff context into the dashboard session.
      if (user.role === 'STAFF' || user.role === 'TEACHER' || user.role === 'PRINCIPAL' || user.role === 'TRANSPORT_MANAGER') {
        try {
          const staffRes = await instance.get('/staff')
          const staffList = Array.isArray(staffRes.data) ? staffRes.data : staffRes.data?.data || []
          const myStaff = staffList.find(s => s.email === user.email)
          if (myStaff) {
            user.staffId = myStaff.id
            user.designation = myStaff.designation
          }
        } catch {
          try {
            const leaveRes = await instance.get('/hr/leave/applications', { params: { limit: 1 } })
            const leaves = Array.isArray(leaveRes.data) ? leaveRes.data : leaveRes.data?.data || []
            if (leaves[0]?.staffId) user.staffId = leaves[0].staffId
          } catch { }
          if (!user.staffId) {
            try {
              const permRes = await instance.get('/hr/permission', { params: { limit: 1 } })
              const perms = Array.isArray(permRes.data) ? permRes.data : permRes.data?.data || []
              if (perms[0]?.staffId) user.staffId = perms[0].staffId
            } catch { }
          }
        }
      }

      localStorage.setItem('user', JSON.stringify(user))
      await refresh()
      message.success('Login successful!')
      navigate('/dashboard')
    } catch (err) {
      message.error(err.response?.data?.message || 'Login failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="relative min-h-screen w-full bg-[#06080D] overflow-hidden flex flex-col lg:flex-row items-stretch justify-between p-6 sm:p-10 md:p-16 gap-10"
      style={{
        backgroundImage:
          'radial-gradient(circle at 75% 45%, rgba(40, 120, 208, 0.24) 0%, transparent 48%), radial-gradient(circle at 20% 75%, rgba(56, 189, 248, 0.14) 0%, transparent 42%)',
      }}
    >
      <style>{`
        .kodex-dark-input.ant-input-affix-wrapper,
        .kodex-dark-input.ant-input {
          background: rgba(255, 255, 255, 0.08) !important;
          border: 1px solid rgba(255, 255, 255, 0.14) !important;
          border-radius: 999px !important;
          color: #ffffff !important;
          height: 46px !important;
          padding: 0 18px !important;
          box-shadow: none !important;
        }
        .kodex-dark-input.ant-input-affix-wrapper:hover,
        .kodex-dark-input.ant-input-affix-wrapper-focused,
        .kodex-dark-input.ant-input-affix-wrapper:focus-within {
          border-color: #2878D0 !important;
          background: rgba(255, 255, 255, 0.11) !important;
          box-shadow: 0 0 0 2px rgba(40, 120, 208, 0.25) !important;
        }
        .kodex-dark-input input.ant-input {
          background: transparent !important;
          color: #ffffff !important;
          border: none !important;
          box-shadow: none !important;
          font-size: 14px !important;
        }
        .kodex-dark-input input.ant-input::placeholder {
          color: rgba(255, 255, 255, 0.45) !important;
        }
        .kodex-dark-input input.ant-input:-webkit-autofill,
        .kodex-dark-input input.ant-input:-webkit-autofill:hover,
        .kodex-dark-input input.ant-input:-webkit-autofill:focus {
          -webkit-box-shadow: 0 0 0 1000px #181d27 inset !important;
          -webkit-text-fill-color: #ffffff !important;
          transition: background-color 5000s ease-in-out 0s;
        }
        .kodex-dark-input .ant-input-prefix,
        .kodex-dark-input .ant-input-password-icon {
          color: rgba(255, 255, 255, 0.6) !important;
        }
      `}</style>

      {/* Full-Screen Flowing Wave Graphics */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full opacity-95"
        viewBox="0 0 1440 800"
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="waveBlue1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0D2C54" stopOpacity="0.25" />
            <stop offset="45%" stopColor="#2878D0" stopOpacity="0.75" />
            <stop offset="80%" stopColor="#38BDF8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#123B70" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id="waveBlue2" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#123B70" stopOpacity="0.18" />
            <stop offset="50%" stopColor="#1E5AA8" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#0A192F" stopOpacity="0.12" />
          </linearGradient>
        </defs>
        <path
          d="M -80 480 C 220 350, 520 620, 880 450 C 1120 330, 1280 410, 1520 350 L 1520 620 C 1220 530, 960 690, 660 570 C 360 450, 140 630, -80 560 Z"
          fill="url(#waveBlue2)"
        />
        <path
          d="M -60 500 C 240 380, 540 600, 900 440 C 1140 330, 1300 400, 1500 360"
          fill="none"
          stroke="url(#waveBlue1)"
          strokeWidth="2.5"
        />
        <path
          d="M -60 540 C 260 440, 560 645, 920 485 C 1160 380, 1320 445, 1500 405"
          fill="none"
          stroke="#38BDF8"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
      </svg>

      {/* Full-Screen Dark Layout */}
      <div className="relative z-10 w-full max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-12 my-auto">

        {/* Left Section: Logo + WELCOME! + HRM Description */}
        <div className="relative z-10 flex-1 flex flex-col justify-between py-2">
          <div>
            <div className="inline-flex items-center justify-center bg-white rounded-xl px-4 py-2.5 shadow-lg mb-12 sm:mb-16">
              <img
                src={logo}
                alt="Kodex Infosolutions"
                className="h-9 sm:h-10 w-auto object-contain"
              />
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-[54px] font-black tracking-tight text-white mb-4 leading-none">
              WELCOME !
            </h1>
            <p className="text-sm sm:text-base text-slate-300/85 max-w-md leading-relaxed">
              Streamline workforce attendance, multi-shift scheduling, statutory compliance, and payroll administration in one unified platform.
            </p>
          </div>

          <div className="hidden lg:block pt-12">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#38BDF8] font-bold mb-1">
              {brandingName || 'Kodex HRM'}
            </p>
            <p className="text-xs text-slate-400">
              Developed by Kodex Infosolutions • © 2026 All Rights Reserved.
            </p>
          </div>
        </div>

        {/* Right Section: Dark Glassmorphism Login Card */}
        <div className="relative z-10 w-full lg:w-[420px] shrink-0 flex items-center justify-center">
          <div
            className="w-full min-h-[450px] flex flex-col justify-center rounded-[24px] p-8 sm:p-10 border border-white/15"
            style={{
              background: 'rgba(18, 22, 31, 0.66)',
              backdropFilter: 'blur(24px)',
              WebkitBackdropFilter: 'blur(24px)',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.6)',
            }}
          >
            <h2 className="text-2xl font-bold text-white text-center mb-1">
              Sign in
            </h2>
            <p className="text-xs text-slate-400 text-center mb-7">
              Access your Kodex HRM workspace
            </p>

            <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
              <Form.Item
                name="email"
                label={<span className="text-xs font-medium text-slate-300">Email Address</span>}
                rules={[{ required: true, message: 'Please enter your email' }]}
              >
                <Input
                  className="kodex-dark-input"
                  prefix={<MailOutlined />}
                  placeholder="admin@hr.com"
                  autoComplete="email"
                />
              </Form.Item>

              <Form.Item
                name="password"
                label={<span className="text-xs font-medium text-slate-300">Password</span>}
                rules={[{ required: true, message: 'Please enter your password' }]}
              >
                <Input.Password
                  className="kodex-dark-input"
                  prefix={<LockOutlined />}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  iconRender={(visible) => (visible ? <EyeTwoTone twoToneColor="#38BDF8" /> : <EyeInvisibleOutlined />)}
                />
              </Form.Item>

              <Form.Item style={{ marginTop: 28, marginBottom: 4 }}>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={submitting}
                  block
                  style={{
                    height: 46,
                    borderRadius: 999,
                    background: 'linear-gradient(135deg, #123B70 0%, #2878D0 100%)',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: 15,
                    boxShadow: '0 10px 24px rgba(40, 120, 208, 0.35)',
                  }}
                >
                  {submitting ? 'Signing in...' : 'Sign In'}
                </Button>
              </Form.Item>
            </Form>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Login
