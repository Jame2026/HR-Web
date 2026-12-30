import { Link, useNavigate, useParams } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";
import { useBranchScope } from "@/context/BranchContext";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { ApiClientError } from "@/shared/lib/apiClient";
import { useCourseDetail } from "../../hooks/useCourseDetail";
import { catalogStyles } from "../catalog/styles";
import { TrainingModals } from "../TrainingModals";
import { CourseHeader } from "./CourseHeader";
import { CourseInfoPanel } from "./CourseInfoPanel";
import { CourseLearners } from "./CourseLearners";
import { CourseProgress } from "./CourseProgress";
import { CourseLoadError, CourseSkeleton } from "./CourseStates";
import { useCourseActions } from "./useCourseActions";

function CourseScreen({ id }: { id: string }) {
  const $ui = useUiText();
  const navigate = useNavigate();
  const { isPartnerBranchBlocked, userBranchName, userBranchId } = useBranchScope();
  const { course, error, revision, reload } = useCourseDetail(id, !isPartnerBranchBlocked);
  const actions = useCourseActions(id, reload);

  if (isPartnerBranchBlocked) {
    return (
      <div className="p-4">
        <PartnerBranchPrivacyShield moduleName="Training & Certifications" userBranchName={userBranchName} hasNoBranch={!userBranchId} />
      </div>
    );
  }

  const remove = async () => {
    if (await actions.remove()) navigate("/training");
  };

  return (
    <div className="min-h-screen space-y-4 bg-white p-3 dark:bg-slate-950 sm:p-4 lg:p-5">
      <Link to="/training" className={`inline-flex min-h-11 items-center gap-1 text-sm font-semibold ${catalogStyles.muted}`}>
        <i className="ri-arrow-left-line" aria-hidden="true" />{$ui("All courses")}
      </Link>
      {error ? (
        <CourseLoadError notFound={error instanceof ApiClientError && error.statusCode === 404} onRetry={reload} />
      ) : !course ? (
        <CourseSkeleton />
      ) : (
        <>
          <CourseHeader course={course} actionsReady={actions.ready} onEdit={actions.edit} onEnroll={actions.enroll} onDelete={remove} />
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-4">
              <CourseProgress course={course} />
              <CourseLearners courseId={id} enrolled={course.enrolled} revision={revision} canEnroll={course.canEnroll} actionsReady={actions.ready} onEnroll={actions.enroll} />
            </div>
            <CourseInfoPanel course={course} roomName={actions.training.meetingRooms.find((room) => room.id === course.roomId)?.name} />
          </div>
        </>
      )}
      <TrainingModals training={actions.training} />
    </div>
  );
}

export default function CoursePage() {
  const { id = "" } = useParams();
  // Remount per course so filters and loaded data never carry over.
  return <CourseScreen key={id} id={id} />;
}
