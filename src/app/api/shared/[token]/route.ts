import { pass, type Row } from "@/product/charts"; import { Answer, Code } from "@/product/shapes"; import { visitor } from "@/server/api"; import { Oops } from "@/server/errors";
/** Opens the plan with the code. The address by itself shows nothing. */
export const POST = visitor<Row>("chart", async ({ visit, body }) => { const { code } = await body(Code), s = pass(visit.row, code, visit.update); return { sheet: { ...s, label: undefined }, answer: visit.row.answer, question: visit.row.question }; });
export const PUT = visitor<Row>("chart", async ({ visit, body }) => {
  const x = await body(Answer); pass(visit.row, x.code, visit.update); if (visit.row.state === "closed") throw new Oops(409, "This plan is closed. Call the practice.");
  visit.update({ answer: x.answer, question: x.answer === "yes" ? null : x.question, answered_at: new Date().toISOString(), state: x.answer === "yes" ? "accepted" : "approved" }); visit.record("Patient", x.answer === "yes" ? "plan.accepted" : "plan.question", visit.row.label); return { answer: x.answer };
});
