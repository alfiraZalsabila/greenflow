import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BoltIcon, LeafIcon, LinkIcon } from "@/icons";
import { Link } from "react-router";

const stats = [
  {
    label: "Kelembapan tanah",
    value: "—",
    hint: "Menunggu data sensor",
    icon: LeafIcon,
  },
  {
    label: "Status pompa",
    value: "Mati",
    hint: "Mode otomatis",
    icon: BoltIcon,
  },
  {
    label: "Perangkat online",
    value: "0 / 0",
    hint: "Belum ada perangkat",
    icon: LinkIcon,
  },
];

export default function DashboardPage() {
  return (
    <div>
      <PageMeta
        title="Dashboard | GREENFLOW"
        description="Ringkasan kondisi lahan, status pompa, dan aktivitas penyiraman GREENFLOW."
      />
      <PageBreadcrumb pageTitle="Dashboard" />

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

      <Card className="mt-6">
        <CardHeader>
          <Badge variant="light" color="success" size="sm">
            Selamat datang
          </Badge>
          <CardTitle className="text-title-sm">
            Panel irigasi otomatis tanaman sawi
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="max-w-2xl text-sm leading-relaxed text-gray-600 dark:text-gray-300">
            GREENFLOW menampilkan kelembapan tanah, status pompa, dan riwayat
            penyiraman. Data akan tampil otomatis setelah perangkat ESP32
            terhubung dan mengirim telemetri.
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
