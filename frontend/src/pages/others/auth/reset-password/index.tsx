import { PageMeta } from "@/components/shared/page-meta";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ChevronLeftIcon } from "@/icons";
import { Link } from "react-router";

export default function ResetPasswordPage() {
  return (
    <div className="flex w-full flex-1 flex-col lg:w-1/2">
      <PageMeta
        title="Lupa Kata Sandi | GREENFLOW"
        description="Minta tautan reset kata sandi GREENFLOW melalui email."
      />

      <div className="mx-auto mb-5 w-full max-w-md sm:pt-10">
        <Link
          to="/signin"
          className="inline-flex items-center text-sm text-gray-500 transition-colors hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
        >
          <ChevronLeftIcon className="rtl:rotate-180" />
          Kembali ke halaman masuk
        </Link>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <div className="mb-5 sm:mb-8">
          <h1 className="sm:text-title-md mb-2 text-title-sm font-semibold text-gray-800 dark:text-white/90">
            Lupa kata sandi
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat
            kata sandi baru.
          </p>
        </div>

        <form className="space-y-5" onSubmit={(event) => event.preventDefault()}>
          <Field>
            <FieldLabel className="mb-1.5 block">
              Email <span className="text-red-500">*</span>
            </FieldLabel>
            <Input type="email" placeholder="nama@contoh.com" />
          </Field>

          <Button className="w-full" size="lg" type="submit">
            Kirim tautan reset
          </Button>
        </form>
      </div>
    </div>
  );
}
