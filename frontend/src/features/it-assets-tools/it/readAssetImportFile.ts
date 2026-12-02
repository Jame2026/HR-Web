import { read } from '../../../lib/xlsx';
import { parseZipEntries } from '../../../lib/xlsx-zip';
import { parseSharedStrings, parseWorksheet } from '../../../lib/xlsx-xml';

const attribute = (xml: string, name: string) => {
    const value = xml.match(new RegExp(`\\b${name}\\s*=\\s*(["'])([\\s\\S]*?)\\1`))?.[2] || '';
    return value.replace(/&#x([0-9a-f]+);|&#(\d+);|&(lt|gt|quot|apos|amp);/gi, (match, hex, decimal, named) => {
        if (hex || decimal) {
            const code = Number.parseInt(hex || decimal, hex ? 16 : 10);
            return code <= 0x10ffff ? String.fromCodePoint(code) : match;
        }
        return { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[named.toLowerCase()] || match;
    });
};

/** Asset imports follow workbook tab order, independent of the ZIP file's entry order. */
export async function readAssetImportFile(buffer: ArrayBuffer | Uint8Array) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
        const workbook = await read(bytes);
        return { data: workbook.Sheets[workbook.SheetNames[0]]?.data || [], date1904: false };
    }
    const entries = await parseZipEntries(bytes);
    const text = (path: string) => (entries[path] ? new TextDecoder().decode(entries[path]) : '');
    const workbook = text('xl/workbook.xml');
    const firstSheet = workbook.match(/<sheet\b([^>]*)\/?\s*>/)?.[1];
    if (!firstSheet) throw new Error('This workbook contains no readable worksheets.');
    const relationshipId = attribute(firstSheet, 'r:id');
    const relationship = [...text('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b([^>]*)\/?\s*>/g)].find(
        (match) => attribute(match[1], 'Id') === relationshipId,
    );
    if (!relationship || attribute(relationship[1], 'TargetMode') === 'External')
        throw new Error('The first worksheet cannot be read.');
    const target = attribute(relationship[1], 'Target');
    const parts: string[] = [];
    for (const part of (target.startsWith('/') ? target.slice(1) : `xl/${target}`).split('/')) {
        if (part === '..') parts.pop();
        else if (part && part !== '.') parts.push(part);
    }
    const path = parts.join('/');
    if (!path.startsWith('xl/worksheets/') || !entries[path]) throw new Error('The first worksheet cannot be read.');
    const settings = workbook.match(/<workbookPr\b([^>]*)\/?\s*>/)?.[1] || '';
    return {
        data: parseWorksheet(text(path), parseSharedStrings(entries['xl/sharedStrings.xml'])),
        date1904: ['1', 'true'].includes(attribute(settings, 'date1904')),
    };
}
