import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageMeta } from "@/components/shared/page-meta";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

interface WateringData {
  id: string;
  lahanId: string;
  perangkatId: string;
  pemicu: "otomatis" | "manual";
  dimintaOleh?: string | null;
  namaDimintaOleh?: string | null;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  moistureBeforePct: number;
  moistureAfterPct: number;
  status: "selesai" | "sedang_berjalan" | "gagal";
}

interface WateringsListResponse {
  waterings: WateringData[];
  total: number;
  limit: number;
  offset: number;
}

interface LahanData {
  id: string;
  nama: string;
}

export default function RiwayatPenyiramanPage() {
  const [lahanId, setLahanId] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<"date" | "efficiency">("date");
  const [dateFilter, setDateFilter] = useState<{ from: string; to: string }>({
    from: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    to: new Date().toISOString().split("T")[0],
  });
  const [typeFilter, setTypeFilter] = useState<"all" | "otomatis" | "manual">("all");
  const limit = 20;
  const offset = (page - 1) * limit;

  // Fetch lahan list
  const { data: lahanList = [] } = useSuspenseQuery({
    queryKey: ["lahan"],
    queryFn: async () => {
      const result = await api.get<{ lahan: LahanData[] }>("/lahan");
      return result.lahan || [];
    },
  });

  const { data, isLoading, error } = useSuspenseQuery({
    queryKey: ["waterings", lahanId, limit, offset, dateFilter, typeFilter, sortBy],
    queryFn: async () => {
      if (!lahanId) return { waterings: [], total: 0, limit, offset };
      const params = new URLSearchParams();
      params.append("lahanId", lahanId);
      params.append("limit", limit.toString());
      params.append("offset", offset.toString());
      if (dateFilter.from) params.append("from", dateFilter.from);
      if (dateFilter.to) params.append("to", dateFilter.to);
      if (typeFilter !== "all") params.append("pemicu", typeFilter);
      
      const result = await api.get<WateringsListResponse>(
        `/waterings?${params}`
      );
      
      // Apply client-side sorting
      let sorted = result.waterings || [];
      if (sortBy === "efficiency") {
        sorted.sort((a, b) => {
          const effA = calculateEfficiency(a.moistureBeforePct, a.moistureAfterPct);
          const effB = calculateEfficiency(b.moistureBeforePct, b.moistureAfterPct);
          return effB - effA;
        });
      }
      
      return { ...result, waterings: sorted };
    },
  });

  const calculateEfficiency = (before: number, after: number) => {
    if (after <= before) return 0;
    return ((after - before) / (100 - before)) * 100;
  };

  const waterings = data?.waterings || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / limit);

  const formatDateTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleString("id-ID", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "-";
    }
  };

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (minutes === 0) return `${secs}s`;
    if (secs === 0) return `${minutes}m`;
    return `${minutes}m ${secs}s`;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "selesai":
        return (
          <div className="inline-flex items-center gap-1">
            <span className="text-lg">✓</span>
            <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100">
              Selesai
            </Badge>
          </div>
        );
      case "sedang_berjalan":
        return (
          <div className="inline-flex items-center gap-1">
            <span className="animate-spin text-lg">⟳</span>
            <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100">
              Berjalan
            </Badge>
          </div>
        );
      case "gagal":
        return (
          <div className="inline-flex items-center gap-1">
            <span className="text-lg">✕</span>
            <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100">
              Gagal
            </Badge>
          </div>
        );
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getTriggerBadge = (pemicu: string) => {
    switch (pemicu) {
      case "otomatis":
        return (
          <div className="inline-flex items-center gap-1">
            <span className="text-lg">🤖</span>
            <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100">
              Otomatis
            </Badge>
          </div>
        );
      case "manual":
        return (
          <div className="inline-flex items-center gap-1">
            <span className="text-lg">👤</span>
            <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-100">
              Manual
            </Badge>
          </div>
        );
      default:
        return <Badge>{pemicu}</Badge>;
    }
  };

  const getEfficiencyColor = (efficiency: number) => {
    if (efficiency >= 80) return "text-green-600 dark:text-green-400";
    if (efficiency >= 60) return "text-yellow-600 dark:text-yellow-400";
    if (efficiency >= 40) return "text-orange-600 dark:text-orange-400";
    return "text-red-600 dark:text-red-400";
  };

  return (
    <>
      <PageMeta title="Riwayat Penyiraman" description="Lihat catatan penyiraman" />
      <PageBreadcrumb pageTitle="Riwayat Penyiraman" />

      <div className="space-y-6">
        {/* Filters Card */}
        <Card className="p-6">
          <h3 className="mb-4 font-semibold">Filter & Pencarian</h3>
          <div className="grid gap-4 md:grid-cols-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Pilih Lahan
              </label>
              <Select value={lahanId} onValueChange={(value) => {
                setLahanId(value || "");
                setPage(1);
              }}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pilih lahan..." />
                </SelectTrigger>
                <SelectContent>
                  {lahanList.map((lahan) => (
                    <SelectItem key={lahan.id} value={lahan.id}>
                      {lahan.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={dateFilter.from}
                onChange={(e) => {
                  setDateFilter({ ...dateFilter, from: e.target.value });
                  setPage(1);
                }}
                className="w-full rounded border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={dateFilter.to}
                onChange={(e) => {
                  setDateFilter({ ...dateFilter, to: e.target.value });
                  setPage(1);
                }}
                className="w-full rounded border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-800"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Tipe Penyiraman
              </label>
              <Select value={typeFilter} onValueChange={(value: any) => {
                setTypeFilter(value);
                setPage(1);
              }}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua</SelectItem>
                  <SelectItem value="otomatis">Otomatis</SelectItem>
                  <SelectItem value="manual">Manual</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Urutkan
              </label>
              <Select value={sortBy} onValueChange={(value: any) => setSortBy(value)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="date">Tanggal Terbaru</SelectItem>
                  <SelectItem value="efficiency">Efisiensi Tertinggi</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>

        {/* Main Content Card */}
        <Card className="p-6">
          {!lahanId ? (
            <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
              <div className="text-4xl">🌾</div>
              <p className="text-gray-600 dark:text-gray-400">Pilih lahan untuk melihat riwayat penyiraman</p>
            </div>
          ) : isLoading ? (
            <div className="flex flex-col items-center justify-center gap-4 py-12">
              <Spinner />
              <p className="text-gray-600 dark:text-gray-400">Memuat data...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
              <div className="text-4xl">⚠️</div>
              <p className="text-red-600 dark:text-red-400">Gagal memuat data penyiraman</p>
              <Button onClick={() => window.location.reload()}>
                Coba Lagi
              </Button>
            </div>
          ) : waterings.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
              <div className="text-4xl">📋</div>
              <p className="text-gray-600 dark:text-gray-400">Belum ada data penyiraman untuk filter ini</p>
            </div>
          ) : (
            <>
              {/* Stats Summary */}
              <div className="mb-6 grid gap-3 md:grid-cols-4">
                <div className="rounded-lg bg-blue-50 p-3 dark:bg-blue-900/20">
                  <p className="text-xs text-blue-600 dark:text-blue-300">Total Penyiraman</p>
                  <p className="mt-1 text-2xl font-bold text-blue-900 dark:text-blue-100">
                    {total}
                  </p>
                </div>
                <div className="rounded-lg bg-green-50 p-3 dark:bg-green-900/20">
                  <p className="text-xs text-green-600 dark:text-green-300">Otomatis</p>
                  <p className="mt-1 text-2xl font-bold text-green-900 dark:text-green-100">
                    {waterings.filter(w => w.pemicu === "otomatis").length}
                  </p>
                </div>
                <div className="rounded-lg bg-orange-50 p-3 dark:bg-orange-900/20">
                  <p className="text-xs text-orange-600 dark:text-orange-300">Manual</p>
                  <p className="mt-1 text-2xl font-bold text-orange-900 dark:text-orange-100">
                    {waterings.filter(w => w.pemicu === "manual").length}
                  </p>
                </div>
                <div className="rounded-lg bg-purple-50 p-3 dark:bg-purple-900/20">
                  <p className="text-xs text-purple-600 dark:text-purple-300">Durasi Rata-rata</p>
                  <p className="mt-1 text-2xl font-bold text-purple-900 dark:text-purple-100">
                    {Math.round(waterings.reduce((sum, w) => sum + w.durationSec, 0) / waterings.length)}s
                  </p>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableCell isHeader className="text-sm">
                        📅 Tanggal & Waktu
                      </TableCell>
                      <TableCell isHeader className="text-sm">
                        🔄 Tipe
                      </TableCell>
                      <TableCell isHeader className="text-sm text-right">
                        ⏱️ Durasi
                      </TableCell>
                      <TableCell isHeader className="text-sm text-right">
                        💧 Awal
                      </TableCell>
                      <TableCell isHeader className="text-sm text-right">
                        💧 Akhir
                      </TableCell>
                      <TableCell isHeader className="text-sm text-right">
                        ⚡ Efisiensi
                      </TableCell>
                      <TableCell isHeader className="text-sm">
                        ✓ Status
                      </TableCell>
                      <TableCell isHeader className="text-sm">
                        👤 Diminta Oleh
                      </TableCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {waterings.map((watering) => {
                      const efficiency = calculateEfficiency(
                        watering.moistureBeforePct,
                        watering.moistureAfterPct
                      );
                      return (
                        <TableRow key={watering.id}>
                          <TableCell className="font-medium text-sm">
                            {formatDateTime(watering.startedAt)}
                          </TableCell>
                          <TableCell className="text-sm">
                            {getTriggerBadge(watering.pemicu)}
                          </TableCell>
                          <TableCell className="text-right text-sm font-medium">
                            {formatDuration(watering.durationSec)}
                          </TableCell>
                          <TableCell className="text-right text-sm">
                            <span className="text-blue-600 dark:text-blue-400">
                              {watering.moistureBeforePct}%
                            </span>
                          </TableCell>
                          <TableCell className="text-right text-sm">
                            <span className="text-green-600 dark:text-green-400">
                              {watering.moistureAfterPct}%
                            </span>
                          </TableCell>
                          <TableCell className={`text-right text-sm font-semibold ${getEfficiencyColor(efficiency)}`}>
                            {Math.round(efficiency)}%
                          </TableCell>
                          <TableCell className="text-sm">
                            {getStatusBadge(watering.status)}
                          </TableCell>
                          <TableCell className="text-sm text-gray-600 dark:text-gray-400">
                            {watering.namaDimintaOleh || "-"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-6 flex items-center justify-center gap-2">
                  <Button
                    variant="ghost"
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                    size="sm"
                  >
                    ← Sebelumnya
                  </Button>
                  <div className="flex items-center gap-2">
                    {Array.from({ length: totalPages }).map((_, i) => (
                      <button
                        key={i + 1}
                        onClick={() => setPage(i + 1)}
                        className={`h-8 w-8 rounded text-sm font-medium transition-colors ${
                          page === i + 1
                            ? "bg-blue-500 text-white"
                            : "bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700"
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => setPage(Math.min(totalPages, page + 1))}
                    disabled={page === totalPages}
                    size="sm"
                  >
                    Berikutnya →
                  </Button>
                </div>
              )}
              <div className="mt-3 text-center text-sm text-gray-600 dark:text-gray-400">
                Halaman {page} dari {totalPages} • Total {total} record
              </div>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
