import { expect, jest, test } from '@jest/globals';

const findFirst = jest.fn();
jest.unstable_mockModule('../../../config/database.js', () => ({ prisma: { interviews: { findFirst } } }));
const { CandidateInterviewService } = await import('../services/candidate-interview.service.js');

test.each([
  ['[PanelIds: one, two ]', 'two', true],
  ['[panelids:\n one, two]', 'one', true],
  ['[PanelIds: one\ntwo] [PanelIds: three]', 'three', true],
  ['[PanelIds: one\ntwo]', 'one', false],
  ['[PanelIds: one, two', 'one', false],
  ['[PanelIds: one] [PanelIds: two]', 'two', false],
  ['[PanelIds:'.repeat(10000), 'one', false],
])('checks panel membership in notes', async (notes, employeeId, expected) => {
  findFirst.mockResolvedValue({ interviewer_id: 'other', notes });
  await expect(new CandidateInterviewService().isAssignedInterviewPanelMember('candidate', 'interview', employeeId)).resolves.toBe(expected);
});
