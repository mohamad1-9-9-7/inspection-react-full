// src/pages/haccp and iso/SOP/sopRegistry.js
// The documents as they are IN FORCE: content from sopData.js / sopDataNew.js,
// revision + issue date from the last entry of the revision log, linked
// trainings from sopTrainingLinks.js. Every page reads documents from here.
import { sopsData as baseSops, ssopsData as baseSsops, policiesData as basePolicies } from "./sopData";
import { newSopsData } from "./sopDataNew";
import { SOP_REVISIONS } from "./sopRevisions";
import { trainingsForSop } from "./sopTrainingLinks";

function inForce(doc) {
  const history = SOP_REVISIONS[doc.id] || [
    { rev: doc.revision, date: doc.issueDate, by: doc.preparedBy || "QA", change: "", changeAr: "" },
  ];
  const last = history[history.length - 1];
  return {
    ...doc,
    revision: last.rev,
    issueDate: last.date,
    revisionHistory: history,
    trainings: trainingsForSop(doc.id),
  };
}

export const sopsData = [...baseSops, ...newSopsData].map(inForce);
export const ssopsData = baseSsops.map(inForce);
export const policiesData = basePolicies.map(inForce);
export const allDocs = [...sopsData, ...ssopsData, ...policiesData];

export function findDoc(idOrDocNo) {
  const k = String(idOrDocNo || "").trim();
  return allDocs.find((d) => d.id === k || d.docNo === k) || null;
}
