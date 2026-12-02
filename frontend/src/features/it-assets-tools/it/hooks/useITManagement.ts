import { useState } from "react";
import { useAuth } from "@/features/auth";
import { usePermissions } from "@/features/auth";
import type { ITTicket } from "../types";
import { useITData } from "./useITData";
import { useITFilters } from "./useITFilters";
import { useAssetMutations } from "./useAssetMutations";
import { useTicketMutations } from "./useTicketMutations";
import { useStationeryData } from "./useStationeryData";

export function useITManagement() {
    const { user } = useAuth();
    const { role, can, isAdmin, isChairperson, isLineManager, isEmployee, loading: permissionsLoading } = usePermissions();
    const actorName = (user?.user_metadata?.display_name as string) || user?.email || "Unknown";
    const actorRole = role?.name || "Unknown";
    const hasAssetPermission = !permissionsLoading && !isEmployee && (isAdmin || can("assets"));

    const [selectedTicket, setSelectedTicket] = useState<ITTicket | null>(null);

    // 1. Real-time data
    const data = useITData();
    const canManage = hasAssetPermission && !isChairperson && !data.isPartnerBranchBlocked && data.accessScope.canManage;
    const canManageSettings = canManage && !isLineManager && data.accessScope.canManageSettings;

    // 2. Filters & metrics
    const filters = useITFilters(data.viewAssets, data.tickets, setSelectedTicket);

    // 3. Asset mutations
    const assetMutations = useAssetMutations({
        // Edit finds the asset in any BU shown; saving uses that asset's own BU.
        assets: data.viewAssets,
        categories: data.categories,
        canManage: canManage && !data.refreshing,
        actorName,
        actorRole,
        targetBranch: data.targetBranch,
        loadData: data.loadData,
    });

    // 4. Ticket mutations
    const ticketMutations = useTicketMutations({
        tickets: data.tickets,
        setTickets: data.setTickets,
        selectedTicket,
        setSelectedTicket,
        actorName,
        actorRole,
        targetBranch: data.targetBranch,
        loadData: data.loadData,
    });

    // 5. Stationery data & mutations
    const stationery = useStationeryData({
        canManage,
        actorName,
        actorRole,
        targetBranch: data.targetBranch,
    });

    return {
        user,
        role,
        isAdmin,
        canManage,
        canManageSettings,
        actorName,
        selectedTicket,
        setSelectedTicket,
        stationery,
        ...data,
        ...filters,
        ...assetMutations,
        ...ticketMutations,
    };
}
