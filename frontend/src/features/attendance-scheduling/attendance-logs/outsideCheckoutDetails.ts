export function outsideCheckoutDetails(record: {
  clock_out: unknown; notes?: string | null; clock_out_latitude?: number | null; clock_out_longitude?: number | null;
}) {
  if (!record.clock_out || !/^\[Checkout location\] Outside\s*$/m.test(record.notes || '')) return null;
  const lines = (record.notes || '').split('\n');
  const value = (prefix: string) => lines.find(line => line.startsWith(prefix))?.slice(prefix.length).trim() || '';
  const evidence = value('Outside checkout evidence: ');
  return {
    reason: value('Outside checkout reason: '),
    location: value('Outside checkout location: ') || (record.clock_out_latitude != null && record.clock_out_longitude != null ? `${record.clock_out_latitude}, ${record.clock_out_longitude}` : ''),
    evidence: /^https?:\/\//i.test(evidence) ? evidence : '',
    attachment: value('Outside checkout attachment: '),
  };
}
