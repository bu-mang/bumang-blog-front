import { redirect } from "@/i18n/navigation";

export default function AdminHomePage({
  params,
}: {
  params: { locale: string };
}) {
  return redirect({ href: "/admin/appearance", locale: params.locale });
}
