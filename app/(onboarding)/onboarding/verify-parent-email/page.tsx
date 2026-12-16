import { copyMatrix } from "@/constants/copyMatrix";
import { confirmParentEmailToken } from "@/lib/parent-email/actions";

export const dynamic = "force-dynamic";

export default async function VerifyParentEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const result = await confirmParentEmailToken(
    typeof params.token === "string" ? params.token : "",
  );
  const copy = copyMatrix.parentEmailReach;
  const title =
    result === "verified"
      ? copy.verifyTitle
      : result === "expired"
        ? copy.verifyExpiredTitle
        : copy.verifyInvalidTitle;
  const body =
    result === "verified"
      ? copy.verifyBody
      : result === "expired"
        ? copy.verifyExpiredBody
        : copy.verifyInvalidBody;
  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-3 py-12">
      <h1 className="font-heading text-3xl font-extrabold text-nga-primary">{title}</h1>
      <p className="font-sans text-base leading-relaxed text-nga-slate">{body}</p>
    </section>
  );
}
