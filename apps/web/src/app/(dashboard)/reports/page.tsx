'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  BarChart3,
  TrendingUp,
  Clock,
  FolderKanban,
  Download,
  Calendar,
  Layers,
  FileSpreadsheet,
  FileCode,
  RefreshCw,
  Sparkles,
  PieChart,
} from 'lucide-react';

interface ProjectBreakdown {
  id: string;
  name: string;
  minutes: number;
  hours: number;
  percentage: number;
  entriesCount: number;
}

interface DailyBreakdown {
  date: string;
  minutes: number;
  hours: number;
}

interface AnalyticsData {
  totalEntries: number;
  totalMinutes: number;
  totalHours: number;
  projectBreakdown: ProjectBreakdown[];
  dailyBreakdown: DailyBreakdown[];
}

const GATEWAY_URL = process.env.NEXT_PUBLIC_GATEWAY_URL || 'http://localhost:3001';

// Reads the API's error message, falling back to a generic one with the HTTP status.
async function errorMessage(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null);
  if (body?.message) {
    return Array.isArray(body.message) ? body.message.join(', ') : String(body.message);
  }
  return `${fallback} (HTTP ${res.status})`;
}

// Nothing is changed locally when a request fails; the user is told instead.
function networkErrorMessage(err: unknown): string {
  return err instanceof TypeError
    ? 'Cannot reach the server. Nothing was changed.'
    : 'Something went wrong. Nothing was changed.';
}

const PROJECT_COLORS = [
  'bg-blue-500',
  'bg-indigo-500',
  'bg-violet-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-teal-500',
  'bg-cyan-500',
];

const EMPTY_ANALYTICS: AnalyticsData = {
  totalEntries: 0,
  totalMinutes: 0,
  totalHours: 0,
  projectBreakdown: [],
  dailyBreakdown: [],
};

