export type StudentNextAction = {
  id: string;
  priority: number;
  href: string;
  labelKey: string;
  detailKey?: string;
  tone: "primary" | "warning" | "success" | "neutral";
};

export type StudentProgressStep = {
  id: string;
  labelKey: string;
  done: boolean;
  current: boolean;
};

type NextActionInput = {
  profileCompleteness: number;
  creditBalance: number;
  hasCv: boolean;
  hasPendingEvidence: boolean;
  hasRejectedEvidence: boolean;
  hasActiveMove: boolean;
  moveNeedsAction: boolean;
  openApplications: number;
  recommendedContentId?: string | null;
};

/** Priority next steps for the student home — one primary CTA mindset. */
export function buildStudentNextActions(
  input: NextActionInput,
): StudentNextAction[] {
  const actions: StudentNextAction[] = [];

  if (input.profileCompleteness < 70) {
    actions.push({
      id: "complete_profile",
      priority: 10,
      href: "/student/profile",
      labelKey: "nextActionCompleteProfile",
      detailKey: "nextActionCompleteProfileDetail",
      tone: "primary",
    });
  }

  if (!input.hasCv) {
    actions.push({
      id: "upload_cv",
      priority: 20,
      href: "/student/profile",
      labelKey: "nextActionUploadCv",
      detailKey: "nextActionUploadCvDetail",
      tone: "warning",
    });
  }

  if (input.hasRejectedEvidence) {
    actions.push({
      id: "fix_evidence",
      priority: 15,
      href: "/student/evidence",
      labelKey: "nextActionFixEvidence",
      detailKey: "nextActionFixEvidenceDetail",
      tone: "warning",
    });
  } else if (input.hasPendingEvidence) {
    actions.push({
      id: "await_evidence",
      priority: 40,
      href: "/student/evidence",
      labelKey: "nextActionAwaitEvidence",
      detailKey: "nextActionAwaitEvidenceDetail",
      tone: "neutral",
    });
  }

  if (input.moveNeedsAction || (input.hasActiveMove && input.hasPendingEvidence === false && input.profileCompleteness >= 70)) {
    actions.push({
      id: "continue_move",
      priority: 25,
      href: "/student/move",
      labelKey: "nextActionContinueMove",
      detailKey: "nextActionContinueMoveDetail",
      tone: "primary",
    });
  }

  if (input.creditBalance < 5) {
    actions.push({
      id: "top_up",
      priority: 35,
      href: "/student/credits",
      labelKey: "nextActionTopUp",
      detailKey: "nextActionTopUpDetail",
      tone: "warning",
    });
  }

  if (input.openApplications === 0 && input.profileCompleteness >= 50) {
    actions.push({
      id: "browse_jobs",
      priority: 45,
      href: "/student/jobs",
      labelKey: "nextActionBrowseJobs",
      detailKey: "nextActionBrowseJobsDetail",
      tone: "neutral",
    });
  }

  if (input.recommendedContentId) {
    actions.push({
      id: "recommended_content",
      priority: 55,
      href: "/student/store",
      labelKey: "nextActionStore",
      detailKey: "nextActionStoreDetail",
      tone: "neutral",
    });
  }

  actions.push({
    id: "visa_path",
    priority: 60,
    href: "/student/visa-path",
    labelKey: "nextActionVisaPath",
    detailKey: "nextActionVisaPathDetail",
    tone: "neutral",
  });

  return actions.sort((a, b) => a.priority - b.priority).slice(0, 5);
}

export function buildStudentProgressSteps(input: {
  profileCompleteness: number;
  hasCv: boolean;
  hasVerifiedEvidence: boolean;
  hasActiveMove: boolean;
  isPlaced: boolean;
}): StudentProgressStep[] {
  const steps: StudentProgressStep[] = [
    {
      id: "profile",
      labelKey: "progressProfile",
      done: input.profileCompleteness >= 70,
      current: false,
    },
    {
      id: "documents",
      labelKey: "progressDocuments",
      done: input.hasCv && input.hasVerifiedEvidence,
      current: false,
    },
    {
      id: "move",
      labelKey: "progressMove",
      done: input.hasActiveMove || input.isPlaced,
      current: false,
    },
    {
      id: "placed",
      labelKey: "progressPlaced",
      done: input.isPlaced,
      current: false,
    },
  ];

  let markedCurrent = false;
  for (const step of steps) {
    if (!step.done && !markedCurrent) {
      step.current = true;
      markedCurrent = true;
    }
  }
  if (!markedCurrent && steps.length) {
    steps[steps.length - 1]!.current = true;
  }
  return steps;
}
