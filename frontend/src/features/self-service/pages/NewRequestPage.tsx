import { useNavigate } from "react-router-dom";
import { useNewRequestSummary } from "../hooks/useNewRequestSummary";
import { NewRequestScreen } from "./new-request/NewRequestScreen";
import { NewRequestSkeleton } from "./new-request/NewRequestSkeleton";
import { REQUEST_ROUTES, type RequestTypeId } from "./new-request/requestTypes";

export default function NewRequestPage() {
  const navigate = useNavigate();
  const { isLoading, annualLeaveBalance, pendingCount } = useNewRequestSummary();

  const handleSelectRequest = (id: RequestTypeId) => {
    const to = REQUEST_ROUTES[id];
    if (to) navigate(to);
  };

  if (isLoading) {
    return <NewRequestSkeleton />;
  }

  return (
    <NewRequestScreen
      annualLeaveBalance={annualLeaveBalance}
      pendingCount={pendingCount}
      onBack={() => navigate("/self-service")}
      onSelectRequest={handleSelectRequest}
    />
  );
}
