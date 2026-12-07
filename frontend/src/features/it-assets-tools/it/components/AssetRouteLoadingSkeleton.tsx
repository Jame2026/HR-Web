import { useLocation } from 'react-router-dom';
import { useUiText } from '@/hooks/useUiText';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { AssetsLoadingSkeleton } from './AssetsLoadingSkeleton';

/** Keep the same loading layout through auth, lazy routing, and the initial asset fetch. */
export function AssetRouteLoadingSkeleton() {
    const { search } = useLocation();
    const t = useUiText();
    const form = new URLSearchParams(search).get('form');
    const title = form === 'create' ? 'Register Asset' : form === 'edit' ? 'Edit Asset'
        : form === 'repair' ? 'Request Repair' : form === 'purchase' ? 'Request Purchase' : null;
    if (!title) return <AssetsLoadingSkeleton />;

    return <section role="status" aria-busy="true" aria-label={t('Loading asset form')}
        className="min-w-0 bg-background [&_*]:motion-reduce:animate-none">
        <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3.5 sm:px-8">
            <h1 className="text-base font-normal tracking-tight text-foreground sm:text-lg">{t(title)}</h1>
            <Skeleton className="h-8 w-20 rounded-lg" />
        </header>
        <div className="grid items-start gap-8 px-4 py-5 sm:p-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-[60px]">
            <div className="w-full max-w-[260px] space-y-3 rounded-lg border border-border bg-card p-4">
                <Skeleton className="aspect-[4/3] w-full rounded-lg" />
                <Skeleton className="mx-auto h-8 w-24 rounded-lg" />
            </div>
            <div className="min-w-0 space-y-8">
                <div className="border-b border-border pb-3"><Skeleton className="h-5 w-36" /></div>
                <div className="max-w-[620px] space-y-5">
                    <Skeleton className="h-3 w-36" />
                    <div className="space-y-2.5">
                        {Array.from({ length: 11 }, (_, index) => <div key={index}
                            className="grid min-w-0 items-center gap-2 sm:grid-cols-[170px_minmax(0,1fr)] sm:gap-4">
                            <Skeleton className="h-3 w-28 sm:justify-self-end" />
                            <Skeleton className="h-[34px] w-full rounded" />
                        </div>)}
                    </div>
                </div>
            </div>
        </div>
    </section>;
}
