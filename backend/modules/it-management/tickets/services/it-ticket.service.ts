import { prisma } from '../../../../config/database.js';
import { NotFoundError } from '../../../../utils/http-error.js';

export class ItTicketService {
  async create(input: { title: string; requester_name: string; priority: string; category: string; description?: string | null; branch_id: string | null }) {
    return prisma.it_tickets.create({ data: { ...input, status: 'open' } });
  }
  async branchOf(id: string) {
    const ticket = await prisma.it_tickets.findFirst({ where: { id, deleted_at: null }, select: { branch_id: true } });
    if (!ticket) throw new NotFoundError('Ticket not found');
    return ticket.branch_id;
  }
  async setStatus(id: string, status: string) {
    const row = await prisma.it_tickets.updateMany({ where: { id, deleted_at: null }, data: { status, resolved_at: ['resolved', 'closed'].includes(status) ? new Date() : null } });
    if (!row.count) throw new NotFoundError('Ticket not found');
    return prisma.it_tickets.findUniqueOrThrow({ where: { id } });
  }
  async remove(id: string, actorId: string) {
    const row = await prisma.it_tickets.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: actorId } });
    if (!row.count) throw new NotFoundError('Ticket not found');
    return { id };
  }
}

export const itTicketService = new ItTicketService();
