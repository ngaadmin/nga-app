/**
 * TEST COPY (cursor/launchpad-payload-test-yard).
 * Product-path transforms for:
 * - Level 3 (l3-s1-b2 title, l3-s1-b3 exclusion, l3-s1-b4 wording)
 * - Level 5 Separate Product Branch (3 Silvers, 9 Bronzes, 11 screens; service branch untouched)
 * - Level 7 (Entry 36 Reflect/Improve/Grow product swaps)
 * Service businesses (Dog Walking, Yard Maintenance) remain 100% untouched.
 */
type Obj = Record<string, unknown>;

export function productL3Transform(payload: Obj): void {
  const floors = (payload.floors ?? []) as Obj[];
  const f3 = floors.find((f) => f.level === 3);
  const s1 = ((f3?.silvers ?? []) as Obj[]).find((sv) => sv.id === "l3-s1");
  if (!s1 || !Array.isArray(s1.bronzes)) return;

  // 1. Exclude l3-s1-b3 ("How to deliver the job") for product businesses.
  s1.bronzes = (s1.bronzes as Obj[]).filter((b) => b.id !== "l3-s1-b3");

  // 2. l3-s1-b2: Product title "Agree the order".
  const b2 = (s1.bronzes as Obj[]).find((b) => b.id === "l3-s1-b2");
  if (b2) {
    b2.title = "Agree the order";
    for (const t of (b2.tasks ?? []) as Obj[]) {
      t.title = "Agree the order";
      for (const sc of (t.screens ?? []) as Obj[]) {
        if (sc.id === "l3-s1-b2-t1-s1") {
          sc.title = "Agree the order";
        }
      }
    }
  }

  // 3. l3-s1-b4: Keep both Payment and Feedback sections; product wording only.
  const b4 = (s1.bronzes as Obj[]).find((b) => b.id === "l3-s1-b4");
  if (b4) {
    b4.title = "Finishing up a sale";
    for (const t of (b4.tasks ?? []) as Obj[]) {
      t.title = "Finishing up a sale";
      for (const sc of (t.screens ?? []) as Obj[]) {
        if (sc.id === "l3-s1-b4-t1-s1") {
          sc.title = "Finishing up a sale";
          sc.question = "How will you wrap up a sale?";
          sc.hint = "Thinking about wrap-up now means you're ready when a customer buys. Select all the ways you'll wrap up a sale.";
        }
      }
    }
  }
}

/**
 * Level 5 Separate Product Branch (3 Silvers, 9 Bronzes, 11 screens).
 * Spec: /workspace/launchpad-level5-product-branch-detail.md (Cath approved 19 Dec 2026).
 * Screen 9B reuses the live delivery "record" screen under answerKey "record_the_job"
 * so it merges straight into shared Level 6 Budgeting.
 */
