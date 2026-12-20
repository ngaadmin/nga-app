import { CLASS_ACCOUNT_XP_MESSAGE } from "@/lib/dashboard/class-account-cash-in";

export const COPY_USERNAME_TOKEN = "[Username]" as const;

export const copyMatrix = {
  onboarding: {
    entryGate: {
      primaryCta: "Try the app",
    },
    signIn: {
      title: "Log in",
      submit: "Log in",
      identifierLabel: "Email or username",
      identifierPlaceholder: "Email or username",
      passwordLabel: "Password",
      forgotPassword: "Forgot password?",
      noAccount: "Don't have an account?",
      createAccount: "Create an account",
      alreadyHaveAccount: "Already have an account?",
      heroLogIn: "Log in",
      forgotUsername: "Forgot username?",
      recoveryEmailLabel: "Email",
      recoveryEmailPlaceholder: "you@example.com",
      recoveryLoginUsernameLabel: "Username",
      recoveryLoginUsernamePlaceholder: "your username",
      recoveryUsernameSubmit: "Send Username",
      recoveryCredentialSubmit: "Send Reset Email",
      recoveryCancel: "Back to log in",
      recoveryUsernameHint:
        "We'll email the username(s) linked to this address. Parents log in with email.",
      recoverySending: "Sending…",
      recoveryUsernameSuccess:
        "If that email is on file, we sent the username there. Check the inbox (and spam).",
      recoveryPasswordHint:
        "Parents and Mavericks: email is enough. If you log in with a username, enter it so we reset that one account.",
      recoveryPasswordSuccessTitle: "Check your email",
      recoveryPasswordSuccess:
        "Your password reset request has been submitted. If that email is on file, check your inbox for a link to set a new password.",
      recoveryPasswordSuccessLearner:
        "Your password reset request has been submitted. If that login is on file, check the email linked to it for a link to set a new password. Learner reset links go to the parent email when that is the recovery address.",
      recoveryNeedAccount:
        "Enter the email for that login, or a username that identifies one account.",
      credentialsMismatch:
        "Those details don't match. Check your email or username and password.",
      signInUnavailable: "Could not sign in. Try again shortly.",
      profileOpenFailed: "We could not open your profile. Try again.",
      signingIn: "Signing in…",
    },
    chooseAccount: {
      title: "Who is this account for?",
      learner: "I'm the learner",
      parent: "I'm a parent",
    },
    pendingConsent: {
      heading: "Waiting for a parent's OK",
      body: "You can keep playing in the Academy while you wait! Your coins will start saving once a parent approves your account.",
      headingApproved: "You're cleared to play!",
      bodyApproved:
        "Your parent or guardian said yes. Pick up right where you left off.",
      resend: "Resend approval email",
      resending: "Sending…",
      keepPlaying: "Keep playing",
      continue: "Continue in the app",
      logOut: "Back to the Academy",
    },
    /** Learner sign-up button that asks a parent to approve (under 16). */
    parentApprovalRequest: {
      submit: "Send to my parent",
      parentEmailHint:
        "Approval saves your coins. You can keep playing while you wait.",
    },
    approvalSaved: {
      heading: "Approval saved. {username} is active.",
      body: "You can follow their progress in your parent account.",
      logIn: "Log in",
    },
    /** Draft copy for Cath's review (30 Oct 2026). Shared by every decline screen. */
    parentDecline: {
      confirmTitle: "Are you sure?",
      confirmBody:
        "We'll delete all the data linked to your child's profile. This can't be undone.",
      confirmAction: "Yes, decline and delete",
      confirmBusy: "Declining…",
      cancelAction: "Go back",
      declinedTitle: "Request declined",
      declinedBody: "We'll delete this account's details.",
      declinedClose: "Close",
    },
    parentFirstWelcome: {
      heading: "Your parent account is ready",
      intro: "Here is what you can do from here:",
      points: [
        "Follow your child's progress.",
        "Jump into the app yourself if you want.",
        "Build money habits and skills too.",
      ],
      disclaimer:
        "NextGenAchiever$ is an educational tool - not a financial product.",
      cta: "Open Account settings",
    },
  },
  dashboard: {
    greeting: "Hey, [Username]! Let's build wealth.",
    subheading: "Pick your path",
    settings: {
      title: "Settings",
      description:
        "Your account cockpit - manage settings, parent tools, and point conversion.",
      guestCallout: {
        heading: "Guest settings",
        body: "More settings are available once you sign up for an account.",
        signUpNow: "Sign up now",
      },
      account: {
        class: "Class",
        passwordReset: "Password reset",
        passwordResetTitle: "Reset a password",
        passwordResetParentHint:
          "We'll email one reset link for this login.",
        passwordResetChildHint:
          "Learner logins reset through the parent email on file. We'll send a reset link there.",
        passwordResetSubmit: "Send reset email",
        passwordResetSending: "Sending…",
        passwordResetSuccess:
          "If that email is on file, we sent a reset there. Check the inbox (and spam).",
        passwordResetNeedEmail:
          "This profile needs a parent email on file before we can send a reset.",
        passwordResetCancel: "Cancel",
        changeParentPin: "Change Parent PIN",
        accounts: "Family accounts",
        subscription: "Subscription",
        logOut: "Log out",
      },
      accountSubscription: {
        title: "Family accounts",
        description: "Manage your master account and linked learners.",
        learnerDescription: "Your learner account.",
        backLabel: "Back to Settings",
        accountsHeading: "Accounts",
        masterBadge: "Master account",
        childBadge: "Learner account",
        emptyChildren: "No linked learner accounts yet.",
        addLinkedProfile: "Add profile",
        addProfile: "Add a child",
        linkProfile: "Approve profile",
        addLinkedTitle: "Add profile",
        addLinkedTrackHeading: "Pick their learning track",
        addLinkedTrackHint:
          "Choose the age range that matches this learner. That sets their tools and content.",
        addLinkedContinue: "Continue",
        addLinkedDetailsHeading: "Set their login",
        addLinkedDetailsHint:
          "They join your household as approved. Username and password recovery uses your email.",
        addLinkedUsernameLabel: "Username",
        addLinkedPasswordLabel: "Password",
        addLinkedConfirmPasswordLabel: "Confirm password",
        addLinkedParentEmailLabel: "Parent email",
        addLinkedParentEmailHint:
          "This is your signed-in email. Recovery for you and this learner uses this address.",
        addLinkedSubmit: "Add profile",
        addLinkedSubmitting: "Adding…",
        addLinkedBackTrack: "Back to track",
        addLinkedBackAccounts: "Back to Accounts",
        addLinkedNeedParent: "Create your parent profile first before you can add a child.",
        addLinkedNeedEmail:
          "Your parent account needs an email before you can add a profile.",
        needParentPrompt:
          "Create your parent profile first. Then you can add or link a learner.",
        createParentTitle: "Create your parent profile",
        createParentHint:
          "This is your master login. After this, you can add a child or link a pending request.",
        createParentEmailLabel: "Your email",
        createParentEmailHint:
          "This email is your parent login, and recovery for you and linked learners uses this address.",
        createParentUsernameLabel: "Your username",
        createParentPasswordLabel: "Password",
        createParentConfirmPasswordLabel: "Confirm password",
        createParentSubmit: "Create parent profile",
        createParentSubmitting: "Creating…",
        noAccountsYet: "No registered accounts found for this session.",
        guestEmptyHint:
          "You're in a temporary session. Create an account to keep this progress.",
        guestCreateParent: "Create parent account",
        guestSaveLearner: "Save learner progress",
        linkingProfile: "Approving…",
        deleteChild: "Delete account",
        deleteChildNamed: "Delete {username} account",
        deleteSectionHeading: "Remove accounts",
        approveChild: "Approve profile",
        approveChildError:
          "We could not approve this learner. Try again or use the approval email link.",
        pendingApprovalBadge: "Pending approval",
        deleteMaster: "Delete master account",
        deleteMasterHint:
          "This deletes your account and all associated child accounts.",
        childRowManage: "Manage",
        deleteChildTitle: "Delete learner account?",
        deleteChildConfirm:
          "Delete this learner account? This will permanently remove all data associated with the account - including progress, achievements, and activity - and cannot be undone.",
        deleteChildError: "We could not delete this learner. Try again.",
        deleteMasterTitle: "Delete master account?",
        deleteMasterConfirm:
          "This cannot be undone. Deleting your master account will permanently remove:",
        deleteMasterConfirmParent: "your parent / master account",
        deleteMasterConfirmChildren: "ALL linked child / learner accounts",
        deleteMasterConfirmData: "associated progress and account data",
        deleteMasterAcknowledge:
          "I understand this permanently deletes my household.",
        deleteMasterDeleting: "Deleting…",
        deleteMasterError:
          "We could not delete this household. Your parent login is still active. Try again.",
        deleteConfirmAction: "Delete permanently",
        deleteCancelAction: "Cancel",
        deletePinLabel: "Parent PIN",
        learningPathLabel: "Learning path",
        changeTrack: "Change path",
        changeTrackClose: "Close",
        changeTrackError: "We could not update this learning track. Try again.",
        changeTrackConfirmTitle: "Change learning track?",
        changeTrackConfirmSwitch:
          "Switch {username} to {track}?",
        changeTrackConfirmReset:
          "Changing track resets this learner's Academy progress and skill trophies.",
        changeTrackConfirmAge:
          "Each track is age-specific. Lessons, scenarios, and skills match that age band - for example, a 10-year-old should not be on Maverick.",
        changeTrackConfirmAction: "Change track",
        changeTrackCancelAction: "Cancel",
      },
      subscription: {
        title: "Subscription",
        description: "Manage your NextGenAchievers plan.",
        backLabel: "Back to Settings",
        placeholder: "Coming soon. No need to test this right now.",
      },
      profile: {
        joinDateLabel: "Joined",
      },
      parentMode: {
        label: "Parent Mode",
        shortLabel: "Parent",
        enabledHint: "Preferences unlocked - you can adjust these settings.",
        pinTitle: "Parent PIN Required",
        pinBody:
          "Enter the parent PIN to open Preferences. Conversion rate and learning track stay under master control.",
        setupTitle: "Set Parent PIN",
        setupBody:
          "No parent PIN yet. Choose a 4-digit code to secure Preferences.",
        setupNewLabel: "New PIN",
        pinPlaceholder: "4-digit PIN",
        setupConfirmLabel: "Confirm new PIN",
        pinError: "That PIN didn't match. Try again.",
        setupMismatch: "PINs don't match - try again.",
        pinConfirm: "Unlock Preferences",
        setupSave: "Save & Unlock Preferences",
        pinCancel: "Cancel",
      },
      parentHub: {
        title: "Preferences",
        lockedSubtext: "PIN required for master controls",
        unlockedSubtext: "Tap a feature to expand and manage it",
        lockedBadge: "Locked",
        unlockedBadge: "Open",
        unlockButton: "Enter Parent PIN",
        lockHub: "Lock Preferences",
      },
      parentHubFeatures: {
        pointsConversion: "Coins cash rate",
        pointsConversionSummaryLocked: "Set what 100 coins are worth in the app",
        pointsConversionNotSet: "Not set yet",
        learningTrack: "Change learning track",
        removeOversight: "Parental oversight",
        removeOversightSummary: "Mark a learner as 18 or over",
        learningTrackSummaryLocked: "View and update the learner age track",
        currency: "Display currency",
        currencySummaryLocked: "Choose currency shown in Vault",
      },
      removeParentalOversight: {
        tick: "My child is now over 18, remove parental oversight",
        pinHint: "Enter your Parent PIN to confirm.",
        confirm: "Confirm",
        confirming: "Saving...",
        done: "Parental oversight is removed for this learner.",
        wrongChild: "That learner can't be updated.",
        notLinked: "That learner isn't linked to your account.",
        refused: "Only a parent can do that.",
      },
      learningTrack: {
        intro:
          "Each learning track is built for a specific age band — lessons, scenarios, and skills match how learners that age think and operate.",
        tierUpdateNote:
          "Changing the learner tier updates Academy content to age-relevant scenarios and skills.",
        progressResetWarningTitle: "Progress reset",
        progressResetWarning:
          "Switching tracks resets Academy lesson progress and skill trophies. Vault balances and coins stay put.",
        progressResetConfirmed:
          "Academy progress and skill trophies were reset for the new track.",
        currentBadge: "Current",
        agesTemplate: "Ages {range}",
        skillsTemplate: "{count} skills",
        save: "Save Track",
        savedTitle: "Track Updated",
        savedAcknowledge: "Got it",
        unchanged: "That track is already saved.",
        lockedHint: "Unlock Preferences to change the learning track.",
      },
      currency: {
        heading: "Display currency",
        summary:
          "Shown in Vault and coins cash-in. Amounts stay the same, only the symbol changes.",
        lockedHint: "Currency can be changed anytime in Settings.",
        savedNote: "Currency updated across Vault.",
      },
      changePin: {
        title: "Change Parent PIN",
        body: "Verify your current PIN, then set a new 4-digit parent code.",
        currentLabel: "Current PIN",
        newLabel: "New PIN",
        confirmLabel: "Confirm new PIN",
        currentError: "Current PIN doesn't match.",
        newInvalid: "New PIN must be exactly 4 digits.",
        mismatch: "New PINs don't match - try again.",
        sameAsOld: "Pick a different PIN than your current one.",
        forgotPin: "Forgot PIN?",
        forgotPinSending: "Sending…",
        forgotPinSuccess: "We've emailed you a link to reset your PIN.",
        pinSaved: "PIN saved",
        save: "Save New PIN",
        cancel: "Cancel",
      },
      conversion: {
        heading: "Coins cash rate",
        rateTemplate: " coins = $1.00",
        summary:
          "When your kid cashes in coins, that amount goes into Cash in their Vault. They can assign it to jars. It is the amount you agreed to pay them. The app doesn't move any money.",
        vaultCashInHint:
          "Set the rate here in Settings. Example: 100 coins = $2.00. Your kid cashes in from the coin icon.",
        unsetHint:
          "Type what 100 coins are worth, then save. Example: 2 for $2, or 0.50 for 50 cents. $3 works too. You can change it later. The next cash-in uses the new rate. Cash already in the Vault stays put. The amount is what you agreed to pay. The app doesn't move any money.",
        owedToTemplate: "Owed to {name}",
        markAsPaid: "Mark as paid",
        markAsPaidConfirm: "Mark this as paid? The total goes back to zero.",
        markAsPaidYes: "Yes, mark as paid",
        markAsPaidCancel: "Cancel",
        markAsPaidError: "Could not mark that as paid. Try again.",
        saveRate: "Save rate",
        rateAmountLabel: "Amount for 100 coins",
        rateAmountPlaceholder: "2.00",
        invalidRateError:
          "Enter an amount like 2, 3, or 0.50, up to $999.99 per 100 coins.",
        largeRateConfirm: "That's a large rate. Save 100 coins = {amount}?",
        largeRateConfirmYes: "Confirm",
        largeRateConfirmNo: "Cancel",
        rateSavedTemplate: "Saved. 100 coins = {amount}. They can cash in now.",
        noLinkedChild: "Add your kid under Accounts, then set the rate here.",
        whichKidLabel: "Which kid",
        convertNowHeading: "Convert Now",
        convertFullBalance: "Cash in all coins",
        customAmountLabel: "Coins to cash in",
        customAmountPlaceholder: "Whole number",
        chooseAmountHint: "Type a whole number, or tap Cash in all coins.",
        invalidAmountError: "Enter a whole number of coins.",
        overBalanceError: "That's more coins than you can cash in.",
        zeroPayoutError: "That's under 1 cent. Those coins stay in your balance.",
        partialUseTemplate: "That uses {points} {unit}. The rest stays in your balance.",
        payoutReadoutTemplate: "{points} {unit} = {amount}",
        sendToVault: "Send to Vault",
        disclaimer:
          "This is the amount your parent agreed to pay. The app doesn't move any money.",
        confirmTitle: "In-app cash",
        confirmBody:
          "This is the amount your parent agreed to pay. The app doesn't move any money.",
        confirmAcknowledge: "Got it",
        cashInHeading: "Cash in coins",
        cashInRateHint: "Rate: {rate}",
        rateNotSetHint: "Rate: not set yet",
        xpAvailableTemplate: "{points} {unit} to cash in",
        lifetimeXpTemplate: "Lifetime coins: {points}. Cashing in does not change this.",
        noPointsError: "No coins to cash in yet. Keep learning!",
        claimingLabel: "Cashing in…",
        childPayoutReadoutTemplate: "{points} {unit} = {amount}",
        cashDestinationHint:
          "This goes into Cash in your Vault. You can assign it to jars. It is the amount your parent agreed to pay. The app doesn't move any money.",
        claimCashReward: "Cash in",
        successTitle: "Cashed in",
        successBodyTemplate:
          "{amount} is now in Cash in your Vault. Assign it to a jar when you are ready. Your parent can see this in their account.",
        successAcknowledge: "Let's Go!",
        checkingAccount: "Checking your account…",
        guestCashInBody:
          "Save your progress to cash in your coins. Sign up, and it stays with you.",
        guestCashInAction: "Save progress",
        askParentTitle: "Agree a rate first",
        askParentWhat:
          "Talk to your parent to set a rate, like 100 coins = $2.",
        askParentExchange:
          "They set it in Settings. Then you can cash in here. The amount is what they agreed to pay. The app doesn't move any money.",
        askParentBody:
          "Talk to your parent to set a rate, like 100 coins = $2. They set it in Settings, then you can cash in here.",
        classAccountBody: CLASS_ACCOUNT_XP_MESSAGE,
        classAccountCashInNote: "Class seats don't cash in coins here.",
        askParentIfParentBody:
          "Set the coins cash rate in Settings. Pick an amount for 100 coins, like $2 or 50 cents. Then coins can be cashed in here. The amount is what you agreed to pay. The app doesn't move any money.",
      },
    },
    academy: {
      title: "Academy",
      description:
        "Bite-sized learning missions. Master the 18 core financial skills through interactive games.",
      /**
       * Shown once on the Academy hub after Lessons 1–9 are all complete.
       * Keep this wording free of internal build labels.
       */
      testingComplete: {
        heading: "You've reached the end of Academy testing!",
        body: "Thank you so much for testing this part of NextGenAchiever$. If you haven't already, please have a look around and test other areas of the app too.",
        cta: "Keep exploring",
        closeAriaLabel: "Close",
      },
      journey: {
        heading: "Your Mission Map",
        xpLabel: "coins",
        lockedLabel: "Locked",
        skillsCupLabel: "Achievements",
        skillsCupTip: "Your medals live in Achievements on your profile. Tap your avatar anytime.",
        nodes: [
          {
            id: "cash-stash",
            number: 1,
            subtitle: "Control Your Spending",
            focusAreas: "Stop the behaviors and beliefs that keep people stuck in scarcity",
            iconPath: "/dashboard/money-bag.svg",
          },
          {
            id: "leveling-up-loot",
            number: 2,
            subtitle: "Start making money",
            focusAreas: "Create real cash so money stops being theoretical",
            iconPath: "/dashboard/trend-up.svg",
          },
          {
            id: "interest-multiplier",
            number: 3,
            subtitle: "Be the boss of your money",
            focusAreas: "Stop leakage and install a personal operating system",
            iconPath: "/dashboard/bank-building.svg",
          },
          {
            id: "goal-crusher",
            number: 4,
            subtitle: "Grow the money you have",
            focusAreas: "Make surplus capital start working",
            iconPath: "/dashboard/goal-target.svg",
          },
          {
            id: "scammer-defense",
            number: 5,
            subtitle: "Increase your earning power",
            focusAreas: "Raise the value and efficiency of what you earn",
            iconPath: "/dashboard/shield-check.svg",
          },
          {
            id: "savings-streak",
            number: 6,
            subtitle: "Learn Passive Income",
            focusAreas: "Move from trading time for money to ownership",
            iconPath: "/dashboard/piggy-bank.svg",
          },
        ],
      },
    },
    launchpad: {
      title: "Business Launchpad",
      description:
        "Launch your own business, step by step. Start with the Dog Walking business!",
      /**
       * PLACEHOLDER wording for Storybird to replace.
       * Shown to an under-13 learner before a parent has approved the account.
       */
      under13LevelStop: {
        title: "A parent still needs to say OK",
        body: "You can play Level 1 and Level 2. The next levels open after a parent approves your account.",
        back: "Go back",
      },
      /**
       * Launchpad guests only, after Level 2. Cath's sentence. Not the Academy
       * save-your-progress line. The button still opens learner sign-up.
       */
      guestExplore: {
        heading: "If you want to continue playing, create an account.",
        cta: "Create my account",
        notNow: "Not now",
      },
    },
    community: {
      title: "Community",
      description:
        "Monthly challenges and the friends leaderboard — see how you stack up.",
    },
    vault: {
      title: "Vault",
      description:
        "My wealth cockpit. Track my assets, revenue, and watch my net worth climb.",
      cashInTileLabel: "Cash in coins",
      cashInTileSubtext: "{points} {unit} to cash in",
      budget: {
        sectionTitle: "Budget Allocation",
        depositHeading: "Add money",
        depositButton: "Deposit Income",
        poolLabel: "Money to Allocate",
        moneyInLabel: "Money in",
        notAllocatedLabel: "Not allocated",
        assignAllMoneyHint: "Make sure all the money is assigned a home.",
        allocationSplitTip:
          "We parked your cash in the four jars so you don’t have to do the math. This is the recommended split, but you can change it if you want the money in different jars.",
        allocationSplitTipAriaLabel: "About this split",
        allocationSplitTipClose: "Close",
        currencySettingsNote:
          "Currency can be changed in Settings → Preferences.",
        remainingLabel: "Money to allocate",
        toAllocateAmountTemplate: "+{amount}",
        toAllocateActionLabel: "to allocate",
        toAllocateAriaLabel: "Go to allocation: {amount} to allocate",
        allocatePoolCta: "Allocate",
        fullyAllocatedLabel: "Fully Allocated!",
        lockItIn: "Allocate Now",
        move: "Move",
        spendAction: "Spend",
        moveAction: "Move",
        deleteBucket: "Delete jar",
        deleteBucketDisabledHint: "Empty this jar before deleting it.",
        spendCategoryLabel: "Category",
        spendAmountLabel: "Amount",
        spendConfirm: "Spend",
        actionCancel: "Cancel",
        bucketEmptyHint: "Nothing in this jar yet.",
        manageSpendingCategories: "Manage Spending Categories",
        manageCategoriesHeading: "My spending categories",
        customCategoryPlaceholder: "New category name",
        addCategory: "Add Category",
        premiumCategoriesTitle: "Custom Spending Categories",
        premiumCategoriesBody:
          "Premium lets me rename the built-in categories and add my own. Perfect when my spending style is more than snacks and fun.",
        defaultCategories: {
          foodSnacks: "Food & Snacks",
          funEntertainment: "Fun & Entertainment",
          personalItems: "Personal Items",
          gifts: "Gifts",
          other: "Other",
        },
        markAsSpent: "Mark as Spent",
        inJarTemplate: "{amount}",
        fromPoolLabel: "From this deposit",
        addCustomBucket: "Add Budget Jars",
        renameBucket: "Rename",
        bucketLimitTemplate: "{count} / {max} jars",
        premiumRenameTitle: "Level Up My Vault",
        premiumRenameBody:
          "Renaming Save, Spend, Give, and Emergencies is a Premium perk. Freemium keeps the starter jars - upgrade to name them my way.",
        premiumUnlock: "Unlock Premium Tier",
        premiumLater: "Maybe later",
        premiumComingSoonTitle: "Coming soon",
        premiumComingSoonBody: "Coming soon. No need to test this right now.",
        premiumComingSoonDismiss: "Keep exploring",
        moveTitle: "Move Money",
        markSpentTitle: "Mark as Spent",
        moveAmountLabel: "Amount to move",
        markSpentAmountLabel: "Amount spent",
        moveDestinationLabel: "Move to",
        moveConfirm: "Move It",
        markSpentConfirm: "Log It",
        moveCancel: "Cancel",
        movePoolOption: "Money to Allocate",
        spentLogTemplate: "Spent {amount} on {category} from {bucket}",
        lockedInTemplate: "Locked {amount} into my jars",
        depositLogTemplate: "Deposited {amount} from {source} to allocate",
        allocatedLogTemplate: "Allocated {amount} from {source}: {jars}",
        allocatedJarPartTemplate: "{name} {amount}",
        bucketsOverviewTitle: "My Budget Items",
        allocateHeading: "Split It Up",
        totalBalanceLabel: "My Money",
        virtualMoneyDisclaimer:
          "This is a virtual learning simulator for practicing real-world financial management. Nothing here connects to real bank accounts, payments, or financial institutions.",
        futurePotentialLabel: "Future Potential",
        currentSavingsLabel: "Current Savings",
        changeLimitsLink: "Change limits",
        premiumCompoundingTitle: "Custom Calculator Limits",
        premiumCompoundingBody:
          "Premium unlocks longer timelines (up to 30 years) and bigger weekly top-ups (up to $100). Tune the compound calculator to match my real savings plan.",
        weeklyTopUpLabel: "Weekly Top-Up",
      },
      savings: {
        sectionTitle: "Savings Goals",
        totalSavingsLabel: "Total Savings",
        savingsToAllocateLabel: "Savings to Allocate",
        toPutTowardGoalsLabel: "to put toward goals",
        addAGoal: "Add a goal",
        setATarget: "Set a target",
        clickToAllocateHint: "click to allocate",
        setOrChangeSavingsTarget: "Set or Change Savings Target",
        currentProgressHeading: "Current progress",
        setGoalConfirm: "Set",
        spendMoney: "Log spending",
        moveMoney: "Move money",
        moveSourceLabel: "Move from",
        unallocatedSourceLabel: "Unallocated",
        moveConfirm: "Move",
        vaultTransferLogTemplate: "Moved {amount} from {from} to {to}",
        percentToTargetTemplate: "{percent}% to target",
        changeGoalTargetHint: "Set a target amount for this goal (optional). You can do this anytime.",
        goalTargetUnset: "Not set",
        goalTargetUpdatedTemplate: "Updated {goal} target to {amount}",
        manageSavingsGoals: "Manage Savings Goals",
        firstGoalsCallout: "Set your first savings goals now!",
        noGoalsYet: "No savings goals yet.",
        goalHitTargetLogTemplate: "{goal} hit its savings target. Nice work!",
        goalAchievedCallout: "Savings goal achieved!",
        goalAchievedCalloutKicker: "Nice work!",
        goalEmptyHint: "Nothing saved in this goal yet.",
        addGoal: "Add Savings Goal",
        premiumGoalsTitle: "Multiple Savings Goals",
        premiumGoalsBody:
          "Premium lets me set named targets, track progress bars, and allocate straight from my Save Jar. One goal is great - several is founder mode.",
        goalNameLabel: "Goal name",
        goalTargetLabel: "Target amount",
        createGoal: "Create Goal",
        assignToGoals: "Allocate Now",
        goalAllocationHeading: "Allocate to Goals",
        goalRemainingLabel: "Left to assign",
        fullyAllocatedLabel: "Fully Allocated!",
        allocatedToGoalTemplate: "Moved {amount} to {goal}",
        spentFromGoalTemplate: "Spent {amount} from {goal}",
        spentFromGoalWithNoteTemplate: "Spent {amount} from {goal} on {note}",
        spendOnLabel: "What for? (optional)",
        spendAmountLabel: "Amount",
        spendGoalConfirm: "Spend",
        spendConfirm: "Log It",
        spendCancel: "Cancel",
      },
      ledger: {
        titleTemplate: "{name}'s Ledger",
        subtitle: "Money in and out",
        periodWeek: "Week",
        periodMonth: "Month",
        periodYear: "Year",
        periodAll: "All-Time",
        moneyInLabel: "Money In",
        moneyOutLabel: "Money Out",
        inflowsHeading: "Inflows",
        outflowsHeading: "Outflows",
        activityHeading: "Activity",
        emptyPeriod: "Nothing logged for this period yet.",
        welcomeMessage: "Vault online! Deposit income, funnel it into jars, and stack wins.",
        categories: {
          deposit: "Deposit",
          cash_in: "Coins cash-in",
          allocation: "Jar Allocation",
          spend: "Spending",
          transfer: "Transfer",
          savings_goal: "Savings Goal",
          goal_spend: "Goal Spend",
          milestone: "Milestone",
          setup: "Setup",
          info: "Update",
        },
      },
    },
    achievements: {
      title: "Achievements",
      description:
        "Your skill cabinet - track Locked, Unlocked, Bronze, Silver, and Gold across your learning track.",
    },
    parentHubUnread: {
      overflowLabel: "9+",
      ariaLabelOne: "1 unread Parent Hub item",
      ariaLabelMany: "{count} unread Parent Hub items",
    },
  },
  home: {
    streak: {
      label: "Day Streak",
      unit: "days",
    },
    shield: {
      label: "Banked Streak Freezes",
      activeLabel: "Freezes Active",
    },
    skillTrack: {
      heading: "Skills Unlocked",
      progressLabel: "Progress",
      lockedLabel: "Locked",
    },
    skillNodes: [
      {
        id: "level-1",
        title: "Control Your Spending",
        subtext: "Stop the behaviors and beliefs that keep people stuck in scarcity",
      },
      {
        id: "level-2",
        title: "Start making money",
        subtext: "Create real cash so money stops being theoretical",
      },
      {
        id: "level-3",
        title: "Be the boss of your money",
        subtext: "Stop leakage and install a personal operating system",
      },
      {
        id: "level-4",
        title: "Grow the money you have",
        subtext: "Make surplus capital start working",
      },
      {
        id: "level-5",
        title: "Increase your earning power",
        subtext: "Raise the value and efficiency of what you earn",
      },
      {
        id: "level-6",
        title: "Learn Passive Income",
        subtext: "Move from trading time for money to ownership",
      },
    ],
  },
  /**
   * Launchpad parent approval stop (Cath's decisions, 17 Nov 2026). Tokens in
   * braces are filled in by the screens: {child}, {venture}, {date}.
   */
  launchpadParentApproval: {
    learner: {
      title: "Time to check in with a parent",
      waitingBody:
        "Your account needs verification by an adult. We've sent them an email to approve. If they haven't received it, you can request a new email to be sent to them here.",
      waitingChip: "Waiting for a parent's OK",
      notNowBody:
        "Your parent said not right now. You can keep building the rest of your business while you wait.",
      checking: "Checking in with your parent...",
      /**
       * PLACEHOLDER wording for Storybird to replace.
       * Shown when a 16 or 17 year old has no parent linked yet.
       */
      needEmailTitle: "Ask a parent first",
      needEmailBody:
        "Before you tell people about your business, a parent needs to know. Type their email and we will send them a link.",
      inviteWaitingBody:
        "Your account needs verification by an adult. We've sent them an email to approve. If they haven't received it, you can request a new email to be sent to them here.",
      errorBody: "We couldn't check on that just now. Try again in a moment.",
      retry: "Try again",
      back: "Go back",
    },
    parent: {
      rowEyebrow: "Business approval",
      rowTitle: "{child} is ready to tell people about their {venture} business",
      rowPending: "Asked on {date}.",
      rowNotNow: "You said not now. You can change your answer any time.",
      review: "Review",
      sheetTitle: "{child} is ready to tell people about their business",
      sheetIntro:
        "{child} has finished the planning steps for their {venture} business. Next they start telling people about it and reaching out to customers.",
      sheetWhatYouApprove:
        "Saying yes means you know your child is about to start selling and talking to customers. Small changes to their plan later do not need another OK.",
      sheetCounsel:
        "Before you say yes, talk it through together. Check when, where and how they will deliver the business to customers, and who they will be dealing with.",
      sheetDisclaimer:
        "NextGenAchiever$ is an educational tool. We do not take on any risk for you or your child, and what you see here is not advice. You decide what your child does in the real world.",
      disclaimerLink: "Read our disclaimer",
      approve: "Approve",
      notNow: "Not now",
      back: "Back",
      saving: "Saving...",
      saveError: "Could not save that. Try again.",
    },
  },
  /** In-app feedback panel. Locked neutral labels. */
  feedback: {
    button: "Feedback",
    title: "Share your feedback",
    intro: "Share your thoughts on this screen.",
    categoryLabel: "Category",
    loveIt: "Love it",
    idea: "Idea",
    issue: "Issue",
    placeholder: "What are your thoughts on this screen?",
    emailLabel: "Parent email",
    emailHelper: "So we know who to send your free year to. You only have to enter your email once.",
    invalidEmail: "Enter a valid email address.",
    send: "Submit this feedback",
    sending: "Sending...",
    cancel: "Cancel",
    close: "Close",
    finished: "Finished testing?",
    surveyLink: "Take the wrap-up survey",
    sent: "Your feedback has been submitted.",
    sentDetail:
      "Thanks for sharing. Every note helps us shape NextGenAchiever$ before launch.",
    keepTesting: "Keep testing",
    another: "Send another note",
    sendError: "Could not send. Try again.",
  },
  survey: {
    title: "Quick wrap-up survey",
    intro:
      "Four quick questions. Complete this survey to lock in your free year when NextGenAchiever$ launches. Your honest perspective helps us make the app right for families before launch.",
    emailLabel: "Parent email",
    emailHelper: "So we know who to send your free year to. You only have to enter your email once.",
    returnQuestion:
      "How likely are you and your child to come back and use NextGenAchiever$ once it launches?",
    returnOptions: {
      very_likely: "Very likely",
      somewhat_likely: "Somewhat likely",
      not_sure: "Not sure",
      somewhat_unlikely: "Somewhat unlikely",
      very_unlikely: "Very unlikely",
    },
    areaQuestion: "How was each area for you and your child?",
    areas: {
      academy: "Academy",
      launchpad: "Business Launchpad",
      vault: "Vault",
    },
    areaOptions: {
      great: "Great",
      okay: "Okay",
      needs_work: "Needs work",
      didnt_try: "Didn't try it",
    },
    followUp: "What made you pick that? (optional)",
    childQuestion: "How did your child react to NextGenAchiever$?",
    otherQuestion: "What else would you like to share with us before launch?",
    quoteQuestion:
      "Can we quote your comments on our website and social media, using your first name only?",
    quoteOptions: {
      yes: "Yes",
      no: "No",
    },
    quoteHint: "Pick Yes or No to submit.",
    send: "Submit survey",
    sending: "Sending...",
    sent: "Your survey has been submitted.",
    sentDetail:
      "Thank you for testing NextGenAchiever$ with your child. You are all set for your free year when we launch.",
    chooseAnswer: "Choose an answer to continue.",
    invalidEmail: "Enter a valid email address.",
    sendError: "Could not send. Try again.",
    nudge: {
      message: "Before you go — two-minute survey, get your free year",
      cta: "Take survey",
      dismiss: "Dismiss survey reminder",
    },
  },
  /**
   * PLACEHOLDER wording for Storybird to replace.
   * Parent email check on the Level 4 stop, Academy home, and Settings.
   * The stored address is never shown.
   */
  parentEmailReach: {
    academyTitle: "Check the parent email",
    academyBody: "We sent your parent an email. Ask them to open it and tap the link.",
    bouncedTitle: "That email didn't arrive",
    bouncedBody:
      "We couldn't reach that email. Type the full parent email below so we can try a new one.",
    settingsTitle: "Parent email",
    settingsUnverifiedBody: "We still need your parent to open the email and tap the link.",
    settingsVerifiedBody:
      "Need a different parent email? Type the new one. Your parent enters their password.",
    approvalHint:
      "Your account needs verification by an adult. We've sent them an email to approve. If they haven't received it, you can request a new email to be sent to them here.",
    approvalVerifiedHint:
      "This parent email is already confirmed. A parent can change it in Settings.",
    verifiedLocked:
      "This parent email is already confirmed. A parent can change it in Settings.",
    resend: "Send again",
    resendSending: "Sending...",
    resendWait: "Send again in {seconds}s.",
    resendSent: "Sent. Ask your parent to check their inbox.",
    resendFailed: "We couldn't send that just now. Try again in a moment.",
    emailLabel: "Parent email",
    passwordLabel: "Parent password",
    passwordHint: "Your parent types this, so the email can't be changed without them.",
    submit: "Update email",
    submitting: "Updating...",
    sendLink: "Send the link",
    typoSuggest: "Did you mean {suggestion}?",
    typoUse: "Yes, use that",
    typoKeep: "No, keep mine",
    formatError: "Type a full email, like name@email.com.",
    passwordError: "That parent password isn't right.",
    lockedError: "Too many tries. Wait a few minutes, then try again.",
    takenError: "That email is already used. Try a different one.",
    ownEmailError: "Use your parent's email, not your own.",
    saved: "Updated. We sent a new email.",
    savedSendFailed: "Updated, but the email didn't send. Tap Send again.",
    sameVerified: "That email is already confirmed.",
    verifyTitle: "Email confirmed",
    verifyBody: "Thanks. This parent email is confirmed. You can close this page.",
    verifyInvalidTitle: "That link didn't work",
    verifyInvalidBody: "Ask for a new email from the app, then open the latest one.",
    verifyExpiredTitle: "That link has expired",
    verifyExpiredBody: "Ask for a new email from the app. Your progress is still there.",
  },
} as const;

export type DashboardCopyPillar = keyof Pick<
  typeof copyMatrix.dashboard,
  "settings" | "academy" | "launchpad" | "community" | "vault" | "achievements"
>;
