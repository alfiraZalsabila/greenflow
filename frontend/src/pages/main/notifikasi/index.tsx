import { useState } from "react";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageMeta } from "@/components/shared/page-meta";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type NotificationType = "kering_soil" | "pump_failure" | "sensor_error" | "manual_trigger" | "system_alert";
type NotificationSeverity = "info" | "warning" | "error";

interface Notifikasi {
  id: string;
  tipe: NotificationType;
  lahanId: string;
  perangkatId?: string;
  pesan: string;
  severity: NotificationSeverity;
  baca: boolean;
  dibuatPada: string;
}

export default function NotifikasiPage() {
  const [severityFilter, setSeverityFilter] = useState<NotificationSeverity | "all">("all");
  const queryClient = useQueryClient();

  // Fetch notifications with auto-refresh
  const { data: notifikasi = [] } = useSuspenseQuery({
    queryKey: ["notifikasi"],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append("limit", "50");
      const result = await api.get<{ notifikasi: Notifikasi[] }>(`/notifikasi?${params}`);
      return result.notifikasi || [];
    },
    refetchInterval: 30000, // Auto-refresh every 30 seconds
  });

  // Mutations
  const markAsReadMutation = useMutation({
    mutationFn: async (notifId: string) => {
      return api.put(`/notifikasi/${notifId}/baca`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifikasi"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (notifId: string) => {
      return api.delete(`/notifikasi/${notifId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifikasi"] });
    },
  });

  // Filter notifications
  const filtered = notifikasi.filter((n) => {
    if (severityFilter !== "all" && n.severity !== severityFilter) return false;
    return true;
  });

  // Count unread
  const unreadCount = notifikasi.filter((n) => !n.baca).length;

  const getSeverityBadge = (severity: NotificationSeverity) => {
    switch (severity) {
      case "info":
        return <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100">Info</Badge>;
      case "warning":
        return <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-100">Peringatan</Badge>;
      case "error":
        return <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100">Error</Badge>;
    }
  };

  const getTypeLabel = (tipe: NotificationType) => {
    switch (tipe) {
      case "kering_soil":
        return "Tanah Kering";
      case "pump_failure":
        return "Pompa Gagal";
      case "sensor_error":
        return "Error Sensor";
      case "manual_trigger":
        return "Trigger Manual";
      case "system_alert":
        return "Alert Sistem";
      default:
        return tipe;
    }
  };

  const getTypeIcon = (tipe: NotificationType) => {
    switch (tipe) {
      case "kering_soil":
        return "🌵";
      case "pump_failure":
        return "💧";
      case "sensor_error":
        return "📡";
      case "manual_trigger":
        return "👤";
      case "system_alert":
        return "⚙️";
      default:
        return "📢";
    }
  };

  return (
    <>
      <PageMeta title="Notifikasi" description="Lihat alert dan notifikasi sistem" />
      <PageBreadcrumb pageTitle="Notifikasi" />

      <div className="space-y-6">
        {/* Header with stats */}
        <Card className="p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h3 className="text-lg font-semibold">Notifikasi</h3>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                Total: {notifikasi.length} | Belum dibaca: {unreadCount}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  // Mark all as read
                  notifikasi
                    .filter((n) => !n.baca)
                    .forEach((n) => markAsReadMutation.mutate(n.id));
                }}
                disabled={unreadCount === 0 || markAsReadMutation.isPending}
              >
                Tandai Semua Dibaca
              </Button>
            </div>
          </div>
        </Card>

        {/* Filters */}
        <Card className="p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end">
            <div className="flex-1">
              <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                Filter Severity
              </label>
              <div className="flex gap-2">
                {(["all", "info", "warning", "error"] as const).map((sev) => (
                  <button
                    key={sev}
                    onClick={() => setSeverityFilter(sev)}
                    className={`rounded px-3 py-2 text-sm font-medium transition-colors ${
                      severityFilter === sev
                        ? "bg-blue-500 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                    }`}
                  >
                    {sev === "all" ? "Semua" : sev === "info" ? "Info" : sev === "warning" ? "Peringatan" : "Error"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Notifications Table */}
        <Card className="p-6">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
              <div className="text-4xl">📭</div>
              <p className="text-gray-600 dark:text-gray-400">Tidak ada notifikasi</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableCell isHeader>Tipe</TableCell>
                    <TableCell isHeader>Pesan</TableCell>
                    <TableCell isHeader>Severity</TableCell>
                    <TableCell isHeader>Waktu</TableCell>
                    <TableCell isHeader>Status</TableCell>
                    <TableCell isHeader>Aksi</TableCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((notif) => (
                    <TableRow
                      key={notif.id}
                      className={notif.baca ? "" : "bg-blue-50 dark:bg-blue-900/10"}
                    >
                      <TableCell className="text-2xl">
                        {getTypeIcon(notif.tipe)} {getTypeLabel(notif.tipe)}
                      </TableCell>
                      <TableCell className="text-sm">
                        <p className="max-w-xs truncate">{notif.pesan}</p>
                        {notif.perangkatId && (
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Perangkat: {notif.perangkatId}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>{getSeverityBadge(notif.severity)}</TableCell>
                      <TableCell className="text-sm">
                        {new Date(notif.dibuatPada).toLocaleString("id-ID")}
                      </TableCell>
                      <TableCell>
                        {notif.baca ? (
                          <Badge className="bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100">
                            Dibaca
                          </Badge>
                        ) : (
                          <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100">
                            Baru
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {!notif.baca && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => markAsReadMutation.mutate(notif.id)}
                              disabled={markAsReadMutation.isPending}
                            >
                              Baca
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => deleteMutation.mutate(notif.id)}
                            disabled={deleteMutation.isPending}
                          >
                            Hapus
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
