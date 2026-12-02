/** Print an isolated snapshot so navigation and workspace scroll containers cannot clip the report. */
export function printAssetReport(element: HTMLElement, title: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const frame = document.createElement('iframe');
        frame.title = title;
        frame.setAttribute('aria-hidden', 'true');
        frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
        const doc = document.implementation.createHTMLDocument(title);
        const base = doc.createElement('base');
        base.href = document.baseURI;
        doc.head.append(base);
        document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((style) => {
            doc.head.append(style.cloneNode(true));
        });
        const printStyles = doc.createElement('style');
        printStyles.textContent = `
            @page { size: A4 landscape; margin: 12mm; }
            html, body { height:auto!important; overflow:visible!important; background:white!important; color:#172033!important; }
            body { margin:0; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
            .asset-report { width:100%!important; padding:0!important; animation:none!important; transform:none!important; }
            .asset-report-no-print { display:none!important; }
            .asset-report-print-context { display:block!important; }
            .overflow-x-auto { overflow:visible!important; }
            table { width:100%!important; min-width:0!important; }
            thead { display:table-header-group; }
            tr, .asset-overview-item { break-inside:avoid; }
        `;
        doc.head.append(printStyles);
        const snapshot = element.cloneNode(true) as HTMLElement;
        snapshot.querySelectorAll('.asset-report-no-print, [role="tooltip"]').forEach((node) => node.remove());
        doc.body.setAttribute('data-asset-ui', '');
        doc.body.append(snapshot);
        frame.onload = async () => {
            try {
                const printWindow = frame.contentWindow;
                if (!printWindow) throw new Error('Could not open print preview');
                await printWindow.document.fonts.ready;
                await Promise.all([...printWindow.document.images].map((image) => image.complete
                    ? Promise.resolve() : new Promise<void>((done) => { image.onload = () => done(); image.onerror = () => done(); })));
                printWindow.addEventListener('afterprint', () => frame.remove(), { once: true });
                printWindow.focus();
                printWindow.print();
                resolve();
            } catch (error) {
                frame.remove();
                reject(error);
            }
        };
        frame.onerror = () => { frame.remove(); reject(new Error('Could not open print preview')); };
        frame.srcdoc = `<!doctype html>${doc.documentElement.outerHTML}`;
        document.body.append(frame);
    });
}
