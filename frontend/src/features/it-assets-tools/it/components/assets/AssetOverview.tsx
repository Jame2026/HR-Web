import { memo } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { Skeleton } from '@/shared/components/ui/skeleton';
import type { ITAsset } from '../../types';
import { formatMoney } from '../report/assetReport';
import '../../asset-ui.css';
import '../report/assetCore.css';

/** Shared summary for Register Asset and the Asset Report. */
export const AssetOverview = memo(function AssetOverview({ assets, loading = false }: {
    assets: ITAsset[];
    loading?: boolean;
}) {
    const t = useUiText();
    const assigned = assets.filter(asset => asset.status === 'active').length;
    const available = assets.filter(asset => asset.status === 'inventory' && !asset.employee_id).length;
    const repair = assets.filter(asset => asset.status === 'maintenance').length;
    const retired = assets.filter(asset => asset.status === 'retired').length;
    const totals = assets.reduce<Record<string, number>>((values, asset) => {
        const currency = asset.price_currency || 'USD';
        values[currency] = (values[currency] || 0) + Number(asset.price || 0);
        return values;
    }, {});
    const amount = (value: number, currency: string) => {
        try { return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value); }
        catch { return formatMoney({ [currency]: value }); }
    };
    const totalValue = Object.entries(totals).map(([currency, value]) => amount(value, currency)).join(' · ') || amount(0, 'USD');
    const cards = [
        { title: 'TOTAL ASSETS', value: assets.length, unit: 'items', caption: `${t('Total Value')}: ${totalValue}`, icon: 'ri-stack-line', tone: 'purple' },
        { title: 'ASSIGNED', value: assigned, unit: `${assets.length ? Math.round(assigned / assets.length * 100) : 0}%`, caption: t('Active with staff'), icon: 'ri-user-follow-line', tone: 'green' },
        { title: 'AVAILABLE', value: available, unit: 'ready', caption: t('Unassigned in IT stock'), icon: 'ri-archive-line', tone: 'blue' },
        { title: 'REPAIR', value: repair, unit: 'items', caption: t('Under repair'), icon: 'ri-tools-line', tone: 'amber' },
        { title: 'RETIRED', value: retired, unit: 'items', caption: t('No longer in service'), icon: 'ri-archive-2-line', tone: 'red' },
    ];
    return <div className="asset-summary-cards core-summary" aria-label={t('Asset Summary')} aria-busy={loading}>
        {cards.map(card => <div key={card.title} className={`core-card core-${card.tone}`}>
            <div><h2>{t(card.title)}</h2>{loading ? <Skeleton className="my-3 h-9 w-24" /> : <p className="core-number">{card.value}<span>{t(card.unit)}</span></p>}<p className="core-caption">{card.caption}</p></div>
            <span className="core-card-icon"><i className={card.icon} aria-hidden="true" /></span>
        </div>)}
    </div>;
});
