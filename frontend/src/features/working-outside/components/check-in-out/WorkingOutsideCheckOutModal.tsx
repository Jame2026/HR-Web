import { WorkingOutsideCheckInModal } from './WorkingOutsideCheckInModal';
import type { OutsideCheckoutContext } from '../../services/outsideWorkService';
interface Props {
  isOpen: boolean; recordId?: string; reason?: string | null; checkedInAt?: string | null;
  employeeName?: string; checkoutContext?: OutsideCheckoutContext | null;
  onClose: () => void; onCheckedOut: () => void | Promise<void>;
  showToast: (type: 'success' | 'error', message: string) => void;
}
export function WorkingOutsideCheckOutModal({ isOpen, recordId, checkedInAt, employeeName = '', checkoutContext, onClose, onCheckedOut, showToast }: Props) {
  return <WorkingOutsideCheckInModal checkout isOpen={isOpen} checkoutRecordId={recordId}
    checkoutContext={checkoutContext} checkedInAt={checkedInAt} employeeName={employeeName}
    onClose={onClose} onCheckedIn={onCheckedOut} showToast={showToast} />;
}
