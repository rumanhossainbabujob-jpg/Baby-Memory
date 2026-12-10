import { useEffect, useState } from 'react';
import { Copy, Check, Database, Shield, HardDrive, KeyRound, Rocket } from 'lucide-react';
import type { HealthStatus, PageRoute } from '../types';

interface SetupDoc {
  key: string;
  label: string;
  content: string;
}

export function SetupGuidePage({
  health,
  onNavigate,
}: {
  health: HealthStatus;
  onNavigate: (route: PageRoute) => void;
}) {
  const [docs, setDocs] = useState<SetupDoc[]>([]);
  const [activeDoc, setActiveDoc] = useState('schema');
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    fetch('/api/setup-docs')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.docs)) setDocs(data.docs);
      })
      .catch(() => {});
  }, []);

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(''), 1800);
  };

  const currentDoc = docs.find((d) => d.key === activeDoc) || docs[0];

  const envTemplate = `VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=your_public_anon_key
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=your_public_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_private_service_role_key`;

  const adminSql = `-- Run after creating your single admin user in Supabase Auth -> Users
insert into public.admins (auth_user_id, email, full_name, role, is_active)
values ('PASTE-AUTH-USER-UUID-HERE', 'admin@babymemory.studio', 'Studio Administrator', 'admin', true);`;

  return (
    <div className="max-w-6xl mx-auto px-6 sm:px-8 py-12 sm:py-16 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#C97891] mb-2">Production Database Setup</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#3C3035]">
            Connect Supabase to Baby Memory
          </h1>
          <p className="text-sm sm:text-base text-[#8D7C83] mt-2 max-w-2xl">
            Baby Memory never simulates fake database operations. Follow these verified steps to provision PostgreSQL, Row Level Security, private Storage buckets, and your single Admin login.
          </p>
        </div>

        <div className="bg-white border border-[#F0DDE3] rounded-2xl px-5 py-3 text-xs space-y-1 shrink-0">
          <p className="font-semibold text-[#3C3035]">
            Connection Status: {health.configured ? 'Connected' : 'Missing Credentials'}
          </p>
          {!health.configured && health.missingKeys.length > 0 && (
            <p className="text-[#C97891] font-mono">Missing: {health.missingKeys.join(', ')}</p>
          )}
        </div>
      </div>

      {/* 4 Setup Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#C97891]">
            <KeyRound className="w-4 h-4" />
            <h2 className="text-sm font-semibold text-[#3C3035]">1. Environment Variables (.env / AI Studio Secrets)</h2>
          </div>
          <p className="text-xs text-[#8D7C83] leading-relaxed">
            Keep <code className="font-mono text-[#3C3035]">SUPABASE_SERVICE_ROLE_KEY</code> strictly on the server—never prefix it with <code className="font-mono">VITE_</code>.
          </p>
          <pre className="bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl p-3.5 text-[11px] font-mono overflow-x-auto text-[#3C3035]">
            {envTemplate}
          </pre>
          <button
            type="button"
            onClick={() => copyText('env', envTemplate)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C97891] cursor-pointer"
          >
            {copiedKey === 'env' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedKey === 'env' ? 'Copied template' : 'Copy env template'}</span>
          </button>
        </div>

        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#C97891]">
            <Shield className="w-4 h-4" />
            <h2 className="text-sm font-semibold text-[#3C3035]">2. Single Admin Provisioning</h2>
          </div>
          <p className="text-xs text-[#8D7C83] leading-relaxed">
            Create one user in <strong>Supabase Authentication → Users</strong> (Auto Confirm enabled), copy their UUID, and insert into <code className="font-mono">public.admins</code>.
          </p>
          <pre className="bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl p-3.5 text-[11px] font-mono overflow-x-auto text-[#3C3035]">
            {adminSql}
          </pre>
          <button
            type="button"
            onClick={() => copyText('adminsql', adminSql)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C97891] cursor-pointer"
          >
            {copiedKey === 'adminsql' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedKey === 'adminsql' ? 'Copied SQL' : 'Copy Admin SQL'}</span>
          </button>
        </div>
      </div>

      {/* SQL Migrations Viewer */}
      <div className="bg-white border border-[#F0DDE3] rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-[#F0DDE3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#C97891]" />
            <h2 className="font-display text-2xl font-semibold text-[#3C3035]">
              3. Run SQL Migrations in Order
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {docs.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setActiveDoc(d.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer transition-colors ${
                  activeDoc === d.key
                    ? 'bg-[#3C3035] text-white'
                    : 'bg-[#FFF8FA] text-[#8D7C83] border border-[#F0DDE3]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {currentDoc && (
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-[#8D7C83]">supabase/{currentDoc.label}</span>
              <button
                type="button"
                onClick={() => copyText(currentDoc.key, currentDoc.content)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#F7DDE5] text-[#3C3035] text-xs font-semibold cursor-pointer"
              >
                {copiedKey === currentDoc.key ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === currentDoc.key ? 'Copied SQL' : `Copy ${currentDoc.label}`}</span>
              </button>
            </div>
            <pre className="max-h-96 overflow-auto bg-[#FFF8FA] border border-[#F0DDE3] rounded-xl p-4 text-[11px] font-mono text-[#3C3035] leading-relaxed">
              {currentDoc.content}
            </pre>
          </div>
        )}
      </div>

      {/* Edge Functions & Vercel */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-2.5 text-xs text-[#8D7C83]">
          <div className="flex items-center gap-2 text-[#3C3035] font-semibold text-sm">
            <HardDrive className="w-4 h-4 text-[#C97891]" />
            <span>4. Storage Buckets &amp; Edge Functions</span>
          </div>
          <p>
            Buckets configured by <code className="font-mono text-[#3C3035]">003_storage.sql</code>: public <code className="font-mono">products</code>, <code className="font-mono">banners</code>, <code className="font-mono">finished-products</code>, and private <code className="font-mono">customer-uploads</code> &amp; <code className="font-mono">payment-proofs</code>.
          </p>
          <p>
            Edge Functions are included under <code className="font-mono text-[#3C3035]">supabase/functions/</code> for <code className="font-mono">create-order</code>, <code className="font-mono">track-order</code>, <code className="font-mono">submit-courier</code>, and <code className="font-mono">submit-payment</code>.
          </p>
        </div>

        <div className="bg-white border border-[#F0DDE3] rounded-2xl p-6 space-y-2.5 text-xs text-[#8D7C83]">
          <div className="flex items-center gap-2 text-[#3C3035] font-semibold text-sm">
            <Rocket className="w-4 h-4 text-[#C97891]" />
            <span>5. Render Deployment</span>
          </div>
          <p>
            Connect this GitHub repository as a <strong>Render Web Service</strong> (configured via <code className="font-mono text-[#3C3035]">render.yaml</code>), add the 5 Supabase environment variables, and deploy. Full notes are saved in <code className="font-mono text-[#3C3035]">SETUP_AND_DEPLOY.md</code>.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="text-xs font-semibold text-[#C97891] underline cursor-pointer"
            >
              Proceed to Admin Login (/admin)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
