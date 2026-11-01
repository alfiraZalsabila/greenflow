import { useLahan, useDevices, useLatestReadings } from "@/hooks/use-dashboard";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BoltIcon, LeafIcon, LinkIcon } from "@/icons";
import { Link } from "react-router";
import { useState, useMemo } from "react";

export default function DashboardPage() {
  const { data: lahanList = [], isLoading: lahanLoading } = useLahan();
  const [selectedLahan, setSelectedLahan] = useState<string | null>(null);

  // Set first lahan as default when loaded
  const lahanId = useMemo(() => {
    if (lahanList.length > 0 && !selectedLahan) {
      return lahanList[0].id;
    }
    return selectedLahan || lahanList[0]?.id;
  }, [lahanList, selectedLahan]);

  const { data: devices = [] } = useDevices(lahanId);
  
  // Get sensor for latest reading
  const sensor = useMemo(() => {
    return devices.find((d) => d.tipe === "sensor");
  }, [devices]);

  const { data: latestReading } = useLatestReadings(sensor?.id);

  // Count online devices
  const onlineCount = useMemo(() => {
    return devices.filter((d) => d.statusTerakhir?.online).length;
  }, [devices]);

  // Get latest moisture and pump status
  const moisture = latestReading?.moisturePct ?? null;
  const pumpState = latestReading?.pumpState ?? null;

  const stats = [
    {
      label: "Kelembapan tanah",
      value: moisture !== null ? `${moisture}%` : "—",
      hint: moisture !== null ? "Data terbaru" : "Menunggu data sensor",
      icon: LeafIcon,
    },
    {
      label: "Status pompa",
      value: pumpState ? pumpState : "—",
      hint: pumpState === "ON" ? "Pompa aktif" : "Pompa mati",
      icon: BoltIcon,
    },
    {
      label: "Perangkat online",
      value: `${onlineCount} / ${devices.length}`,
      hint: onlineCount > 0 ? "Terhubung" : "Tidak ada perangkat online",
      icon: LinkIcon,
    },
  ];

  if (lahanLoading) {
    return (
      <div>
        <PageMeta
          title="Dashboard | GREENFLOW"
          description="Ringkasan kondisi lahan, status pompa, dan aktivitas penyiraman GREENFLOW."
        />
        <PageBreadcrumb pageTitle="Dashboard" />
        <div className="flex items-center justify-center py-12">
          <p className="text-gray-500">Memuat data...</p>
        </div>
      </div>
    );
  }

  const currentLahan = lahanList.find((l) => l.id === lahanId);

  return (
    <div>
      <PageMeta
        title="Dashboard | GREENFLOW"
        description="Ringkasan kondisi lahan, status pompa, dan aktivitas penyiraman GREENFLOW."
      />
      <PageBreadcrumb pageTitle="Dashboard" />

      {/* Lahan selector */}
      {lahanList.length > 1 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-sm">Pilih Lahan</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {lahanList.map((lahan) => (
                <Button
                  key={lahan.id}
                  variant={lahanId === lahan.id ? "default" : "outline"}
                  size="sm"
                  nativeButton
                  onClick={() => setSelectedLahan(lahan.id)}
                >
                  {lahan.nama}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <Card key={stat.label}>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {stat.label}
                  </p>
                  <CardTitle className="mt-2 mb-0 text-3xl font-semibold">
                    {stat.value}
                  </CardTitle>
                </div>
                <span className="flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                  <Icon className="size-5" />
                </span>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {stat.hint}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Current lahan info */}
      {currentLahan && (
        <Card className="mt-6">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <Badge variant="light" color="success" size="sm">
                  {currentLahan.status === "aktif" ? "Aktif" : "Nonaktif"}
                </Badge>
                <CardTitle className="text-title-sm mt-2">
                  {currentLahan.nama}
                </CardTitle>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-500 dark:text-gray-400">Lokasi</p>
                <p className="font-medium">{currentLahan.lokasi}</p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">Luas</p>
                <p className="font-medium">
                  {currentLahan.luasM2 ? `${currentLahan.luasM2} m²` : "—"}
                </p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">
                  Ambang Kering
                </p>
                <p className="font-medium">
                  {currentLahan.parameter.ambangKering}%
                </p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400">Ambang Cukup</p>
                <p className="font-medium">
                  {currentLahan.parameter.ambangCukup}%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Devices list */}
      {devices.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-title-sm">Perangkat</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {devices.map((device) => (
                <div
                  key={device.id}
                  className="flex items-center justify-between rounded-lg border border-gray-200 p-3 dark:border-gray-700"
                >
                  <div>
                    <p className="font-medium">{device.nama}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {device.tipe} — {device.id}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {device.statusTerakhir?.online !== undefined && (
                      <Badge
                        variant="light"
                        color={
                          device.statusTerakhir.online ? "success" : "gray"
                        }
                        size="sm"
                      >
                        {device.statusTerakhir.online ? "Online" : "Offline"}
                      </Badge>
                    )}
                    {device.status === "aktif" && (
                      <Badge variant="light" color="info" size="sm">
                        Aktif
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Info & actions */}
      <Card className="mt-6">
        <CardHeader>
          <Badge variant="light" color="success" size="sm">
            Informasi
          </Badge>
          <CardTitle className="text-title-sm">
            Sistem Irigasi Otomatis GREENFLOW
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="max-w-2xl text-sm leading-relaxed text-gray-600 dark:text-gray-300">
            Dashboard ini menampilkan status kelembapan tanah, kontrol pompa
            otomatis, dan riwayat penyiraman. Sistem akan secara otomatis
            mengontrol pompa berdasarkan sensor kelembapan dan logika fuzzy
            Sugeno yang telah dikonfigurasi.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button nativeButton={false} render={<Link to="/penyiraman" />}>
              Buka kontrol penyiraman
            </Button>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link to="/riwayat" />}
            >
              Lihat riwayat
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
