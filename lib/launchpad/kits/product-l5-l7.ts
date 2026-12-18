import type { LaunchpadBronze, LaunchpadPickerOption } from "@/lib/launchpad/content/types";

/**
 * TEST COPY (cursor/launchpad-payload-test-yard).
 * Product-path transforms for Level 3 (l3-s1-b2 title, l3-s1-b3 exclusion, l3-s1-b4 wording),
 * Level 5 (Entry 35 + STO-18 build-first stall screens + order-first delivery swaps),
 * and Level 7 (Entry 36 Reflect/Improve/Grow product swaps).
 * Service businesses (Dog Walking, Yard Maintenance) remain 100% untouched.
 */
type Obj = Record<string, unknown>;

export type ProductL5StallSlots = {
  displayOption1: string;
  displayOption2: string;
  displayOption6: string;
  specialFeatures: readonly LaunchpadPickerOption[];
  saleStepPack: string;
  saleStepAsk: string;
};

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

export function productL5StallBronze(slots: ProductL5StallSlots, careForNoun: string, careForPlural: string): LaunchpadBronze {
  const noun = careForNoun || "piece";
  const plural = careForPlural || "pieces";
  return {
    id: "l5-s2-b0",
    title: "Sell at a spot",
    placeholder: false,
    tasks: [
      {
        id: "l5-s2-b0-t1",
        title: "Sell at a spot",
        paged: true,
        placeholder: false,
        screens: [
          {
            id: "l5-s2-b0-t1-s1",
            type: "choice-capture",
            mode: "multi",
            answerKey: "l5-selling-spot",
            handbookLabel: "My selling spot",
            summaryLabel: "My selling spot",
            prompt: "Where will you sell first?",
            context: "Pick where you will set up and sell your stock. You can start close to home or grab a spot in your neighborhood.",
            options: [
              { id: "house-table", label: "A table outside my house" },
              { id: "market-stall", label: "A local market stall" },
              { id: "school-fair", label: "A school fair or festival" },
              { id: "community-event", label: "A local sports club or community event" },
              { id: "local-shop", label: "A local shop or cafe shelf" },
              { id: "friends-family", label: "Friends, family and neighbors" },
            ],
          },
          {
            id: "l5-s2-b0-t1-s2",
            type: "choice-capture",
            mode: "multi",
            answerKey: "l5-lock-spot",
            handbookLabel: "Lock in your spot",
            summaryLabel: "To lock in my spot, I will",
            prompt: "What do you need to lock in your spot?",
            context: "A few quick checks now make selling day run smoothly.",
            options: [
              { id: "adult-permission", label: "Ask Mom, Dad, or an adult for permission" },
              { id: "book-stall", label: "Check if I need to book a stall or pay a stall fee" },
              { id: "what-to-bring", label: "Check what I need to bring (table, chairs, shade)" },
              { id: "date-hours", label: "Pick the date and selling hours" },
              { id: "who-coming", label: "Ask who is coming so I bring the right stock" },
            ],
          },
          {
            id: "l5-s2-b0-t1-s3",
            type: "choice-capture",
            mode: "multi",
            answerKey: "l5_stall_setup",
            handbookLabel: "My stall plan",
            summaryLabel: "My spot setup",
            prompt: "How will you set up your spot so shoppers can see and buy your products?",
            context: `Your first batch of ${plural} is made, checked and packed. Now get your spot ready, so every ${noun} is easy to see, choose and buy.`,
            guidance: "Pick everything you will set up at your stall, pop-up table, school fair or local shop spot.",
            options: [
              { id: "display", label: slots.displayOption1 },
              { id: "group", label: slots.displayOption2 },
              { id: "price-sign", label: "A clear price sign for each product" },
              { id: "name-sign", label: "A big, colorful sign with my business name" },
              { id: "change", label: "Cash for change and a cash jar" },
              { id: "spare-bags", label: slots.displayOption6 },
            ],
          },
          {
            id: "l5-s2-b0-t1-s4",
            type: "short-text",
            mode: "paragraph",
            answerKey: "l5_stall_pitch",
            handbookLabel: "My stall pitch",
            prompt: "Finish your stall pitch.",
            context: "A friendly hello and a few words about what makes your product special help a shopper stop, look and decide.",
            guidance: "Fill in each blank. Pick from the list, or type your own words.",
            parts: [
              { kind: "text", text: 'When a shopper stops by, I will say, "' },
              { kind: "field", field: "opening" },
              { kind: "text", text: `" Then I will show what makes my ${plural} special: ` },
              { kind: "field", field: "special" },
              { kind: "text", text: '. To invite a purchase without being pushy, I will say, "' },
              { kind: "field", field: "closing" },
              { kind: "text", text: '"' },
            ],
            fields: [
              {
                name: "opening",
                input: "choice",
                label: "Opening line",
                options: [
                  { id: "welcome", label: "Hi, welcome!" },
                  { id: "look-around", label: "Hi! Have a look around." },
                  { id: "closer-look", label: "Hello! Let me know if you want a closer look." },
                ],
              },
              {
                name: "special",
                input: "choice",
                label: "What makes it special",
                options: [...slots.specialFeatures],
              },
              {
                name: "closing",
                input: "choice",
                label: "Closing line",
                options: [
                  { id: "take-home", label: "Would you like to take one home?" },
                  { id: "any-questions", label: "Let me know if you have any questions." },
                  { id: "take-time", label: "Take your time looking." },
                ],
              },
            ],
          },
          {
            id: "l5-s2-b0-t1-s5",
            type: "choice-capture",
            mode: "multi",
            answerKey: "l5_stall_sale_steps",
            handbookLabel: "My steps for each sale",
            summaryLabel: "My steps for each sale",
            prompt: "What will you do for each sale at your spot?",
            context: `When a shopper picks a ${noun}, a smooth, friendly handover makes the sale feel great, and noting what sold shows you what to make next.`,
            guidance: "Pick every step you will take for each sale at your spot.",
            options: [
              { id: "price", label: "Check the price sign and say the price clearly" },
              { id: "pay", label: "Give change, or confirm the payment with a parent or guardian if needed" },
              { id: "pack", label: slots.saleStepPack },
              { id: "tracker", label: "Mark each sale in my order tracker" },
              { id: "ask", label: slots.saleStepAsk },
              { id: "thanks", label: "Say thank you and invite the shopper to come back" },
            ],
          },
        ],
      },
    ],
  };
}

