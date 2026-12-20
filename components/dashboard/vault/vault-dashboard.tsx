"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CashInPointsPanel } from "@/components/dashboard/points/cash-in-points-panel";
import { VaultAllocationModal } from "@/components/dashboard/vault/vault-allocation-modal";
import { VaultBucketDrilldown } from "@/components/dashboard/vault/vault-bucket-drilldown";
import { VaultDepositSection } from "@/components/dashboard/vault/vault-deposit-section";
import { VaultManageBudgetJarsModal } from "@/components/dashboard/vault/vault-manage-budget-jars-modal";
import { VaultHomeJarMove } from "@/components/dashboard/vault/vault-home-jar-move";
import { VaultCashBucket } from "@/components/dashboard/vault/vault-cash-bucket";
import { VaultMyMoneyCard } from "@/components/dashboard/vault/vault-my-money-card";
import { PremiumUpgradeModal } from "@/components/dashboard/premium-upgrade-modal";
import { ModalShell } from "@/components/ui/modal-shell";
import { copyMatrix } from "@/constants/copyMatrix";
import { fillCoinTemplate } from "@/lib/copy/coin-word";
import { advancedMoneyToolsCopy } from "@/lib/dashboard/advanced-money-tools/copy";
import { ADVANCED_MONEY_TOOLS_HREF } from "@/lib/dashboard/advanced-money-tools/nav";
import { GoldCoinIcon, LockIcon } from "@/lib/dashboard/icons";
import {
  useVaultActions,
  type PendingVaultDeposit,
} from "@/lib/dashboard/vault/use-vault-actions";
import { useTestingPremiumUnlocked } from "@/lib/dashboard/testing-premium";
import type { VaultBucketId } from "@/lib/dashboard/vault-buckets";
import type { VaultIncomeSourceId } from "@/lib/dashboard/vault-income-sources";
import { vaultCopy as vaultUiCopy } from "@/lib/dashboard/vault/copy";
import { vaultBucketsWithDisplayNames } from "@/lib/dashboard/vault/bucket-display-name";
import {
  vaultOverviewHairlineClass,
  vaultOverviewSectionTitleClass,
} from "@/lib/dashboard/vault/vault-my-money-card-styles";
import { useDashboardWallet } from "@/lib/dashboard/dashboard-wallet-context";
import { useXpExchangeGate } from "@/lib/dashboard/use-xp-exchange-gate";
import { recordUsageEvent } from "@/lib/usage/record-usage-event";

