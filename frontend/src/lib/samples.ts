import type { Doc } from "./types";
import { wordCount } from "./text";

// Sample documents so the library, search, graph and analytics have something
// to show before the first upload. They are marked `sample: true`, labelled in
// the UI, and can be hidden in Settings.

const raw: Omit<Doc, "wordCount" | "sample">[] = [
  {
    id: "sample-supplier-review",
    filename: "Q3 supplier review.pdf",
    pageCount: 6,
    addedAt: daysAgo(2),
    text: `Quarterly supplier review, July to September.

Overall delivery performance improved this quarter. Of the fourteen active suppliers, eleven met the agreed delivery window on at least ninety percent of orders. Late deliveries were concentrated in two suppliers of packaging material, both of whom cited raw paper shortages.

Payment terms remain at thirty days for most suppliers. Two suppliers asked to move to fifteen day payment terms in exchange for a two percent discount. The finance team recommends accepting the offer from Hollis Paper, whose volume justifies the discount, and declining the second request.

Contract renewal dates are approaching for four suppliers. The Hollis Paper contract renews automatically on 1 December unless written notice is given sixty days before. Procurement should decide on renewal before the notice period begins in early October.

Quality issues were logged against one supplier of printed inserts. Colour accuracy fell outside tolerance on three batches. The supplier has agreed to a corrective plan and a follow-up review in November.

Recommendation: renew Hollis Paper with revised payment terms, open a competitive tender for printed inserts, and keep the remaining contracts unchanged until the annual review.`,
  },
  {
    id: "sample-onboarding",
    filename: "Onboarding handbook 2026.pdf",
    pageCount: 14,
    addedAt: daysAgo(9),
    text: `Welcome to the team. This handbook covers your first four weeks, who to ask for help, and how we work together.

Your first week is for reading and meeting people. You will be paired with an onboarding buddy who has been here at least a year. Your buddy is the right person for any question, however small, and will book short meetings with the people you work with most.

Equipment and accounts are prepared before your start date. If anything is missing on your first morning, tell the operations team in the help channel rather than waiting. Payment of expenses works through the finance portal; submit receipts within thirty days.

In weeks two and three you will take on a small, real piece of work with your team. We prefer that new people ship something early, even if it is modest, because it is the fastest way to learn our tools and review process.

By week four you should know where documents live, how decisions are recorded, and who owns each area. Your manager will hold a short review at the end of the month to agree goals for your first quarter.

Time off, notice periods and the probation review are described in your contract. Questions about the contract should go to the people team.`,
  },
  {
    id: "sample-lease",
    filename: "Lease agreement, Studio 4.pdf",
    pageCount: 11,
    addedAt: daysAgo(16),
    text: `This lease agreement is made between Marlow Properties, the landlord, and the tenant named in the schedule, for the premises known as Studio 4, Canal Yard.

The term of the lease is twenty four months from the start date. The tenant may end the lease after twelve months by giving the landlord three months written notice. Notice must be delivered by post or email to the addresses in the schedule.

Rent is payable monthly in advance on the first day of each month. Late payment of more than fourteen days incurs interest at four percent above the base rate. The deposit equal to two months rent is held in a protected scheme and returned within thirty days of the end of the lease, less any agreed deductions.

The tenant is responsible for internal repairs and decoration. The landlord is responsible for the structure, roof, and shared heating system. Any alteration to the premises requires the written consent of the landlord, which will not be unreasonably withheld.

Renewal: the tenant has the option to renew the lease for a further twenty four months on the same terms, subject to a rent review, provided written notice of renewal is given at least six months before the end of the term.`,
  },
  {
    id: "sample-research",
    filename: "Research notes, reading habits.pdf",
    pageCount: 4,
    addedAt: daysAgo(23),
    text: `Notes from twelve interviews about how people find information in long documents at work.

Most people do not read long documents from start to finish. They skim headings, search for a few words they remember, and read closely only around the passage that answers their question. Several people described searching the same contract or handbook again and again because they could not remember where the answer was.

People trusted an answer more when they could see the exact passage it came from. A summary without a source was treated as a rumour. A quotation with the document name and page was treated as a fact.

The biggest frustration was documents that were saved in many places with slightly different names. People were unsure which version was current, especially for contracts and supplier agreements that change at renewal.

Ideas worth testing: show the source passage beside every answer, connect related documents so people can move between a contract and the notes about it, and remember recent searches so a repeated question is one click away.`,
  },
];

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(10, 30, 0, 0);
  return d.toISOString();
}

export const SAMPLE_DOCS: Doc[] = raw.map((d) => ({ ...d, wordCount: wordCount(d.text), sample: true }));
