"use client";

import { useEffect, useState } from "react";
import { PinBoxes } from "@/components/parent/parent-pin-gate";
import { CredentialForm } from "@/components/ui/credential-form";
import { copyMatrix } from "@/constants/copyMatrix";
import {
  listTeenChildrenForOversight,
  markLinkedChildAdult,
} from "@/lib/parent/mark-child-adult";
import { useHydrated } from "@/lib/ui/use-hydrated";

/**
 * On a linked teen's settings row. Hidden by the parent until the bucket is
 * teen_13_17. The tick opens the existing Parent PIN boxes.
 */
export function RemoveParentalOversight({ childId }: { childId: string }) {
  const copy = copyMatrix.dashboard.settings.removeParentalOversight;
  const hydrated = useHydrated();
  const [ticked, setTicked] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void listTeenChildrenForOversight().then((rows) => {
      if (!cancelled) setVisible(rows.some((row) => row.childId === childId));
    });
    return () => {
      cancelled = true;
    };
  }, [childId]);

  if (!visible) return null;

  if (done) {
    return (
      <p className="font-sans text-sm font-semibold text-[#031F82]" data-oversight-removed={childId}>
        {copy.done}
      </p>
    );
  }

  async function confirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await markLinkedChildAdult({ childId, pin });
      if (!result.ok) {
        setError(result.error);
        setPin("");
        return;
      }
      setDone(true);
    } catch {
      setError(copy.wrongChild);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2" data-remove-oversight={childId}>
      <label className="flex items-start gap-2 font-sans text-sm font-semibold text-[#031F82]">
        <input
          type="checkbox"
          className="mt-1"
          checked={ticked}
          onChange={(event) => {
            setTicked(event.target.checked);
            setError(null);
            setPin("");
          }}
        />
        <span>{copy.tick}</span>
      </label>
      {ticked ? (
        <CredentialForm className="space-y-2" onSubmit={confirm} noValidate>
          <p className="font-sans text-sm text-[#1E3A5F]">{copy.pinHint}</p>
          <PinBoxes value={pin} onChange={setPin} disabled={busy} label={copy.pinHint} />
          {error ? (
            <p className="font-sans text-sm font-semibold text-[#031F82]" role="alert">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={!hydrated || busy || pin.length !== 4}
            className="h-11 rounded-full bg-[#031F82] px-5 font-heading text-sm font-bold text-white disabled:opacity-50"
          >
            {busy ? copy.confirming : copy.confirm}
          </button>
        </CredentialForm>
      ) : null}
    </div>
  );
}