export function productL5Transform(payload: Obj, businessType: string): void {
  const floors = (payload.floors ?? []) as Obj[];
  const f5 = floors.find((f) => f.level === 5);
  if (!f5 || !Array.isArray(f5.silvers)) return;

  // Corridor tagline (Product branch only; Service keeps "Do the job well, get paid, and know what you earned.")
  if (f5.gold && typeof f5.gold === "object") {
    (f5.gold as Obj).title = "Make your first sales, serve buyers well, and know what you earned.";
  }

  // Pull wiring keys + doodles from the existing Level 5 record screen so 9B stays 100% wired to L1/L2/L6.
  const oldS3 = (f5.silvers as Obj[]).find((sv) => sv.id === "l5-s3");
  const oldRecordScreen = ((oldS3?.bronzes as Obj[] | undefined) ?? [])
    .flatMap((b) => (b.tasks as Obj[] | undefined) ?? [])
    .flatMap((t) => (t.screens as Obj[] | undefined) ?? [])
    .find((sc) => sc.type === "delivery" && sc.step === "record") as Obj | undefined;

  const productLabel = businessType.trim().toLowerCase() || "handmade products";

  const recordScreen9B: Obj = {
    ...(oldRecordScreen ? JSON.parse(JSON.stringify(oldRecordScreen)) : {}),
    id: "l5-s3-b4-t2-s1",
    type: "delivery",
    step: "record",
    answerKey: "record_the_job",
    title: "See what you kept",
    question: "How much did you keep from your sales?",
    context: "See what you really kept after supply costs.",
    guidance: "Pick a product you sold and type what you were paid. Your supply cost is filled in from Know your cost. The app works out what you kept.",
    servicesFrom: oldRecordScreen?.servicesFrom ?? "l1-offer",
    costsFrom: oldRecordScreen?.costsFrom ?? "l2-costs",
    priceFrom: oldRecordScreen?.priceFrom ?? "l2-price",
    doodles: oldRecordScreen?.doodles ?? ["motif", "motif-pack", "motif"],
    record: {
      ...((oldRecordScreen?.record as Obj | undefined) ?? {}),
      emptyLabel: "choose",
      serviceBefore: "The product I sold was ",
      serviceAfter: ".",
      priceBefore: "My price was ",
      priceAfter: ".",
      paidBefore: "I was paid ",
      paidPrefix: "$",
      paidAfter: " for this sale.",
      paidHint: "number",
      paidMax: 9999,
      costBefore: "Supplies cost me ",
      costAfter: ".",
      keptBefore: "I kept ",
      keptAfter: ".",
      lowKeep: "This sale cost more in supplies than you were paid. Check your price before your next sale.",
      addJob: "+ Record another sale",
      note: "This is a record only. No real money is handled in the app.",
      serviceSuffix: ": ",
      paidLead: "Paid ",
      costLead: ", supply cost ",
      keptLead: ", kept ",
      lineAfter: ".",
    },
  };
  delete recordScreen9B.deliverFrom;
  delete (recordScreen9B.record as Obj).trackerLine;

  const silver1: Obj = {
    id: "l5-s1",
    title: "Plan your sales",
    placeholder: false,
    bronzes: [
      {
        id: "l5-s1-b1",
        title: "Decide on a location",
        placeholder: false,
        tasks: [
          {
            id: "l5-s1-b1-t1",
            title: "Decide on a location",
            placeholder: false,
            screens: [
              {
                id: "l5-s1-b1-t1-s1",
                type: "product-sales",
                step: "checklist-pick",
                mode: "multi",
                perPage: 4,
                answerKey: "l5-product-location",
                title: "Decide on a location",
                question: "Where will you sell first?",
                lead: "Start simple, then grow into bigger events. Pick every place you would like to try.",
                options: [
                  { id: "home-friends", label: "Friends and family at home" },
                  { id: "before-after-school", label: "Before or after school" },
                  { id: "table-outside", label: "A table outside my house" },
                  { id: "school-fair-market", label: "A school fair or local market" },
                  { id: "sports-community", label: "A local sports club or community event" },
                  { id: "shop-gallery", label: "A local shop or gallery (with an adult)" },
                  { id: "online-adult", label: "Online (with an adult)" },
                ],
              },
            ],
          },
        ],
      },
      {
        id: "l5-s1-b2",
        title: "Get ready for sales day",
        placeholder: false,
        tasks: [
          {
            id: "l5-s1-b2-t1",
            title: "Get ready for sales day",
            placeholder: false,
            screens: [
              {
                id: "l5-s1-b2-t1-s1",
                type: "product-sales",
                step: "checklist-pick",
                mode: "multi",
                perPage: 4,
                answerKey: "l5-product-prep",
                title: "Get ready for sales day",
                question: "What will you pack and prep?",
                lead: "A few quick checks now make your day run smoothly. Check off what you will pack and prep.",
                options: [
                  { id: "finished-products", label: "Finished products, checked and undamaged" },
                  { id: "table-display", label: "Table, cloth, or display stand" },
                  { id: "price-cause-signs", label: "Big, clear price signs (and my cause sign, if I have one)" },
                  { id: "cash-box", label: "Cash box or jar with small change" },
                  { id: "packaging", label: "Bags or packaging for buyers" },
                  { id: "pen-notebook", label: "Pen and notebook to jot down sales and feedback on paper" },
                  { id: "extra-flyers", label: "Extra flyers to hand out" },
                ],
              },
            ],
          },
        ],
      },
      {
        id: "l5-s1-b3",
        title: "Plan your table setup",
        placeholder: false,
        tasks: [
          {
            id: "l5-s1-b3-t1",
            title: "Plan your table setup",
            placeholder: false,
            screens: [
              {
                id: "l5-s1-b3-t1-s1",
                type: "product-sales",
                step: "checklist-pick",
                mode: "multi",
                perPage: 3,
                answerKey: "l5-product-table",
                title: "Plan your table setup",
                question: "How will you set up your table?",
                lead: "Decide how your stand will look before buyers arrive, so it is neat, welcoming, and easy to shop.",
                options: [
                  { id: "lay-out-neatly", label: "Lay out products neatly so every item is easy to see" },
                  { id: "clear-price-signs", label: "Place clear price signs where every price is easy to read" },
                  { id: "cause-sign-flyers", label: "Set up my cause sign (if I have one) and extra flyers" },
                  { id: "cash-within-reach", label: "Keep my cash box, small change, notebook, and bags within reach" },
                  { id: "stand-back-check", label: "Stand back and check how the table looks to a buyer" },
                ],
              },
            ],
          },
        ],
      },
      {
        id: "l5-s1-b4",
        title: "Practice talking to customers",
        placeholder: false,
        tasks: [
          {
            id: "l5-s1-b4-t1",
            title: "Build your pitch",
            placeholder: false,
            screens: [
              {
                id: "l5-s1-b4-t1-s1",
                type: "product-sales",
                step: "pitch-builder",
                answerKey: "l5-product-pitch",
                title: "Build your pitch",
                question: "Put together a short pitch you can say out loud on sales day.",
                lead: "Pick one option in each blank to build your pitch, then read it out loud.",
                pitch: {
                  before1: "Hi! I make ",
                  after1: ", and I started because",
                  after2: ". Every item is",
                  after3: ".",
                  defaultProduct: productLabel,
                  emptyLabel: "Choose an option",
                  blank2Label: "Why I started",
                  blank3Label: "What makes it special",
                  blank4Label: "Closing invitation",
                  blank2Options: [
                    { id: "love-making", label: "I love making things by hand" },
                    { id: "small-business", label: "I wanted to start my own small business" },
                    { id: "big-goal", label: "I am saving for a big goal" },
                    { id: "raise-cause", label: "I want to raise money for a cause I care about" },
                    { id: "share-fun", label: "I wanted to share something fun with my community" },
                  ],
                  blank3Options: [
                    { id: "by-hand", label: "made by hand with care" },
                    { id: "boys-wear", label: "made in styles that boys love to wear too" },
                    { id: "custom-order", label: "custom-made to order" },
                    { id: "gift-wrapped", label: "gift-wrapped and ready to give" },
                    { id: "one-of-kind", label: "designed to be one of a kind" },
                  ],
                  blank4Options: [
                    { id: "closer-look", label: "Would you like to take a closer look?" },
                    { id: "catches-eye", label: "Which one catches your eye?" },
                    { id: "see-prices", label: "Would you like to see my prices?" },
                    { id: "help-pick", label: "Can I help you pick one out?" },
                    { id: "take-home", label: "Would you like to take one home today?" },
                  ],
                },
              },
            ],
          },
          {
            id: "l5-s1-b4-t2",
            title: "Practice your customer habits",
            placeholder: false,
            screens: [
              {
                id: "l5-s1-b4-t2-s1",
                type: "product-sales",
                step: "checklist-pick",
                mode: "multi",
                perPage: 4,
                answerKey: "l5-product-habits",
                title: "Practice your customer habits",
                question: "What will you practice before sales day?",
                lead: "Practice your pitch and customer habits before sales day, so you feel confident. Practice a couple of times and you will sound calm and cool.",
                options: [
                  { id: "short-opener", label: "Write a short opener: who I am, what I made, and why (plus my cause, if I have one)" },
                  { id: "say-prices", label: "Practice saying my prices clearly and answering questions out loud" },
                  { id: "smile-hello", label: "Remember to smile, say hello, and look people in the eye" },
                  { id: "ask-buyers", label: 'Practice asking buyers: "What do you think of my products?"' },
                  { id: "collect-change", label: "Remember to collect payment, give the right change, and thank the buyer" },
                  { id: "jot-paper", label: "Remember to jot down sales and buyer ideas on paper" },
                  { id: "stay-calm", label: "If something goes wrong, stay calm and offer a swap or refund" },
                ],
              },
            ],
          },
        ],
      },
    ],
  };

  const silver2: Obj = {
    id: "l5-s2",
    title: "Make the sale",
    placeholder: false,
    bronzes: [
      {
        id: "l5-s2-b1",
        title: "Go make your sales",
        placeholder: false,
        tasks: [
          {
            id: "l5-s2-b1-t1",
            title: "Go make your sales",
            placeholder: false,
            screens: [
              {
                id: "l5-s2-b1-t1-s1",
                type: "product-sales",
                step: "send-off-checkin",
                answerKey: "l5-product-checkin",
                title: "Go make your sales",
                sendOff: {
                  title: "Go make your sales",
                  lead: "This is your moment to rock it! Put your device down and go sell in the real world. Set up your stand, talk to buyers, and jot down your sales and buyer ideas on paper.",
                  helper: "Come back here once your sales event is finished.",
                  buttonLabel: "See you after sales day!",
                },
                checkIn: {
                  title: "Welcome back!",
                  prompt: "Done with your sales day? How did it go?",
                  options: [
                    { id: "awesome", label: "Awesome! I made sales and had fun" },
                    { id: "good-start", label: "Good start! I learned a lot for next time" },
                    { id: "tough-day", label: "Tough day, but I showed up and learned" },
                  ],
                },
              },
            ],
          },
        ],
      },
    ],
  };

  const silver3: Obj = {
    id: "l5-s3",
    title: "Track your sales",
    placeholder: false,
    bronzes: [
      {
        id: "l5-s3-b1",
        title: "Capture customer feedback and ideas",
        placeholder: false,
        tasks: [
          {
            id: "l5-s3-b1-t1",
            title: "Capture customer feedback and ideas",
            placeholder: false,
            screens: [
              {
                id: "l5-s3-b1-t1-s1",
                type: "product-sales",
                step: "feedback-notes",
                answerKey: "l5-product-feedback",
                title: "Capture customer feedback and ideas",
                question: "What did buyers tell you?",
                lead: "Now that your sales event is over, save the best buyer feedback and ideas from your notebook while it is still fresh.",
                feedbackFields: [
                  { id: "liked-most", label: "What buyers liked most", placeholder: "for example: the bright colors" },
                  { id: "asked-next", label: "What buyers asked for next", placeholder: "for example: a matching keychain" },
                  { id: "next-idea", label: "One idea to try next time", placeholder: "for example: add a smaller size" },
                ],
              },
            ],
          },
        ],
      },
      {
        id: "l5-s3-b2",
        title: "Log your sales",
        placeholder: false,
        tasks: [
          {
            id: "l5-s3-b2-t1",
            title: "Log your sales",
            placeholder: false,
            screens: [
              {
                id: "l5-s3-b2-t1-s1",
                type: "product-sales",
                step: "sales-log",
                answerKey: "l5-product-sales-log",
                title: "Log your sales",
                question: "What did you sell?",
                lead: "Copy your paper sales notes into the app. Your sales save straight to your workbook.",
                note: "This is a record only. No real money is handled in the app.",
                salesLog: {
                  productLabel: "What sold",
                  productPlaceholder: "for example: my top item",
                  qtyLabel: "How many",
                  qtyPlaceholder: "0",
                  paidLabel: "Total paid ($)",
                  paidPrefix: "$",
                  paidPlaceholder: "0",
                  paymentMethodLabel: "How buyers paid",
                  paymentOptions: [
                    { id: "cash", label: "Cash" },
                    { id: "digital", label: "Digital" },
                  ],
                  productsFrom: "l1-offer",
                  cashLabel: "Cash",
                  digitalLabel: "Digital",
                  sliderLabel: "How buyers paid: slide between Cash and Digital",
                  addAnotherLabel: "+ Add another product",
                  rowLabel: "Product",
                  removeLabel: "Remove",
                  totalLabel: "Total from my sales:",
                },
              },
            ],
          },
        ],
      },
      {
        id: "l5-s3-b3",
        title: "Do your stock take",
        placeholder: false,
        tasks: [
          {
            id: "l5-s3-b3-t1",
            title: "Do your stock take",
            placeholder: false,
            screens: [
              {
                id: "l5-s3-b3-t1-s1",
                type: "product-sales",
                step: "stock-take",
                answerKey: "l5-product-stock-take",
                title: "Do your stock take",
                question: "What do you have left to sell?",
                lead: "A stock take is a quick count of what you still have left to sell. It shows what sold fast and what supplies you need before next time.",
                stockTake: {
                  productLabel: "Product name",
                  productPlaceholder: "for example: my top item",
                  startedLabel: "Started with",
                  leftOverLabel: "Left over now",
                  soldLabel: "Sold:",
                  addAnotherLabel: "+ Add another product",
                  rowLabel: "Product",
                  removeLabel: "Remove",
                  section2Prompt: "What sold fast and what needs restocking?",
                  section2Lead: "Note your top seller and any supplies you need before your next sales day.",
                  topSellerLabel: "Top seller to make more of",
                  topSellerPlaceholder: "for example: my best seller",
                  restockLabel: "Supplies I need to restock",
                  restockPlaceholder: "for example: my main supplies",
                },
              },
            ],
          },
        ],
      },
      {
        id: "l5-s3-b4",
        title: "Count your money and check your profit",
        placeholder: false,
        tasks: [
          {
            id: "l5-s3-b4-t1",
            title: "Check your cash against your notes",
            placeholder: false,
            screens: [
              {
                id: "l5-s3-b4-t1-s1",
                type: "product-sales",
                step: "cash-check",
                answerKey: "l5-product-cash-check",
                title: "Check your cash against your notes",
                question: "Does your cash match your sales notes?",
                lead: "Business builders always check that the money on hand matches what is written down. First take out your starting change, then compare what is left to your sales notes total.",
                note: "This is a record only. No real money is handled in the app.",
                cashCheck: {
                  salesLogFrom: "l5-product-sales-log",
                  startingChangeLabel: "Starting change I brought ($)",
                  cashInJarLabel: "Total cash in my jar now ($)",
                  cashEarnedLabel: "Cash earned from sales:",
                  notesTotalLabel: "Total from my sales notes ($)",
                  notesTotalHint: "Filled in from Log your sales; you can change it.",
                  currencyPrefix: "$",
                  amountPlaceholder: "0",
                  matchQuestion: "Do the totals match?",
                  matchOptions: [
                    { id: "exact", label: "Yes, exact match" },
                    { id: "close", label: "Close, within a dollar or two" },
                    { id: "recheck", label: "No, I will double-check my notes" },
                  ],
                },
              },
            ],
          },
          {
            id: "l5-s3-b4-t2",
            title: "See what you kept",
            placeholder: false,
            screens: [recordScreen9B],
          },
        ],
      },
    ],
  };

  f5.silvers = [silver1, silver2, silver3];
}