export function VaultDashboard() {
  const vaultCopy = copyMatrix.dashboard.vault;
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    isPremium,
    vaultBuckets,
    vaultGoals,
    totalSavings,
    spendingCategories,
    moneyToAllocate,
    handleLockIn,
    handleAssignCashBucket,
    handleVaultTransfer,
    handleMarkSpent,
    handleAssignGoals,
    handleSpendFromGoal,
    handleRenameBucket,
    handleAddCustomBucket,
    handleDeleteCustomBucket,
    handleUpdateGoalDetails,
    handleResetBucketBalance,
    handleResetAllBalances,
  } = useVaultActions();
  const advancedMoneyUnlocked = useTestingPremiumUnlocked();
  const { spendableXp } = useDashboardWallet();
  const xpExchange = useXpExchangeGate();
  const showCashInTile = xpExchange.ready && !xpExchange.blocked;

  const [expandedBucketId, setExpandedBucketId] = useState<VaultBucketId | null>(null);
  const [pendingDeposit, setPendingDeposit] = useState<PendingVaultDeposit | null>(
    null,
  );
  const [manageJarsModalOpen, setManageJarsModalOpen] = useState(false);
  const [assignCashOpen, setAssignCashOpen] = useState(false);
  const [cashInOpen, setCashInOpen] = useState(false);
  const [advancedMoneyUpgradeOpen, setAdvancedMoneyUpgradeOpen] =
    useState(false);

  useEffect(() => {
    if (!xpExchange.ready || xpExchange.blocked) {
      setCashInOpen(false);
      return;
    }
    if (searchParams.get("cashIn") === "1") {
      setCashInOpen(true);
    }
  }, [searchParams, xpExchange.blocked, xpExchange.ready]);

  useEffect(() => {
    recordUsageEvent("vault_visit");
  }, []);

  const displayBuckets = useMemo(
    () => vaultBucketsWithDisplayNames(vaultBuckets),
    [vaultBuckets],
  );

  const expandedBucket = useMemo(
    () => displayBuckets.find((bucket) => bucket.id === expandedBucketId) ?? null,
    [displayBuckets, expandedBucketId],
  );

  function openBucket(bucketId: VaultBucketId) {
    setExpandedBucketId(bucketId);
  }

  function closeBucketSheet() {
    setExpandedBucketId(null);
  }

  function handleDepositAndOpenAllocation(amount: number, source: VaultIncomeSourceId) {
    setPendingDeposit({ amount, source });
  }

  function handleDiscardPendingDeposit() {
    setPendingDeposit(null);
  }

  function handleAllocatePendingDeposit(allocations: Record<string, number>): boolean {
    if (!pendingDeposit) return false;
    const locked = handleLockIn(allocations, pendingDeposit);
    if (!locked) return false;
    setPendingDeposit(null);
    return true;
  }

  return (
    <div className="flex w-full min-w-0 flex-col">
      <VaultDepositSection onDeposit={handleDepositAndOpenAllocation} />

      <div className={`mt-8 ${vaultOverviewHairlineClass}`} role="presentation" />

      <div className="mt-8">
        <VaultMyMoneyCard
          buckets={displayBuckets}
          totalSavings={totalSavings}
          expandedBucketId={expandedBucketId}
          onToggleBucket={openBucket}
          onManageJarsClick={() => setManageJarsModalOpen(true)}
          footer={
            <VaultHomeJarMove
              buckets={displayBuckets}
              goals={vaultGoals}
              onVaultTransfer={handleVaultTransfer}
            />
          }
        />
      </div>

      {showCashInTile ? (
        <button
          type="button"
          onClick={() => setCashInOpen(true)}
          className="mt-6 flex w-full items-center gap-3 rounded-2xl bg-[#FFF7ED] px-4 py-3 text-left shadow-sm transition-transform active:scale-[0.99]"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#FFA503] text-[#031F82]">
            <GoldCoinIcon className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block ${vaultOverviewSectionTitleClass}`}>
              {vaultCopy.cashInTileLabel}
            </span>
            <span className="mt-0.5 block font-sans text-sm leading-snug text-[#1E3A5F]/75">
              {fillCoinTemplate(vaultCopy.cashInTileSubtext, spendableXp)}
            </span>
          </span>
        </button>
      ) : null}

      <VaultCashBucket
        amount={moneyToAllocate}
        onAssign={() => setAssignCashOpen(true)}
      />

      <div className={`mt-8 ${vaultOverviewHairlineClass}`} role="presentation" />

      <button
        type="button"
        onClick={() => {
          if (advancedMoneyUnlocked) {
            router.push(ADVANCED_MONEY_TOOLS_HREF);
            return;
          }
          setAdvancedMoneyUpgradeOpen(true);
        }}
        aria-label={advancedMoneyToolsCopy.vaultEntryAriaLabel}
        className="mt-8 flex w-full items-center gap-2 bg-transparent py-1 text-left"
      >
        {!advancedMoneyUnlocked ? (
          <LockIcon className="size-5 shrink-0 text-[#031F82]/55" />
        ) : null}
        <span className="min-w-0 flex-1">
          <span className={`block ${vaultOverviewSectionTitleClass}`}>
            {advancedMoneyToolsCopy.vaultEntryLabel}
          </span>
          <span className="mt-0.5 block font-sans text-sm leading-snug text-[#1E3A5F]/75">
            {advancedMoneyToolsCopy.vaultEntryBody}
          </span>
        </span>
      </button>

      <ModalShell
        isOpen={expandedBucket !== null}
        dismissOnBackdrop={false}
        align="center"
        labelledBy="vault-jar-sheet-title"
        backdropClassName="bg-[#031F82]/50"
        panelClassName="w-full max-w-sm max-h-[min(90vh,40rem)] overflow-y-auto rounded-2xl border-0 bg-white px-4 py-5 shadow-md sm:px-5"
      >
        {expandedBucket ? (
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h2 id="vault-jar-sheet-title" className="sr-only">
                {expandedBucket.name}
              </h2>
              <VaultBucketDrilldown
                bucket={expandedBucket}
                buckets={displayBuckets}
                goals={vaultGoals}
                totalSavings={totalSavings}
                spendingCategories={spendingCategories}
                onVaultTransfer={handleVaultTransfer}
                onMarkSpent={handleMarkSpent}
                onAssignGoals={handleAssignGoals}
                onUpdateGoalDetails={handleUpdateGoalDetails}
                onSpendFromGoal={handleSpendFromGoal}
                onClose={closeBucketSheet}
              />
            </div>
            <button
              type="button"
              onClick={closeBucketSheet}
              aria-label={vaultUiCopy.closeModalLabel}
              className="shrink-0 rounded-lg px-2 py-1 font-heading text-lg font-bold leading-none text-[#1E3A5F]/60 transition-colors hover:bg-[#BDE9FB]/40 hover:text-[#031F82]"
            >
              ✕
            </button>
          </div>
        ) : null}
      </ModalShell>

      <VaultAllocationModal
        isOpen={pendingDeposit !== null}
        onClose={handleDiscardPendingDeposit}
        buckets={displayBuckets}
        totalSavings={totalSavings}
        moneyIn={pendingDeposit?.amount ?? 0}
        onLockIn={handleAllocatePendingDeposit}
      />

      <VaultAllocationModal
        isOpen={assignCashOpen && moneyToAllocate > 0}
        onClose={() => setAssignCashOpen(false)}
        buckets={displayBuckets}
        totalSavings={totalSavings}
        moneyIn={moneyToAllocate}
        onLockIn={(allocations) => {
          const assigned = handleAssignCashBucket(allocations);
          if (!assigned) return false;
          setAssignCashOpen(false);
          return true;
        }}
      />

      <VaultManageBudgetJarsModal
        isOpen={manageJarsModalOpen}
        onClose={() => setManageJarsModalOpen(false)}
        buckets={vaultBuckets}
        isPremium={isPremium}
        onRenameBucket={handleRenameBucket}
        onAddCustomBucket={handleAddCustomBucket}
        onDeleteCustomBucket={handleDeleteCustomBucket}
        onResetBucketBalance={handleResetBucketBalance}
        onResetAllBalances={handleResetAllBalances}
        onBucketDeleted={(bucketId) => {
          if (expandedBucketId === bucketId) {
            setExpandedBucketId(null);
          }
        }}
      />

      <ModalShell
        isOpen={cashInOpen}
        onClose={() => setCashInOpen(false)}
        align="center"
        clearBottomNav
        labelledBy="vault-cash-in-title"
        backdropClassName="bg-[#031F82]/45 md:pl-[17rem]"
        panelClassName="mx-auto max-w-sm rounded-nga-xl bg-white p-5 shadow-nga-pop sm:p-6"
      >
        <CashInPointsPanel
          titleId="vault-cash-in-title"
          onDismiss={() => setCashInOpen(false)}
        />
      </ModalShell>

      <PremiumUpgradeModal
        isOpen={advancedMoneyUpgradeOpen}
        onClose={() => setAdvancedMoneyUpgradeOpen(false)}
        titleId="vault-advanced-money-premium-title"
      />
    </div>
  );
}