export default function ReportsPage() {
  const [analytics, setAnalytics] = useState<AnalyticsData>(EMPTY_ANALYTICS);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const fetchAnalytics = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
      const res = await fetch(`${GATEWAY_URL}/api/time-entries/analytics`, {
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) {
        throw new Error(await errorMessage(res, 'Could not load analytics.'));
      }
      setAnalytics(await res.json());
    } catch (err) {
      setAnalytics(EMPTY_ANALYTICS);
      setLoadError(err instanceof TypeError ? 'Cannot reach the server, so analytics could not be loaded.' : err instanceof Error ? err.message : 'Could not load analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const filteredProjects = useMemo(() => {
    if (selectedProjectId === 'all') return analytics.projectBreakdown;
    return analytics.projectBreakdown.filter((p) => p.id === selectedProjectId);
  }, [analytics.projectBreakdown, selectedProjectId]);

  const totalFilteredHours = useMemo(() => {
    return filteredProjects.reduce((sum, p) => sum + p.hours, 0);
  }, [filteredProjects]);

  const maxDailyHours = useMemo(() => {
    if (!analytics.dailyBreakdown.length) return 10;
    return Math.max(...analytics.dailyBreakdown.map((d) => d.hours), 8);
  }, [analytics.dailyBreakdown]);

  const exportCSV = () => {
    const headers = ['Project Name', 'Entries Count', 'Duration (Minutes)', 'Duration (Hours)', 'Share (%)'];
    const rows = analytics.projectBreakdown.map((p) => [
      `"${p.name.replace(/"/g, '""')}"`,
      p.entriesCount,
      p.minutes,
      p.hours,
      `${p.percentage}%`,
    ]);

    const dailyHeaders = ['', '', '', '', ''];
    const dailySection = [
      ['Date', 'Daily Minutes', 'Daily Hours'],
      ...analytics.dailyBreakdown.map((d) => [d.date, d.minutes, d.hours]),
    ];

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(',')), dailyHeaders.join(','), ...dailySection.map((r) => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `timesheet-analytics-report-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setExportNotice('CSV report exported successfully!');
    setTimeout(() => setExportNotice(null), 3000);
  };

  const exportJSON = () => {
    const reportPayload = {
      generatedAt: new Date().toISOString(),
      dateRange,
      metrics: {
        totalHours: analytics.totalHours,
        totalMinutes: analytics.totalMinutes,
        totalEntries: analytics.totalEntries,
      },
      projectBreakdown: analytics.projectBreakdown,
      dailyBreakdown: analytics.dailyBreakdown,
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(reportPayload, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `timesheet-analytics-${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    setExportNotice('JSON report exported successfully!');
    setTimeout(() => setExportNotice(null), 3000);
  };

  return (
    <div className="space-y-6">
      {loadError && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-900 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {loadError}
        </div>
      )}
      {/* Top Banner / Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            Timesheet Analytics & Reporting
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Real-time developer allocation breakdown, daily velocity trends, and exportable reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Time range pills */}
          <div className="flex bg-slate-200/80 dark:bg-slate-800/80 p-0.5 rounded-lg text-xs font-medium">
            {(['7d', '30d', '90d', 'all'] as const).map((range) => (
              <button
                key={range}
                onClick={() => setDateRange(range)}
                className={`px-3 py-1 rounded-md transition ${
                  dateRange === range
                    ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {range === '7d' ? '7 Days' : range === '30d' ? '30 Days' : range === '90d' ? '90 Days' : 'All Time'}
              </button>
            ))}
          </div>

          <button
            onClick={fetchAnalytics}
            disabled={loading}
            className="p-2 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition"
            title="Refresh Analytics"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-500' : ''}`} />
          </button>

          <div className="flex items-center gap-1.5">
            <button
              onClick={exportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-600/20 text-xs font-semibold transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              onClick={exportJSON}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 hover:bg-blue-600/20 text-xs font-semibold transition"
            >
              <FileCode className="w-3.5 h-3.5" /> Export JSON
            </button>
          </div>
        </div>
      </div>

      {exportNotice && (
        <div className="px-4 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium flex items-center justify-between transition animate-in fade-in">
          <span>{exportNotice}</span>
          <button onClick={() => setExportNotice(null)} className="text-emerald-500 hover:opacity-75">
            &times;
          </button>
        </div>
      )}

      {/* Metric KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Hours</span>
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {analytics.totalHours} <span className="text-sm font-normal text-slate-500">hrs</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Across {analytics.totalEntries} logged timesheet entries
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Projects</span>
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <FolderKanban className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {analytics.projectBreakdown.length}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Projects with billable recorded time
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Daily Average</span>
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {analytics.dailyBreakdown.length > 0
                ? (analytics.totalHours / analytics.dailyBreakdown.length).toFixed(1)
                : '0.0'}{' '}
              <span className="text-sm font-normal text-slate-500">hrs/day</span>
            </div>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1">
              Solid consistent velocity maintained
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Top Allocation</span>
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {analytics.projectBreakdown[0]?.name || 'N/A'}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {analytics.projectBreakdown[0]?.percentage || 0}% total share (
              {analytics.projectBreakdown[0]?.hours || 0} hrs)
            </p>
          </div>
        </div>
      </div>

      {/* Visual Proportional Allocation Bar */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <PieChart className="w-4 h-4 text-blue-500" /> Proportional Project Allocation
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Weighted breakdown of engineering effort across registered initiatives
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {totalFilteredHours} Total Selected Hours
          </span>
        </div>

        {/* Multi-segment stacked progress bar */}
        <div className="h-4 w-full rounded-full bg-slate-200 dark:bg-slate-800 flex overflow-hidden">
          {analytics.projectBreakdown.map((project, idx) => (
            <div
              key={project.id}
              style={{ width: `${project.percentage}%` }}
              className={`${PROJECT_COLORS[idx % PROJECT_COLORS.length]} transition-all duration-500 relative group cursor-pointer`}
              title={`${project.name}: ${project.hours}h (${project.percentage}%)`}
            />
          ))}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 pt-1">
          {analytics.projectBreakdown.map((project, idx) => (
            <button
              key={project.id}
              onClick={() => setSelectedProjectId(selectedProjectId === project.id ? 'all' : project.id)}
              className={`flex items-center gap-2 text-xs transition px-2 py-1 rounded-md ${
                selectedProjectId === project.id
                  ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold ring-1 ring-blue-500/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full ${PROJECT_COLORS[idx % PROJECT_COLORS.length]}`} />
              <span>{project.name}</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {project.percentage}%
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Two-Column Details: Daily Velocity Trends & Project Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Velocity Chart */}
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-500" /> Daily Velocity Breakdown
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Recorded engineering volume per day
              </p>
            </div>
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>

          <div className="h-56 flex items-end gap-3 pt-6 pb-2 px-2 border-b border-slate-200 dark:border-slate-800">
            {analytics.dailyBreakdown.map((day) => {
              const heightPct = Math.round((day.hours / maxDailyHours) * 100);
              const dayLabel = new Date(day.date).toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'numeric',
                day: 'numeric',
              });

              return (
                <div key={day.date} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                  <span className="text-[10px] font-semibold text-slate-500 opacity-0 group-hover:opacity-100 transition">
                    {day.hours}h
                  </span>
                  <div
                    style={{ height: `${heightPct}%` }}
                    className="w-full max-w-[32px] rounded-t-md bg-blue-500/80 group-hover:bg-blue-600 transition-all duration-300 shadow-sm"
                  />
                  <span className="text-[10px] text-slate-500 font-medium truncate w-full text-center">
                    {dayLabel}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
            <span>Minimum: 0h</span>
            <span>Target Velocity: 8.0h / day</span>
            <span>Peak Day: {maxDailyHours}h</span>
          </div>
        </div>

        {/* Detailed Projects Breakdown Table */}
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-500" /> Project Breakdown Summary
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Detailed metrics by project workspace
              </p>
            </div>
            {selectedProjectId !== 'all' && (
              <button
                onClick={() => setSelectedProjectId('all')}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
              >
                Clear filter
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="pb-2 font-medium">Project</th>
                  <th className="pb-2 font-medium text-center">Entries</th>
                  <th className="pb-2 font-medium text-right">Hours</th>
                  <th className="pb-2 font-medium text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredProjects.map((p, idx) => (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="py-2.5 font-medium text-slate-900 dark:text-white flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${PROJECT_COLORS[idx % PROJECT_COLORS.length]}`} />
                      <span className="truncate max-w-[200px]">{p.name}</span>
                    </td>
                    <td className="py-2.5 text-center text-slate-500 dark:text-slate-400">
                      {p.entriesCount}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-slate-900 dark:text-white">
                      {p.hours} hrs
                    </td>
                    <td className="py-2.5 text-right font-medium text-blue-600 dark:text-blue-400">
                      {p.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