export function productL7Transform(payload: Obj): void {
  const floors = (payload.floors ?? []) as Obj[];
  const f7 = floors.find((f) => f.level === 7);
  if (!f7 || !Array.isArray(f7.silvers)) return;

  for (const sv of f7.silvers as Obj[]) {
    for (const b of (sv.bronzes ?? []) as Obj[]) {
      for (const t of (b.tasks ?? []) as Obj[]) {
        for (const sc of (t.screens ?? []) as Obj[]) {
          if (sc.type !== "level-up" || !sc.content || typeof sc.content !== "object") continue;
          const content = sc.content as Obj;

          // 1. Section 3 header: Doing the job -> Making and selling
          if (Array.isArray(content.sections)) {
            const jobSec = (content.sections as Obj[]).find((sec) => sec.id === "job");
            if (jobSec) jobSec.label = "Making and selling";
          }

          // 3. Improve + workbook pronoun fixes
          const improve = content.improve as Obj | undefined;
          if (improve) {
            improve.context = "Every business can get a little better. Choosing one small fix in each area keeps it simple, and each fix makes your next sale go even better.";
            improve.planContext = "You can't give all your focus areas equal attention at once, so we suggest one focus per week. Choose the order you want to tackle each focus.";
          }
          if (Array.isArray(content.workbookPages) && content.workbookPages[1] && typeof content.workbookPages[1] === "object") {
            (content.workbookPages[1] as Obj).lead = "Work on each focus over the next three months.";
          }

          // 4. Grow — 14 service / booking / pronoun fixes
          const grow = content.grow as Obj | undefined;
          if (grow) {
            grow.closerContext = "Each goal you set has its own timeline. It's also good practice to review your whole business every three months. This review is separate from those goal check-ins.";
            if (Array.isArray(grow.ideas)) {
              for (const idea of grow.ideas as Obj[]) {
                const stacked = idea.stacked as Obj | undefined;
                if (idea.id === "referral") {
                  if (stacked) stacked.countAfter = "new customers buy through a referral";
                  idea.statement = "I'll start a referral program {start}, offering {offer} to customers who send a new customer my way. My experiment works if {count} new customers buy through a referral, and I'll check in on how it's going in {checkIn}.";
                  idea.successLine = "{count} new customers buy through a referral";
                } else if (idea.id === "prepaid" && Array.isArray(idea.options)) {
                  const opt = (idea.options as Obj[]).find((o) => o.id === "prepaid-holiday");
                  if (opt) {
                    opt.label = "Prepaid holiday gift packs";
                    opt.sentence = "prepaid holiday gift packs";
                  }
                } else if (idea.id === "bundle") {
                  idea.label = "Build product bundles";
                  idea.context = "Combine two or three products in one bundle, with a small discount for buying the set.";
                  if (stacked) stacked.countAfter = "customers buy a bundle";
                  idea.statement = "I'll start offering {offer} {start}. My experiment works if {count} customers buy a bundle, and I'll check in on how it's going in {checkIn}.";
                  idea.successLine = "{count} customers buy a bundle";
                } else if (idea.id === "new-service") {
                  idea.label = "Add a new product";
                  idea.context = "A new product gives happy customers a fresh reason to buy again.";
                  if (stacked) stacked.countAfter = "customers buy my new product";
                  idea.statement = "I'll start offering {offer} {start}. My experiment works if {count} customers buy my new product, and I'll check in on how it's going in {checkIn}.";
                  idea.successLine = "{count} customers buy my new product";
                } else if (idea.id === "expand") {
                  idea.context = "Grow past your main product line and offer new ideas to existing customers.";
                }
              }
            }
          }
        }
      }
    }
  }
}
