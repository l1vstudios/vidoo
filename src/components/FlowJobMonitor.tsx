import React, { useEffect, useState } from 'react';
import {
  Activity,
  RefreshCw,
  Search,
  Terminal,
  Eye,
} from 'lucide-react';
import { api } from '../lib/api';

export interface ImageJob {
  job_id: string;
  logical_request_id: string;
  project_id: string;
  asset_id: string;
  asset_type: string;
  prompt_hash: string;
  full_prompt: string;
  requested_model: string;
  requested_aspect_ratio: string;
  requested_resolution: string;
  output_count: number;
  reference_manifest: string;
  verified_settings: string;
  job_status: string;
  generation_progress: number;
  submission_attempts: number;
  submission_locked: number;
  generation_card_identifier: string;
  output_path: string;
  output_dimensions: string;
  actual_image_format: string;
  error_code: string;
  error_message: string;
  created_at: string;
  updated_at: string;
  completion_timestamp: string;
}

export const FlowJobMonitor: React.FC = () => {
  const [jobs, setJobs] = useState<ImageJob[]>([]);
  const [health, setHealth] = useState<any>(null);
  const [selectedJob, setSelectedJob] = useState<ImageJob | null>(null);
  const [filterType, setFilterType] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'dashboard' | 'table' | 'logs'>('dashboard');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const loadData = async () => {
    const rows = await api<ImageJob[]>('/image-jobs').catch(() => null);
    if (rows) setJobs(rows);
  };

  useEffect(() => {
    let stopped = false;
    let jobsTimer: ReturnType<typeof setTimeout>;
    const pollJobs = async () => {
      const rows = await api<ImageJob[]>('/image-jobs').catch(() => null);
      if (stopped) return;
      if (rows) setJobs(rows);
      jobsTimer = setTimeout(pollJobs, 750);
    };
    const pollHealth = async () => {
      const result = await api('/health').catch(() => null);
      if (!stopped) setHealth(result);
    };
    void pollJobs();
    void pollHealth();
    const healthTimer = setInterval(pollHealth, 5000);
    return () => {
      stopped = true;
      clearTimeout(jobsTimer);
      clearInterval(healthTimer);
    };
  }, []);

  const activeJob = jobs.find((j) => ['QUEUED', 'SUBMITTING', 'SUBMITTED', 'GENERATING', 'CONFIGURING', 'UPLOADING_REFERENCES'].includes(j.job_status));

  const filteredJobs = jobs.filter((j) => {
    if (filterType !== 'ALL' && j.asset_type !== filterType) return false;
    if (filterStatus !== 'ALL' && j.job_status !== filterStatus) return false;
    if (searchQuery && !j.asset_id.includes(searchQuery) && !j.job_id.includes(searchQuery) && !j.full_prompt.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const totalPages = Math.ceil(filteredJobs.length / pageSize) || 1;
  const paginatedJobs = filteredJobs.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const stats = {
    total: jobs.length,
    queued: jobs.filter((j) => j.job_status === 'QUEUED').length,
    waiting: jobs.filter((j) => j.job_status === 'WAITING_FOR_REFERENCES').length,
    active: jobs.filter((j) => ['SUBMITTING', 'SUBMITTED', 'GENERATING'].includes(j.job_status)).length,
    completed: jobs.filter((j) => j.job_status === 'COMPLETED').length,
    failed: jobs.filter((j) => ['FAILED', 'TIMEOUT', 'OUTPUT_VALIDATION_FAILED'].includes(j.job_status)).length,
  };

  return (
    <div className="flex-1 flex flex-col h-screen bg-[#FAFAFA] overflow-hidden select-none">
      {/* Header */}
      <header className="h-16 px-6 bg-white border-b border-[#ECECEC] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-sm font-bold text-[#171717]">Vidoo Job</h1>
            <p className="text-[11px] text-[#6B7280]">Realtime Google Flow Automation & Asset Pipeline</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-[#F3F4F6] px-3 py-1.5 rounded-xl text-xs font-medium text-[#374151]">
            <span className={`w-2.5 h-2.5 rounded-full ${health?.ompGoogleFlow?.ok ? 'bg-[#10B981]' : 'bg-[#EF4444]'}`} />
            <span>OMP Flow: {health?.ompGoogleFlow?.ok ? 'Connected' : 'Disconnected'}</span>
          </div>
          <button
            onClick={() => void loadData()}
            className="p-2 rounded-xl bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]"
            title="Refresh"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex items-center gap-2 px-6 py-3 bg-white border-b border-[#ECECEC] shrink-0">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold ${
            activeTab === 'dashboard' ? 'bg-[#171717] text-white' : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB]'
          }`}
        >
          Dashboard & Active
        </button>
        <button
          onClick={() => setActiveTab('table')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold ${
            activeTab === 'table' ? 'bg-[#171717] text-white' : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB]'
          }`}
        >
          Job Queue Table ({jobs.length})
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold ${
            activeTab === 'logs' ? 'bg-[#171717] text-white' : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB]'
          }`}
        >
          Execution Logs
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {activeTab === 'dashboard' && (
          <div className="space-y-6 max-w-7xl mx-auto">
            {/* Stats Cards */}
            <div className="grid grid-cols-6 gap-4">
              <div className="bg-white p-4 rounded-[5px] border border-[#ECECEC] shadow-sm">
                <p className="text-[11px] font-semibold text-[#6B7280]">Total Jobs</p>
                <p className="text-2xl font-bold text-[#171717] mt-1">{stats.total}</p>
              </div>
              <div className="bg-white p-4 rounded-[5px] border border-[#ECECEC] shadow-sm">
                <p className="text-[11px] font-semibold text-[#6B7280]">Queued</p>
                <p className="text-2xl font-bold text-[#D97706] mt-1">{stats.queued}</p>
              </div>
              <div className="bg-white p-4 rounded-[5px] border border-[#ECECEC] shadow-sm">
                <p className="text-[11px] font-semibold text-[#6B7280]">Waiting Ref</p>
                <p className="text-2xl font-bold text-[#3B82F6] mt-1">{stats.waiting}</p>
              </div>
              <div className="bg-white p-4 rounded-[5px] border border-[#ECECEC] shadow-sm">
                <p className="text-[11px] font-semibold text-[#6B7280]">Active Generating</p>
                <p className="text-2xl font-bold text-[#8B5CF6] mt-1">{stats.active}</p>
              </div>
              <div className="bg-white p-4 rounded-[5px] border border-[#ECECEC] shadow-sm">
                <p className="text-[11px] font-semibold text-[#6B7280]">Completed</p>
                <p className="text-2xl font-bold text-[#10B981] mt-1">{stats.completed}</p>
              </div>
              <div className="bg-white p-4 rounded-[5px] border border-[#ECECEC] shadow-sm">
                <p className="text-[11px] font-semibold text-[#6B7280]">Failed / Timeout</p>
                <p className="text-2xl font-bold text-[#EF4444] mt-1">{stats.failed}</p>
              </div>
            </div>

            {/* Active Generation Table */}
            <div className="bg-white border border-[#ECECEC] shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#ECECEC] bg-[#F9F9F8]">
                <div className="flex items-center gap-3">
                  <h2 className="text-xs font-bold text-[#171717] uppercase tracking-wider">Active Generation & Pipeline Status</h2>
                </div>
                <span className="px-2.5 py-0.5 bg-[#FEF3C7] text-[#D97706] text-[11px] font-bold uppercase">
                  {activeJob ? activeJob.job_status : 'IDLE'}
                </span>
              </div>

              {activeJob ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <tbody className="divide-y divide-[#ECECEC]">
                      <tr className="hover:bg-[#F9F9F8]">
                        <td className="p-4 font-semibold text-[#6B7280] w-1/4">Asset ID / Type</td>
                        <td className="p-4 font-bold text-[#171717]">{activeJob.asset_id} ({activeJob.asset_type})</td>
                      </tr>
                      <tr className="hover:bg-[#F9F9F8]">
                        <td className="p-4 font-semibold text-[#6B7280]">Requested Model & Settings</td>
                        <td className="p-4 text-[#374151]">Model: {activeJob.requested_model} &bull; AR: {activeJob.requested_aspect_ratio} &bull; Res: {activeJob.requested_resolution}</td>
                      </tr>
                      <tr className="hover:bg-[#F9F9F8]">
                        <td className="p-4 font-semibold text-[#6B7280]">Logical Request ID</td>
                        <td className="p-4 font-mono text-[#4B5563]">{activeJob.logical_request_id}</td>
                      </tr>
                      <tr className="hover:bg-[#F9F9F8]">
                        <td className="p-4 font-semibold text-[#6B7280]">Prompt</td>
                        <td className="p-4">
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-xs text-[#6B7280] truncate max-w-md font-mono">{activeJob.full_prompt.slice(0, 70)}...</span>
                            <button
                              onClick={() => setSelectedJob(activeJob)}
                              className="px-2.5 py-1 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#374151] text-[11px] font-semibold flex items-center gap-1 shrink-0 rounded-lg transition-all"
                            >
                              <Eye size={12} />
                              <span>Detail Prompt</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      <tr className="hover:bg-[#F9F9F8]">
                        <td className="p-4 font-semibold text-[#6B7280]">Submission Attempts</td>
                        <td className="p-4 font-bold text-[#171717]">{activeJob.submission_attempts} (Locked: {activeJob.submission_locked})</td>
                      </tr>
                      <tr className="hover:bg-[#F9F9F8]">
                        <td className="p-4 font-semibold text-[#6B7280]">Output Destination</td>
                        <td className="p-4 font-mono text-[#6B7280]">{activeJob.output_path || '~/Downloads/...'}</td>
                      </tr>
                      <tr className="hover:bg-[#F9F9F8]">
                        <td className="p-4 font-semibold text-[#6B7280]">Progress Status</td>
                        <td className="p-4">
                          <div className="flex items-center justify-between gap-4">
                            <span className="font-bold text-[#171717]">{activeJob.job_status}</span>
                            <div className="flex items-center gap-2">
                              {['QUEUED', 'SUBMITTING', 'SUBMITTED', 'GENERATING'].includes(activeJob.job_status) && (
                                <button
                                  onClick={async () => {
                                    await api(`/image-jobs/${activeJob.job_id}/stop`, { method: 'POST' });
                                    await loadData();
                                  }}
                                  className="px-3 py-1 bg-[#EF4444] hover:bg-[#DC2626] text-white text-[11px] font-semibold rounded-lg transition-all"
                                >
                                  Hentikan Job
                                </button>
                              )}
                              <button
                                onClick={() => setSelectedJob(activeJob)}
                                className="px-3 py-1 bg-[#171717] text-white text-[11px] font-semibold flex items-center gap-1.5 rounded-lg transition-all"
                              >
                                <Eye size={12} />
                                <span>View Details</span>
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-12 text-center text-[#9CA3AF]">
                  <Activity size={32} className="mx-auto mb-2 opacity-50" />
                  <p className="text-xs">No active image generation jobs in queue.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'table' && (
          <div className="space-y-4 max-w-7xl mx-auto bg-white border border-[#ECECEC] p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#ECECEC]">
              <div className="flex items-center gap-3 flex-1">
                <Search size={16} className="text-[#9CA3AF]" />
                <input
                  type="text"
                  placeholder="Search by Asset ID or Prompt..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs bg-transparent focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-3">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="text-xs bg-[#F3F4F6] px-3 py-1.5 rounded-xl border-none font-medium"
                >
                  <option value="ALL">All Asset Types</option>
                  <option value="MASTER_CHARACTER">Master Character</option>
                  <option value="MASTER_PROPERTY">Master Property</option>
                  <option value="MASTER_LOCATION">Master Location</option>
                  <option value="STORYBOARD">Storyboard</option>
                </select>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="text-xs bg-[#F3F4F6] px-3 py-1.5 rounded-xl border-none font-medium"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="QUEUED">Queued</option>
                  <option value="GENERATING">Generating</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="FAILED">Failed</option>
                </select>
                <button
                  onClick={async () => {
                    await api('/image-jobs/clear', { method: 'POST' });
                    await loadData();
                  }}
                  className="px-3 py-1.5 bg-[#EF4444] hover:bg-[#DC2626] text-white rounded-lg text-xs font-semibold transition-all"
                >
                  Clear Table
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F9F9F8] text-[#6B7280] uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="p-3">Asset ID</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Model</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Progress</th>
                    <th className="p-3">Attempts</th>
                    <th className="p-3">Created</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECECEC]">
                  {paginatedJobs.map((j) => {
                    const progress = j.job_status === 'COMPLETED'
                      ? 100 : Math.max(0, Math.min(100, Math.round(Number(j.generation_progress) || 0)));
                    return <tr key={j.job_id} className="hover:bg-[#F9F9F8]">
                      <td className="p-3 font-semibold text-[#171717]">{j.asset_id}</td>
                      <td className="p-3 text-[#4B5563]">{j.asset_type}</td>
                      <td className="p-3 text-[#4B5563]">{j.requested_model}</td>
                      <td className="p-3">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          j.job_status === 'COMPLETED' ? 'bg-[#D1FAE5] text-[#065F46]' :
                          j.job_status === 'FAILED' ? 'bg-[#FEE2E2] text-[#991B1B]' : 'bg-[#FEF3C7] text-[#D97706]'
                        }`}>
                          {j.job_status}
                        </span>
                      </td>
                      <td className="p-3 min-w-28">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#E5E7EB]">
                            <div className={`h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${j.job_status === 'FAILED' ? 'bg-[#EF4444]' : j.job_status === 'COMPLETED' ? 'bg-[#10B981]' : 'bg-[#F59E0B]'}`}
                              style={{ width: `${progress}%` }} />
                          </div>
                          <span className="font-semibold tabular-nums">{progress}%</span>
                        </div>
                        {progress >= 100 && j.job_status !== 'COMPLETED' &&
                          <span className="text-[10px] text-[#6B7280]">{j.job_status === 'FAILED' ? 'Validasi gagal' : 'Memvalidasi hasil'}</span>}
                      </td>
                      <td className="p-3 text-[#4B5563]">{j.submission_attempts}</td>
                      <td className="p-3 text-[#6B7280]">{new Date(j.created_at).toLocaleTimeString()}</td>
                      <td className="p-3">
                        <button
                          onClick={() => setSelectedJob(j)}
                          className="px-3 py-1 bg-[#171717] text-white rounded-lg text-[11px] font-medium"
                        >
                          Details
                        </button>
                      </td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 border-t border-[#ECECEC]">
                <span className="text-xs text-[#6B7280]">
                  Halaman {currentPage} dari {totalPages} (Total {filteredJobs.length} job)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 bg-[#F3F4F6] text-[#374151] rounded-lg text-xs font-semibold disabled:opacity-40 hover:bg-[#E5E7EB] transition-all"
                  >
                    &larr; Prev
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
                    .map((p, idx, arr) => (
                      <React.Fragment key={p}>
                        {idx > 0 && arr[idx - 1] !== p - 1 && (
                          <span className="px-1.5 text-xs text-[#9CA3AF]">...</span>
                        )}
                        <button
                          onClick={() => setCurrentPage(p)}
                          className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${
                            currentPage === p
                              ? 'bg-[#171717] text-white shadow-sm'
                              : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                          }`}
                        >
                          {p}
                        </button>
                      </React.Fragment>
                    ))}
                  <button
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 bg-[#F3F4F6] text-[#374151] rounded-lg text-xs font-semibold disabled:opacity-40 hover:bg-[#E5E7EB] transition-all"
                  >
                    Next &rarr;
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="space-y-4 max-w-7xl mx-auto bg-[#171717] text-[#E5E7EB] border border-[#333] p-6 font-mono text-xs shadow-sm">
            <div className="flex items-center justify-between border-b border-[#374151] pb-3">
              <div className="flex items-center gap-2">
                <Terminal size={16} className="text-[#10B981]" />
                <span className="font-bold text-white">Execution Logs (OMP Google Flow Engine)</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[10px] text-[#9CA3AF]">Live streaming via jobs.sqlite</span>
                <button
                  onClick={async () => {
                    await api('/image-jobs/clear', { method: 'POST' });
                    await loadData();
                  }}
                  className="px-2.5 py-1 bg-[#374151] hover:bg-[#4B5563] text-white text-[10px] rounded font-semibold transition-all"
                >
                  Clear Logs
                </button>
              </div>
            </div>
            <div className="space-y-1.5 max-h-[500px] overflow-y-auto">
              <p className="text-[#10B981]">[INFO] OMP Google Flow Automation Engine initialized.</p>
              <p className="text-[#9CA3AF]">[CONNECT] CDP endpoint http://127.0.0.1:9222 active.</p>
              {jobs.map((j) => (
                <div key={j.job_id} className="space-y-0.5 border-l-2 border-[#374151] pl-3 py-1">
                  <p className="text-[#38BDF8]">[{j.created_at}] JOB {j.job_id} ({j.asset_type})</p>
                  <p className="text-white"> &rarr; Prompt: {j.full_prompt.slice(0, 80)}...</p>
                  <p className="text-[#A78BFA]"> &rarr; Status: {j.job_status} &bull; Locked: {j.submission_locked}</p>
                  {j.output_path && <p className="text-[#34D399]"> &rarr; Output: {j.output_path}</p>}
                  {j.error_message && <p className="text-[#F87171]"> &rarr; Error: {j.error_message}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Job Detail Modal */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-5 shadow-2xl border border-[#ECECEC] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#ECECEC] pb-4">
              <h3 className="font-bold text-sm text-[#171717]">Job Detail: {selectedJob.asset_id}</h3>
              <button
                onClick={() => setSelectedJob(null)}
                className="p-1.5 rounded-lg bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB] text-xs font-bold"
              >
                &times;
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[#6B7280]">Persistent Job ID</p>
                  <p className="font-mono font-semibold text-[#171717]">{selectedJob.job_id}</p>
                </div>
                <div>
                  <p className="text-[#6B7280]">Logical Request ID</p>
                  <p className="font-mono font-semibold text-[#171717]">{selectedJob.logical_request_id}</p>
                </div>
              </div>

              <div>
                <p className="text-[#6B7280]">Complete Compiled Prompt</p>
                <p className="bg-[#F9F9F8] p-3 rounded-xl font-mono text-[#374151] mt-1 max-h-32 overflow-y-auto">{selectedJob.full_prompt}</p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#F9F9F8] p-3 rounded-xl">
                  <p className="text-[#6B7280]">Model</p>
                  <p className="font-bold text-[#171717] mt-0.5">{selectedJob.requested_model}</p>
                </div>
                <div className="bg-[#F9F9F8] p-3 rounded-xl">
                  <p className="text-[#6B7280]">Aspect Ratio</p>
                  <p className="font-bold text-[#171717] mt-0.5">{selectedJob.requested_aspect_ratio}</p>
                </div>
                <div className="bg-[#F9F9F8] p-3 rounded-xl">
                  <p className="text-[#6B7280]">Status</p>
                  <p className="font-bold text-[#10B981] mt-0.5">{selectedJob.job_status}</p>
                </div>
              </div>

              {selectedJob.output_path && (
                <div>
                  <p className="text-[#6B7280]">Permanent Output Path</p>
                  <p className="font-mono text-[#374151] bg-[#F9F9F8] p-3 rounded-xl mt-1">{selectedJob.output_path}</p>
                </div>
              )}

              {selectedJob.error_message && (
                <div>
                  <p className="text-[#EF4444]">Error Message</p>
                  <p className="text-[#EF4444] bg-[#FEF2F2] p-3 rounded-xl mt-1">{selectedJob.error_message}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-[#ECECEC]">
              <button
                onClick={() => setSelectedJob(null)}
                className="px-4 py-2 bg-[#171717] text-white rounded-xl font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
