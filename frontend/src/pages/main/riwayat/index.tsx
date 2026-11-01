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

export default function RiwayatPenyiramanPage() {
  const [lahanId, setLahanId] = useState("");
  const [page, setPage] = useState(1);
  const limit = 10;
  const offset = (page - 1) * limit;

  const { data, isLoading, error } = useSuspenseQuery({
    queryKey: ["waterings", lahanId, limit, offset],
    queryFn: async () => {
      if (!lahanId) return { waterings: [], total: 0, limit, offset };
      const result = await api.get<WateringsListResponse>(
        `/waterings?lahanId=${lahanId}&limit=${limit}&offset=${offset}`
      );
      return result;
    },
  });

  const waterings = data?.waterings || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / limit);

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString("id-ID", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    } catch {
      return "-";
    }
  };

  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch {
      return "-";
    }
  };

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}m ${secs}s`;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "selesai":
        return <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100">Selesai</Badge>;
      case "sedang_berjalan":
        return <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100">Berjalan</Badge>;
      case "gagal":
        return <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100">Gagal</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getTriggerBadge = (pemicu: string) => {
    switch (pemicu) {
      case "otomatis":
        return <Badge className="bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-300">Otomatis</Badge>;
      case "manual":
        return <Badge className="bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300">Manual</Badge>;
      default:
        return <Badge>{pemicu}</Badge>;
    }
  };

  return (
    <>
      <PageMeta title="Riwayat Penyiraman" description="Lihat catatan penyiraman" />
      <PageBreadcrumb pageTitle="Riwayat Penyiraman" />

      <Card className="p-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Pilih Lahan
            </label>
            <Select value={lahanId} onValueChange={(value) => value && setLahanId(value)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih lahan..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="lahan-1">Lahan 1</SelectItem>
                <SelectItem value="lahan-2">Lahan 2</SelectItem>
                <SelectItem value="lahan-3">Lahan 3</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {!lahanId ? (
          <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
            <p className="text-gray-600 dark:text-gray-400">Pilih lahan untuk melihat riwayat penyiraman</p>
          </div>
        ) : isLoading ? (
          <div className="flex flex-col items-center justify-center gap-4 py-12">
            <Spinner />
            <p className="text-gray-600 dark:text-gray-400">Memuat data...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
            <p className="text-red-600 dark:text-red-400">Gagal memuat data penyiraman</p>
            <Button onClick={() => window.location.reload()}>
              Coba Lagi
            </Button>
          </div>
        ) : waterings.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
            <p className="text-gray-600 dark:text-gray-400">Belum ada data penyiraman untuk lahan ini</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableCell isHeader>Tanggal</TableCell>
                    <TableCell isHeader>Waktu</TableCell>
                    <TableCell isHeader>Pemicu</TableCell>
                    <TableCell isHeader>Kelembapan Awal</TableCell>
                    <TableCell isHeader>Kelembapan Akhir</TableCell>
                    <TableCell isHeader>Durasi</TableCell>
                    <TableCell isHeader>Status</TableCell>
                    <TableCell isHeader>Diminta Oleh</TableCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {waterings.map((watering) => (
                    <TableRow key={watering.id}>
                      <TableCell className="font-medium">{formatDate(watering.startedAt)}</TableCell>
                      <TableCell>{formatTime(watering.startedAt)}</TableCell>
                      <TableCell>{getTriggerBadge(watering.pemicu)}</TableCell>
                      <TableCell>{watering.moistureBeforePct}%</TableCell>
                      <TableCell>{watering.moistureAfterPct}%</TableCell>
                      <TableCell>{formatDuration(watering.durationSec)}</TableCell>
                      <TableCell>{getStatusBadge(watering.status)}</TableCell>
                      <TableCell className="text-sm text-gray-600 dark:text-gray-400">
                        {watering.namaDimintaOleh || "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {totalPages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-2">
                <Button
                  variant="ghost"
                  onClick={() => setPage(Math.max(1, page - 1))}
                  disabled={page === 1}
                >
                  Sebelumnya
                </Button>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  Halaman {page} dari {totalPages}
                </span>
                <Button
                  variant="ghost"
                  onClick={() => setPage(Math.min(totalPages, page + 1))}
                  disabled={page === totalPages}
                >
                  Berikutnya
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}
