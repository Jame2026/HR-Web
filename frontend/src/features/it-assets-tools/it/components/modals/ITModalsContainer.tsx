import { memo } from "react";
import { TicketModal } from "./TicketModal";
import type { TicketFormState } from "../../types";

interface ITModalsContainerProps {
    ticketModal: boolean;
    setTicketModal: (val: boolean) => void;
    ticketForm: TicketFormState;
    setTicketForm: React.Dispatch<React.SetStateAction<TicketFormState>>;
    savingTicket: boolean;
    handleCreateTicket: (e: React.FormEvent) => void;
}

export const ITModalsContainer = memo(function ITModalsContainer(props: ITModalsContainerProps) {
    return (
        <TicketModal
            isOpen={props.ticketModal}
            onClose={() => props.setTicketModal(false)}
            ticketForm={props.ticketForm}
            setTicketForm={props.setTicketForm}
            saving={props.savingTicket}
            onSubmit={props.handleCreateTicket}
        />
    );
});