export function productL5Transform(payload: Obj, stallBronze?: LaunchpadBronze): void {
  const floors = (payload.floors ?? []) as Obj[];
  const f5 = floors.find((f) => f.level === 5);
  if (!f5 || !Array.isArray(f5.silvers)) return;

  const s2 = (f5.silvers as Obj[]).find((sv) => sv.id === "l5-s2");
  if (s2 && Array.isArray(s2.bronzes)) {
    s2.title = "Make the sale";
    const bronzes = s2.bronzes as Obj[];

    // Order-first b1: Get the order ready
    const b1 = bronzes.find((b) => b.id === "l5-s2-b1");
    if (b1) {
      b1.title = "Get the order ready";
      for (const t of (b1.tasks ?? []) as Obj[]) {
        t.title = "Get the order ready";
        for (const sc of (t.screens ?? []) as Obj[]) {
          if (sc.id === "l5-s2-b1-t1-s1") {
            delete sc.deliverFrom;
            sc.title = "Get the order ready";
            sc.question = "How will you get the order ready?";
            sc.context = "A smooth handover starts before the customer arrives. A quick message and a final check mean the order is packed, right on time, and ready to go.";
            sc.guidance = "Pick how you will let the customer know the order is ready, what you will share, and when you will pack.";
            sc.playbackTitle = "My plan before handover";
            const ready = sc.ready as Obj | undefined;
            if (ready) {
              ready.hideLeave = true;
              ready.travelBefore = "Before handover, I will let the customer know the order is ready by ";
              ready.travelOptions = [
                { id: "text", label: "text" },
                { id: "message", label: "message" },
                { id: "phone-call", label: "phone call" },
                { id: "in-person", label: "in person" },
              ];
              ready.aboutBefore = "I will remind the customer about ";
              ready.aboutOptions = [
                { id: "day-time", label: "the ready-by date and pickup spot" },
                { id: "included", label: "what is inside the order" },
                { id: "price", label: "the pickup details and total price" },
              ];
              ready.packBefore = "I will pack and double-check the order ";
              ready.packOptions = [
                { id: "night-before", label: "the night before" },
                { id: "morning-of", label: "the morning of handover" },
                { id: "as-finished", label: "as soon as it is finished" },
              ];
              ready.packEmpty = "What to pack: check every item, packaging, and change.";
              ready.note = "Always check with a parent or trusted adult before handing over an order.";
            }
          }
        }
      }
    }

    // Order-first b2: Hand over and wrap up the sale
    const b2 = bronzes.find((b) => b.id === "l5-s2-b2");
    if (b2) {
      b2.title = "Hand over and wrap up the sale";
      for (const t of (b2.tasks ?? []) as Obj[]) {
        t.title = "Hand over and wrap up the sale";
        for (const sc of (t.screens ?? []) as Obj[]) {
          if (sc.id === "l5-s2-b2-t1-s1") {
            delete sc.deliverFrom;
            sc.title = "Hand over and wrap up the sale";
            sc.question = "How will you hand over the order and wrap up the sale?";
            sc.context = "A great sale does not end at the handover. Taking payment clearly, thanking the buyer, and asking how the product turned out helps bring customers back.";
            sc.guidance = "Your payment and feedback plans are already filled in. Choose when you will ask for payment, what you will ask for feedback, and when you will check off the sale.";
            sc.playbackTitle = "My plan after the sale";
            const wrap = sc.wrap as Obj | undefined;
            if (wrap) {
              wrap.hideProof = true;
              wrap.askPayOptions = [
                { id: "up-front", label: "up front when ordered" },
                { id: "at-handover", label: "when I hand over the order" },
                { id: "bank-transfer", label: "by bank transfer before pickup" },
              ];
              wrap.askOptions = [
                { id: "love-it", label: "Did you love it?" },
                { id: "recommend", label: "Would you recommend it to a friend?" },
                { id: "make-next", label: "What should I make next?" },
              ];
              wrap.whenBefore = "I will check off the sale in My order tracker ";
              wrap.whenOptions = [
                { id: "after-handover", label: "right after handover" },
                { id: "same-evening", label: "that evening" },
              ];
            }
          }
        }
      }
    }

    if (stallBronze) {
      s2.bronzes = [stallBronze as unknown as Obj, ...bronzes];
    }
  }

  // Silver l5-s3: Record your sales and see what's left
  const s3 = (f5.silvers as Obj[]).find((sv) => sv.id === "l5-s3");
  if (s3 && Array.isArray(s3.bronzes)) {
    const b1 = (s3.bronzes as Obj[]).find((b) => b.id === "l5-s3-b1");
    if (b1) {
      b1.title = "Record your sales and see what's left";
      for (const t of (b1.tasks ?? []) as Obj[]) {
        t.title = "Record your sales and see what's left";
        for (const sc of (t.screens ?? []) as Obj[]) {
          if (sc.id === "l5-s3-b1-t1-s1") {
            delete sc.deliverFrom;
            sc.title = "Record your sales and see what's left";
            sc.question = "How much did you keep from your sales?";
            sc.context = "Getting paid feels great, and some of that money already paid for supplies. Taking off your supply cost shows what you really kept, so you know your profit.";
            sc.guidance = "Pick a product you sold and type what you were paid. Your supply cost is filled in from Know your cost. The app works out what you kept.";
            sc.playbackTitle = "My sales record";
            const rec = sc.record as Obj | undefined;
            if (rec) {
              rec.serviceBefore = "The product I sold was ";
              rec.priceBefore = "My price was ";
              rec.paidAfter = " for this sale.";
              rec.costBefore = "Supplies cost me ";
              rec.costAfter = ".";
              rec.costLead = ", supply cost ";
              rec.lowKeep = "This sale cost more in supplies than you were paid. Check your price before your next sale.";
              rec.addJob = "+ Record another sale";
            }
          }
        }
      }
    }
  }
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
